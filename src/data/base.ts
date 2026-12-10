// Fonte dos dados das telas.
//
// Antes de o app abrir, `carregarBase()` pergunta à API (/api/v1). Se ela responder
// com os dados do sistema integrado, estas variáveis passam a apontar para eles;
// se não, continuam com a demonstração (demo.ts).
//
// As exportações são `let` de propósito: em módulos ES, quem importa enxerga o valor
// atual. Como o app só é importado depois do carregamento, todas as telas, a maquete
// e o mapa já nascem com os dados certos.

import * as demo from './demo'
import type { ProgressoCampo } from './types'
import type { CriteriosModelo, OrdemServico, Prioridade, TipoCampo } from './types'
import type { DetalheVistoria, EstadoMes, Evento, Fiscal, Gravidade, ItemChecklist, Local, Ocorrencia, RespostaCampo, ResultadoItem, SituacaoVistoria, StatusFiscal, StatusOcorrencia, Vistoria } from './types'

const API = '/api/v1'

// ---------- sessão: o servidor dá um token no login; ele vai em toda chamada ----------

const CHAVE_TOKEN = 'fiscalize:token'
const lerToken = () => {
  try {
    return localStorage.getItem(CHAVE_TOKEN)
  } catch {
    return null
  }
}
export const sessao = {
  ativa: () => !!lerToken(),
  guardar(token: string | undefined) {
    try {
      if (token) localStorage.setItem(CHAVE_TOKEN, token)
    } catch {
      /* sem armazenamento: a sessão vale até recarregar */
    }
  },
  limpar() {
    const tk = lerToken()
    try {
      localStorage.removeItem(CHAVE_TOKEN)
    } catch {
      /* nada */
    }
    if (tk) fetch(API + '/auth/sair', { method: 'POST', headers: { Authorization: `Bearer ${tk}` } }).catch(() => {})
  },
}
/** Cabeçalhos de toda chamada; com 401 o app volta para a entrada (evento ouvido pelo store). */
const cabecalhos = (json = true): Record<string, string> => {
  const tk = lerToken()
  return { ...(json ? { 'Content-Type': 'application/json' } : {}), ...(tk ? { Authorization: `Bearer ${tk}` } : {}) }
}
/** Arquivo servido pela API (evidência): a imagem não manda cabeçalho, então o token vai no endereço. */
export const comToken = (url: string) => {
  const tk = lerToken()
  return url.startsWith(API) && tk ? `${url}${url.includes('?') ? '&' : '?'}t=${tk}` : url
}
function conferirSessao(r: Response) {
  if (r.status === 401 && lerToken()) window.dispatchEvent(new Event('fiscalize:sessao-expirada'))
}
const FUSO = 'America/Sao_Paulo'

export type Origem = 'demo' | 'sistema-integrado'
export let ORIGEM: Origem = 'demo'
/** Por que o app ficou na demonstração (null quando os dados vieram da API). */
export let MOTIVO_DEMO: string | null = null
/**
 * A API (scripts/api-simulada.mjs) só existe no `npm run dev`. No site publicado (Netlify,
 * build estático) não há API: o app é a demonstração e não fica tentando se conectar.
 */
export const API_LOCAL = import.meta.env.DEV
/** Versão online (Netlify Function): login pelo sistema integrado, dados só depois de entrar. */
export let ONLINE = false
/** Os dados do sistema integrado já foram carregados nesta página? (online, só depois do login) */
export let DADOS_CARREGADOS = false
/** Depois do login, a página recarrega para montar o app com os dados. */
export const precisaRecarregar = () => ONLINE && !DADOS_CARREGADOS
/** Online: a última tentativa de atualizar a cópia do sistema integrado falhou (motivo). */
export let AVISO_COPIA: string | null = null
/** Já existe empresa cadastrada? (online, sabido antes do login, pelo /status) */
export let EMPRESA_EXISTE = false
/** Online, a cópia do sistema integrado é refeita quando está mais velha que isso. */
const COPIA_VELHA_MS = 30 * 60e3
export let SINCRONIZADO_EM: string | null = null
/** IPs deste computador na rede e se o servidor aceita conexões dela (npm run dev:rede). */
export let ENDERECOS_REDE: string[] = []
export let NA_REDE = false

export let HOJE = demo.HOJE
export let AGORA_H = demo.AGORA_H
export const MESES = demo.MESES
export let USUARIA = demo.USUARIA

/** Pessoas que podem entrar no Fiscalize ON (perfil sem senha, por enquanto). */
export type Papel = 'fiscal' | 'supervisor' | 'gerente' | 'central'
export interface Pessoa {
  id: string
  nome: string
  papel: Papel
}
export const CENTRAL: Pessoa = { id: 'central', nome: 'Administrador', papel: 'central' }
export let pessoas: Pessoa[] = [
  { id: 'SUP-DEMO', nome: demo.USUARIA.nome, papel: 'supervisor' },
  ...demo.fiscais.map((f) => ({ id: f.id, nome: f.nome, papel: 'fiscal' as const })),
]
export const pessoaPorId = (id: string | null) => (id === CENTRAL.id ? CENTRAL : (pessoas.find((p) => p.id === id) ?? null))

/** Segmentos = tipos de estabelecimento. */
/** O Fiscalize ON serve a qualquer operação que precise de vistoria, não só a condomínios. */
export const SEGMENTOS = ['Indústria', 'Empresarial', 'Comércio', 'Supermercado', 'Lanchonete e restaurante', 'Hotel e resort', 'Condomínio', 'Escola', 'Clínica', 'Outro']

export let locais: Local[] = demo.locais
export let fiscais: Fiscal[] = demo.fiscais
export let vistoriasIniciais: Vistoria[] = demo.vistoriasIniciais
export let eventosIniciais: Evento[] = demo.eventosIniciais
export let ocorrencias: Ocorrencia[] = demo.ocorrencias
export let checklist: ItemChecklist[] = demo.checklist
export let fotosEvidencia = demo.fotosEvidencia

export let semanas = demo.semanas
export let vistoriasPorSemana = demo.vistoriasPorSemana
/** Segunda série dos relatórios: pontualidade na demonstração; % sem pendência com dados reais. */
export let serie2PorSemana: number[] = demo.pontualidadePorSemana
export let SERIE2 = { titulo: 'Pontualidade do check-in', unidade: 'no horário', descricao: 'Check-ins feitos até o horário previsto.' }
export let naoConformidadesPorGrupo = demo.naoConformidadesPorGrupo

export const iniciais = demo.iniciais
export const primeiroNome = demo.primeiroNome

let pessoasPorId = new Map<string, Fiscal>(demo.fiscais.map((f) => [f.id, f]))
let locaisPorId = new Map<string, Local>(demo.locais.map((l) => [l.id, l]))
let checklistsPorId = new Map<string, ItemChecklist[]>()
/** Orientações e critérios de cada modelo (o fiscal vê as orientações antes de começar). */
let regrasPorId = new Map<string, { orientacoes: string | null; criterios: CriteriosModelo | null; versao: number | null }>()
export const regrasDoLocal = (localId: string) =>
  regrasPorId.get(localPorId(localId).modeloChecklistId ?? '') ?? regrasPorId.get('CHK-PADRAO') ?? { orientacoes: null, criterios: null, versao: null }
/** Modelos de checklist que um local pode usar (cadastro de estabelecimento). */
export let modelosChecklist: { id: string; nome: string; itens: number }[] = []

export const localPorId = (id: string): Local =>
  locaisPorId.get(id) ?? { id, nome: `Local ${id.slice(0, 8)}`, endereco: '', bairro: '', raioM: 50, celula: null, meses: Array(12).fill('futura') }
