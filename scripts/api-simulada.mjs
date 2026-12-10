// API simulada do Fiscalize ON (plugin do Vite: roda junto com `npm run dev`).
//
// Lê os arquivos gerados por `npm run puxar` em dados-sistema-integrado/fiscalize/
// e responde as rotas do contrato (docs/openapi.yaml) em /api/v1.
// As alterações feitas pelas telas (agendar, check-in, concluir, aprovar, devolver)
// ficam em dados-sistema-integrado/fiscalize-local/alteracoes.json: o sistema
// integrado nunca é tocado.
//
// Sem os arquivos, /api/v1/status responde {origem: "nenhuma"} e o front usa a demonstração.
// Quando existir o banco do Fiscalize ON, este arquivo é o que sai: as telas continuam iguais.

import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FUSO = '-03:00'
const RAIO_PADRAO_M = 50

/**
 * Núcleo da API, sem saber de onde vêm os dados nem onde ficam as alterações.
 * - fonte(): Promise<{ versao, ler(nome) } | null> — os dados copiados do sistema integrado
 *   no formato do contrato (pessoas, fiscais, locais, checklists, vistorias, respostas,
 *   evidencias, ocorrencias, laudos, _resumo). null = ainda não há dados.
 * - armazem: onde ficam as alterações feitas pelas telas e os arquivos das evidências
 *   (lerAlteracoes, salvarAlteracoes, lerArquivo, gravarArquivo).
 * No npm run dev os dois são pastas do disco (apiSimulada, abaixo); no Netlify, outra fonte.
 */
