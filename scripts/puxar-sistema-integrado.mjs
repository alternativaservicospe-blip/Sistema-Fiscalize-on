// Puxa do Supabase do sistema integrado as tabelas do módulo de fiscal.
// SÓ LEITURA: faz apenas GET na API REST do Supabase. Nada é alterado lá.
//
// Uso:  npm run puxar
// Lê SI_SUPABASE_URL e SI_SUPABASE_KEY de .env.local (nunca vai para o Git).
// Grava em dados-sistema-integrado/bruto/ (também fora do Git) e depois
// roda a conversão para o formato do Fiscalize ON.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { converter } from './converter-sistema-integrado.mjs'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const PASTA_BRUTO = join(RAIZ, 'dados-sistema-integrado', 'bruto')
const POR_PAGINA = 1000

// Colunas escolhidas a dedo: nada de senha, dados fiscais/financeiros do cliente,
// HTML do laudo (pesado) ou token do link público.
const TABELAS = {
  USUARIOS: {
    select: 'id,nome,email,perfil,nivel_acesso,ativo,cargo,matricula,foto_url,ultima_lat,ultima_lng,ultimo_geolocalizacao',
    filtro: 'perfil=in.(Fiscal,Supervisor,Gerente)',
  },
  CLIENTES: {
    select:
      'id,status,tipo_cadastro,razao_social,nome_fantasia,logradouro,numero,complemento,bairro,municipio,uf,cep,lat,lng,raio_m,fiscal_id,fiscal_nome,supervisor_id,supervisor_nome,particularidades',
  },
  CHECKLIST_CLIENTE: { select: '*' },
  VISITAS: { select: '*' },
  VISTORIA_ITENS: { select: '*' },
  VISTORIA_PENDENCIAS: { select: '*' },
  RELATORIOS_FISCAL: {
    select:
      'id,visita_id,cliente_id,fiscal_nome,data_visita,duracao_min,nota_geral,total_itens,itens_ok,itens_nok,ia_resumo_cliente,ia_resumo_operacional,status,data_geracao,pendencias_total,data_envio,html_congelado_path,link_expira_em,link_aberto_em,link_aberturas',
  },
}

async function lerEnv() {
  let texto
  try {
    texto = await readFile(join(RAIZ, '.env.local'), 'utf8')
  } catch {
    sair('Arquivo .env.local não encontrado na raiz do projeto. Veja .env.exemplo.')
  }
  const env = {}
  for (const linha of texto.split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  if (!env.SI_SUPABASE_URL || !env.SI_SUPABASE_KEY) sair('Preencha SI_SUPABASE_URL e SI_SUPABASE_KEY em .env.local.')
  return { url: env.SI_SUPABASE_URL.replace(/\/+$/, ''), chave: env.SI_SUPABASE_KEY }
}

function sair(msg) {
  console.error('\n✖ ' + msg + '\n')
  process.exit(1)
}

async function puxarTabela({ url, chave }, tabela, { select, filtro }) {
  const linhas = []
  for (let offset = 0; ; offset += POR_PAGINA) {
    const qs = `select=${encodeURIComponent(select)}&order=id.asc&limit=${POR_PAGINA}&offset=${offset}${filtro ? '&' + filtro : ''}`
    const r = await fetch(`${url}/rest/v1/${tabela}?${qs}`, {
      // Chaves novas (sb_publishable_/sb_secret_) vão só no cabeçalho apikey;
      // as antigas (anon/service_role, formato JWT) também no Authorization.
      headers: chave.startsWith('sb_')
        ? { apikey: chave, Accept: 'application/json' }
        : { apikey: chave, Authorization: `Bearer ${chave}`, Accept: 'application/json' },
    })
    if (!r.ok) {
      const corpo = await r.text()
      throw new Error(`${tabela}: HTTP ${r.status} ${corpo.slice(0, 300)}`)
    }
    const pagina = await r.json()
    linhas.push(...pagina)
    process.stdout.write(`\r  ${tabela.padEnd(22)} ${String(linhas.length).padStart(6)} linhas`)
    if (pagina.length < POR_PAGINA) break
  }
  process.stdout.write('\n')
  return linhas
}

const cfg = await lerEnv()
await mkdir(PASTA_BRUTO, { recursive: true })
console.log(`\nPuxando de ${new URL(cfg.url).host} (somente leitura)\n`)

const vazias = []
for (const [tabela, opcoes] of Object.entries(TABELAS)) {
  try {
    const linhas = await puxarTabela(cfg, tabela, opcoes)
    if (linhas.length === 0) vazias.push(tabela)
    await writeFile(join(PASTA_BRUTO, `${tabela}.json`), JSON.stringify(linhas, null, 1))
  } catch (e) {
    sair(
      e.message +
        (/HTTP 401|HTTP 403|permission/i.test(e.message)
          ? '\nA chave não tem permissão de leitura. Veja a seção "Qual chave usar" em docs/PUXAR-DADOS.md.'
          : ''),
    )
  }
}

if (vazias.length) {
  console.warn(
    `\n⚠ Vieram vazias: ${vazias.join(', ')}.` +
      '\n  Se no Supabase essas tabelas têm dados, a chave usada está bloqueada pelo RLS. Veja docs/PUXAR-DADOS.md.',
  )
}

console.log('\nConvertendo para o formato do Fiscalize ON...')
const resumo = await converter(PASTA_BRUTO, join(RAIZ, 'dados-sistema-integrado', 'fiscalize'))
console.log(JSON.stringify(resumo, null, 2))
console.log('\n✔ Pronto. Arquivos em dados-sistema-integrado/fiscalize/\n')