export const existeLocal = (id: string) => locaisPorId.has(id)
export const fiscalPorId = (id: string): Fiscal =>
  pessoasPorId.get(id) ?? { id, nome: 'Fiscal não identificado', status: 'offline', jornadaMin: 480, usadoMin: 0, de: [0, 0], para: [0, 0] }

/** Itens do checklist que o fiscal responde neste local. */
export const checklistDoLocal = (localId: string): ItemChecklist[] =>
  checklistsPorId.get(localPorId(localId).modeloChecklistId ?? '') ?? checklistsPorId.get('CHK-PADRAO') ?? checklist

/** Relógio: na demonstração anda junto com as ações; com a API, é a hora real de Brasília. */
export let horaAgora = demo.horaDemo
export let avancarRelogio = demo.avancarDemo

// ---------- carregamento ----------

async function obter<T>(caminho: string): Promise<T> {
  const r = await fetch(API + caminho, { headers: cabecalhos(false) })
  conferirSessao(r)
  if (!r.ok) throw Object.assign(new Error(`${caminho}: HTTP ${r.status}`), { status: r.status })
  // num site estático, a rota cai no index.html: HTML no lugar de JSON é "sem API"
  if (!(r.headers.get('content-type') ?? '').includes('json')) throw new Error(`${caminho}: a resposta não é da API`)
  return r.json() as Promise<T>
}