export function criarApi({
  fonte,
  armazem,
  naRede = () => false,
  enderecos = () => [],
  // ---- versão online (Netlify) ----
  /** toda leitura exige sessão, menos /status e os links públicos de relatório */
  exigirLogin = false,
  /**
   * Login por outro sistema (o sistema integrado): async (email, senha) →
   * { pessoaId, nome, email, papel, expiraEm, tokenExterno } ou { erro: mensagem }.
   */
  entrarExterno = null,
  /** rotas assíncronas próprias do ambiente: [metodo, regex, async (ctx) => resposta] */
  rotasExtras = [],
}) {
  let cache = null
  let versao = null
  /** dados do pedido atual (carregados antes da rota, que é síncrona) */
  let bruto = null

  function dados() {
    if (!bruto) return null
    if (cache && bruto.versao === versao) return cache
    versao = bruto.versao
    const ler = bruto.ler
    const respostas = ler('respostas')
    const evidencias = ler('evidencias')
    const ocorrencias = ler('ocorrencias')
    const porVistoria = (lista, campo = 'vistoriaId') => {
      const m = new Map()
      for (const x of lista) {
        const k = x[campo]
        if (!k) continue
        if (!m.has(k)) m.set(k, [])
        m.get(k).push(x)
      }
      return m
    }
    const checklists = ler('checklists')
    cache = {
      resumo: ler('_resumo'),
      pessoas: ler('pessoas'),
      fiscais: ler('fiscais'),
      locais: ler('locais'),
      checklists,
      padrao: escolherPadrao(checklists),
      vistorias: ler('vistorias'),
      ocorrencias,
      laudos: ler('laudos'),
      respostasPor: porVistoria(respostas),
      evidenciasPor: porVistoria(evidencias),
      ocorrenciasPor: porVistoria(ocorrencias),
    }
    return cache
  }

  // ---------- alterações locais (o que as telas gravam) ----------

  const vazioAlt = () => ({ novas: [], patches: {}, eventos: [], locais: [], locaisPatch: {}, checklists: [], equipes: {}, envios: [], empresa: null, contas: [], sessoes: [], auditoria: [], ocorrencias: [], ocorrenciasPatch: {}, evidencias: [], checklistVersoes: [], ordens: [], clientes: [], servicos: [], lancamentos: [], links: [] })
  // As rotas leem e gravam de forma síncrona; o armazém é assíncrono. Por isso cada pedido
  // carrega as alterações antes da rota, a rota trabalha numa cópia em memória e, no fim,
  // o que mudou é salvo de uma vez (alterações e arquivos novos).
  let altAtual = null
  let altMudou = false
  let arquivosNovos = []
  const alteracoes = () => ({ ...vazioAlt(), ...structuredClone(altAtual ?? {}) })
  function gravar(alt) {
    altAtual = structuredClone(alt)
    altMudou = true
  }

  /** Locais copiados + os cadastrados no Fiscalize ON. */
  /** Locais copiados + os cadastrados no Fiscalize ON, com as mudanças feitas aqui (ex.: checklist enviado). */
  function todosLocais(d, alt = alteracoes()) {
    return [...d.locais, ...alt.locais].map((l) => ({
      ...l,
      // os locais do sistema integrado são condomínios; o tipo é o "segmento" do supervisor
      tipoEstabelecimento: l.tipoEstabelecimento ?? 'Condomínio',
      ...alt.locaisPatch[l.id],
    }))
  }

  /** Checklists copiados + os montados pelos supervisores. */
  function todosChecklists(d, alt = alteracoes()) {
    return [...d.checklists, ...alt.checklists]
  }
  const acharChecklist = (d, id) => (id === 'CHK-PADRAO' ? d.padrao : todosChecklists(d).find((c) => c.id === id)) ?? null

  /**
   * Equipe e segmento de cada supervisor/gerente. Começa pelo que os clientes do sistema
   * integrado ligam (CLIENTES.supervisor_id → fiscal_id); o que o supervisor ajusta fica gravado.
   */
  function equipes(d, alt = alteracoes()) {
    const deduzida = {}
    for (const l of d.locais) {
      if (!l.supervisorId || !l.fiscalId || l.supervisorId === l.fiscalId) continue
      ;(deduzida[l.supervisorId] ??= new Set()).add(l.fiscalId)
    }
    const r = {}
    for (const p of d.pessoas.filter((x) => x.papel === 'supervisor' || x.papel === 'gerente')) {
      const ajuste = alt.equipes[p.id]
      r[p.id] = {
        supervisorId: p.id,
        fiscais: ajuste?.fiscais ?? [...(deduzida[p.id] ?? [])],
        segmentos: ajuste?.segmentos ?? ['Condomínio'],
        ajustada: !!ajuste,
      }
    }
    // o responsável pela empresa: a equipe são os fiscais que ele cadastrou, os segmentos são os da empresa
    // (e os gerentes que ele cadastrou, que dividem a mesma equipe; o autônomo que vai a campo também é fiscal dela)
    if (alt.empresa) {
      const doTime = alt.contas.filter((c) => (c.papel === 'fiscal' && c.empresaId === alt.empresa.id) || c.fiscaliza).map((c) => c.pessoaId)
      for (const id of gestoresDaEmpresa(alt)) {
        const ajuste = alt.equipes[id]
        r[id] = {
          supervisorId: id,
          fiscais: ajuste?.fiscais ?? doTime,
          segmentos: ajuste?.segmentos ?? (alt.empresa.segmentos.length ? alt.empresa.segmentos : ['Outro']),
          ajustada: !!ajuste,
          responsavel: id === alt.empresa.responsavelId,
        }
      }
    }
    return r
  }

  /** Quem gere a empresa cadastrada: o responsável (gestor ou autônomo) e os gerentes que ele cadastrou. */
  const gestoresDaEmpresa = (alt) =>
    alt.empresa ? [alt.empresa.responsavelId, ...alt.contas.filter((c) => c.papel === 'gerente' && c.empresaId === alt.empresa.id).map((c) => c.pessoaId)] : []

  /**
   * Locais onde o checklist enviado por um supervisor passa a valer: os dele (CLIENTES.supervisor_id)
   * e os sem supervisor atendidos pela equipe dele. Nunca os de outro supervisor.
   */
  function locaisDoSupervisor(d, alt, supervisorId, segmento) {
    const eq = equipes(d, alt)[supervisorId]
    const time = new Set(eq?.fiscais ?? [])
    // o responsável alcança todos os estabelecimentos que a empresa dele cadastrou
    const daEmpresa = (l) => alt.empresa && gestoresDaEmpresa(alt).includes(supervisorId) && l.empresaId === alt.empresa.id
    return todosLocais(d, alt).filter(
      (l) =>
        l.ativo !== false &&
        l.tipoEstabelecimento === segmento &&
        (daEmpresa(l) || l.supervisorId === supervisorId || (!l.supervisorId && l.fiscalId && time.has(l.fiscalId))),
    )
  }

  // ---------- sessão, permissões (RBAC) e auditoria ----------

  /**
   * Permissões por papel. Toda escrita passa por aqui: a tela pode esconder botões,
   * mas quem decide é o servidor.
   */
  const PERMISSOES = {
    fiscal: ['vistoria.executar', 'ocorrencia.registrar', 'evidencia.enviar'],
    supervisor: ['relatorio.compartilhar', 'ordem.gerir', 'vistoria.executar', 'vistoria.criar', 'vistoria.analisar', 'modelo.gerir', 'equipe.gerir', 'local.gerir', 'ocorrencia.registrar', 'ocorrencia.gerir', 'evidencia.enviar'],
    gerente: ['relatorio.compartilhar', 'ordem.gerir', 'vistoria.executar', 'vistoria.criar', 'vistoria.analisar', 'vistoria.cancelar', 'modelo.gerir', 'equipe.gerir', 'local.gerir', 'ocorrencia.registrar', 'ocorrencia.gerir', 'evidencia.enviar', 'empresa.gerir', 'auditoria.ver'],
    central: ['*'],
  }
  /** O ambiente do autônomo é só dele: nem administrador de teste nem gerente entram no financeiro de outra pessoa. */
  const ehAutonomo = (u) => {
    const alt = alteracoes()
    return !!u && !!alt.empresa && alt.empresa.tipo === 'autonomo' && u.id === alt.empresa.responsavelId
  }
  const pode = (u, perm) => (perm === 'negocio.gerir' ? ehAutonomo(u) : !!u && (PERMISSOES[u.papel] ?? []).some((p) => p === '*' || p === perm))

  /** Rotas que exigem sessão, e a permissão de cada uma. As demais escritas são de entrada (login, cadastro). */
  const EXIGE = [
    ['PUT', /^\/empresa$/, 'empresa.gerir'],
    ['POST', /^\/empresa\/fiscais$/, 'empresa.gerir'],
    ['DELETE', /^\/empresa\/fiscais\//, 'empresa.gerir'],
    ['PUT', /^\/equipes\//, 'equipe.gerir'],
    ['POST', /^\/checklists/, 'modelo.gerir'],
    ['PUT', /^\/checklists\//, 'modelo.gerir'],
    ['POST', /^\/locais$/, 'local.gerir'],
    ['POST', /^\/vistorias$/, 'vistoria.criar'],
    ['POST', /^\/vistorias\/[^/]+\/(checkin|progresso|concluir|aceitar)$/, 'vistoria.executar'],
    ['POST', /^\/ordens/, 'ordem.gerir'],
    ['GET', /^\/negocio\//, 'negocio.gerir'],
    ['POST', /^\/negocio\//, 'negocio.gerir'],
    ['PUT', /^\/negocio\//, 'negocio.gerir'],
    ['POST', /^\/vistorias\/[^/]+\/compartilhar$/, 'relatorio.compartilhar'],
    ['GET', /^\/vistorias\/[^/]+\/links$/, 'relatorio.compartilhar'],
    ['POST', /^\/links\/[^/]+\/revogar$/, 'relatorio.compartilhar'],
    ['POST', /^\/vistorias\/[^/]+\/(aprovar|devolver)$/, 'vistoria.analisar'],
    ['POST', /^\/vistorias\/[^/]+\/cancelar$/, 'vistoria.cancelar'],
    ['POST', /^\/vistorias\/[^/]+\/evidencias$/, 'evidencia.enviar'],
    ['POST', /^\/ocorrencias$/, 'ocorrencia.registrar'],
    ['POST', /^\/ocorrencias\/[^/]+\/comentarios$/, 'ocorrencia.registrar'],
    ['POST', /^\/ocorrencias\/[^/]+\/status$/, 'ocorrencia.gerir'],
    ['POST', /^\/evidencias\/[^/]+\/retirar$/, 'evidencia.enviar'],
    ['GET', /^\/evidencias\/[^/]+\/arquivo$/, 'sessao'],
    ['GET', /^\/auditoria$/, 'auditoria.ver'],
    ['POST', /^\/auth\/sair$/, 'sessao'],
  ]
  const exigida = (metodo, caminho) => EXIGE.find(([m, re]) => m === metodo && re.test(caminho))?.[2] ?? null

  const hashToken = (tk) => createHash('sha256').update(String(tk)).digest('hex')
  const HORAS_SESSAO = 12
  /** Abre uma sessão: o token vai para o navegador, aqui fica só o hash dele. */
  function abrirSessao(alt, pessoaId, extra = {}) {
    const token = randomBytes(32).toString('hex')
    const agora = Date.now()
    alt.sessoes = (alt.sessoes ?? []).filter((s) => s.expiraEm > agora)
    alt.sessoes.push({ hash: hashToken(token), pessoaId, criadaEm: agora, expiraEm: agora + HORAS_SESSAO * 3600e3, ...extra })
    return token
  }
  const sessaoDoToken = (alt, tk) => (tk ? (alt.sessoes ?? []).find((x) => x.hash === hashToken(tk) && x.expiraEm > Date.now()) ?? null : null)
  const tokenDo = (req) => String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || new URL(req.url ?? '/', 'http://local').searchParams.get('t') || ''
  /** Quem está chamando, a partir do token (cabeçalho Authorization: Bearer ...). */
  function usuarioDa(req, d, alt) {
    const s = sessaoDoToken(alt, tokenDo(req))
    if (!s) return null
    // login pelo sistema integrado: quem é e o papel vêm da própria sessão
    if (s.externo) return { id: s.pessoaId, nome: s.nome, papel: s.papel }
    if (s.pessoaId === 'central') return { id: 'central', nome: 'Administrador', papel: 'central' }
    const c = alt.contas.find((x) => x.pessoaId === s.pessoaId)
    if (c) return { id: c.pessoaId, nome: c.nome, papel: c.papel, fiscaliza: !!c.fiscaliza, empresaId: c.empresaId ?? alt.empresa?.id ?? null }
    const p = d?.pessoas.find((x) => x.id === s.pessoaId)
    return p ? { id: p.id, nome: p.nome, papel: p.papel } : null
  }
  /** Registro de auditoria: quem, quando, o quê. Nunca guarda senha, token ou corpo inteiro. */
  function auditar(u, acao, alvo, detalhe = null) {
    const alt = alteracoes()
    alt.auditoria = [...(alt.auditoria ?? []), { em: agoraISO(), pessoaId: u?.id ?? null, nome: u?.nome ?? null, papel: u?.papel ?? null, acao, alvo, detalhe }].slice(-5000)
    gravar(alt)
  }
  /**
   * Toda mudança de situação da vistoria fica no histórico dela: de onde, para onde, quem, quando e por quê.
   * Concluída, aprovada e cancelada não voltam atrás em silêncio.
   */
  function mudarSituacao(alt, v, para, u, extra = {}, motivo = null) {
    const de = alt.patches[v.id]?.situacao ?? v.situacao
    const h = alt.patches[v.id]?.historico ?? v.historico ?? []
    alt.patches[v.id] = { ...alt.patches[v.id], ...extra, situacao: para, historico: [...h, { em: agoraISO(), de, para, pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo }] }
  }
  const JUSTIFICATIVA_MIN = 10
  const semJustificativa = (m) => String(m ?? '').trim().length < JUSTIFICATIVA_MIN

  // ---------- ocorrências: ciclo de vida próprio (fechar a vistoria não fecha a ocorrência) ----------

  const TRANSICOES_OC = {
    aberta: ['em_analise', 'aguardando_providencias', 'em_correcao', 'resolvida', 'cancelada'],
    em_analise: ['aguardando_providencias', 'em_correcao', 'resolvida', 'cancelada'],
    aguardando_providencias: ['em_correcao', 'resolvida', 'cancelada'],
    em_correcao: ['aguardando_providencias', 'resolvida', 'cancelada'],
    reaberta: ['em_analise', 'aguardando_providencias', 'em_correcao', 'resolvida', 'cancelada'],
    resolvida: ['reaberta'],
    cancelada: ['reaberta'],
  }
  const GRAVIDADES = ['alta', 'media', 'baixa']
  /** Copiadas do sistema integrado + registradas aqui, com as mudanças feitas aqui. */
  function todasOcorrencias(d, alt = alteracoes()) {
    const copiadas = d.ocorrencias.map((o) => ({ ...o, status: o.status === 'em_andamento' ? 'em_correcao' : o.status, origem: 'sistema-integrado' }))
    return [...copiadas, ...(alt.ocorrencias ?? [])].map((o) => (alt.ocorrenciasPatch?.[o.id] ? { ...o, ...alt.ocorrenciasPatch[o.id] } : o))
  }
  /**
   * Histórico de problemas no mesmo local: quantas antes desta, quantas pendentes, quantas do mesmo item.
   * Não chama de "reincidência" no sentido legal: isso depende da regra de cada organização.
   */
  function anterioresNoLocal(lista, o) {
    const ant = lista.filter((x) => x.id !== o.id && x.localId === o.localId && (x.abertaEm ?? '') < (o.abertaEm ?? ''))
    const mesmoItem = ant.filter((x) => (x.item ?? x.titulo) === (o.item ?? o.titulo))
    return {
      noLocal: ant.length,
      pendentesNoLocal: ant.filter((x) => !['resolvida', 'cancelada'].includes(x.status)).length,
      mesmoItem: mesmoItem.length,
      ultimaDoMesmoItem: mesmoItem.map((x) => x.abertaEm).sort().at(-1) ?? null,
    }
  }
  function mudarOcorrencia(alt, o, extra, u, para, motivo) {
    const atual = alt.ocorrenciasPatch[o.id] ?? {}
    const h = atual.historico ?? o.historico ?? []
    alt.ocorrenciasPatch[o.id] = { ...atual, ...extra, status: para, historico: [...h, { em: agoraISO(), de: o.status, para, pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo }] }
  }
  const diasDepois = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)

  // ---------- evidências: arquivo por hash (SHA-256), metadados no JSON, histórico preservado ----------

  /** Tipos aceitos e a assinatura dos primeiros bytes de cada um (não confia só no que o navegador diz). */
  const TIPOS_EVIDENCIA = {
    'image/jpeg': { ext: 'jpg', confere: (b) => b[0] === 0xff && b[1] === 0xd8 },
    'image/png': { ext: 'png', confere: (b) => b.subarray(0, 4).toString('hex') === '89504e47' },
    'image/webp': { ext: 'webp', confere: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
    'application/pdf': { ext: 'pdf', confere: (b) => b.subarray(0, 4).toString() === '%PDF' },
    'video/mp4': { ext: 'mp4', confere: (b) => b.subarray(4, 8).toString() === 'ftyp' },
  }
  const MAX_EVIDENCIA = 15 * 1024 * 1024
  const evidenciaPublica = (e) => ({ ...e, url: `/api/v1/evidencias/${encodeURIComponent(e.id)}/arquivo`, caminho: undefined })

  // ---------- ordens de serviço: a demanda que origina uma ou várias vistorias ----------

  const PRIORIDADES = ['baixa', 'normal', 'alta', 'urgente']
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''))
  /** Situação da ordem vem das vistorias dela; cancelada é decisão de alguém (com motivo). */
  function situacaoDaOrdem(o, vs) {
    if (o.status === 'cancelada') return 'cancelada'
    const ativas = vs.filter((v) => v.situacao !== 'cancelada')
    if (!ativas.length) return 'aberta'
    if (ativas.every((v) => v.situacao === 'aprovada')) return 'concluida'
    if (ativas.every((v) => ['concluida', 'aprovada'].includes(v.situacao))) return 'em_analise'
    return 'em_execucao'
  }
  function ordemCompleta(d, o, todas = todasVistorias(d)) {
    const vs = todas.filter((v) => v.ordemId === o.id).map(comAtraso)
    const status = situacaoDaOrdem(o, vs)
    return {
      ...o,
      status,
      vencida: !['concluida', 'cancelada'].includes(status) && !!o.prazo && o.prazo < hojeISO(),
      vistorias: vs.map((v) => ({ id: v.id, fiscalId: v.fiscalId, previstoEm: v.previstoEm, situacao: v.situacao, aceitaEm: v.aceitaEm ?? null })),
    }
  }
  /** Vistoria nova (avulsa ou da ordem). Prioridade e prazo vêm da ordem quando houver. */
  function novaVistoria(d, { localId, fiscalId, previstoEm, tipo, prioridade, prazo, ordemId, modeloChecklistId }, u) {
    const local = todosLocais(d).find((l) => l.id === localId)
    return {
      idExterno: null,
      sincronizadoEm: null,
      id: `FON-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`,
      localId,
      fiscalId,
      tipo: tipo === 'ocorrencia' ? 'ocorrencia' : 'vistoria',
      previstoEm,
      situacao: 'agendada',
      statusGeral: null,
      checkin: null,
      checkout: null,
      totalItens: 0,
      itensOk: 0,
      itensNok: 0,
      itensPendentes: 0,
      pendencias: 0,
      pendenciasResolvidas: 0,
      notaGeral: null,
      modeloChecklistId: modeloChecklistId || local?.modeloChecklistId || d.padrao?.id || null,
      versaoChecklist: 1,
      cadastradaEm: agoraISO(),
      prioridade: PRIORIDADES.includes(prioridade) ? prioridade : 'normal',
      prazo: dataValida(prazo) ? prazo : null,
      ordemId: ordemId ?? null,
      atribuidaPor: u?.id ?? null,
      aceitaEm: null,
      historico: [{ em: agoraISO(), de: null, para: 'agendada', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: ordemId ? `Gerada pela ordem ${ordemId}` : null }],
    }
  }

  // ---------- ambiente do autônomo: clientes, serviços, financeiro, links de relatório ----------

  /** Dinheiro sempre em centavos (inteiro): sem erro de arredondamento. */
  const centavos = (v) => {
    const n = Math.round(Number(String(v ?? '').replace(',', '.')) * 100)
    return Number.isFinite(n) && n >= 0 ? n : null
  }
  const so = (s, n) => String(s ?? '').trim().slice(0, n) || null
  function clienteLimpo(c, antes = {}) {
    return {
      ...antes,
      nome: so(c?.nome, 120) ?? antes.nome,
      documento: so(c?.documento, 30),
      telefone: so(c?.telefone, 30),
      email: so(c?.email, 120),
      endereco: so(c?.endereco, 200),
      observacoes: so(c?.observacoes, 1000),
      ativo: c?.ativo ?? antes.ativo ?? true,
    }
  }
  function resumoNegocio(d, alt) {
    const hoje = hojeISO()
    const mes = hoje.slice(0, 7)
    const vs = todasVistorias(d).map(comAtraso)
    // do negócio: feitas por ele ou pela equipe dele, ou nos locais dele e dos clientes dele
    const equipe = new Set([alt.empresa?.responsavelId, ...alt.contas.filter((c) => c.empresaId === alt.empresa?.id).map((c) => c.pessoaId)])
    const clientes = new Set(alt.clientes.map((c) => c.id))
    const meusLocais = new Set(todosLocais(d, alt).filter((l) => l.empresaId === alt.empresa?.id || clientes.has(l.clienteId)).map((l) => l.id))
    const criadasAqui = new Set(alt.novas.map((v) => v.id))
    const minhas = vs.filter((v) => equipe.has(v.fiscalId) || (meusLocais.has(v.localId) && criadasAqui.has(v.id)))
    const ls = alt.lancamentos.filter((l) => l.status !== 'cancelado')
    const soma = (f) => ls.filter(f).reduce((s, l) => s + l.valor, 0)
    return {
      servicosRealizados: minhas.filter((v) => ['concluida', 'aprovada'].includes(v.situacao)).length,
      servicosPendentes: minhas.filter((v) => ['agendada', 'atrasada', 'andamento'].includes(v.situacao)).length,
      proximos: minhas
        .filter((v) => ['agendada', 'atrasada'].includes(v.situacao))
        .sort((a, b) => (a.previstoEm ?? '').localeCompare(b.previstoEm ?? ''))
        .slice(0, 5)
        .map((v) => ({ id: v.id, localId: v.localId, previstoEm: v.previstoEm, situacao: v.situacao })),
      clientes: alt.clientes.filter((c) => c.ativo).length,
      relatoriosEmitidos: alt.links.length,
      receitasMes: soma((l) => l.tipo === 'receita' && l.status === 'pago' && (l.pagoEm ?? '').slice(0, 7) === mes),
      despesasMes: soma((l) => l.tipo === 'despesa' && l.status === 'pago' && (l.pagoEm ?? '').slice(0, 7) === mes),
      aReceber: soma((l) => l.tipo === 'receita' && l.status === 'pendente'),
      aReceberVencido: soma((l) => l.tipo === 'receita' && l.status === 'pendente' && l.vencimento && l.vencimento < hoje),
      aPagar: soma((l) => l.tipo === 'despesa' && l.status === 'pendente'),
    }
  }
  /** O que o cliente vê pelo link: só o relatório, sem ids internos, sem dados de outras vistorias. */
  function relatorioPublico(d, link, alt) {
    const v = comAtraso(todasVistorias(d, alt).find((x) => x.id === link.vistoriaId) ?? {})
    if (!v.id) return null
    const local = todosLocais(d, alt).find((l) => l.id === v.localId)
    const fiscal = [...d.fiscais, ...alt.contas.map(fiscalDaConta)].find((f) => f.id === v.fiscalId)
    const modelo = modeloDaVistoria(d, v, alt)
    const titulos = new Map((modelo?.blocos ?? []).map((b) => [b.id, String(b.titulo).replace(/^\d+\.\s*/, '')]))
    const respostas = alt.patches[v.id]?.respostas ?? d.respostasPor.get(v.id) ?? []
    return {
      emitidoPor: alt.empresa?.nome ?? 'Fiscalize ON',
      // só CNPJ vai para o link: CPF é dado pessoal e não fica exposto a quem recebe o relatório
      documentoEmissor: String(alt.empresa?.cnpj ?? '').replace(/\D/g, '').length === 14 ? alt.empresa.cnpj : null,
      codigo: link.codigo,
      validoAte: link.expiraEm,
      vistoria: {
        local: local ? { nome: local.nome, endereco: [local.endereco, local.bairro].filter(Boolean).join(' · ') } : null,
        fiscal: fiscal?.nome ?? null,
        situacao: v.situacao,
        inicio: v.checkin?.capturadoEm ?? null,
        fim: v.checkout?.capturadoEm ?? null,
        distanciaM: v.checkin?.distanciaM ?? null,
        aprovadaEm: v.aprovadaEm ?? null,
        criterios: v.criterios ?? null,
        respostas: respostas.map((r) => ({
          grupo: titulos.get(r.blocoId) ?? r.blocoTitulo ?? '',
          item: r.label ?? r.itemId,
          resultado: r.resultado ?? null,
          nota: r.nota ?? null,
          valor: r.campo && ['foto', 'arquivo', 'assinatura'].includes(r.campo) ? null : (r.valor ?? null),
          observacao: r.observacao ?? null,
        })),
        ocorrencias: todasOcorrencias(d, alt)
          .filter((o) => o.vistoriaId === v.id)
          .map((o) => ({ titulo: o.titulo, gravidade: o.gravidade, status: o.status, prazo: o.prazo })),
        fotos: alt.evidencias
          .filter((e) => e.vistoriaId === v.id && !e.retiradaEm && e.tipo.startsWith('image/'))
          .map((e) => ({ id: e.id, legenda: e.legenda ?? e.itemId ?? null, hash: e.hash })),
      },
    }
  }
  const linkValido = (alt, token) => {
    const l = alt.links.find((x) => x.hash === hashToken(token))
    return l && !l.revogadoEm && new Date(l.expiraEm).getTime() > Date.now() ? l : null
  }

  /** O fiscal só mexe nas vistorias dele; gestão e supervisão podem agir em qualquer uma. */
  const donoDa = (u, v) => !u || u.papel !== 'fiscal' || v.fiscalId === u.id

  // ---------- empresa e contas (cadastro feito pelo responsável; ainda sem banco) ----------

  /** Conta → pessoa (para /pessoas) e fiscal (para /fiscais). O hash da senha nunca sai daqui. */
  const pessoaDaConta = (c) => ({ idExterno: null, sincronizadoEm: null, id: c.pessoaId, nome: c.nome, email: c.email, papel: c.papel, cargo: null, matricula: null, ativo: true, fotoUrl: null })
  const fiscalDaConta = (c) => ({
    idExterno: null,
    sincronizadoEm: null,
    id: c.pessoaId,
    nome: c.nome,
    matricula: null,
    ativo: true,
    status: 'offline',
    jornadaMin: 480,
    usadoMin: 0,
    posicao: null,
    fotoUrl: null,
    papel: 'fiscal',
    foraDoCadastro: false,
  })
  const contaPublica = ({ hash, sal, ...c }) => c
  const normEmail = (e) => String(e ?? '').trim().toLowerCase()
  const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
  const senhaFraca = (s) => String(s ?? '').length < 6
  /** A senha é guardada só como hash (scrypt com sal). É ambiente local de teste, mas nunca em texto. */
  function protegerSenha(senha) {
    const sal = randomBytes(16).toString('hex')
    return { sal, hash: scryptSync(String(senha), sal, 32).toString('hex') }
  }
  function senhaConfere(c, senha) {
    const a = Buffer.from(c.hash, 'hex')
    const b = scryptSync(String(senha ?? ''), c.sal, 32)
    return a.length === b.length && timingSafeEqual(a, b)
  }
  /** Um e-mail não pode repetir nem entre as contas nem entre as pessoas copiadas do sistema integrado. */
  const emailEmUso = (d, alt, email) => alt.contas.some((c) => c.email === email) || d.pessoas.some((p) => normEmail(p.email) === email)

  function todasVistorias(d) {
    const alt = alteracoes()
    return [...d.vistorias, ...alt.novas].map((v) => (alt.patches[v.id] ? { ...v, ...alt.patches[v.id] } : v))
  }

  // ---------- checklists montados pelo supervisor ----------

  /** Segmentos são texto livre (catálogo ou criados pela empresa): sem espaços sobrando, até 80 letras, sem repetir, até 100. */
  const segmentosLimpos = (lista) =>
    Array.isArray(lista) ? [...new Set(lista.map((x) => String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, 80)).filter(Boolean))].slice(0, 100) : []

  const TIPOS_BLOCO = ['nota_0_10', 'conforme', 'campos', 'nao_conformidade', 'fotos', 'obs_gerais']
  /** Tipos de campo do construtor (grupo "Formulário"). */
  const TIPOS_CAMPO = ['texto_curto', 'texto_longo', 'numero', 'data', 'hora', 'sim_nao', 'selecao_unica', 'selecao_multipla', 'lista', 'monetario', 'endereco', 'arquivo', 'foto', 'assinatura', 'checklist', 'localizacao']
  const COM_OPCOES = ['selecao_unica', 'selecao_multipla', 'lista', 'checklist']
  const temItens = (b) => b.tipo === 'nota_0_10' || b.tipo === 'conforme' || b.tipo === 'campos'
  /** Item como o construtor grava: só as chaves conhecidas, cada uma conferida. */
  function itemLimpo(b, i, id) {
    const it = { id, label: String(i.label).trim().slice(0, 300) }
    if (i.obrigatorio) it.obrigatorio = true
    if (String(i.ajuda ?? '').trim()) it.ajuda = String(i.ajuda).trim().slice(0, 300)
    if (b.tipo === 'campos') {
      it.campo = i.campo
      if (COM_OPCOES.includes(i.campo)) it.opcoes = [...new Set((i.opcoes ?? []).map((o) => String(o).trim()).filter(Boolean))].slice(0, 30)
    }
    if (b.tipo === 'conforme') {
      if (i.exigeFotoNC) it.exigeFotoNC = true
      if (['alta', 'media', 'baixa'].includes(i.gravidadeNC)) it.gravidadeNC = i.gravidadeNC
    }
    return it
  }
  function criteriosLimpos(c) {
    const n = Number(c?.notaMinima)
    return {
      notaMinima: Number.isFinite(n) && n > 0 && n <= 10 ? Math.round(n * 10) / 10 : null,
      reprovarComNcAlta: !!c?.reprovarComNcAlta,
      exigirAssinatura: !!c?.exigirAssinatura,
    }
  }
  /** O modelo na versão usada pela vistoria (as versões antigas ficam guardadas). */
  function modeloDaVistoria(d, v, alt = alteracoes()) {
    const atual = acharChecklist(d, v.modeloChecklistId) ?? d.padrao
    const versao = alt.patches[v.id]?.versaoChecklist ?? v.versaoChecklist
    return (alt.checklistVersoes ?? []).find((x) => x.id === v.modeloChecklistId && x.versao === versao) ?? atual
  }
  /** Resultado pelos critérios do modelo. Informa a análise; quem aprova é a pessoa. */
  function avaliarCriterios(modelo, respostas) {
    const cr = modelo?.criterios ?? {}
    const ok = respostas.filter((r) => r.resultado === 'ok').length
    const nok = respostas.filter((r) => r.resultado === 'nok').length
    const nota = ok + nok ? Math.round((ok / (ok + nok)) * 100) / 10 : null
    const motivos = []
    if (cr.notaMinima != null && nota != null && nota < cr.notaMinima) motivos.push(`Nota ${nota} abaixo da mínima ${cr.notaMinima}`)
    if (cr.reprovarComNcAlta) {
      const graves = respostas.filter((r) => r.resultado === 'nok' && r.gravidadeNC === 'alta')
      if (graves.length) motivos.push(`${graves.length} não conformidade${graves.length > 1 ? 's' : ''} de gravidade alta`)
    }
    return { nota, atende: motivos.length === 0, motivos, temCriterios: cr.notaMinima != null || !!cr.reprovarComNcAlta }
  }
  function validarChecklist(c) {
    if (!String(c?.nome ?? '').trim()) return erro(422, 'campos_obrigatorios', 'Dê um nome ao checklist.')
    if (!c?.autorId) return erro(422, 'campos_obrigatorios', 'Checklist sem autor (perfil do supervisor).')
    const blocos = Array.isArray(c.blocos) ? c.blocos : []
    const comItens = blocos.filter(temItens)
    if (!comItens.some((b) => (b.itens ?? []).some((i) => String(i.label ?? '').trim())))
      return erro(422, 'checklist_vazio', 'Inclua pelo menos um item para o fiscal responder.')
    if (blocos.some((b) => !TIPOS_BLOCO.includes(b.tipo))) return erro(422, 'tipo_invalido', 'Tipo de bloco desconhecido.')
    for (const b of blocos.filter((x) => x.tipo === 'campos'))
      for (const i of (b.itens ?? []).filter((x) => String(x.label ?? '').trim())) {
        if (!TIPOS_CAMPO.includes(i.campo)) return erro(422, 'campo_invalido', `Escolha o tipo do campo "${i.label}".`)
        if (COM_OPCOES.includes(i.campo) && (i.opcoes ?? []).filter((o) => String(o).trim()).length < 2)
          return erro(422, 'opcoes', `O campo "${i.label}" precisa de pelo menos 2 opções.`)
      }
    return null
  }
  const slug = (t, i) =>
    String(t)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40) || `item_${i + 1}`
  function salvarChecklist(d, id, c) {
    const alt = alteracoes()
    const antes = id ? alt.checklists.find((x) => x.id === id) : null
    const usados = new Set()
    const blocos = c.blocos.map((b, bi) => {
      let bid = String(b.id || slug(b.titulo, bi))
      while (usados.has(bid)) bid += '_'
      usados.add(bid)
      const itensUsados = new Set()
      return {
        id: bid,
        titulo: String(b.titulo ?? '').trim() || 'Sem título',
        tipo: b.tipo,
        emoji: null,
        cor: b.cor ?? null,
        obsLabel: null,
        obsPlaceholder: null,
        itens: (temItens(b) ? b.itens ?? [] : [])
          .filter((i) => String(i.label ?? '').trim())
          .map((i, ii) => {
            let iid = String(i.id || slug(i.label, ii))
            while (itensUsados.has(iid)) iid += '_'
            itensUsados.add(iid)
            return itemLimpo(b, i, iid)
          }),
      }
    })
    const agora = agoraISO()
    const modelo = {
      idExterno: null,
      sincronizadoEm: null,
      id: id ?? `CHK-${Date.now().toString(36).toUpperCase()}`,
      nome: String(c.nome).trim(),
      descricao: String(c.descricao ?? '').trim().slice(0, 1000) || null,
      categoria: String(c.categoria ?? '').trim().slice(0, 80) || null,
      orientacoes: String(c.orientacoes ?? '').trim().slice(0, 4000) || null,
      criterios: criteriosLimpos(c.criterios),
      segmento: String(c.segmento ?? 'Condomínio'),
      autorId: String(c.autorId),
      versao: antes ? antes.versao + 1 : 1,
      ativo: true,
      importado: false,
      locaisUsando: 0,
      totalItens: blocos.reduce((n, b) => n + b.itens.length, 0),
      criadoEm: antes?.criadoEm ?? agora,
      atualizadoEm: agora,
      atualizadoPor: String(c.autorId),
      enviadoEm: antes?.enviadoEm ?? null,
      blocos,
    }
    if (antes) alt.checklists = alt.checklists.map((x) => (x.id === id ? modelo : x))
    else alt.checklists.push(modelo)
    // cada versão fica guardada: vistorias feitas com ela continuam lendo exatamente o que o fiscal respondeu
    alt.checklistVersoes = [...(alt.checklistVersoes ?? []), modelo]
    gravar(alt)
    return [antes ? 200 : 201, modelo]
  }

  // ---------- regras ----------

  const agoraISO = () => {
    const d = new Date(Date.now() - 3 * 3600_000)
    return d.toISOString().slice(0, 19) + FUSO
  }
  const hojeISO = () => agoraISO().slice(0, 10)
  const diaDe = (v) => (v.checkin?.capturadoEm ?? v.previstoEm ?? v.cadastradaEm ?? '').slice(0, 10)

  /** agendada → atrasada quando passa 1 hora do previsto sem check-in. */
  const comAtraso = (v) => {
    if (v.situacao !== 'agendada' || !v.previstoEm) return v
    return Date.parse(v.previstoEm) + 60 * 60_000 < Date.now() ? { ...v, situacao: 'atrasada' } : v
  }

  function eventosDoDia(vistorias, dia, alt) {
    const ev = []
    for (const v of vistorias) {
      if (diaDe(v) !== dia) continue
      if (v.checkin?.capturadoEm) {
        const fora = v.checkin.foraDoRaio === true
        ev.push({
          id: `${v.id}-in`,
          em: v.checkin.capturadoEm,
          tipo: fora ? 'fora_raio' : 'checkin',
          fiscalId: v.fiscalId,
          localId: v.localId,
          vistoriaId: v.id,
          detalhe: v.checkin.distanciaM != null ? `a ${v.checkin.distanciaM} m do ponto` : 'sem medição de distância',
        })
      }
      if (v.checkout?.capturadoEm && ['concluida', 'aprovada', 'reavaliacao_pendente'].includes(v.situacao)) {
        ev.push({
          id: `${v.id}-out`,
          em: v.checkout.capturadoEm,
          tipo: 'concluida',
          fiscalId: v.fiscalId,
          localId: v.localId,
          vistoriaId: v.id,
          detalhe: v.pendencias > 0 ? `${v.pendencias} ${v.pendencias === 1 ? 'pendência' : 'pendências'}` : 'sem pendências',
        })
      }
    }
    for (const e of alt.eventos) if (e.em.slice(0, 10) === dia && !ev.some((x) => x.id === e.id)) ev.push(e)
    return ev.sort((a, b) => b.em.localeCompare(a.em))
  }

  /** Etiqueta de 12 meses de cada local, calculada pelas vistorias concluídas. */
  function historico(vistorias, ano) {
    const hoje = hojeISO()
    const mesAtual = Number(hoje.slice(5, 7)) - 1
    const anoAtual = Number(hoje.slice(0, 4))
    const feitas = new Map()
    let primeiro = null
    for (const v of vistorias) {
      const dia = diaDe(v)
      if (!dia || Number(dia.slice(0, 4)) !== ano) continue
      const m = Number(dia.slice(5, 7)) - 1
      if (primeiro === null || m < primeiro) primeiro = m
      if (!['concluida', 'aprovada', 'reavaliacao_pendente'].includes(v.situacao)) continue
      if (!feitas.has(v.localId)) feitas.set(v.localId, new Set())
      feitas.get(v.localId).add(m)
    }
    return (localId) =>
      Array.from({ length: 12 }, (_, m) => {
        if (feitas.get(localId)?.has(m)) return 'feita'
        if (ano > anoAtual || (ano === anoAtual && m > mesAtual)) return 'futura'
        // antes de o sistema registrar, ou no 1º mês (começou no meio dele: 22/06)
        if (primeiro === null || m <= primeiro) return 'sem_registro'
        return ano === anoAtual && m === mesAtual ? 'pendente' : 'vencida'
      })
  }

  function semanal(vistorias, n) {
    const fim = new Date(hojeISO() + 'T12:00:00' + FUSO)
    const seg = new Date(fim)
    seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7)) // segunda-feira desta semana
    const semanas = Array.from({ length: n }, (_, i) => {
      const d = new Date(seg)
      d.setDate(d.getDate() - (n - 1 - i) * 7)
      return d.toISOString().slice(0, 10)
    })
    const idx = (dia) => {
      for (let i = n - 1; i >= 0; i--) if (dia >= semanas[i]) return i
      return -1
    }
    const total = Array(n).fill(0)
    const conformes = Array(n).fill(0)
    for (const v of vistorias) {
      if (!['concluida', 'aprovada', 'reavaliacao_pendente'].includes(v.situacao)) continue
      const i = idx(diaDe(v))
      if (i < 0) continue
      total[i]++
      if (v.statusGeral === 'tudo_conforme' || (v.statusGeral == null && v.pendencias === 0)) conformes[i]++
    }
    return { semanas, total, conformes }
  }

  // ---------- rotas ----------

  const rotas = [
    ['GET', /^\/status$/, (d) => ({
      origem: 'sistema-integrado',
      sincronizadoEm: d.resumo.geradoEm,
      hoje: hojeISO(),
      agora: agoraISO(),
      raioPadraoM: RAIO_PADRAO_M,
      // endereços deste computador na rede local: o QR Code usa um deles para o celular abrir
      enderecosRede: enderecos(),
      naRede: naRede(),
      toleranciaAtrasoMin: 60,
      exigeLogin: exigirLogin,
    })],
    ['GET', /^\/pessoas$/, (d) => {
      const alt = alteracoes()
      const ids = new Set(d.pessoas.map((p) => p.id))
      const externos = (alt.externos ?? []).filter((c) => !ids.has(c.pessoaId)).map(pessoaDaConta)
      return [...d.pessoas, ...alt.contas.map(pessoaDaConta), ...externos]
    }],
    ['GET', /^\/fiscais$/, (d) => [...d.fiscais, ...alteracoes().contas.filter((c) => c.papel === 'fiscal' || c.fiscaliza).map(fiscalDaConta)]],

    // ── empresa: o responsável cria a conta e cadastra a empresa, os estabelecimentos e os fiscais ──
    ['GET', /^\/empresa$/, () => {
      const alt = alteracoes()
      return { empresa: alt.empresa, contas: alt.contas.map(contaPublica) }
    }],
    ['POST', /^\/empresa\/conta$/, (d, q, _, corpo) => {
      const alt = alteracoes()
      if (alt.empresa) return erro(409, 'empresa_existe', 'Já existe uma empresa cadastrada neste ambiente. Entre com o e-mail do responsável.')
      const tipo = corpo?.tipo === 'autonomo' ? 'autonomo' : 'empresa'
      const nome = String(corpo?.nome ?? '').trim()
      // o autônomo é a própria empresa: sem nome de negócio, vale o nome dele
      const empresa = String(corpo?.empresa ?? '').trim() || (tipo === 'autonomo' ? nome : '')
      const email = normEmail(corpo?.email)
      if (!nome || !empresa) return erro(422, 'campos_obrigatorios', tipo === 'autonomo' ? 'Informe o seu nome.' : 'Informe o seu nome e o nome da empresa.')
      if (!emailValido(email)) return erro(422, 'email_invalido', 'Informe um e-mail válido.')
      if (senhaFraca(corpo?.senha)) return erro(422, 'senha_fraca', 'A senha precisa ter pelo menos 6 caracteres.')
      if (emailEmUso(d, alt, email)) return erro(409, 'email_em_uso', 'Este e-mail já está cadastrado.')
      const pessoaId = `USR-${Date.now().toString(36).toUpperCase()}`
      const fiscaliza = tipo === 'autonomo' && !!corpo?.fiscaliza
      const conta = { pessoaId, nome, email, papel: 'central', fiscaliza, primeiroAcesso: false, criadaEm: agoraISO(), ...protegerSenha(corpo.senha) }
      alt.contas.push(conta)
      alt.empresa = { id: `EMP-${Date.now().toString(36).toUpperCase()}`, nome: empresa, tipo, cnpj: String(corpo?.documento ?? '').trim() || null, segmentos: [], responsavelId: pessoaId, concluida: false, criadaEm: agoraISO() }
      const token = abrirSessao(alt, pessoaId)
      gravar(alt)
      return [201, { empresa: alt.empresa, conta: contaPublica(conta), pessoa: pessoaDaConta(conta), token }]
    }],
    ['PUT', /^\/empresa$/, (d, q, _, corpo) => {
      const alt = alteracoes()
      if (!alt.empresa) return erro(404, 'sem_empresa', 'Cadastre a empresa primeiro.')
      const e = alt.empresa
      if (corpo?.nome != null) e.nome = String(corpo.nome).trim() || e.nome
      if (corpo?.cnpj !== undefined) e.cnpj = String(corpo.cnpj ?? '').trim() || null
      if (Array.isArray(corpo?.segmentos)) e.segmentos = segmentosLimpos(corpo.segmentos)
      if (corpo?.concluida != null) e.concluida = !!corpo.concluida
      if (corpo?.tipo === 'autonomo' || corpo?.tipo === 'empresa') e.tipo = corpo.tipo
      const dono = alt.contas.find((c) => c.pessoaId === e.responsavelId)
      if (dono && corpo?.fiscaliza != null) dono.fiscaliza = !!corpo.fiscaliza
      if (dono && e.tipo !== 'autonomo') dono.fiscaliza = false
      e.atualizadaEm = agoraISO()
      gravar(alt)
      return { empresa: e, contas: alt.contas.map(contaPublica), fiscalResponsavel: dono?.fiscaliza ? fiscalDaConta(dono) : null }
    }],
    ['POST', /^\/empresa\/fiscais$/, (d, q, _, corpo) => {
      const alt = alteracoes()
      if (!alt.empresa) return erro(404, 'sem_empresa', 'Cadastre a empresa primeiro.')
      const nome = String(corpo?.nome ?? '').trim()
      const email = normEmail(corpo?.email)
      const papel = corpo?.papel === 'gerente' ? 'gerente' : 'fiscal'
      if (papel === 'gerente' && alt.empresa.tipo === 'autonomo') return erro(422, 'autonomo_sem_gerente', 'Conta de autônomo cadastra só fiscais.')
      if (!nome) return erro(422, 'campos_obrigatorios', papel === 'gerente' ? 'Informe o nome do gerente.' : 'Informe o nome do fiscal.')
      if (!emailValido(email)) return erro(422, 'email_invalido', 'Informe um e-mail válido.')
      if (senhaFraca(corpo?.senha)) return erro(422, 'senha_fraca', 'A senha provisória precisa ter pelo menos 6 caracteres.')
      if (emailEmUso(d, alt, email)) return erro(409, 'email_em_uso', 'Este e-mail já está cadastrado.')
      const conta = {
        pessoaId: `${papel === 'gerente' ? 'GER' : 'FIS'}-${Date.now().toString(36).toUpperCase()}`,
        nome,
        email,
        papel,
        empresaId: alt.empresa.id,
        primeiroAcesso: true,
        criadaEm: agoraISO(),
        ...protegerSenha(corpo.senha),
      }
      alt.contas.push(conta)
      gravar(alt)
      return [201, { conta: contaPublica(conta), fiscal: papel === 'fiscal' ? fiscalDaConta(conta) : null, pessoa: pessoaDaConta(conta) }]
    }],
    ['DELETE', /^\/empresa\/fiscais\/([^/]+)$/, (d, q, [id]) => {
      const alt = alteracoes()
      const antes = alt.contas.length
      alt.contas = alt.contas.filter((c) => !(c.pessoaId === id && (c.papel === 'fiscal' || c.papel === 'gerente')))
      if (alt.contas.length === antes) return erro(404, 'nao_encontrado', 'Pessoa não encontrada.')
      delete alt.equipes[id]
      gravar(alt)
      return { ok: true }
    }],

    // ── entrada com e-mail e senha ──
    ['POST', /^\/auth\/entrar$/, (d, q, _, corpo) => {
      const alt = alteracoes()
      const c = alt.contas.find((x) => x.email === normEmail(corpo?.email))
      if (!c || !senhaConfere(c, corpo?.senha)) return erro(401, 'credenciais', 'E-mail ou senha incorretos.')
      // com a senha provisória ainda não há sessão: primeiro ele cria a própria senha
      if (c.primeiroAcesso) return contaPublica(c)
      const token = abrirSessao(alt, c.pessoaId)
      gravar(alt)
      return { ...contaPublica(c), token }
    }],
    // Ambiente de teste: as pessoas copiadas do sistema integrado entram sem senha (não há senha delas aqui).
    ['POST', /^\/auth\/teste$/, (d, q, _, corpo) => {
      const id = String(corpo?.pessoaId ?? '')
      if (id !== 'central' && !d.pessoas.some((p) => p.id === id)) return erro(404, 'nao_encontrado', 'Usuário de teste não existe.')
      const alt = alteracoes()
      const token = abrirSessao(alt, id)
      gravar(alt)
      return { pessoaId: id, token }
    }],
    ['POST', /^\/auth\/sair$/, (d, q, _, corpo, u, req) => {
      const alt = alteracoes()
      const h = hashToken(String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, ''))
      alt.sessoes = (alt.sessoes ?? []).filter((s) => s.hash !== h)
      gravar(alt)
      return { ok: true }
    }],
    ['GET', /^\/auth\/eu$/, (d, q, _, corpo, u) => u ?? erro(401, 'sem_sessao', 'Entre de novo.')],
    ['GET', /^\/auditoria$/, (d, q) => {
      const n = Math.min(500, Number(q.get('limite')) || 200)
      return (alteracoes().auditoria ?? []).slice(-n).reverse()
    }],
    ['POST', /^\/auth\/senha$/, (d, q, _, corpo) => {
      const alt = alteracoes()
      const c = alt.contas.find((x) => x.email === normEmail(corpo?.email))
      if (!c || !senhaConfere(c, corpo?.senhaAtual)) return erro(401, 'credenciais', 'E-mail ou senha incorretos.')
      if (senhaFraca(corpo?.novaSenha)) return erro(422, 'senha_fraca', 'A nova senha precisa ter pelo menos 6 caracteres.')
      if (String(corpo.novaSenha) === String(corpo.senhaAtual)) return erro(422, 'senha_igual', 'Escolha uma senha diferente da provisória.')
      Object.assign(c, protegerSenha(corpo.novaSenha), { primeiroAcesso: false, senhaTrocadaEm: agoraISO() })
      const token = abrirSessao(alt, c.pessoaId)
      gravar(alt)
      return { ...contaPublica(c), token }
    }],
    ['GET', /^\/locais$/, (d, q) => {
      if (q.get('incluir') !== 'historico') return todosLocais(d)
      const ano = Number(q.get('ano') ?? hojeISO().slice(0, 4))
      const h = historico(todasVistorias(d), ano)
      return todosLocais(d).map((l) => ({ ...l, historico: h(l.id) }))
    }],
    ['GET', /^\/checklists$/, (d, q) => {
      const lista = todosChecklists(d)
      return q.get('completo') ? lista : lista.map(({ blocos, ...r }) => r)
    }],
    ['GET', /^\/checklists\/padrao$/, (d) => d.padrao],
    ['GET', /^\/checklists\/([^/]+)$/, (d, q, [id]) => acharChecklist(d, id) ?? erro(404, 'nao_encontrado', 'Checklist não existe.')],
    ['GET', /^\/equipes$/, (d) => equipes(d)],
    ['GET', /^\/envios$/, () => alteracoes().envios.slice().reverse()],
    ['GET', /^\/vistorias$/, (d, q) => {
      const dia = q.get('data')
      const de = q.get('de')
      const ate = q.get('ate')
      return todasVistorias(d)
        .map(comAtraso)
        .filter((v) => {
          const x = diaDe(v)
          if (dia) return x === dia
          if (de && x < de) return false
          if (ate && x > ate) return false
          return true
        })
    }],
    ['GET', /^\/vistorias\/([^/]+)$/, (d, q, [id]) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      const alt = alteracoes()
      const modelo = modeloDaVistoria(d, v, alt)
      return {
        ...comAtraso(v),
        local: todosLocais(d).find((l) => l.id === v.localId) ?? null,
        fiscal: d.fiscais.find((f) => f.id === v.fiscalId) ?? null,
        blocos: modelo?.blocos ?? [],
        respostas: alt.patches[id]?.respostas ?? d.respostasPor.get(id) ?? [],
        evidencias: [
          ...(d.evidenciasPor.get(id) ?? []),
          ...alt.evidencias.filter((e) => e.vistoriaId === id && !e.retiradaEm).map((e) => ({ ...evidenciaPublica(e), legenda: e.legenda ?? e.itemId ?? 'Evidência' })),
        ],
        ocorrencias: todasOcorrencias(d, alt).filter((o) => o.vistoriaId === id),
      }
    }],
    ['GET', /^\/ocorrencias$/, (d, q) => {
      const s = q.get('status')
      const todas = todasOcorrencias(d)
      return todas
        .filter((o) => !s || o.status === s)
        .map((o) => ({ ...o, anteriores: anterioresNoLocal(todas, o) }))
        .sort((a, b) => (b.abertaEm ?? '').localeCompare(a.abertaEm ?? ''))
    }],
    ['GET', /^\/ocorrencias\/([^/]+)$/, (d, q, [id]) => {
      const todas = todasOcorrencias(d)
      const o = todas.find((x) => x.id === id)
      if (!o) return erro(404, 'nao_encontrado', 'Ocorrência não existe.')
      const doLocal = todas.filter((x) => x.localId === o.localId && x.id !== o.id).sort((a, b) => (b.abertaEm ?? '').localeCompare(a.abertaEm ?? ''))
      return { ...o, anteriores: anterioresNoLocal(todas, o), transicoes: TRANSICOES_OC[o.status] ?? [], doLocal: doLocal.slice(0, 20) }
    }],
    ['POST', /^\/ocorrencias$/, (d, q, _, corpo, u) => {
      const titulo = String(corpo?.titulo ?? '').trim()
      const localId = String(corpo?.localId ?? '')
      if (!titulo) return erro(422, 'campos_obrigatorios', 'Descreva o problema em uma frase.')
      if (!todosLocais(d).some((l) => l.id === localId)) return erro(422, 'local_invalido', 'Escolha o local.')
      const gravidade = GRAVIDADES.includes(corpo?.gravidade) ? corpo.gravidade : null
      if (!gravidade) return erro(422, 'gravidade', 'Escolha a gravidade.')
      const prazo = /^\d{4}-\d{2}-\d{2}$/.test(corpo?.prazo ?? '') ? corpo.prazo : diasDepois(7)
      const alt = alteracoes()
      const o = {
        id: `OCF-${Date.now().toString(36).toUpperCase()}`,
        vistoriaId: corpo?.vistoriaId || null,
        localId,
        blocoId: null,
        categoria: String(corpo?.categoria ?? '').trim() || 'Geral',
        item: titulo,
        titulo,
        descricao: String(corpo?.descricao ?? '').trim() || null,
        gravidade,
        status: 'aberta',
        abertaEm: agoraISO(),
        prazo,
        fiscalOrigem: u?.nome ?? null,
        registradaPor: u?.id ?? null,
        fotoUrl: null,
        origem: 'fiscalize',
        historico: [{ em: agoraISO(), de: null, para: 'aberta', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: null }],
        comentarios: [],
      }
      alt.ocorrencias.push(o)
      gravar(alt)
      return [201, o]
    }],
    ['POST', /^\/ocorrencias\/([^/]+)\/status$/, (d, q, [id], corpo, u) => {
      const o = todasOcorrencias(d).find((x) => x.id === id)
      if (!o) return erro(404, 'nao_encontrado', 'Ocorrência não existe.')
      const para = String(corpo?.para ?? '')
      if (!(TRANSICOES_OC[o.status] ?? []).includes(para)) return erro(409, 'transicao_invalida', 'Esta mudança de status não é permitida a partir do status atual.')
      const motivo = String(corpo?.motivo ?? '').trim()
      const extra = {}
      if (para === 'resolvida') {
        const resolucao = String(corpo?.resolucao ?? '').trim()
        if (resolucao.length < JUSTIFICATIVA_MIN) return erro(422, 'resolucao', `Descreva como foi resolvida (pelo menos ${JUSTIFICATIVA_MIN} letras).`)
        Object.assign(extra, { resolucao, resolvidaEm: agoraISO(), resolvidaPor: u?.id ?? null, fiscalResolucao: u?.nome ?? null })
      }
      if ((para === 'cancelada' || para === 'reaberta') && semJustificativa(motivo))
        return erro(422, 'justificativa', `Escreva o motivo (pelo menos ${JUSTIFICATIVA_MIN} letras).`)
      if (para === 'aguardando_providencias') {
        const providencias = String(corpo?.providencias ?? '').trim()
        if (!providencias) return erro(422, 'providencias', 'Diga quais providências são esperadas.')
        extra.providencias = providencias
        if (/^\d{4}-\d{2}-\d{2}$/.test(corpo?.prazo ?? '')) extra.prazo = corpo.prazo
      }
      if (para === 'reaberta') Object.assign(extra, { resolvidaEm: null, resolucao: null })
      const alt = alteracoes()
      mudarOcorrencia(alt, o, extra, u, para, motivo || null)
      gravar(alt)
      return { ...o, ...alt.ocorrenciasPatch[id] }
    }],
    ['POST', /^\/vistorias\/([^/]+)\/evidencias$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (!donoDa(u, v)) return erro(403, 'sem_permissao', 'Esta vistoria é de outro fiscal.')
      if (v.situacao !== 'andamento') return erro(409, 'transicao_invalida', 'Evidência se anexa durante a vistoria (depois do check-in, antes de concluir).')
      const tipo = TIPOS_EVIDENCIA[corpo?.tipo]
      if (!tipo) return erro(415, 'tipo_nao_aceito', 'Envie foto (JPG, PNG, WEBP), PDF ou vídeo MP4.')
      const buf = Buffer.from(String(corpo?.dados ?? ''), 'base64')
      if (!buf.length) return erro(422, 'arquivo_vazio', 'Arquivo vazio.')
      if (buf.length > MAX_EVIDENCIA) return erro(413, 'arquivo_grande', 'Arquivo maior que 15 MB.')
      if (!tipo.confere(buf)) return erro(415, 'tipo_nao_confere', 'O conteúdo do arquivo não corresponde ao tipo informado.')
      const hash = createHash('sha256').update(buf).digest('hex')
      const nomeArq = `${hash}.${tipo.ext}`
      // mesmo conteúdo = mesmo arquivo; nada é sobrescrito (gravado no fim do pedido)
      arquivosNovos.push([nomeArq, buf])
      const lat = Number.isFinite(corpo?.lat) ? corpo.lat : null
      const lng = Number.isFinite(corpo?.lng) ? corpo.lng : null
      const alt = alteracoes()
      const e = {
        id: `EVI-${Date.now().toString(36).toUpperCase()}-${hash.slice(0, 6)}`,
        vistoriaId: id,
        ocorrenciaId: corpo?.ocorrenciaId ?? null,
        itemId: String(corpo?.itemId ?? '').slice(0, 300) || null,
        tipo: corpo.tipo,
        nomeOriginal: String(corpo?.nome ?? nomeArq).slice(0, 200),
        caminho: nomeArq,
        tamanho: buf.length,
        hash,
        autorId: u?.id ?? null,
        autorNome: u?.nome ?? null,
        enviadaEm: agoraISO(),
        capturadaEm: typeof corpo?.capturadaEm === 'string' ? corpo.capturadaEm : null,
        legenda: String(corpo?.legenda ?? '').trim().slice(0, 500) || null,
        lat,
        lng,
        retiradaEm: null,
      }
      alt.evidencias.push(e)
      gravar(alt)
      return [201, evidenciaPublica(e)]
    }],
    ['GET', /^\/vistorias\/([^/]+)\/evidencias$/, (d, q, [id]) =>
      alteracoes().evidencias.filter((e) => e.vistoriaId === id && !e.retiradaEm).map(evidenciaPublica)],
    // retirar não apaga: marca, guarda quem e por quê, e o arquivo continua guardado
    ['POST', /^\/evidencias\/([^/]+)\/retirar$/, (d, q, [id], corpo, u) => {
      const alt = alteracoes()
      const e = alt.evidencias.find((x) => x.id === id)
      if (!e) return erro(404, 'nao_encontrado', 'Evidência não existe.')
      const v = todasVistorias(d).find((x) => x.id === e.vistoriaId)
      if (!v || v.situacao !== 'andamento') return erro(409, 'transicao_invalida', 'Só dá para retirar evidência com a vistoria em andamento.')
      if (u?.papel === 'fiscal' && e.autorId !== u.id) return erro(403, 'sem_permissao', 'Só quem enviou pode retirar.')
      Object.assign(e, { retiradaEm: agoraISO(), retiradaPor: u?.id ?? null, motivoRetirada: String(corpo?.motivo ?? '').trim() || null })
      gravar(alt)
      return evidenciaPublica(e)
    }],
    ['GET', /^\/evidencias\/([^/]+)\/arquivo$/, (d, q, [id]) => {
      const e = alteracoes().evidencias.find((x) => x.id === id)
      if (!e) return erro(404, 'nao_encontrado', 'Evidência não existe.')
      return { __arquivo: e.caminho, tipo: e.tipo }
    }],
    ['POST', /^\/ocorrencias\/([^/]+)\/comentarios$/, (d, q, [id], corpo, u) => {
      const o = todasOcorrencias(d).find((x) => x.id === id)
      if (!o) return erro(404, 'nao_encontrado', 'Ocorrência não existe.')
      const texto = String(corpo?.texto ?? '').trim()
      if (!texto) return erro(422, 'campos_obrigatorios', 'Escreva o comentário.')
      if (texto.length > 2000) return erro(422, 'muito_longo', 'Comentário com mais de 2000 letras.')
      const alt = alteracoes()
      const atual = alt.ocorrenciasPatch[id] ?? {}
      alt.ocorrenciasPatch[id] = { ...atual, comentarios: [...(atual.comentarios ?? o.comentarios ?? []), { em: agoraISO(), pessoaId: u?.id ?? null, nome: u?.nome ?? null, texto }] }
      gravar(alt)
      return { ...o, ...alt.ocorrenciasPatch[id] }
    }],
    ['GET', /^\/eventos$/, (d, q) => eventosDoDia(todasVistorias(d), q.get('data') ?? hojeISO(), alteracoes())],
    ['GET', /^\/relatorios\/semanal$/, (d, q) => {
      const s = semanal(todasVistorias(d), Number(q.get('semanas') ?? 8))
      const nc = new Map()
      for (const o of d.ocorrencias) {
        const titulo = grupoDoBloco(o.blocoId)
        nc.set(titulo, (nc.get(titulo) ?? 0) + 1)
      }
      return {
        semanas: s.semanas,
        vistoriasPorSemana: s.total,
        semPendenciaPorSemana: s.total.map((t, i) => (t ? Math.round((s.conformes[i] / t) * 100) : null)),
        naoConformidadesPorGrupo: [...nc].map(([grupo, total]) => ({ grupo, total })).sort((a, b) => b.total - a.total),
      }
    }],

    // ---- escrita (fica em fiscalize-local/alteracoes.json) ----
    ['PUT', /^\/equipes\/([^/]+)$/, (d, q, [id], corpo) => {
      const alt = alteracoes()
      if (!d.pessoas.some((p) => p.id === id && (p.papel === 'supervisor' || p.papel === 'gerente')) && !gestoresDaEmpresa(alt).includes(id))
        return erro(404, 'nao_encontrado', 'Supervisor não existe.')
      alt.equipes[id] = {
        fiscais: Array.isArray(corpo?.fiscais) ? corpo.fiscais.map(String) : [],
        segmentos: segmentosLimpos(corpo?.segmentos).length ? segmentosLimpos(corpo.segmentos) : ['Condomínio'],
      }
      gravar(alt)
      return equipes(d, alt)[id]
    }],
    ['POST', /^\/checklists$/, (d, q, _, corpo) => validarChecklist(corpo) ?? salvarChecklist(d, null, corpo)],
    ['PUT', /^\/checklists\/([^/]+)$/, (d, q, [id], corpo) => {
      const alt = alteracoes()
      if (!alt.checklists.some((c) => c.id === id))
        return erro(409, 'somente_leitura', 'Este checklist veio do sistema integrado. Duplique para editar.')
      return validarChecklist(corpo) ?? salvarChecklist(d, id, corpo)
    }],
    ['POST', /^\/checklists\/([^/]+)\/enviar$/, (d, q, [id], corpo) => {
      const alt = alteracoes()
      const modelo = alt.checklists.find((c) => c.id === id)
      if (!modelo) return erro(404, 'nao_encontrado', 'Só checklists montados no Fiscalize ON podem ser enviados.')
      const supervisorId = corpo?.supervisorId ?? modelo.autorId
      const alvo = locaisDoSupervisor(d, alt, supervisorId, modelo.segmento)
      for (const l of alvo) alt.locaisPatch[l.id] = { ...alt.locaisPatch[l.id], modeloChecklistId: id }
      const eq = equipes(d, alt)[supervisorId]
      const envio = {
        id: `ENV-${Date.now().toString(36).toUpperCase()}`,
        checklistId: id,
        checklistNome: modelo.nome,
        versao: modelo.versao,
        supervisorId,
        segmento: modelo.segmento,
        locais: alvo.map((l) => l.id),
        fiscais: eq?.fiscais ?? [],
        enviadoEm: agoraISO(),
      }
      alt.envios.push(envio)
      modelo.enviadoEm = envio.enviadoEm
      gravar(alt)
      return envio
    }],
    ['GET', /^\/checklists\/([^/]+)\/alcance$/, (d, q, [id]) => {
      const modelo = acharChecklist(d, id)
      if (!modelo) return erro(404, 'nao_encontrado', 'Checklist não existe.')
      const supervisorId = q.get('supervisorId') ?? modelo.autorId
      const alt = alteracoes()
      return {
        locais: locaisDoSupervisor(d, alt, supervisorId, modelo.segmento ?? 'Condomínio').map((l) => ({ id: l.id, nome: l.nome })),
        fiscais: equipes(d, alt)[supervisorId]?.fiscais ?? [],
      }
    }],
    ['POST', /^\/locais$/, (d, q, _, corpo) => {
      const nome = String(corpo?.nome ?? '').trim()
      if (!nome) return erro(422, 'campos_obrigatorios', 'Informe o nome do estabelecimento.')
      const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v))
      const raio = num(corpo?.raioM)
      const tipoEst = String(corpo?.tipo ?? '').trim() || 'Outro'
      // sem escolha explícita: o último checklist que este supervisor enviou para o segmento
      const enviado = alteracoes().envios.filter((e) => e.supervisorId === corpo?.supervisorId && e.segmento === tipoEst).at(-1)?.checklistId
      const pedido = corpo?.modeloChecklistId || enviado
      const modelo = pedido && acharChecklist(d, pedido) ? pedido : 'CHK-PADRAO'
      const alt = alteracoes()
      const novo = {
        empresaId: alt.empresa?.id ?? null,
        idExterno: null,
        sincronizadoEm: null,
        id: `LOC-${Date.now().toString(36).toUpperCase()}`,
        nome,
        tipo: String(corpo?.tipo ?? '').trim() || null,
        endereco: String(corpo?.endereco ?? '').trim(),
        bairro: String(corpo?.bairro ?? '').trim() || null,
        municipio: null,
        uf: null,
        cep: null,
        lat: num(corpo?.lat),
        lng: num(corpo?.lng),
        raioM: raio,
        raioEfetivoM: raio ?? RAIO_PADRAO_M,
        fiscalId: corpo?.fiscalId || null,
        supervisorId: corpo?.supervisorId || null,
        particularidades: null,
        modeloChecklistId: modelo,
        tipoEstabelecimento: tipoEst,
        ativo: true,
        cadastradoEm: agoraISO(),
      }
      alt.locais.push(novo)
      gravar(alt)
      return [201, novo]
    }],
    ['POST', /^\/vistorias$/, (d, q, _, corpo, u) => {
      const { localId, fiscalId, previstoEm } = corpo ?? {}
      if (!localId || !fiscalId || !previstoEm) return erro(422, 'campos_obrigatorios', 'Informe local, fiscal e horário.')
      if (!todosLocais(d).some((l) => l.id === localId)) return erro(422, 'local_invalido', 'Local não existe.')
      const alt = alteracoes()
      const nova = novaVistoria(d, corpo, u)
      alt.novas.push(nova)
      gravar(alt)
      return [201, nova]
    }],
    // o fiscal confirma que recebeu e vai fazer (o check-in também conta como aceite)
    ['POST', /^\/vistorias\/([^/]+)\/aceitar$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (!donoDa(u, v)) return erro(403, 'sem_permissao', 'Esta vistoria é de outro fiscal.')
      if (!['agendada', 'atrasada'].includes(comAtraso(v).situacao)) return erro(409, 'transicao_invalida', 'Só dá para aceitar vistoria ainda não iniciada.')
      if (v.aceitaEm) return v
      const alt = alteracoes()
      const h = alt.patches[id]?.historico ?? v.historico ?? []
      alt.patches[id] = { ...alt.patches[id], aceitaEm: agoraISO(), historico: [...h, { em: agoraISO(), de: v.situacao, para: 'aceita', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: null }] }
      gravar(alt)
      return { ...v, ...alt.patches[id] }
    }],
    // ── ambiente do autônomo ──
    ['GET', /^\/negocio\/resumo$/, (d) => resumoNegocio(d, alteracoes())],
    ['GET', /^\/negocio\/clientes$/, (d) => {
      const alt = alteracoes()
      const ls = todosLocais(d, alt)
      return alt.clientes.map((c) => ({ ...c, locais: ls.filter((l) => l.clienteId === c.id).map((l) => ({ id: l.id, nome: l.nome })) }))
    }],
    ['POST', /^\/negocio\/clientes$/, (d, q, _, corpo) => {
      if (!so(corpo?.nome, 120)) return erro(422, 'campos_obrigatorios', 'Informe o nome do cliente.')
      if (corpo?.email && !emailValido(normEmail(corpo.email))) return erro(422, 'email_invalido', 'E-mail inválido.')
      const alt = alteracoes()
      const c = { id: `CLI-F${Date.now().toString(36).toUpperCase()}`, criadoEm: agoraISO(), ...clienteLimpo(corpo) }
      alt.clientes.push(c)
      gravar(alt)
      return [201, { ...c, locais: [] }]
    }],
    ['PUT', /^\/negocio\/clientes\/([^/]+)$/, (d, q, [id], corpo) => {
      const alt = alteracoes()
      const i = alt.clientes.findIndex((c) => c.id === id)
      if (i < 0) return erro(404, 'nao_encontrado', 'Cliente não existe.')
      if (corpo?.email && !emailValido(normEmail(corpo.email))) return erro(422, 'email_invalido', 'E-mail inválido.')
      alt.clientes[i] = { ...clienteLimpo(corpo, alt.clientes[i]), atualizadoEm: agoraISO() }
      gravar(alt)
      return alt.clientes[i]
    }],
    // liga (ou solta) um estabelecimento ao cliente
    ['POST', /^\/negocio\/clientes\/([^/]+)\/locais$/, (d, q, [id], corpo) => {
      const alt = alteracoes()
      if (!alt.clientes.some((c) => c.id === id)) return erro(404, 'nao_encontrado', 'Cliente não existe.')
      const l = todosLocais(d, alt).find((x) => x.id === corpo?.localId)
      if (!l) return erro(422, 'local_invalido', 'Local não existe.')
      alt.locaisPatch[l.id] = { ...alt.locaisPatch[l.id], clienteId: corpo?.soltar ? null : id }
      gravar(alt)
      return { ok: true }
    }],
    ['GET', /^\/negocio\/servicos$/, () => alteracoes().servicos],
    ['POST', /^\/negocio\/servicos$/, (d, q, _, corpo) => {
      const nome = so(corpo?.nome, 120)
      const preco = centavos(corpo?.preco)
      if (!nome) return erro(422, 'campos_obrigatorios', 'Dê um nome ao serviço.')
      if (preco == null) return erro(422, 'valor', 'Preço inválido.')
      const alt = alteracoes()
      const s = { id: `SRV-${Date.now().toString(36).toUpperCase()}`, nome, descricao: so(corpo?.descricao, 500), preco, duracaoMin: Math.max(0, Math.min(1440, Number(corpo?.duracaoMin) || 60)), modeloChecklistId: corpo?.modeloChecklistId || null, ativo: true, criadoEm: agoraISO() }
      alt.servicos.push(s)
      gravar(alt)
      return [201, s]
    }],
    ['PUT', /^\/negocio\/servicos\/([^/]+)$/, (d, q, [id], corpo) => {
      const alt = alteracoes()
      const s = alt.servicos.find((x) => x.id === id)
      if (!s) return erro(404, 'nao_encontrado', 'Serviço não existe.')
      if (corpo?.nome != null) s.nome = so(corpo.nome, 120) ?? s.nome
      if (corpo?.descricao !== undefined) s.descricao = so(corpo.descricao, 500)
      if (corpo?.preco != null) {
        const p = centavos(corpo.preco)
        if (p == null) return erro(422, 'valor', 'Preço inválido.')
        s.preco = p
      }
      if (corpo?.ativo != null) s.ativo = !!corpo.ativo
      s.atualizadoEm = agoraISO()
      gravar(alt)
      return s
    }],
    ['GET', /^\/negocio\/lancamentos$/, () => alteracoes().lancamentos.slice().reverse()],
    ['POST', /^\/negocio\/lancamentos$/, (d, q, _, corpo, u) => {
      const tipo = corpo?.tipo === 'despesa' ? 'despesa' : corpo?.tipo === 'receita' ? 'receita' : null
      const valor = centavos(corpo?.valor)
      const descricao = so(corpo?.descricao, 200)
      if (!tipo) return erro(422, 'tipo', 'Receita ou despesa?')
      if (!descricao) return erro(422, 'campos_obrigatorios', 'Descreva o lançamento.')
      if (!valor) return erro(422, 'valor', 'Informe um valor maior que zero.')
      const alt = alteracoes()
      if (corpo?.clienteId && !alt.clientes.some((c) => c.id === corpo.clienteId)) return erro(422, 'cliente', 'Cliente não existe.')
      if (corpo?.vistoriaId && alt.lancamentos.some((l) => l.vistoriaId === corpo.vistoriaId && l.status !== 'cancelado'))
        return erro(409, 'ja_cobrada', 'Esta vistoria já tem cobrança.')
      const pago = !!corpo?.pago
      const l = {
        id: `LAN-${Date.now().toString(36).toUpperCase()}`,
        tipo,
        descricao,
        valor,
        categoria: so(corpo?.categoria, 60),
        clienteId: corpo?.clienteId || null,
        servicoId: corpo?.servicoId || null,
        vistoriaId: corpo?.vistoriaId || null,
        vencimento: dataValida(corpo?.vencimento) ? corpo.vencimento : hojeISO(),
        status: pago ? 'pago' : 'pendente',
        pagoEm: pago ? agoraISO() : null,
        formaPagamento: pago ? so(corpo?.formaPagamento, 40) : null,
        criadoEm: agoraISO(),
        criadoPor: u?.id ?? null,
        historico: [{ em: agoraISO(), de: null, para: pago ? 'pago' : 'pendente', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: null }],
      }
      alt.lancamentos.push(l)
      gravar(alt)
      return [201, l]
    }],
    ['POST', /^\/negocio\/lancamentos\/([^/]+)\/(pagar|cancelar)$/, (d, q, [id, acao], corpo, u) => {
      const alt = alteracoes()
      const l = alt.lancamentos.find((x) => x.id === id)
      if (!l) return erro(404, 'nao_encontrado', 'Lançamento não existe.')
      if (l.status !== 'pendente') return erro(409, 'transicao_invalida', 'Só lançamento pendente pode ser pago ou cancelado.')
      // lançamento não se apaga: cancela com motivo e fica no histórico
      if (acao === 'cancelar' && semJustificativa(corpo?.motivo)) return erro(422, 'justificativa', `Escreva o motivo (pelo menos ${JUSTIFICATIVA_MIN} letras).`)
      const para = acao === 'pagar' ? 'pago' : 'cancelado'
      Object.assign(l, acao === 'pagar' ? { pagoEm: agoraISO(), formaPagamento: so(corpo?.formaPagamento, 40) } : { canceladoEm: agoraISO(), motivoCancelamento: String(corpo.motivo).trim() })
      l.historico = [...(l.historico ?? []), { em: agoraISO(), de: l.status, para, pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: acao === 'cancelar' ? l.motivoCancelamento : null }]
      l.status = para
      gravar(alt)
      return l
    }],
    // ── relatório por link seguro (com validade; pode ser revogado) ──
    ['POST', /^\/vistorias\/([^/]+)\/compartilhar$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (!['concluida', 'aprovada'].includes(v.situacao)) return erro(409, 'transicao_invalida', 'Só dá para compartilhar vistoria concluída.')
      const dias = Math.max(1, Math.min(90, Math.round(Number(corpo?.dias) || 7)))
      const alt = alteracoes()
      const token = randomBytes(24).toString('base64url')
      const ano = hojeISO().slice(0, 4)
      const l = {
        id: `LNK-${Date.now().toString(36).toUpperCase()}`,
        hash: hashToken(token),
        vistoriaId: id,
        codigo: `REL-${ano}-${String(alt.links.filter((x) => x.codigo.startsWith(`REL-${ano}`)).length + 1).padStart(4, '0')}`,
        criadoEm: agoraISO(),
        criadoPor: u?.id ?? null,
        expiraEm: new Date(Date.now() + dias * 864e5).toISOString(),
        revogadoEm: null,
        acessos: 0,
        ultimoAcesso: null,
      }
      alt.links.push(l)
      gravar(alt)
      // o token só existe nesta resposta: aqui fica guardado apenas o hash
      return [201, { ...l, hash: undefined, token }]
    }],
    ['GET', /^\/vistorias\/([^/]+)\/links$/, (d, q, [id]) => alteracoes().links.filter((l) => l.vistoriaId === id).map((l) => ({ ...l, hash: undefined }))],
    ['POST', /^\/links\/([^/]+)\/revogar$/, (d, q, [id], corpo, u) => {
      const alt = alteracoes()
      const l = alt.links.find((x) => x.id === id)
      if (!l) return erro(404, 'nao_encontrado', 'Link não existe.')
      if (!l.revogadoEm) Object.assign(l, { revogadoEm: agoraISO(), revogadoPor: u?.id ?? null })
      gravar(alt)
      return { ...l, hash: undefined }
    }],
    // ── público: quem tem o link vê o relatório, sem login ──
    ['GET', /^\/publico\/relatorio\/([A-Za-z0-9_-]{20,})$/, (d, q, [token]) => {
      const alt = alteracoes()
      const l = linkValido(alt, token)
      if (!l) return erro(404, 'link_invalido', 'Este link não existe, expirou ou foi revogado.')
      l.acessos = (l.acessos ?? 0) + 1
      l.ultimoAcesso = agoraISO()
      gravar(alt)
      return relatorioPublico(d, l, alt) ?? erro(404, 'link_invalido', 'Relatório indisponível.')
    }],
    ['GET', /^\/publico\/relatorio\/([A-Za-z0-9_-]{20,})\/foto\/([^/]+)$/, (d, q, [token, evId]) => {
      const alt = alteracoes()
      const l = linkValido(alt, token)
      const e = l && alt.evidencias.find((x) => x.id === evId && x.vistoriaId === l.vistoriaId && !x.retiradaEm && x.tipo.startsWith('image/'))
      if (!e) return erro(404, 'link_invalido', 'Foto indisponível.')
      return { __arquivo: e.caminho, tipo: e.tipo }
    }],
    ['GET', /^\/ordens$/, (d) => {
      const todas = todasVistorias(d)
      return (alteracoes().ordens ?? []).map((o) => ordemCompleta(d, o, todas)).reverse()
    }],
    ['GET', /^\/ordens\/([^/]+)$/, (d, q, [id]) => {
      const o = (alteracoes().ordens ?? []).find((x) => x.id === id)
      return o ? ordemCompleta(d, o) : erro(404, 'nao_encontrado', 'Ordem de serviço não existe.')
    }],
    ['POST', /^\/ordens$/, (d, q, _, corpo, u) => {
      const localId = String(corpo?.localId ?? '')
      const tipoServico = String(corpo?.tipoServico ?? '').trim()
      if (!todosLocais(d).some((l) => l.id === localId)) return erro(422, 'local_invalido', 'Escolha o local.')
      if (!tipoServico) return erro(422, 'campos_obrigatorios', 'Diga o tipo de serviço.')
      if (!PRIORIDADES.includes(corpo?.prioridade)) return erro(422, 'prioridade', 'Escolha a prioridade.')
      if (!dataValida(corpo?.prazo)) return erro(422, 'prazo', 'Informe o prazo.')
      if (corpo.prazo < hojeISO()) return erro(422, 'prazo', 'O prazo não pode ser no passado.')
      const alt = alteracoes()
      const ano = hojeISO().slice(0, 4)
      const seq = (alt.ordens ?? []).filter((o) => o.numero.startsWith(`OS-${ano}-`)).length + 1
      const o = {
        id: `ORD-${Date.now().toString(36).toUpperCase()}`,
        numero: `OS-${ano}-${String(seq).padStart(4, '0')}`,
        solicitante: String(corpo?.solicitante ?? '').trim().slice(0, 120) || null,
        localId,
        tipoServico: tipoServico.slice(0, 120),
        descricao: String(corpo?.descricao ?? '').trim().slice(0, 2000) || null,
        prioridade: corpo.prioridade,
        prazo: corpo.prazo,
        responsavelId: u?.id ?? null,
        responsavelNome: u?.nome ?? null,
        fiscalSugeridoId: corpo?.fiscalId || null,
        abertaEm: agoraISO(),
        status: 'aberta',
        historico: [{ em: agoraISO(), de: null, para: 'aberta', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: null }],
      }
      alt.ordens = [...(alt.ordens ?? []), o]
      gravar(alt)
      return [201, ordemCompleta(d, o)]
    }],
    ['POST', /^\/ordens\/([^/]+)\/vistorias$/, (d, q, [id], corpo, u) => {
      const alt = alteracoes()
      const o = (alt.ordens ?? []).find((x) => x.id === id)
      if (!o) return erro(404, 'nao_encontrado', 'Ordem de serviço não existe.')
      if (o.status === 'cancelada') return erro(409, 'transicao_invalida', 'Ordem cancelada não gera vistoria.')
      if (!corpo?.fiscalId || !corpo?.previstoEm) return erro(422, 'campos_obrigatorios', 'Escolha o fiscal e o dia e horário.')
      const nova = novaVistoria(d, { localId: o.localId, fiscalId: corpo.fiscalId, previstoEm: corpo.previstoEm, prioridade: o.prioridade, prazo: o.prazo, ordemId: o.id, modeloChecklistId: corpo.modeloChecklistId }, u)
      alt.novas.push(nova)
      gravar(alt)
      return [201, nova]
    }],
    ['POST', /^\/ordens\/([^/]+)\/cancelar$/, (d, q, [id], corpo, u) => {
      const alt = alteracoes()
      const o = (alt.ordens ?? []).find((x) => x.id === id)
      if (!o) return erro(404, 'nao_encontrado', 'Ordem de serviço não existe.')
      const atual = ordemCompleta(d, o)
      if (['concluida', 'cancelada'].includes(atual.status)) return erro(409, 'transicao_invalida', 'Esta ordem já foi encerrada.')
      if (semJustificativa(corpo?.motivo)) return erro(422, 'justificativa', `Escreva o motivo do cancelamento (pelo menos ${JUSTIFICATIVA_MIN} letras).`)
      if (atual.vistorias.some((v) => v.situacao === 'andamento')) return erro(409, 'em_andamento', 'Há vistoria em andamento nesta ordem. Espere concluir ou cancele a vistoria antes.')
      const motivo = String(corpo.motivo).trim()
      o.status = 'cancelada'
      o.canceladaEm = agoraISO()
      o.motivoCancelamento = motivo
      o.historico = [...(o.historico ?? []), { em: agoraISO(), de: atual.status, para: 'cancelada', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo }]
      // as vistorias ainda não iniciadas da ordem são canceladas junto, com o mesmo motivo
      for (const v of todasVistorias(d).filter((x) => x.ordemId === id && ['agendada', 'atrasada'].includes(comAtraso(x).situacao)))
        mudarSituacao(alt, v, 'cancelada', u, { canceladaEm: agoraISO(), canceladaPor: u?.id ?? null, motivoCancelamento: motivo }, `Ordem cancelada: ${motivo}`)
      gravar(alt)
      return ordemCompleta(d, o)
    }],
    ['POST', /^\/vistorias\/([^/]+)\/checkin$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (!donoDa(u, v)) return erro(403, 'sem_permissao', 'Esta vistoria é de outro fiscal.')
      if (!['agendada', 'atrasada'].includes(comAtraso(v).situacao)) return erro(409, 'transicao_invalida', 'Esta vistoria já teve check-in.')
      const local = todosLocais(d).find((l) => l.id === v.localId)
      const raio = local?.raioEfetivoM ?? RAIO_PADRAO_M
      // Na simulação o celular manda a distância escolhida no controle deslizante da tela de campo.
      // Com GPS real, o servidor calcula a distância a partir de lat/lng (Haversine).
      const distanciaM = corpo?.distanciaSimuladaM ?? (local?.lat != null && corpo?.lat != null ? haversine(local, corpo) : null)
      const em = corpo?.capturadoEm ?? agoraISO()
      const checkin = {
        capturadoEm: em,
        recebidoEm: agoraISO(),
        lat: corpo?.lat ?? null,
        lng: corpo?.lng ?? null,
        distanciaM,
        precisaoM: corpo?.precisaoM ?? null,
        foraDoRaio: distanciaM == null ? null : distanciaM > raio,
        semCoordenada: local?.lat == null,
        raioAplicadoM: raio,
      }
      const alt = alteracoes()
      const modeloAgora = acharChecklist(d, v.modeloChecklistId) ?? d.padrao
      mudarSituacao(alt, v, 'andamento', u, { checkin, versaoChecklist: modeloAgora?.versao ?? v.versaoChecklist ?? 1, aceitaEm: alt.patches[id]?.aceitaEm ?? v.aceitaEm ?? agoraISO() })
      gravar(alt)
      return { ...v, ...alt.patches[id] }
    }],
    // Andamento ao vivo: o celular do fiscal manda o resumo do que já respondeu, e o painel da gestão acompanha.
    ['POST', /^\/vistorias\/([^/]+)\/progresso$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (!donoDa(u, v)) return erro(403, 'sem_permissao', 'Esta vistoria é de outro fiscal.')
      if (v.situacao !== 'andamento') return erro(409, 'transicao_invalida', 'A vistoria não está em andamento.')
      const alt = alteracoes()
      const grupos = Array.isArray(corpo?.grupos)
        ? corpo.grupos.map((g) => ({ nome: String(g.nome ?? ''), total: Number(g.total) || 0, feitos: Number(g.feitos) || 0, nok: Number(g.nok) || 0 }))
        : []
      alt.patches[id] = { ...alt.patches[id], progresso: { grupos, grupoAtual: corpo?.grupoAtual ?? null, atualizadoEm: agoraISO() } }
      gravar(alt)
      return { ...v, ...alt.patches[id] }
    }],
    ['POST', /^\/vistorias\/([^/]+)\/concluir$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (!donoDa(u, v)) return erro(403, 'sem_permissao', 'Esta vistoria é de outro fiscal.')
      if (v.situacao !== 'andamento') return erro(409, 'transicao_invalida', 'A vistoria não está em andamento.')
      const alt = alteracoes()
      const modelo = modeloDaVistoria(d, v, alt)
      const itensModelo = (modelo?.blocos ?? []).flatMap((b) => (b.itens ?? []).map((i) => ({ ...i, blocoId: b.id, bloco: b })))
      const doItem = (r) => itensModelo.find((i) => i.blocoId === r.blocoId && i.id === r.itemId)
      const valorOk = (x) => (Array.isArray(x) ? x.length > 0 : x != null && String(x).trim() !== '')
      const respostas = (Array.isArray(corpo?.respostas) ? corpo.respostas : []).map((r) => ({
        blocoId: r.blocoId ?? null,
        itemId: r.itemId ?? null,
        label: r.label ?? null,
        resultado: ['ok', 'nok', 'na'].includes(r.resultado) ? r.resultado : null,
        nota: Number.isFinite(r.nota) ? r.nota : null,
        observacao: r.observacao ?? null,
        valor: Array.isArray(r.valor) ? r.valor.map(String).slice(0, 50) : r.valor == null ? null : String(r.valor).slice(0, 4000),
        campo: doItem(r)?.campo ?? null,
        gravidadeNC: doItem(r)?.gravidadeNC ?? null,
      }))
      const evid = alt.evidencias.filter((e) => e.vistoriaId === id && !e.retiradaEm)
      const temEvidencia = (itemId) => evid.some((e) => e.itemId === itemId)
      // regras do modelo, conferidas aqui (a tela também avisa, mas quem decide é o servidor)
      const faltando = itensModelo.filter((i) => {
        if (!i.obrigatorio) return false
        const r = respostas.find((x) => x.blocoId === i.blocoId && x.itemId === i.id)
        if (i.campo === 'foto' || i.campo === 'arquivo' || i.campo === 'assinatura') return !temEvidencia(i.id)
        return !r || (r.resultado == null && r.nota == null && !valorOk(r.valor))
      })
      if (faltando.length)
        return erro(422, 'obrigatorios', `Falta responder: ${faltando.slice(0, 4).map((i) => i.label).join('; ')}${faltando.length > 4 ? ` e mais ${faltando.length - 4}` : ''}.`)
      const semFoto = respostas.filter((r) => r.resultado === 'nok' && doItem(r)?.exigeFotoNC && !temEvidencia(r.itemId))
      if (semFoto.length) return erro(422, 'foto_obrigatoria', `Anexe foto da não conformidade: ${semFoto.map((r) => r.label).join('; ')}.`)
      if (modelo?.criterios?.exigirAssinatura && !temEvidencia('__assinatura')) return erro(422, 'assinatura', 'Este checklist exige a assinatura no final.')
      const nok = respostas.filter((r) => r.resultado === 'nok').length
      // cada não conformidade vira uma ocorrência aberta, com prazo e o seu próprio ciclo
      respostas
        .filter((r) => r.resultado === 'nok')
        .forEach((r, i) => {
          const titulo = String(r.label ?? r.itemId ?? 'Item não conforme')
          alt.ocorrencias.push({
            id: `OCF-${Date.now().toString(36).toUpperCase()}-${i + 1}`,
            vistoriaId: id,
            localId: v.localId,
            blocoId: r.blocoId ?? null,
            categoria: r.blocoId ?? 'Geral',
            item: titulo,
            titulo,
            descricao: r.observacao ?? null,
            gravidade: r.gravidadeNC ?? 'media',
            status: 'aberta',
            abertaEm: agoraISO(),
            prazo: diasDepois(r.gravidadeNC === 'alta' ? 3 : 7),
            fiscalOrigem: u?.nome ?? null,
            registradaPor: u?.id ?? null,
            fotoUrl: null,
            origem: 'fiscalize',
            historico: [{ em: agoraISO(), de: null, para: 'aberta', pessoaId: u?.id ?? null, nome: u?.nome ?? null, motivo: 'Não conformidade na vistoria' }],
            comentarios: [],
          })
        })
      mudarSituacao(alt, v, 'concluida', u)
      alt.patches[id] = {
        ...alt.patches[id],
        checkout: { capturadoEm: corpo?.capturadoEm ?? agoraISO(), distanciaM: null, foraDoRaio: null },
        respostas: respostas.map((r, i) => ({ id: `${id}-R${i + 1}`, vistoriaId: id, ...r })),
        totalItens: respostas.length,
        itensOk: respostas.filter((r) => r.resultado === 'ok').length,
        itensNok: nok,
        pendencias: nok,
        statusGeral: nok ? 'atencao' : 'tudo_conforme',
        criterios: avaliarCriterios(modelo, respostas),
      }
      gravar(alt)
      return { ...v, ...alt.patches[id] }
    }],
    ['POST', /^\/vistorias\/([^/]+)\/(aprovar|devolver)$/, (d, q, [id, acao], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      if (v.situacao !== 'concluida') return erro(409, 'transicao_invalida', 'Só vistorias concluídas podem ser aprovadas ou devolvidas.')
      // devolver sem dizer o porquê não vale: o fiscal precisa saber o que corrigir
      if (acao === 'devolver' && semJustificativa(corpo?.motivo)) return erro(422, 'justificativa', `Escreva o motivo da devolução (pelo menos ${JUSTIFICATIVA_MIN} letras).`)
      const alt = alteracoes()
      if (acao === 'aprovar') mudarSituacao(alt, v, 'aprovada', u, { aprovadaEm: agoraISO(), aprovadaPor: u?.id ?? null, aprovadaPorNome: u?.nome ?? null })
      else mudarSituacao(alt, v, 'reavaliacao_pendente', u, { motivoDevolucao: String(corpo.motivo).trim() }, String(corpo.motivo).trim())
      gravar(alt)
      return { ...v, ...alt.patches[id] }
    }],
    ['POST', /^\/vistorias\/([^/]+)\/cancelar$/, (d, q, [id], corpo, u) => {
      const v = todasVistorias(d).find((x) => x.id === id)
      if (!v) return erro(404, 'nao_encontrado', 'Vistoria não existe.')
      const atual = comAtraso(v).situacao
      if (!['agendada', 'atrasada', 'andamento'].includes(atual)) return erro(409, 'transicao_invalida', 'Só dá para cancelar vistoria agendada, atrasada ou em andamento.')
      if (semJustificativa(corpo?.motivo)) return erro(422, 'justificativa', `Escreva o motivo do cancelamento (pelo menos ${JUSTIFICATIVA_MIN} letras).`)
      const alt = alteracoes()
      const motivo = String(corpo.motivo).trim()
      mudarSituacao(alt, v, 'cancelada', u, { canceladaEm: agoraISO(), canceladaPor: u?.id ?? null, motivoCancelamento: motivo }, motivo)
      gravar(alt)
      return { ...v, ...alt.patches[id] }
    }],
  ]

  /** Um pedido por vez: as alterações são lidas no começo e salvas no fim. */
  let fila = Promise.resolve()

  /**
   * Atende um pedido a /api/v1. pedido: { metodo, url (caminho + query, sem /api/v1),
   * headers (minúsculos), corpo (já lido como JSON ou null) }.
   * Devolve { status, json } ou { status, arquivo: Buffer, tipo }.
   */
  function atender(pedido) {
    const vez = fila.then(() => atenderJa(pedido))
    fila = vez.catch(() => {})
    return vez
  }

  async function atenderJa({ metodo, url: caminho, headers = {}, corpo = null }) {
    const url = new URL(caminho || '/', 'http://local')
    const json = (status, c) => ({ status, json: c })
    try {
      bruto = await fonte()
      const d = dados()
      altAtual = await armazem.lerAlteracoes()
      altMudou = false
      arquivosNovos = []
      const req = { headers, method: metodo, url: caminho }
      const salvar = async () => {
        // arquivos antes das alterações: nunca fica registro apontando para arquivo que não existe
        for (const [nome, buf] of arquivosNovos) await armazem.gravarArquivo(nome, buf)
        if (altMudou) await armazem.salvarAlteracoes(altAtual)
      }

      // rotas próprias do ambiente (ex.: sincronizar com o sistema integrado)
      for (const [m0, re, fn] of rotasExtras) {
        const m = url.pathname.match(re)
        if (!m || metodo !== m0) continue
        const alt = alteracoes()
        const sessao = sessaoDoToken(alt, tokenDo(req))
        const u = usuarioDa(req, d, alt)
        const r = await fn({ d, u, sessao, corpo, query: url.searchParams, params: m.slice(1), alteracoes, gravar })
        if (r instanceof ErroApi) return json(r.status, r.corpo)
        await salvar()
        return json(200, r)
      }

      // login pelo sistema integrado
      if (entrarExterno && metodo === 'POST' && url.pathname === '/auth/entrar') {
        const email = normEmail(corpo?.email)
        const senha = String(corpo?.senha ?? '')
        if (!email || !senha) return json(422, { erro: 'credenciais', mensagem: 'Informe e-mail e senha.' })
        const r = await entrarExterno(email, senha)
        if (!r || r.erro) return json(401, { erro: 'credenciais', mensagem: r?.erro ?? 'E-mail ou senha incorretos.' })
        const alt = alteracoes()
        const conta = { pessoaId: r.pessoaId, nome: r.nome, email: r.email ?? email, papel: r.papel, empresaId: null, primeiroAcesso: false }
        alt.externos = [...(alt.externos ?? []).filter((c) => c.pessoaId !== r.pessoaId), conta]
        const token = abrirSessao(alt, r.pessoaId, { externo: r.tokenExterno, nome: r.nome, papel: r.papel, ...(r.expiraEm ? { expiraEm: Math.min(r.expiraEm, Date.now() + HORAS_SESSAO * 3600e3) } : {}) })
        gravar(alt)
        await salvar()
        return json(200, { ...conta, token })
      }

      // online, as contas são as do sistema integrado: nada de usuário de teste sem senha nem cadastro local
      if (exigirLogin && /^\/(auth\/teste|auth\/senha|empresa\/conta)$/.test(url.pathname))
        return json(403, { erro: 'indisponivel', mensagem: 'Entre com o e-mail e a senha do sistema integrado.' })

      if (!d) {
        if (url.pathname !== '/status') return json(503, { erro: 'sem_dados', mensagem: 'Ainda não há dados do sistema integrado.' })
        // online: o app abre na entrada; depois do login, a primeira cópia é feita
        return json(200, exigirLogin ? { origem: 'sistema-integrado', semDados: true, exigeLogin: true, sincronizadoEm: null, hoje: hojeISO(), agora: agoraISO(), raioPadraoM: RAIO_PADRAO_M, enderecosRede: [], naRede: false, toleranciaAtrasoMin: 60 } : { origem: 'nenhuma' })
      }
      for (const [m0, re, fn] of rotas) {
        const m = url.pathname.match(re)
        if (!m || metodo !== m0) continue
        // quem chama e se pode: conferido aqui, antes da rota
        const u = usuarioDa(req, d, alteracoes())
        const livre = url.pathname === '/status' || url.pathname.startsWith('/publico/') || (metodo === 'POST' && url.pathname === '/auth/entrar')
        const perm = exigida(metodo, url.pathname) ?? (exigirLogin && !livre ? 'sessao' : null)
        if (perm && !u) return json(401, { erro: 'sem_sessao', mensagem: 'Sua sessão terminou. Entre de novo.' })
        if (perm && perm !== 'sessao' && !pode(u, perm)) return json(403, { erro: 'sem_permissao', mensagem: 'O seu perfil não pode fazer isso.' })
        const r = fn(d, url.searchParams, m.slice(1).map(decodeURIComponent), metodo === 'GET' ? null : corpo, u, req)
        if (r instanceof ErroApi) return json(r.status, r.corpo)
        if (r?.__arquivo) {
          const arq = await armazem.lerArquivo(r.__arquivo)
          return arq ? { status: 200, arquivo: arq, tipo: r.tipo } : json(404, { erro: 'sem_arquivo', mensagem: 'Arquivo não encontrado.' })
        }
        const [status, saida] = Array.isArray(r) && typeof r[0] === 'number' ? r : [200, r]
        if (metodo !== 'GET' && perm && perm !== 'sessao' && status < 400) auditar(u, perm, url.pathname, saida?.hash ? { hash: saida.hash, tamanho: saida.tamanho } : null)
        await salvar()
        return json(status, saida)
      }
      return json(404, { erro: 'rota_inexistente', mensagem: `${metodo} ${url.pathname}` })
    } catch (e) {
      // conflito de gravação (outra instância gravou antes): quem chamou tenta de novo
      if (e?.repetir) throw e
      return json(500, { erro: 'falha', mensagem: String(e?.message ?? e) })
    }
  }

  return { atender, erro }
}

