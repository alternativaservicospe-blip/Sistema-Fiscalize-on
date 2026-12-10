// Versão online do Fiscalize ON (Netlify Function), sem `npm run dev`.
//
// - Login: pelo sistema integrado (mesmo e-mail e senha de lá). O token de lá fica na sessão,
//   do lado do servidor; o navegador só recebe o token do Fiscalize ON.
// - Dados: copiados do sistema integrado pela ação `fiscalize_exportar`, aos poucos (cada chamada
//   tem ~10 s), convertidos com o mesmo conversor do computador e guardados no Netlify Blobs.
// - Alterações das telas e arquivos de evidência: Netlify Blobs, com gravação condicional (ETag)
//   para duas instâncias da função não apagarem o trabalho uma da outra.
//
// `store` segue a interface do @netlify/blobs (get, getWithMetadata, set, setJSON, delete, list);
// `si` é o cliente de scripts/sistema-integrado-api.mjs. Os dois vêm de fora para dar para testar.

import { criarApi } from './api-simulada.mjs'
import { converterTabelas, TABELAS_BRUTAS } from './converter-sistema-integrado.mjs'
import { ErroSistemaIntegrado, papelDoSistemaIntegrado, POR_PAGINA } from './sistema-integrado-api.mjs'

const NOMES_DADOS = ['_resumo', 'pessoas', 'fiscais', 'locais', 'checklists', 'vistorias', 'respostas', 'evidencias', 'ocorrencias', 'laudos']
/** tempo de trabalho por chamada de sincronização (a função tem ~10 s no total) */
const FOLGA_MS = 6500
/** uma cópia parada há mais que isso (ninguém continuou) recomeça do zero */
const COPIA_ABANDONADA_MS = 15 * 60e3