export async function carregarBase(): Promise<void> {
  let status: Api.Status
  try {
    status = await obter<Api.Status>('/status')
  } catch {
    // sem API (ex.: build estático ou servidor desligado): fica a demonstração
    MOTIVO_DEMO = API_LOCAL
      ? 'O servidor da API não respondeu. Confira se o npm run dev está rodando neste computador.'
      : 'Esta é a versão online, só com dados de demonstração. A API do sistema integrado ainda não está publicada: por enquanto ela só roda no computador, com npm run dev.'
    return
  }
  if (status.exigeLogin) {
    ONLINE = true
    EMPRESA_EXISTE = !!status.empresaCadastrada
    ORIGEM = 'sistema-integrado'
    HOJE = { iso: status.hoje, rotulo: rotuloDia(status.hoje), mesAtual: Number(status.hoje.slice(5, 7)) - 1 }
    // sem sessão: o app abre na entrada (login e cadastro do Fiscalize ON) e carrega os dados depois
    if (!sessao.ativa()) return
    const velha = !status.sincronizadoEm || Date.now() - new Date(status.sincronizadoEm).getTime() > COPIA_VELHA_MS
    if (status.semDados || velha) {
      const falha = await sincronizarComAndamento(!status.semDados)
      if (falha === 'sem_sessao') return void sessao.limpar()
      // sem a cópia nova, o app abre com o que houver (ou vazio): o cadastro não depende dela
      if (falha) AVISO_COPIA = `Não foi possível atualizar os dados do sistema integrado: ${falha}`
      else status = await obter<Api.Status>('/status')
    }
  }
  if (status.origem !== 'sistema-integrado') {
    MOTIVO_DEMO = 'A API está ligada, mas ainda não tem os dados do sistema integrado. Rode npm run puxar e depois npm run converter.'
    return
  }

  try {
    const hoje = status.hoje
    const [ls, ps, vs, es, os, cks, padrao, rel] = await Promise.all([
      obter<Api.Local[]>(`/locais?incluir=historico&ano=${hoje.slice(0, 4)}`),
      obter<Api.Fiscal[]>('/fiscais'),
      obter<Api.Vistoria[]>(`/vistorias?data=${hoje}`),
      obter<Api.Evento[]>(`/eventos?data=${hoje}`),
      obter<Api.Ocorrencia[]>('/ocorrencias'),
      obter<Api.Checklist[]>('/checklists?completo=1'),
      obter<Api.Checklist | null>('/checklists/padrao'),
      obter<Api.Semanal>('/relatorios/semanal?semanas=8'),
    ])

    ORIGEM = 'sistema-integrado'
    SINCRONIZADO_EM = status.sincronizadoEm
    ENDERECOS_REDE = status.enderecosRede ?? []
    NA_REDE = status.naRede ?? false
    const mes = Number(hoje.slice(5, 7)) - 1
    HOJE = { iso: hoje, rotulo: rotuloDia(hoje), mesAtual: mes }
    AGORA_H = Number(status.agora.slice(11, 13)) + Number(status.agora.slice(14, 16)) / 60
    USUARIA = { nome: 'Central de fiscalização', papel: 'Supervisão' }
    horaAgora = () => hora(new Date().toISOString())
    avancarRelogio = () => {}

    // Checklists
    for (const c of [...cks, ...(padrao ? [padrao] : [])]) {
      checklistsPorId.set(c.id, itensDoModelo(c))
      regrasPorId.set(c.id, { orientacoes: c.orientacoes ?? null, criterios: c.criterios ?? null, versao: c.versao ?? null })
    }
    modelosChecklist = [...(padrao ? [padrao] : []), ...cks]
      .map((c) => ({ id: c.id, nome: c.nome ?? c.id, itens: checklistsPorId.get(c.id)?.length ?? 0 }))
      .sort((a, b) => (a.id === 'CHK-PADRAO' ? -1 : b.id === 'CHK-PADRAO' ? 1 : a.nome.localeCompare(b.nome, 'pt-BR')))
    checklist = checklistsPorId.get('CHK-PADRAO') ?? demo.checklist

    // Vistorias de hoje
    vistoriasIniciais = vs.map(daApi.vistoria).sort((a, b) => a.previsto.localeCompare(b.previsto))

    // Locais: no mapa de hoje entram só os que têm vistoria hoje
    const hojeIds = new Set(vistoriasIniciais.map((v) => v.localId))
    const celulas = projetar(ls.filter((l) => hojeIds.has(l.id)))
    locais = ls
      .map((l) => daApi.local(l, celulas.get(l.id) ?? null))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    locaisPorId = new Map(locais.map((l) => [l.id, l]))

    // Pessoas: todas servem para achar nomes; na equipe aparecem só as do cadastro
    const ppl = await obter<{ id: string; nome: string | null; papel: string | null; ativo?: boolean }[]>('/pessoas')
    pessoas = ppl
      .filter((p) => p.papel === 'fiscal' || p.papel === 'supervisor' || p.papel === 'gerente' || p.papel === 'central')
      .map((p) => ({ id: p.id, nome: (p.nome ?? 'Sem nome').trim(), papel: p.papel as Papel }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    const todas = ps.map((p) => daApi.fiscal(p, vistoriasIniciais))
    pessoasPorId = new Map(todas.map((f) => [f.id, f]))
    fiscais = todas
      .filter((f) => !f.foraDoCadastro)
      .sort((a, b) => contarHoje(b.id) - contarHoje(a.id) || a.nome.localeCompare(b.nome, 'pt-BR'))

    // empresa cadastrada pelo responsável (se já houver)
    await empresa.obter().catch(() => null)

    eventosIniciais = es.map(daApi.evento)
    ocorrencias = os.map(daApi.ocorrencia)
    fotosEvidencia = []

    semanas = rel.semanas.map((s) => rotuloCurto(s))
    vistoriasPorSemana = rel.vistoriasPorSemana
    serie2PorSemana = rel.semPendenciaPorSemana.map((x) => x ?? 0)
    SERIE2 = { titulo: 'Vistorias sem pendência', unidade: 'sem pendência', descricao: 'Vistorias concluídas sem nenhum item não conforme.' }
    naoConformidadesPorGrupo = rel.naoConformidadesPorGrupo.slice(0, 6)
    DADOS_CARREGADOS = true
  } catch (e) {
    // online, sessão vencida: volta para a entrada (o login carrega tudo de novo)
    if (ONLINE && (e as { status?: number }).status === 401) {
      sessao.limpar()
      ORIGEM = 'sistema-integrado'
      return
    }
    console.error('Falha ao carregar a API; usando a demonstração.', e)
    ORIGEM = 'demo'
    MOTIVO_DEMO = `A API respondeu, mas os dados não carregaram (${e instanceof Error ? e.message : String(e)}).`
  }
}

/**
 * Na demonstração, continua perguntando à API. Quando ela passa a responder com os dados
 * do sistema integrado (servidor ligado depois, queda rápida, dados puxados), recarrega a
 * página: o app é montado com os dados certos sem a pessoa precisar perceber nada.
 */
/**
 * Online: copia os dados do sistema integrado em etapas (cada chamada da função tem ~10 s),
 * mostrando o andamento antes de o app abrir. Devolve null se deu certo, 'sem_sessao' se o
 * login venceu, ou a mensagem do erro. Com uma cópia antiga já guardada, um erro não impede o app.
 */
async function sincronizarComAndamento(temCopia: boolean): Promise<string | null> {
  const raiz = document.getElementById('root')
  const mostrar = (txt: string) => {
    if (raiz) raiz.innerHTML = `<div class="sheet empty" role="status" style="margin:15vh auto;max-width:460px"><strong>Buscando os dados do sistema integrado</strong>${txt}</div>`
  }
  mostrar(temCopia ? 'Atualizando a cópia…' : 'Primeira cópia: pode levar um minuto.')
  for (let i = 0; i < 80; i++) {
    const r = await fetch(API + '/sincronizar', { method: 'POST', headers: cabecalhos(), body: '{}' })
    const j = (await r.json().catch(() => null)) as { pronto?: boolean; percentual?: number; ocupado?: boolean; mensagem?: string } | null
    if (r.status === 401) return 'sem_sessao'
    if (!r.ok) return j?.mensagem ?? `HTTP ${r.status}`
    if (j?.pronto) return null
    mostrar(`${j?.ocupado ? 'Outra pessoa está atualizando agora. ' : ''}${j?.percentual ?? 0}%`)
    if (j?.ocupado) await new Promise((ok) => setTimeout(ok, 3000))
  }
  return 'a cópia demorou demais.'
}

export function vigiarApi(intervaloMs = 5000) {
  if (ORIGEM !== 'demo' || !API_LOCAL) return
  let parado = false
  const tentar = async () => {
    if (parado) return
    if (document.visibilityState === 'visible') {
      try {
        const r = await fetch(API + '/status', { cache: 'no-store' })
        const json = r.ok && (r.headers.get('content-type') ?? '').includes('json')
        const s = json ? ((await r.json()) as { origem?: string }) : null
        if (s?.origem === 'sistema-integrado') {
          parado = true
          window.location.reload()
          return
        }
      } catch {
        // continua tentando
      }
    }
    setTimeout(tentar, intervaloMs)
  }
  setTimeout(tentar, intervaloMs)
}

const contarHoje = (fiscalId: string) => vistoriasIniciais.filter((v) => v.fiscalId === fiscalId).length

// ---------- checklists montados pelo supervisor ----------

export type TipoBloco = 'nota_0_10' | 'conforme' | 'campos' | 'nao_conformidade' | 'fotos' | 'obs_gerais'
export interface ItemEditavel {
  id?: string
  label: string
  campo?: TipoCampo
  obrigatorio?: boolean
  opcoes?: string[]
  ajuda?: string
  exigeFotoNC?: boolean
  gravidadeNC?: Gravidade
}
export interface BlocoEditavel {
  id?: string
  titulo: string
  tipo: TipoBloco
  itens: ItemEditavel[]
}
export interface ModeloChecklist {
  id: string
  nome: string
  segmento: string | null
  autorId: string | null
  versao: number
  importado: boolean
  totalItens: number
  atualizadoEm: string | null
  enviadoEm: string | null
  blocos: BlocoEditavel[]
  descricao?: string | null
  categoria?: string | null
  orientacoes?: string | null
  criterios?: CriteriosModelo | null
}
export interface Equipe {
  supervisorId: string
  fiscais: string[]
  segmentos: string[]
  ajustada: boolean
}
export interface Envio {
  id: string
  checklistId: string
  checklistNome: string
  versao: number
  supervisorId: string
  segmento: string
  locais: string[]
  fiscais: string[]
  enviadoEm: string
}

async function gravarJson<T>(metodo: 'POST' | 'PUT' | 'DELETE', caminho: string, corpo: unknown): Promise<T> {
  const r = await fetch(API + caminho, { method: metodo, headers: cabecalhos(), body: JSON.stringify(corpo) })
  conferirSessao(r)
  const j = await r.json()
  if (!r.ok) throw new Error(j?.mensagem ?? `HTTP ${r.status}`)
  return j as T
}

export const supervisao = {
  disponivel: () => ORIGEM === 'sistema-integrado',
  checklists: () => obter<ModeloChecklist[]>('/checklists?completo=1'),
  padrao: () => obter<ModeloChecklist | null>('/checklists/padrao'),
  equipes: () => obter<Record<string, Equipe>>('/equipes'),
  envios: () => obter<Envio[]>('/envios'),
  alcance: (id: string, supervisorId: string) =>
    obter<{ locais: { id: string; nome: string }[]; fiscais: string[] }>(`/checklists/${encodeURIComponent(id)}/alcance?supervisorId=${encodeURIComponent(supervisorId)}`),
  salvarEquipe: (supervisorId: string, e: { fiscais: string[]; segmentos: string[] }) =>
    gravarJson<Equipe>('PUT', `/equipes/${encodeURIComponent(supervisorId)}`, e),
  salvarChecklist: async (id: string | null, c: { nome: string; segmento: string; autorId: string; blocos: BlocoEditavel[]; descricao?: string; categoria?: string; orientacoes?: string; criterios?: CriteriosModelo }) => {
    const m = await gravarJson<ModeloChecklist>(id ? 'PUT' : 'POST', id ? `/checklists/${encodeURIComponent(id)}` : '/checklists', c)
    checklistsPorId.set(m.id, itensDoModelo(m as unknown as { blocos: Api.Bloco[] }))
    regrasPorId.set(m.id, { orientacoes: m.orientacoes ?? null, criterios: m.criterios ?? null, versao: m.versao })
    return m
  },
  enviar: async (id: string, supervisorId: string) => {
    const e = await gravarJson<Envio>('POST', `/checklists/${encodeURIComponent(id)}/enviar`, { supervisorId })
    // os locais alcançados passam a usar o checklist (QR Code e modo campo)
    for (const lid of e.locais) {
      const l = locaisPorId.get(lid)
      if (l) l.modeloChecklistId = id
    }
    return e
  },
}


// ---------- empresa e contas: o responsável cadastra a empresa e os fiscais (ainda sem banco) ----------

export interface Empresa {
  id: string
  nome: string
  /** empresa: o gestor cadastra gerentes e fiscais. autonomo: a pessoa é a empresa (CPF ou CNPJ dela). */
  tipo?: 'empresa' | 'autonomo'
  /** CNPJ da empresa, ou CPF/CNPJ do autônomo */
  cnpj: string | null
  segmentos: string[]
  responsavelId: string
  concluida: boolean
}
export interface Conta {
  pessoaId: string
  nome: string
  email: string
  papel: Papel
  primeiroAcesso: boolean
  criadaEm: string
  empresaId?: string
  /** o autônomo que também vai a campo como fiscal */
  fiscaliza?: boolean
}

/** Empresa cadastrada neste ambiente; null = ninguém fez o cadastro ainda. */
export let EMPRESA: Empresa | null = null
/** Quem monta e envia checklist: supervisor, gestor e o responsável pela empresa cadastrada. */
export const montaChecklist = (p: Pessoa | null) => !!p && (p.papel === 'supervisor' || p.papel === 'gerente' || (p.papel === 'central' && p.id === EMPRESA?.responsavelId))

/** É o dono da empresa cadastrada (gestor ou autônomo). */
export const ehResponsavel = (p: Pessoa | null) => !!p && !!EMPRESA && p.id === EMPRESA.responsavelId

/**
 * Nome do papel na tela. Gestor: o dono da empresa. Gerente: cadastrado pelo gestor (ou o "gerente" do sistema integrado).
 * Autônomo: ele mesmo é a empresa.
 */
export function rotuloPapel(p: Pessoa | null): string {
  if (!p) return ''
  if (ehResponsavel(p)) return EMPRESA?.tipo === 'autonomo' ? 'Autônomo' : 'Gestor'
  return { central: 'Administrador', gerente: 'Gerente', supervisor: 'Supervisor', fiscal: 'Fiscal' }[p.papel]
}

/** Quem pode trocar entre a gestão e o modo campo como fiscal: o autônomo que também fiscaliza. */
export const vaiACampo = (id: string | null | undefined) => !!id && ehResponsavel(pessoaPorId(id)) && fiscais.some((f) => f.id === id)

/** O responsável ainda não terminou o cadastro: a gestão começa por ele, antes do "Ao vivo". */
export const cadastroPendente = () => ORIGEM === 'sistema-integrado' && !EMPRESA?.concluida

/** Põe a pessoa recém-cadastrada nas listas em memória (as telas leem `pessoas` e `fiscais`). */
function incluirPessoa(p: { id: string; nome: string; papel: string }, fiscal?: Api.Fiscal) {
  const papel = p.papel as Papel
  pessoas = [...pessoas.filter((x) => x.id !== p.id), { id: p.id, nome: p.nome, papel }].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  if (fiscal) {
    const f = daApi.fiscal(fiscal, vistoriasIniciais)
    pessoasPorId.set(f.id, f)
    fiscais = [...fiscais.filter((x) => x.id !== f.id), f]
  }
}
function incluirFiscal(fiscal: Api.Fiscal) {
  const f = daApi.fiscal(fiscal, vistoriasIniciais)
  pessoasPorId.set(f.id, f)
  fiscais = [...fiscais.filter((x) => x.id !== f.id), f]
}
async function recarregarFiscal(id: string) {
  const f = (await obter<Api.Fiscal[]>('/fiscais')).find((x) => x.id === id)
  if (f) incluirFiscal(f)
}
function tirarPessoa(id: string) {
  pessoas = pessoas.filter((x) => x.id !== id)
  fiscais = fiscais.filter((x) => x.id !== id)
}

export const empresa = {
  obter: async () => {
    const r = await obter<{ empresa: Empresa | null; contas: Conta[] }>('/empresa')
    EMPRESA = r.empresa
    return r
  },
  /** Primeiro passo do responsável: a conta dele e o nome da empresa. */
  criarConta: async (c: { nome: string; email: string; senha: string; empresa: string; tipo: 'empresa' | 'autonomo'; documento?: string; fiscaliza?: boolean }) => {
    const r = await gravarJson<{ empresa: Empresa; conta: Conta; pessoa: { id: string; nome: string; papel: string }; token: string }>('POST', '/empresa/conta', c)
    sessao.guardar(r.token)
    EMPRESA = r.empresa
    incluirPessoa(r.pessoa)
    if (r.conta.fiscaliza) await empresa.obter().then(() => recarregarFiscal(r.conta.pessoaId))
    return r.conta
  },
  salvar: async (e: Partial<Pick<Empresa, 'nome' | 'cnpj' | 'segmentos' | 'concluida' | 'tipo'>> & { fiscaliza?: boolean }) => {
    const r = await gravarJson<{ empresa: Empresa; contas: Conta[]; fiscalResponsavel: Api.Fiscal | null }>('PUT', '/empresa', e)
    EMPRESA = r.empresa
    // o autônomo que vai a campo entra (ou sai) da lista de fiscais, sem perder o papel de gestão
    if (r.fiscalResponsavel) incluirFiscal(r.fiscalResponsavel)
    else fiscais = fiscais.filter((f) => f.id !== r.empresa.responsavelId)
    return r
  },
  /** Cadastra um fiscal ou, na empresa, um gerente. */
  cadastrarFiscal: async (f: { nome: string; email: string; senha: string; papel?: 'fiscal' | 'gerente' }) => {
    const r = await gravarJson<{ conta: Conta; fiscal: Api.Fiscal | null; pessoa: { id: string; nome: string; papel: string } }>('POST', '/empresa/fiscais', f)
    incluirPessoa(r.pessoa, r.fiscal ?? undefined)
    return r.conta
  },
  removerFiscal: async (id: string) => {
    await gravarJson<{ ok: true }>('DELETE', `/empresa/fiscais/${encodeURIComponent(id)}`, {})
    tirarPessoa(id)
  },
}

export const auth = {
  entrar: async (email: string, senha: string) => {
    const c = await gravarJson<Conta & { token?: string }>('POST', '/auth/entrar', { email, senha })
    sessao.guardar(c.token)
    return c
  },
  /** Primeiro acesso do fiscal: troca a senha provisória pela dele (e já abre a sessão). */
  trocarSenha: async (email: string, senhaAtual: string, novaSenha: string) => {
    const c = await gravarJson<Conta & { token?: string }>('POST', '/auth/senha', { email, senhaAtual, novaSenha })
    sessao.guardar(c.token)
    return c
  },
  /** Usuário de teste copiado do sistema integrado: sem senha, só neste ambiente local. */
  teste: async (pessoaId: string) => {
    if (ORIGEM !== 'sistema-integrado') return
    const r = await gravarJson<{ token: string }>('POST', '/auth/teste', { pessoaId })
    sessao.guardar(r.token)
  },
}

/** Ocorrências: o ciclo de vida é conferido no servidor (transições, justificativas, resolução). */
export const ocorrenciasApi = {
  /** relê a lista e atualiza a cópia em memória (menu, pendências do fiscal) */
  listar: async () => {
    ocorrencias = (await obter<Api.Ocorrencia[]>('/ocorrencias')).map(daApi.ocorrencia)
    return ocorrencias
  },
  detalhe: async (id: string) => {
    const o = await obter<Api.Ocorrencia>(`/ocorrencias/${encodeURIComponent(id)}`)
    return { ...daApi.ocorrencia(o), transicoes: o.transicoes ?? [], doLocal: (o.doLocal ?? []).map(daApi.ocorrencia) }
  },
  registrar: (o: { localId: string; titulo: string; categoria?: string; gravidade: Gravidade; descricao?: string; prazo?: string; vistoriaId?: string }) =>
    gravarJson<Api.Ocorrencia>('POST', '/ocorrencias', o),
  mudarStatus: (id: string, m: { para: StatusOcorrencia; motivo?: string; resolucao?: string; providencias?: string; prazo?: string }) =>
    gravarJson<Api.Ocorrencia>('POST', `/ocorrencias/${encodeURIComponent(id)}/status`, m),
  comentar: (id: string, texto: string) => gravarJson<Api.Ocorrencia>('POST', `/ocorrencias/${encodeURIComponent(id)}/comentarios`, { texto }),
}

/** Evidência anexada no Fiscalize ON: o arquivo fica guardado pelo hash, nada é sobrescrito. */
export interface Evidencia {
  id: string
  vistoriaId: string
  itemId: string | null
  tipo: string
  nomeOriginal: string
  tamanho: number
  hash: string
  autorNome: string | null
  enviadaEm: string
  capturadaEm: string | null
  legenda: string | null
  url: string
}

/** Foto grande demais para o celular mandar: reduz para no máximo 1600 px, em JPEG. */
async function reduzirFoto(f: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return f
  const img = await createImageBitmap(f)
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height))
  if (escala === 1 && f.size < 1.5e6) return f
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * escala)
  c.height = Math.round(img.height * escala)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok) => c.toBlob((b) => ok(b ?? f), 'image/jpeg', 0.82))
}
const base64 = (b: Blob) =>
  new Promise<string>((ok, falha) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1] ?? '')
    r.onerror = () => falha(r.error)
    r.readAsDataURL(b)
  })

