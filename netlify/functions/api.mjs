// /api/v1 online: o mesmo contrato do `npm run dev`, ligado ao sistema integrado.
// Configuração no Netlify (Project configuration → Environment variables):
//   SI_EMAIL, SI_SENHA  usuário de serviço do sistema integrado que busca os dados
//                       (perfil ADM, GERENTE ou SUPERVISOR: os que podem usar fiscalize_exportar)
//   SI_API_URL          opcional: endereço da API de lá (padrão: sistemaalternativa.netlify.app)
import { getStore } from '@netlify/blobs'
import { criarApiOnline } from '../../scripts/fiscalize-online.mjs'
import { clienteSistemaIntegrado, SI_API_PADRAO } from '../../scripts/sistema-integrado-api.mjs'

let api = null

export default async (req) => {
  api ??= criarApiOnline({
    store: getStore({ name: 'fiscalize', consistency: 'strong' }),
    si: clienteSistemaIntegrado(process.env.SI_API_URL || SI_API_PADRAO),
    siEmail: process.env.SI_EMAIL ?? '',
    siSenha: process.env.SI_SENHA ?? '',
  })
  const url = new URL(req.url)
  const caminho = url.pathname.replace(/^\/api\/v1/, '') + url.search
  let corpo = null
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    try {
      corpo = await req.json()
    } catch {
      corpo = null
    }
  }
  const r = await api.atender({ metodo: req.method, url: caminho || '/', headers: Object.fromEntries(req.headers), corpo })
  if (r.arquivo) {
    return new Response(r.arquivo, { status: 200, headers: { 'Content-Type': r.tipo, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } })
  }
  return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
}

export const config = { path: '/api/v1/*' }