export function criarApiOnline({ store, si, agora = () => Date.now() }) {
  // ---------- dados copiados (fonte) ----------
  let memoria = { versao: null, dados: null }
  async function fonte() {
    const v = await store.get('dados/versao', { type: 'json' })
    if (!v) return null
    if (memoria.versao !== v.versao) {
      const dados = {}
      await Promise.all(NOMES_DADOS.map(async (n) => (dados[n] = (await store.get(`dados/${n}`, { type: 'json' })) ?? [])))
      memoria = { versao: v.versao, dados }
    }
    const { dados } = memoria
    return { versao: memoria.versao, ler: (nome) => dados[nome] ?? [] }
  }

  // ---------- alterações e arquivos (armazém) ----------
  let etagAlt = null
  const armazem = {
    async lerAlteracoes() {
      const r = await store.getWithMetadata('alteracoes', { type: 'json' })
      etagAlt = r?.etag ?? null
      return r?.data ?? null
    },
    async salvarAlteracoes(alt) {
      const r = await store.setJSON('alteracoes', alt, etagAlt ? { onlyIfMatch: etagAlt } : { onlyIfNew: true })
      if (!r?.modified) throw Object.assign(new Error('Outra gravação chegou antes.'), { repetir: true })
      etagAlt = r.etag ?? null
    },
    async lerArquivo(nome) {
      const b = await store.get(`evidencias/${nome}`, { type: 'arrayBuffer' })
      return b ? Buffer.from(b) : null
    },
    async gravarArquivo(nome, buf) {
      // mesmo conteúdo = mesmo nome (hash): se já existe, fica o que está lá
      await store.set(`evidencias/${nome}`, buf, { onlyIfNew: true })
    },
  }

  // ---------- login pelo sistema integrado ----------
  async function entrarExterno(email, senha) {
    let r
    try {
      r = await si.entrar(email, senha)
    } catch (e) {
      return { erro: e instanceof ErroSistemaIntegrado ? e.message : 'Não foi possível falar com o sistema integrado.' }
    }
    const papel = papelDoSistemaIntegrado(r)
    if (!papel) return { erro: `O perfil "${r?.perfil ?? 'sem perfil'}" não tem acesso ao Fiscalize ON.` }
    if (!r?.token || !r?.id) return { erro: 'O sistema integrado não devolveu a sessão.' }
    const expira = Number(r.expiracao)
    return { pessoaId: String(r.id), nome: r.nome ?? email, email: r.email ?? email, papel, expiraEm: Number.isFinite(expira) && expira > 0 ? expira : null, tokenExterno: r.token }
  }

  // ---------- sincronização em etapas ----------
  async function sincronizar({ u, sessao, erro }) {
    if (!u || !sessao?.externo) return erro(401, 'sem_sessao', 'Entre com o login do sistema integrado para sincronizar.')
    const inicio = agora()
    const lido = await store.getWithMetadata('sinc/estado', { type: 'json' })
    let estado = lido?.data ?? null
    let etag = lido?.etag ?? null
    if (!estado || agora() - (estado.atualizadoEm ?? 0) > COPIA_ABANDONADA_MS) {
      if (estado) await limparCopia(estado)
      estado = { id: `S${inicio.toString(36)}`, etapa: 'copiando', tabela: 0, offset: 0, paginas: {}, linhas: {}, iniciadoEm: inicio, atualizadoEm: inicio }
    }
    // só uma chamada trabalha por vez; as outras só informam o andamento
    const guardar = async () => {
      estado.atualizadoEm = agora()
      const r = await store.setJSON('sinc/estado', estado, etag ? { onlyIfMatch: etag } : { onlyIfNew: true })
      if (!r?.modified) return false
      etag = r.etag ?? null
      return true
    }
    if (!(await guardar())) return progresso(estado, { ocupado: true })

    try {
      while (estado.etapa === 'copiando' && agora() - inicio < FOLGA_MS) {
        const tabela = TABELAS_BRUTAS[estado.tabela]
        const { linhas, fim } = await si.exportarPagina(sessao.externo, tabela, estado.offset, POR_PAGINA)
        const n = estado.paginas[tabela] ?? 0
        await store.setJSON(`sinc/${estado.id}/${tabela}/${n}`, linhas)
        estado.paginas[tabela] = n + 1
        estado.linhas[tabela] = (estado.linhas[tabela] ?? 0) + linhas.length
        if (fim || linhas.length === 0) {
          estado.tabela += 1
          estado.offset = 0
          if (estado.tabela >= TABELAS_BRUTAS.length) estado.etapa = 'convertendo'
        } else estado.offset += linhas.length
        if (!(await guardar())) return progresso(estado, { ocupado: true })
      }
      // a conversão fica numa chamada só para ela (lê tudo e grava os dados novos)
      if (estado.etapa === 'convertendo' && agora() - inicio < 1500) {
        const tabelas = {}
        for (const t of TABELAS_BRUTAS) {
          const paginas = await Promise.all(Array.from({ length: estado.paginas[t] ?? 0 }, (_, i) => store.get(`sinc/${estado.id}/${t}/${i}`, { type: 'json' })))
          tabelas[t] = paginas.flatMap((p) => p ?? [])
        }
        const { saidas, resumo } = await converterTabelas(tabelas)
        await Promise.all(Object.entries({ ...saidas, _resumo: resumo }).map(([nome, lista]) => store.setJSON(`dados/${nome}`, lista)))
        await store.setJSON('dados/versao', { versao: estado.id, geradoEm: resumo.geradoEm })
        await limparCopia(estado)
        await store.delete('sinc/estado')
        return { pronto: true, sincronizadoEm: resumo.geradoEm, quantidades: resumo.quantidades }
      }
    } catch (e) {
      if (e instanceof ErroSistemaIntegrado && e.sessaoExpirada) return erro(401, 'sem_sessao', 'A sessão do sistema integrado terminou. Entre de novo.')
      return erro(502, 'sistema_integrado', e?.message ?? String(e))
    }
    return progresso(estado)
  }

  async function limparCopia(estado) {
    const { blobs } = await store.list({ prefix: `sinc/${estado.id}/` })
    await Promise.all((blobs ?? []).map((b) => store.delete(b.key)))
  }

  function progresso(estado, extra = {}) {
    const total = TABELAS_BRUTAS.length + 1 // + conversão
    const feito = estado.etapa === 'convertendo' ? TABELAS_BRUTAS.length : estado.tabela
    return { pronto: false, etapa: estado.etapa, tabela: TABELAS_BRUTAS[estado.tabela] ?? null, linhas: estado.linhas, percentual: Math.round((feito / total) * 100), ...extra }
  }

  const api = criarApi({
    fonte,
    armazem,
    exigirLogin: true,
    entrarExterno,
    rotasExtras: [['POST', /^\/sincronizar$/, (ctx) => sincronizar({ ...ctx, erro: api.erro })]],
  })

  /** Atende com até 3 tentativas quando outra instância gravou as alterações no meio. */
  async function atender(pedido) {
    for (let i = 0; ; i++) {
      try {
        return await api.atender(pedido)
      } catch (e) {
        if (!e?.repetir || i >= 2) return { status: 409, json: { erro: 'conflito', mensagem: 'Muita gente gravando ao mesmo tempo. Tente de novo.' } }
      }
    }
  }

  return { atender }
}