export const evidenciasApi = {
  listar: async (vistoriaId: string) =>
    (await obter<Evidencia[]>(`/vistorias/${encodeURIComponent(vistoriaId)}/evidencias`)).map((e) => ({ ...e, url: comToken(e.url) })),
  enviar: async (vistoriaId: string, arquivo: File, extra: { itemId?: string; legenda?: string } = {}) => {
    const blob = await reduzirFoto(arquivo)
    const e = await gravarJson<Evidencia>('POST', `/vistorias/${encodeURIComponent(vistoriaId)}/evidencias`, {
      nome: arquivo.name,
      tipo: blob.type || arquivo.type,
      dados: await base64(blob),
      capturadaEm: arquivo.lastModified ? new Date(arquivo.lastModified).toISOString() : null,
      ...extra,
    })
    return { ...e, url: comToken(e.url) }
  },
  /** retira da vistoria sem apagar: o servidor guarda quem, quando e por quê */
  retirar: (id: string, motivo?: string) => gravarJson<Evidencia>('POST', `/evidencias/${encodeURIComponent(id)}/retirar`, { motivo }),
}

/** Ordens de serviço: número, prioridade, prazo e as vistorias que geraram. */
export const ordensApi = {
  listar: () => obter<OrdemServico[]>('/ordens'),
  abrir: (o: { localId: string; tipoServico: string; prioridade: Prioridade; prazo: string; solicitante?: string; descricao?: string; fiscalId?: string }) =>
    gravarJson<OrdemServico>('POST', '/ordens', o),
  /** gera uma vistoria da ordem (herda prioridade e prazo) */
  gerarVistoria: async (id: string, v: { fiscalId: string; previstoEm: string }) =>
    daApi.vistoria(await gravarJson<Api.Vistoria>('POST', `/ordens/${encodeURIComponent(id)}/vistorias`, v)),
  cancelar: (id: string, motivo: string) => gravarJson<OrdemServico>('POST', `/ordens/${encodeURIComponent(id)}/cancelar`, { motivo }),
}