/**
 * API no npm run dev (plugin do Vite): lê os arquivos gerados por `npm run puxar` em
 * dados-sistema-integrado/fiscalize/ e guarda as alterações em dados-sistema-integrado/fiscalize-local/.
 */
export function apiSimulada(raiz = fileURLToPath(new URL('..', import.meta.url))) {
  const pasta = join(raiz, 'dados-sistema-integrado', 'fiscalize')
  const pastaLocal = join(raiz, 'dados-sistema-integrado', 'fiscalize-local')
  const arqAlteracoes = join(pastaLocal, 'alteracoes.json')
  /** Arquivos das evidências: um por hash, fora do JSON. Nunca sobrescritos. */
  const pastaEvidencias = join(pastaLocal, 'evidencias')
  let naRede = false // servidor aberto para a rede local (npm run dev:rede)?

  const api = criarApi({
    // recarrega quando `npm run puxar`/`converter` regrava os arquivos
    fonte: async () => {
      const marca = join(pasta, '_resumo.json')
      if (!existsSync(marca)) return null
      return { versao: statSync(marca).mtimeMs, ler: (nome) => JSON.parse(readFileSync(join(pasta, `${nome}.json`), 'utf8')) }
    },
    armazem: {
      lerAlteracoes: async () => {
        try {
          return JSON.parse(readFileSync(arqAlteracoes, 'utf8'))
        } catch {
          return null
        }
      },
      salvarAlteracoes: async (alt) => {
        mkdirSync(pastaLocal, { recursive: true })
        writeFileSync(arqAlteracoes, JSON.stringify(alt, null, 1))
      },
      lerArquivo: async (nome) => {
        const arq = join(pastaEvidencias, nome)
        return existsSync(arq) ? readFileSync(arq) : null
      },
      gravarArquivo: async (nome, buf) => {
        mkdirSync(pastaEvidencias, { recursive: true })
        if (!existsSync(join(pastaEvidencias, nome))) writeFileSync(join(pastaEvidencias, nome), buf, { flag: 'wx' })
      },
    },
    naRede: () => naRede,
    enderecos: enderecosRede,
  })

  return {
    name: 'fiscalize-api-simulada',
    configureServer(server) {
      const h = server.config.server.host
      naRede = h === true || h === '0.0.0.0' || h === '::'
      server.middlewares.use('/api/v1', async (req, res) => {
        const caminho = new URL(req.url ?? '/', 'http://local').pathname
        const corpo = req.method === 'GET' ? null : await lerCorpo(req, req.method === 'POST' && /\/evidencias$/.test(caminho) ? 25e6 : 1e6)
        const r = await api.atender({ metodo: req.method, url: req.url ?? '/', headers: req.headers, corpo })
        res.statusCode = r.status
        if (r.arquivo) {
          res.setHeader('Content-Type', r.tipo)
          res.setHeader('Cache-Control', 'private, max-age=3600')
          res.setHeader('X-Content-Type-Options', 'nosniff')
          return res.end(r.arquivo)
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(r.json))
      })
    },
  }
}

