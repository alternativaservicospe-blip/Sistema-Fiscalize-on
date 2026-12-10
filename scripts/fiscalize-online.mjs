// Versão online do Fiscalize ON (Netlify Function), sem `npm run dev`.
//
// - Login e cadastro: do próprio Fiscalize ON (produto autônomo), iguais aos do `npm run dev`.
// - Dados: copiados do sistema integrado pela ação `fiscalize_exportar`, aos poucos (cada chamada
//   tem ~10 s), convertidos com o mesmo conversor do computador e guardados no Netlify Blobs.
//   Para isso a função entra no sistema integrado com um usuário de serviço (SI_EMAIL / SI_SENHA,
//   variáveis de ambiente do Netlify), não com o login de quem usa o Fiscalize ON.
// - Alterações das telas e arquivos de evidência: Netlify Blobs, com gravação condicional (ETag)
//   para duas instâncias da função não apagarem o trabalho uma da outra.
//
// `store` segue a interface do @netlify/blobs (get, getWithMetadata, set, setJSON, delete, list);
// `si` é o cliente de scripts/sistema-integrado-api.mjs. Os dois vêm de fora para dar para testar.

import { criarApi } from './api-simulada.mjs'
import { converterTabelas, TABELAS_BRUTAS } from './converter-sistema-integrado.mjs'
import { ErroSistemaIntegrado, POR_PAGINA } from './sistema-integrado-api.mjs'

const NOMES_DADOS = ['_resumo', 'pessoas', 'fiscais', 'locais', 'checklists', 'vistorias', 'respostas', 'evidencias', 'ocorrencias', 'laudos']
/** tempo de trabalho por chamada de sincronização (a função tem ~10 s no total) */
const FOLGA_MS = 6500
/** uma cópia parada há mais que isso (ninguém continuou) recomeça do zero */
const COPIA_ABANDONADA_MS = 15 * 60e3

export function criarApiOnline({ store, si, siEmail = '', siSenha = '', agora = () => Date.now() }) {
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

  // ---------- usuário de serviço no sistema integrado ----------
  let tokenSI = null
  let tokenSIExpira = 0
  async function obterTokenSI(renovar = false) {
    if (!renovar && tokenSI && agora() < tokenSIExpira - 60e3) return tokenSI
    if (!siEmail || !siSenha) throw new ErroSistemaIntegrado('Falta configurar no Netlify o usuário de serviço do sistema integrado (SI_EMAIL e SI_SENHA).')
    const r = await si.entrar(siEmail, siSenha)
    if (!r?.token) throw new ErroSistemaIntegrado('O sistema integrado não devolveu a sessão do usuário de serviço.')
    tokenSI = r.token
    const expira = Number(r.expiracao)
    tokenSIExpira = Number.isFinite(expira) && expira > 0 ? expira : agora() + 60 * 60e3
    return tokenSI
  }
  async function pagina(tabela, offset) {
    try {
      return await si.exportarPagina(await obterTokenSI(), tabela, offset, POR_PAGINA)
    } catch (e) {
      // sessão de lá venceu ou foi derrubada: entra de novo uma vez
      if (!(e instanceof ErroSistemaIntegrado && e.sessaoExpirada)) throw e
      return si.exportarPagina(await obterTokenSI(true), tabela, offset, POR_PAGINA)
    }
  }

  // ---------- sincronização em etapas ----------
  async function sincronizar({ u, erro }) {
    if (!u) return erro(401, 'sem_sessao', 'Entre para atualizar os dados.')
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
        const { linhas, fim } = await pagina(tabela, estado.offset)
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