// ---------- ambiente do autônomo ----------

/** É o autônomo dono da conta (só ele vê "Meu negócio"). */
export const ehAutonomo = (p: Pessoa | null) => ehResponsavel(p) && EMPRESA?.tipo === 'autonomo'
/** centavos → "R$ 1.234,56" */
export const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export interface Cliente {
  id: string
  nome: string
  documento: string | null
  telefone: string | null
  email: string | null
  endereco: string | null
  observacoes: string | null
  ativo: boolean
  criadoEm: string
  locais: { id: string; nome: string }[]
}
export interface Servico {
  id: string
  nome: string
  descricao: string | null
  /** em centavos */
  preco: number
  duracaoMin: number
  ativo: boolean
}
export interface Lancamento {
  id: string
  tipo: 'receita' | 'despesa'
  descricao: string
  /** em centavos */
  valor: number
  categoria: string | null
  clienteId: string | null
  servicoId: string | null
  vistoriaId: string | null
  vencimento: string
  status: 'pendente' | 'pago' | 'cancelado'
  pagoEm: string | null
  formaPagamento: string | null
  motivoCancelamento?: string | null
  criadoEm: string
}
export interface ResumoNegocio {
  servicosRealizados: number
  servicosPendentes: number
  proximos: { id: string; localId: string; previstoEm: string | null; situacao: string }[]
  clientes: number
  relatoriosEmitidos: number
  receitasMes: number
  despesasMes: number
  aReceber: number
  aReceberVencido: number
  aPagar: number
}
type ClienteEditavel = Partial<Pick<Cliente, 'nome' | 'documento' | 'telefone' | 'email' | 'endereco' | 'observacoes' | 'ativo'>>

export const negocioApi = {
  resumo: () => obter<ResumoNegocio>('/negocio/resumo'),
  clientes: () => obter<Cliente[]>('/negocio/clientes'),
  novoCliente: (c: ClienteEditavel) => gravarJson<Cliente>('POST', '/negocio/clientes', c),
  salvarCliente: (id: string, c: ClienteEditavel) => gravarJson<Cliente>('PUT', `/negocio/clientes/${encodeURIComponent(id)}`, c),
  ligarLocal: (clienteId: string, localId: string, soltar = false) =>
    gravarJson<{ ok: true }>('POST', `/negocio/clientes/${encodeURIComponent(clienteId)}/locais`, { localId, soltar }),
  servicos: () => obter<Servico[]>('/negocio/servicos'),
  novoServico: (s: { nome: string; descricao?: string; preco: string; duracaoMin?: number }) => gravarJson<Servico>('POST', '/negocio/servicos', s),
  salvarServico: (id: string, s: { nome?: string; preco?: string; ativo?: boolean }) => gravarJson<Servico>('PUT', `/negocio/servicos/${encodeURIComponent(id)}`, s),
  lancamentos: () => obter<Lancamento[]>('/negocio/lancamentos'),
  lancar: (l: { tipo: 'receita' | 'despesa'; descricao: string; valor: string; categoria?: string; clienteId?: string; servicoId?: string; vistoriaId?: string; vencimento?: string; pago?: boolean; formaPagamento?: string }) =>
    gravarJson<Lancamento>('POST', '/negocio/lancamentos', l),
  pagar: (id: string, formaPagamento?: string) => gravarJson<Lancamento>('POST', `/negocio/lancamentos/${encodeURIComponent(id)}/pagar`, { formaPagamento }),
  cancelar: (id: string, motivo: string) => gravarJson<Lancamento>('POST', `/negocio/lancamentos/${encodeURIComponent(id)}/cancelar`, { motivo }),
}

