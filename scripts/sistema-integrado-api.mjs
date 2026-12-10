// Cliente da API do sistema integrado (Netlify Function de lá), usado pela versão online.
// Tudo passa por POST {SI_API_URL} com { acao, token, dados } e volta { sucesso, dados, mensagem }.
// O Fiscalize ON não conhece chave do Supabase: entra com o login da pessoa e usa o token dela.

export const SI_API_PADRAO = 'https://sistemaalternativa.netlify.app/.netlify/functions/api'
/** linhas por página na ação fiscalize_exportar (a resposta da function tem limite de ~6 MB) */
export const POR_PAGINA = 500

export class ErroSistemaIntegrado extends Error {
  constructor(mensagem, { sessaoExpirada = false } = {}) {
    super(mensagem)
    this.sessaoExpirada = sessaoExpirada
  }
}

export function clienteSistemaIntegrado(url = SI_API_PADRAO, { tempoMs = 9000 } = {}) {
  async function chamar(acao, token, dados) {
    let r
    try {
      r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ acao, token: token ?? '', dados: dados ?? {} }),
        signal: AbortSignal.timeout(tempoMs),
      })
    } catch (e) {
      throw new ErroSistemaIntegrado(`O sistema integrado não respondeu (${e?.name === 'TimeoutError' ? 'demorou demais' : e?.message ?? e}).`)
    }
    let corpo = null
    try {
      corpo = await r.json()
    } catch {
      throw new ErroSistemaIntegrado(`Resposta inesperada do sistema integrado (HTTP ${r.status}).`)
    }
    if (!corpo?.sucesso) {
      const mensagem = String(corpo?.mensagem ?? `HTTP ${r.status}`)
      throw new ErroSistemaIntegrado(mensagem, { sessaoExpirada: /sess[aã]o expirada|fa[cç]a login/i.test(mensagem) })
    }
    return corpo.dados
  }

  return {
    /** Login clássico (sem o campo "sistema", que leva para a central de sistemas). */
    async entrar(email, senha) {
      return chamar('login', '', { email, senha })
    },
    /** Uma página de uma tabela: { linhas, fim }. */
    async exportarPagina(token, tabela, offset, limite = POR_PAGINA) {
      let d
      try {
        d = await chamar('fiscalize_exportar', token, { tabela, offset, limite })
      } catch (e) {
        // falha momentânea do banco de lá ("Não consegui ler X agora. Tente de novo."): uma nova tentativa
        if (!/tente de novo/i.test(e?.message ?? '')) throw e
        d = await chamar('fiscalize_exportar', token, { tabela, offset, limite })
      }
      const linhas = Array.isArray(d?.linhas) ? d.linhas : []
      return { linhas, fim: d?.fim ?? linhas.length < limite }
    },
  }
}

/**
 * Papel no Fiscalize ON a partir do perfil e do nível do sistema integrado.
 * null = o perfil não usa o Fiscalize ON.
 */
export function papelDoSistemaIntegrado({ perfil, nivel } = {}) {
  const p = String(perfil ?? '').trim().toLowerCase()
  const n = String(nivel ?? '').trim().toLowerCase()
  if (p === 'fiscal') return 'fiscal'
  if (p === 'supervisor') return 'supervisor'
  if (p === 'gerente') return 'gerente'
  if (['adm', 'admin', 'administrador', 'diretor', 'diretoria', 'master'].includes(p) || ['admin', 'administrador', 'master'].includes(n)) return 'central'
  return null
}