// ---------- utilidades ----------

const BLOCOS = {
  equipe: 'Equipe operacional',
  portaria: 'Portaria e segurança',
  zeladoria: 'Zeladoria e conservação',
  estrutura: 'Estrutura predial',
  nao_conformidade: 'Não conformidade avulsa',
}
/** Ocorrências antigas guardam o título ("1. Equipe Operacional"); as novas, o id ("equipe"). */
function grupoDoBloco(b) {
  if (!b) return 'Outros'
  if (BLOCOS[b]) return BLOCOS[b]
  const t = b.toLowerCase()
  const id = Object.keys(BLOCOS).find((k) => t.includes(BLOCOS[k].split(' ')[0].toLowerCase()))
  return id ? BLOCOS[id] : b
}

class ErroApi {
  constructor(status, corpo) {
    this.status = status
    this.corpo = corpo
  }
}
const erro = (status, codigo, mensagem) => new ErroApi(status, { erro: codigo, mensagem })

function lerCorpo(req, limite = 1e6) {
  return new Promise((ok) => {
    let s = ''
    req.on('data', (c) => {
      s += c
      if (s.length > limite) req.destroy()
    })
    req.on('end', () => {
      try {
        ok(s ? JSON.parse(s) : null)
      } catch {
        ok(null)
      }
    })
  })
}

function haversine(a, b) {
  const r = (x) => (x * Math.PI) / 180
  const dLat = r(b.lat - a.lat)
  const dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)))
}

/** Checklist padrão para os locais sem checklist próprio: o modelo mais completo. */
function escolherPadrao(checklists) {
  const maior = [...checklists]
    .filter((c) => c.blocos.every((b) => b.id && b.id !== 'undefined'))
    .sort((a, b) => b.totalItens - a.totalItens)[0]
  return maior ? { ...maior, id: 'CHK-PADRAO', nome: 'Condomínio (padrão)', importado: true } : null
}

function enderecosRede() {
  const ips = []
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista ?? []) if (i.family === 'IPv4' && !i.internal) ips.push(i.address)
  }
  return ips
}