/** Link do relatório para o cliente: o token só aparece na criação; depois, só dá para revogar. */
export interface LinkRelatorio {
  id: string
  codigo: string
  vistoriaId: string
  criadoEm: string
  expiraEm: string
  revogadoEm: string | null
  acessos: number
  ultimoAcesso: string | null
  token?: string
}
export const linksApi = {
  criar: (vistoriaId: string, dias: number) => gravarJson<LinkRelatorio>('POST', `/vistorias/${encodeURIComponent(vistoriaId)}/compartilhar`, { dias }),
  listar: (vistoriaId: string) => obter<LinkRelatorio[]>(`/vistorias/${encodeURIComponent(vistoriaId)}/links`),
  revogar: (id: string) => gravarJson<LinkRelatorio>('POST', `/links/${encodeURIComponent(id)}/revogar`, {}),
  /** página pública (sem login) */
  url: (token: string) => `${location.origin}/r/${token}`,
}
export interface RelatorioPublico {
  emitidoPor: string
  documentoEmissor: string | null
  codigo: string
  validoAte: string
  vistoria: {
    local: { nome: string; endereco: string } | null
    fiscal: string | null
    situacao: string
    inicio: string | null
    fim: string | null
    distanciaM: number | null
    aprovadaEm: string | null
    criterios: DetalheVistoria['criterios']
    respostas: { grupo: string; item: string; resultado: 'ok' | 'nok' | 'na' | null; nota: number | null; valor: string | string[] | null; observacao: string | null }[]
    ocorrencias: { titulo: string; gravidade: string; status: string; prazo: string | null }[]
    fotos: { id: string; legenda: string | null; hash: string }[]
  }
}
/** Sem sessão: lê direto, só com o token do link. */
export async function lerRelatorioPublico(token: string): Promise<RelatorioPublico> {
  const r = await fetch(`${API}/publico/relatorio/${encodeURIComponent(token)}`)
  const j = await r.json()
  if (!r.ok) throw new Error(j?.mensagem ?? 'Link inválido.')
  return j
}
export const fotoPublica = (token: string, id: string) => `${API}/publico/relatorio/${encodeURIComponent(token)}/foto/${encodeURIComponent(id)}`

/** Registro de auditoria (quem fez o quê e quando), para quem tem a permissão. */
export interface RegistroAuditoria {
  em: string
  pessoaId: string | null
  nome: string | null
  papel: string | null
  acao: string
  alvo: string
  detalhe: unknown
}
export const auditoria = { listar: () => obter<RegistroAuditoria[]>('/auditoria?limite=300') }

// ---------- escrita ----------

async function enviar<T>(caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(API + caminho, {
    method: 'POST',
    headers: cabecalhos(),
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
  conferirSessao(r)
  const j = await r.json()
  if (!r.ok) throw new Error(j?.mensagem ?? `HTTP ${r.status}`)
  return j as T
}

const RES_API: Record<ResultadoItem, Api.Resultado> = { C: 'ok', NC: 'nok', NA: 'na' }

/** Dados do formulário de novo estabelecimento. */
export interface NovoLocal {
  nome: string
  tipo: string
  endereco: string
  bairro: string
  lat: string
  lng: string
  raioM: string
  fiscalId: string
  modeloChecklistId: string
  supervisorId?: string
}

/** Inclui o local na lista em memória (as telas leem `locais`). */
function incluirLocal(l: Local) {
  locais = [...locais, l].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  locaisPorId.set(l.id, l)
}

export const api = {
  criarLocal: async (n: NovoLocal): Promise<Local> => {
    if (ORIGEM === 'demo') {
      const l: Local = {
        id: `LOC-${Date.now().toString(36).toUpperCase()}`,
        nome: n.nome,
        endereco: n.endereco,
        bairro: n.bairro,
        raioM: Number(n.raioM) || 50,
        celula: null,
        meses: Array.from({ length: 12 }, (_, m) => (m < HOJE.mesAtual ? 'sem_registro' : m === HOJE.mesAtual ? 'pendente' : 'futura')),
      }
      incluirLocal(l)
      return l
    }
    const r = await enviar<Api.Local>('/locais', n)
    const l = daApi.local(
      { ...r, historico: Array.from({ length: 12 }, (_, m) => (m < HOJE.mesAtual ? 'sem_registro' : m === HOJE.mesAtual ? 'pendente' : 'futura')) },
      null,
    )
    incluirLocal(l)
    return l
  },
  criarVistoria: async (n: Pick<Vistoria, 'localId' | 'fiscalId' | 'previsto' | 'tipo'>) =>
    daApi.vistoria(
      await enviar<Api.Vistoria>('/vistorias', {
        localId: n.localId,
        fiscalId: n.fiscalId,
        previstoEm: `${HOJE.iso}T${n.previsto}:00-03:00`,
        tipo: n.tipo === 'Ocorrência' ? 'ocorrencia' : 'vistoria',
      }),
    ),
  aceitar: async (id: string) => daApi.vistoria(await enviar<Api.Vistoria>(`/vistorias/${id}/aceitar`, {})),
  checkin: async (id: string, distanciaM: number) =>
    daApi.vistoria(await enviar<Api.Vistoria>(`/vistorias/${id}/checkin`, { distanciaSimuladaM: distanciaM, precisaoM: 5 })),
  concluir: async (id: string, itens: ItemChecklist[], respostas: RespostaCampo[]) =>
    daApi.vistoria(
      await enviar<Api.Vistoria>(`/vistorias/${id}/concluir`, {
        respostas: itens.map((it, i) => ({
          blocoId: it.blocoId ?? it.grupo,
          itemId: it.itemId ?? it.texto,
          label: it.texto,
          resultado: respostas[i]?.resultado ? RES_API[respostas[i].resultado!] : null,
          nota: respostas[i]?.nota ?? null,
          observacao: respostas[i]?.observacao?.trim() || null,
          valor: respostas[i]?.valor ?? null,
        })),
      }),
    ),
  /** aprovar, devolver (com motivo) ou cancelar (com motivo): a regra é conferida no servidor */
  decidir: async (id: string, acao: 'aprovar' | 'devolver' | 'cancelar', motivo?: string) =>
    daApi.vistoria(await enviar<Api.Vistoria>(`/vistorias/${id}/${acao}`, motivo ? { motivo } : {})),
  vistoria: async (id: string) => daApi.vistoria(await obter<Api.Vistoria>(`/vistorias/${id}`)),
  progresso: async (id: string, p: ProgressoCampo) => daApi.vistoria(await enviar<Api.Vistoria>(`/vistorias/${id}/progresso`, p)),
  /** o dia de novo, para o painel acompanhar o que os fiscais fazem em outros aparelhos */
  hoje: async () => ({
    vistorias: (await obter<Api.Vistoria[]>(`/vistorias?data=${HOJE.iso}`)).map(daApi.vistoria).sort((a, b) => a.previsto.localeCompare(b.previsto)),
    eventos: (await obter<Api.Evento[]>(`/eventos?data=${HOJE.iso}`)).map(daApi.evento),
  }),
  /** vistorias de um fiscal nos últimos dias (histórico do modo campo) */
  doFiscal: async (fiscalId: string, dias = 30) => {
    const de = new Date(Date.parse(`${HOJE.iso}T12:00:00-03:00`) - dias * 864e5).toISOString().slice(0, 10)
    const vs = await obter<Api.Vistoria[]>(`/vistorias?de=${de}`)
    return vs
      .filter((v) => v.fiscalId === fiscalId)
      .map(daApi.vistoria)
      .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.previsto.localeCompare(a.previsto))
  },
}

/**
 * Endereço gravado no QR Code de um local. No celular, `127.0.0.1` não funciona:
 * com o servidor aberto para a rede (npm run dev:rede), usa o IP deste computador.
 */
export function urlDoQr(localId: string): { url: string; acessivelNoCelular: boolean } {
  const { protocol, hostname, port } = window.location
  const local = hostname === '127.0.0.1' || hostname === 'localhost'
  const ip = NA_REDE && local ? ENDERECOS_REDE[0] : null
  const base = ip ? `${protocol}//${ip}${port ? ':' + port : ''}` : window.location.origin
  return { url: `${base}/q/${encodeURIComponent(localId)}`, acessivelNoCelular: !!ip || !local }
}

/** Checklist respondido e fotos de uma vistoria (gaveta de detalhe). */
export async function detalheVistoria(v: Vistoria): Promise<DetalheVistoria> {
  if (ORIGEM === 'demo') return detalheDemo(v)
  const d = await obter<Api.Detalhe>(`/vistorias/${encodeURIComponent(v.id)}`)
  const tituloBloco = new Map(d.blocos.map((b) => [b.id, limparTitulo(b.titulo)]))
  const RES: Record<string, ResultadoItem> = { ok: 'C', nok: 'NC', na: 'NA' }
  const itens: DetalheVistoria['itens'] =
    d.respostas.length > 0
      ? d.respostas.map((r) => ({
          grupo: tituloBloco.get(r.blocoId ?? '') ?? limparTitulo(r.blocoTitulo ?? r.blocoId ?? 'Outros'),
          texto: r.label ?? r.itemId ?? '',
          resultado: r.resultado ? (RES[r.resultado] ?? null) : null,
          observacao: r.observacao ?? null,
          fotoUrl: r.fotoUrl ?? null,
          valor: r.valor ?? null,
          tipo: d.blocos.find((b) => b.id === r.blocoId)?.tipo === 'campos' ? ('campo' as const) : undefined,
          campo: d.blocos.find((b) => b.id === r.blocoId)?.itens.find((i) => i.id === r.itemId)?.campo,
        }))
      : itensDoModelo(d).map((i) => ({ ...i, resultado: null, observacao: null, fotoUrl: null }))
  // mantém os grupos juntos, na ordem em que aparecem
  const ordem = [...new Set(itens.map((i) => i.grupo))]
  itens.sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo))
  const fotos = [
    ...(d.fotoFachadaUrl ? [{ src: d.fotoFachadaUrl, legenda: 'Fachada no check-in' }] : []),
    ...d.evidencias.map((e) => ({ src: comToken(e.url), legenda: e.legenda ?? 'Evidência' })),
    ...itens.filter((i) => i.fotoUrl).map((i) => ({ src: i.fotoUrl!, legenda: i.texto })),
  ]
  return { itens, fotos, ilustrativas: false, criterios: d.criterios ?? null }
}

function detalheDemo(v: Vistoria): DetalheVistoria {
  const res: (ResultadoItem | null)[] = (() => {
    if (v.situacao === 'agendada' || v.situacao === 'atrasada') return demo.checklist.map(() => null)
    const nc = v.pendencias >= 2 ? [1, 3] : v.pendencias === 1 ? [0] : []
    const feitos = v.situacao === 'andamento' ? 4 : demo.checklist.length
    return demo.checklist.map((_, i) => (i >= feitos ? null : nc.includes(i) ? 'NC' : i === 8 ? 'NA' : 'C'))
  })()
  return {
    itens: demo.checklist.map((it, i) => ({ ...it, resultado: res[i], observacao: null, fotoUrl: null })),
    fotos: v.checkin ? demo.fotosEvidencia.slice(0, v.pendencias >= 2 ? 4 : 2) : [],
    ilustrativas: true,
  }
}

// ---------- conversão contrato → telas ----------

const SITUACAO: Record<string, SituacaoVistoria> = {
  agendada: 'agendada',
  atrasada: 'atrasada',
  andamento: 'andamento',
  concluida: 'concluida',
  aprovada: 'aprovada',
  cancelada: 'cancelada',
  reavaliacao_pendente: 'reavaliacao',
}

const daApi = {
  vistoria(v: Api.Vistoria): Vistoria {
    const ci = v.checkin?.capturadoEm ? v.checkin : null
    return {
      id: v.id,
      localId: v.localId,
      fiscalId: v.fiscalId,
      tipo: v.tipo === 'ocorrencia' ? 'Ocorrência' : 'Vistoria',
      previsto: v.previstoEm ? hora(v.previstoEm) : ci ? hora(ci.capturadoEm) : '—',
      situacao: SITUACAO[v.situacao] ?? 'concluida',
      checkin: ci ? { hora: hora(ci.capturadoEm), distanciaM: ci.distanciaM ?? null, precisaoM: ci.precisaoM ?? null, fora: ci.foraDoRaio ?? null } : undefined,
      checkout: v.checkout?.capturadoEm ? hora(v.checkout.capturadoEm) : undefined,
      pendencias: v.pendencias ?? 0,
      data: (ci?.capturadoEm ?? v.previstoEm ?? v.cadastradaEm ?? '').slice(0, 10),
      notaGeral: v.notaGeral ?? null,
      fotoFachadaUrl: v.fotoFachadaUrl ?? null,
      motivoDevolucao: v.motivoDevolucao ?? null,
      progresso: v.progresso ?? null,
      historico: v.historico ?? [],
      aprovadaPorNome: v.aprovadaPorNome ?? null,
      motivoCancelamento: v.motivoCancelamento ?? null,
      prioridade: v.prioridade ?? 'normal',
      prazo: v.prazo ?? null,
      ordemId: v.ordemId ?? null,
      aceitaEm: v.aceitaEm ?? (v.checkin?.capturadoEm ? v.checkin.capturadoEm : null),
    }
  },
  local(l: Api.Local, celula: [number, number] | null): Local {
    return {
      id: l.id,
      nome: l.nome ?? l.id,
      endereco: l.endereco ?? '',
      bairro: l.bairro ?? l.municipio ?? '',
      raioM: l.raioEfetivoM,
      celula,
      meses: (l.historico ?? Array(12).fill('futura')) as EstadoMes[],
      lat: l.lat,
      lng: l.lng,
      modeloChecklistId: l.modeloChecklistId,
      fiscalId: l.fiscalId ?? null,
      tipo: l.tipoEstabelecimento ?? null,
      empresaId: l.empresaId ?? null,
    }
  },
  fiscal(p: Api.Fiscal, hoje: Vistoria[]): Fiscal {
    const dia = hoje.filter((v) => v.fiscalId === p.id)
    const status: StatusFiscal = dia.some((v) => v.situacao === 'andamento') ? 'vistoria' : dia.some((v) => v.checkin) ? 'deslocamento' : 'offline'
    const usadoMin = dia.reduce((s, v) => (v.checkin && v.checkout ? s + Math.max(0, minutos(v.checkout) - minutos(v.checkin.hora)) : s), 0)
    const celulas = dia.map((v) => localPorId(v.localId).celula).filter((c): c is [number, number] => !!c)
    const para = celulas.at(-1) ?? [0, 0]
    return {
      id: p.id,
      nome: (p.nome ?? 'Sem nome').trim(),
      status,
      jornadaMin: p.jornadaMin ?? 480,
      usadoMin,
      de: celulas.at(-2) ?? para,
      para,
      foraDoCadastro: p.foraDoCadastro ?? false,
    }
  },
  evento(e: Api.Evento): Evento {
    return { id: e.id, hora: hora(e.em), fiscalId: e.fiscalId, localId: e.localId, tipo: e.tipo as Evento['tipo'], detalhe: e.detalhe ?? '' }
  },
  ocorrencia(o: Api.Ocorrencia): Ocorrencia {
    return {
      id: o.id,
      vistoriaId: o.vistoriaId ?? '',
      localId: o.localId ?? '',
      titulo: o.titulo ?? o.item ?? 'Sem descrição',
      item: o.item ?? '—',
      gravidade: o.gravidade,
      status: o.status,
      abertaEm: o.abertaEm ? `${rotuloCurto(o.abertaEm)}, ${hora(o.abertaEm)}` : '—',
      prazo: o.prazo ? rotuloCurto(o.prazo) : 'sem retorno agendado',
      foto: o.fotoUrl ?? undefined,
      abertaEmISO: o.abertaEm ?? null,
      prazoISO: o.prazo ? o.prazo.slice(0, 10) : null,
      categoria: o.categoria ?? o.blocoId ?? null,
      descricao: o.descricao ?? o.observacoes ?? null,
      providencias: o.providencias ?? null,
      resolucao: o.resolucao ?? null,
      fiscalOrigem: o.fiscalOrigem ?? null,
      origem: o.origem,
      historico: o.historico ?? [],
      comentarios: o.comentarios ?? [],
      anteriores: o.anteriores,
    }
  },
}

function itensDoModelo(c: { blocos: Api.Bloco[] }): ItemChecklist[] {
  return c.blocos
    .filter((b) => b.tipo === 'conforme' || b.tipo === 'nota_0_10' || b.tipo === 'campos')
    .flatMap((b) =>
      b.itens.map((i) => ({
        grupo: limparTitulo(b.titulo),
        texto: i.label,
        blocoId: b.id,
        itemId: i.id,
        tipo: b.tipo === 'nota_0_10' ? ('nota_0_10' as const) : b.tipo === 'campos' ? ('campo' as const) : ('conforme' as const),
        campo: i.campo,
        obrigatorio: i.obrigatorio,
        opcoes: i.opcoes,
        ajuda: i.ajuda,
        exigeFotoNC: i.exigeFotoNC,
        gravidadeNC: i.gravidadeNC,
      })),
    )
}

/** "2. Portaria e Segurança" → "Portaria e Segurança" */
const limparTitulo = (t: string) => t.replace(/^\d+\.\s*/, '')

// ---------- mapa: coordenadas → células da maquete ----------
// A maquete é uma grade de 14 × 10 quadras. Os locais de hoje são distribuídos
// mantendo a posição relativa real (norte em cima). Colisões, rio e parques
// são resolvidos pela própria cidade (three/city.ts), que move para a quadra livre mais próxima.

function projetar(ls: Api.Local[]): Map<string, [number, number]> {
  const COLS = 14
  const ROWS = 10
  const com = ls.filter((l) => l.lat != null && l.lng != null)
  const m = new Map<string, [number, number]>()
  if (com.length) {
    const lats = com.map((l) => l.lat!)
    const lngs = com.map((l) => l.lng!)
    const [la0, la1, ln0, ln1] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
    const fx = (v: number, a: number, b: number) => (b - a < 1e-6 ? 0.5 : (v - a) / (b - a))
    for (const l of com) {
      const col = 1 + Math.round(fx(l.lng!, ln0, ln1) * (COLS - 3))
      const row = 1 + Math.round((1 - fx(l.lat!, la0, la1)) * (ROWS - 3))
      m.set(l.id, [col, row])
    }
  }
  // sem coordenada: uma quadra estável derivada do id
  for (const l of ls) {
    if (m.has(l.id)) continue
    let h = 0
    for (const ch of l.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    m.set(l.id, [h % COLS, (h >>> 8) % ROWS])
  }
  return m
}

// ---------- datas ----------

const fmtHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const fmtCurto = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: 'short' })
const fmtDia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: 'short' })

const hora = (iso: string) => fmtHora.format(new Date(iso))
const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const comoData = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00-03:00` : iso)
const rotuloCurto = (iso: string) => fmtCurto.format(comoData(iso)).replace('.', '').replace(' de ', ' ')
const rotuloDia = (iso: string) =>
  fmtDia
    .format(comoData(iso))
    .replace('-feira', '')
    .replace('.', '')
    .replace(' de ', ' ')

// ---------- formato do contrato (só o que as telas usam) ----------

declare namespace Api {
  type Resultado = 'ok' | 'nok' | 'na'
  interface Status {
    origem: 'sistema-integrado' | 'nenhuma'
    sincronizadoEm: string
    exigeLogin?: boolean
    semDados?: boolean
    empresaCadastrada?: boolean
    hoje: string
    agora: string
    enderecosRede?: string[]
    naRede?: boolean
  }
  interface Passagem {
    capturadoEm: string
    distanciaM?: number | null
    precisaoM?: number | null
    foraDoRaio?: boolean | null
  }
  interface Vistoria {
    id: string
    localId: string
    fiscalId: string
    tipo: 'vistoria' | 'ocorrencia'
    previstoEm: string | null
    situacao: string
    checkin: Passagem | null
    checkout: Passagem | null
    pendencias: number
    notaGeral?: number | null
    fotoFachadaUrl?: string | null
    motivoDevolucao?: string | null
    historico?: import('./types').MudancaSituacao[]
    aprovadaPorNome?: string | null
    motivoCancelamento?: string | null
    prioridade?: import('./types').Prioridade
    prazo?: string | null
    ordemId?: string | null
    aceitaEm?: string | null
    progresso?: ProgressoCampo | null
    cadastradaEm?: string | null
  }
  interface Bloco {
    id: string
    titulo: string
    tipo: string
    itens: { id: string; label: string; campo?: TipoCampo; obrigatorio?: boolean; opcoes?: string[]; ajuda?: string; exigeFotoNC?: boolean; gravidadeNC?: Gravidade }[]
  }
  interface Detalhe extends Vistoria {
    blocos: Bloco[]
    respostas: {
      blocoId: string | null
      blocoTitulo?: string | null
      itemId: string | null
      label: string | null
      resultado: Resultado | null
      observacao: string | null
      fotoUrl: string | null
      valor?: string | string[] | null
    }[]
    evidencias: { url: string; legenda: string | null }[]
    criterios?: DetalheVistoria['criterios']
  }
  interface Local {
    id: string
    nome: string | null
    endereco: string | null
    bairro: string | null
    municipio: string | null
    lat: number | null
    lng: number | null
    raioEfetivoM: number
    modeloChecklistId: string | null
    fiscalId?: string | null
    tipoEstabelecimento?: string | null
    empresaId?: string | null
    historico?: string[]
  }
  interface Fiscal {
    id: string
    nome: string | null
    jornadaMin?: number
    foraDoCadastro?: boolean
  }
  interface Evento {
    id: string
    em: string
    tipo: string
    fiscalId: string
    localId: string
    detalhe?: string
  }
  interface Ocorrencia {
    id: string
    vistoriaId: string | null
    localId: string | null
    titulo: string | null
    item: string | null
    gravidade: 'alta' | 'media' | 'baixa'
    status: import('./types').StatusOcorrencia
    abertaEm: string | null
    prazo: string | null
    fotoUrl: string | null
    blocoId?: string | null
    categoria?: string | null
    descricao?: string | null
    observacoes?: string | null
    providencias?: string | null
    resolucao?: string | null
    fiscalOrigem?: string | null
    origem?: 'sistema-integrado' | 'fiscalize'
    historico?: import('./types').MudancaSituacao[]
    comentarios?: { em: string; pessoaId: string | null; nome: string | null; texto: string }[]
    anteriores?: { noLocal: number; pendentesNoLocal: number; mesmoItem: number; ultimaDoMesmoItem: string | null }
    transicoes?: import('./types').StatusOcorrencia[]
    doLocal?: Ocorrencia[]
  }
  interface Checklist {
    id: string
    nome?: string
    blocos: Bloco[]
    versao?: number
    orientacoes?: string | null
    criterios?: CriteriosModelo | null
  }
  interface Semanal {
    semanas: string[]
    vistoriasPorSemana: number[]
    semPendenciaPorSemana: (number | null)[]
    naoConformidadesPorGrupo: { grupo: string; total: number }[]
  }
}

/** Código curto para exibir: os ids do sistema integrado são UUIDs longos. */
export const codigo = (id: string) => (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id) ? id.slice(0, 8).toUpperCase() : id)
