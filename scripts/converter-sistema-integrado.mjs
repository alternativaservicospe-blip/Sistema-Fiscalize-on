// Converte as tabelas brutas do sistema integrado (dados-sistema-integrado/bruto/)
// para o formato do contrato da API do Fiscalize ON (docs/openapi.yaml).
// Mapeamento campo a campo: docs/MAPEAMENTO-SISTEMA-INTEGRADO.md
//
// Uso isolado (sem puxar de novo):  npm run converter

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIO_PADRAO_M = 50
const FUSO = '-03:00' // America/Sao_Paulo, sem horário de verão desde 2019

// ---------- conversões de tipo (lá quase tudo é text) ----------

const vazio = (v) => v === null || v === undefined || String(v).trim() === ''
const texto = (v) => (vazio(v) ? null : String(v).trim())

const numero = (v) => {
  if (vazio(v)) return null
  let s = String(v).trim()
  // ponto como milhar só quando também há vírgula decimal ("1.234,5"); "-23.550" é coordenada
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const inteiro = (v) => {
  const n = numero(v)
  return n === null ? null : Math.round(n)
}
const booleano = (v) => {
  if (typeof v === 'boolean') return v
  if (vazio(v)) return null
  return /^(true|t|sim|s|1|yes|y)$/i.test(String(v).trim())
}

/** "08/07/2026 16:01", "08/07/2026", ISO... → ISO 8601 com fuso. Formato desconhecido volta como veio. */
const data = (v) => {
  if (vazio(v)) return null
  const s = String(v).trim()
  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/)
  if (m) {
    const [, d, mes, a, h = '00', min = '00', seg = '00'] = m
    return `${a}-${mes}-${d}T${h.padStart(2, '0')}:${min}:${seg}${FUSO}`
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/)
  if (m) {
    const [, a, mes, d, h = '00', min = '00', seg = '00', , tz] = m
    const fuso = tz ? (tz === 'Z' ? 'Z' : tz.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2')) : FUSO
    return `${a}-${mes}-${d}T${h}:${min}:${seg}${fuso}`
  }
  return s
}
const soData = (v) => {
  const iso = data(v)
  return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : iso
}

const json = (v) => {
  if (vazio(v)) return null
  if (typeof v === 'object') return v
  try {
    return JSON.parse(v)
  } catch {
    return null
  }
}

/** Observações de teste do tipo "[p[po[" não são conteúdo. */
const observacao = (v) => {
  const s = texto(v)
  if (!s) return null
  return /^[\s\[\]po]+$/i.test(s) ? null : s
}

// ---------- mapas de valores (seção 9 do mapeamento) ----------

const PAPEL = { Fiscal: 'fiscal', Supervisor: 'supervisor', Gerente: 'gerente' }
const SITUACAO = { concluida: 'concluida', cancelada: 'cancelada', reavaliacao_pendente: 'reavaliacao_pendente' }
const RESULTADO = { ok: 'ok', nok: 'nok', na: 'na' } // "pendente" = sem resposta
const GRAVIDADE = { alta: 'alta', media: 'media', baixa: 'baixa', normal: 'media' }
const STATUS_OC = { aberta: 'aberta', em_andamento: 'em_andamento', resolvida: 'resolvida' }
// Registros antigos gravavam o título do bloco no lugar do id
const BLOCO_ANTIGO = {
  '1. Equipe Operacional': 'equipe',
  '2. Portaria e Segurança': 'portaria',
  '3. Zeladoria e Conservação': 'zeladoria',
  '4. Estrutura Predial': 'estrutura',
}

// ---------- conversão ----------

/** Converte a partir das pastas (npm run puxar / npm run converter). */
export async function converter(pastaBruto, pastaSaida) {
  const tabelas = {}
  for (const t of TABELAS_BRUTAS) {
    try {
      tabelas[t] = JSON.parse(await readFile(join(pastaBruto, `${t}.json`), 'utf8'))
    } catch {
      tabelas[t] = []
    }
  }
  const { saidas, resumo } = await converterTabelas(tabelas)
  await mkdir(pastaSaida, { recursive: true })
  for (const [nome, lista] of Object.entries(saidas)) await writeFile(join(pastaSaida, `${nome}.json`), JSON.stringify(lista, null, 1))
  await writeFile(join(pastaSaida, '_resumo.json'), JSON.stringify(resumo, null, 1))
  return resumo
}

/** As tabelas do sistema integrado que o conversor usa. */
export const TABELAS_BRUTAS = ['USUARIOS', 'CLIENTES', 'CHECKLIST_CLIENTE', 'VISITAS', 'VISTORIA_ITENS', 'VISTORIA_PENDENCIAS', 'RELATORIOS_FISCAL']

/**
 * Conversão em memória: { TABELA: linhas[] } → { saidas: { pessoas, fiscais, ... }, resumo }.
 * Usada no computador (converter) e na Netlify Function (sincronização online).
 */
export async function converterTabelas(tabelas) {
  const ler = async (t) => tabelas[t] ?? []
  const [usuarios, clientes, checklists, visitas, itens, pendencias, relatorios] = await Promise.all(
    ['USUARIOS', 'CLIENTES', 'CHECKLIST_CLIENTE', 'VISITAS', 'VISTORIA_ITENS', 'VISTORIA_PENDENCIAS', 'RELATORIOS_FISCAL'].map(ler),
  )
  const agora = new Date().toISOString()
  const origem = (id) => ({ idExterno: String(id), sincronizadoEm: agora })
  const avisos = []
  const valoresDesconhecidos = {}
  const desconhecido = (campo, v) => {
    if (vazio(v)) return
    ;(valoresDesconhecidos[campo] ??= new Set()).add(String(v))
  }

  // Pessoas
  const pessoas = usuarios.map((u) => ({
    ...origem(u.id),
    id: String(u.id),
    nome: texto(u.nome),
    email: texto(u.email),
    papel: PAPEL[u.perfil] ?? null,
    cargo: texto(u.cargo),
    matricula: texto(u.matricula),
    ativo: booleano(u.ativo) ?? true,
    fotoUrl: texto(u.foto_url),
  }))
  // Quem vai a campo: perfil Fiscal + qualquer pessoa que aparece como fiscal_id em VISITAS
  // (supervisores também fazem vistoria).
  const fizeramVisita = new Set(visitas.map((v) => texto(v.fiscal_id)).filter(Boolean))
  const fiscais = usuarios
    .filter((u) => u.perfil === 'Fiscal' || fizeramVisita.has(String(u.id)))
    .map((u) => {
      const lat = numero(u.ultima_lat)
      const lng = numero(u.ultima_lng)
      return {
        ...origem(u.id),
        id: String(u.id),
        nome: texto(u.nome),
        matricula: texto(u.matricula),
        ativo: booleano(u.ativo) ?? true,
        status: 'offline', // calculado ao vivo pelo Fiscalize ON
        jornadaMin: 480, // não existe lá; padrão até definir
        usadoMin: 0,
        posicao: lat !== null && lng !== null ? { lat, lng, precisaoM: null, capturadoEm: data(u.ultimo_geolocalizacao) } : null,
        fotoUrl: texto(u.foto_url),
        papel: PAPEL[u.perfil] ?? null,
        foraDoCadastro: false,
      }
    })
  // ids de VISITAS que não estão entre Fiscal/Supervisor/Gerente (contas de teste, outros perfis):
  // entram com o nome da última visita, marcados como fora do cadastro.
  for (const id of fizeramVisita) {
    if (fiscais.some((f) => f.id === id)) continue
    const ultima = visitas.filter((v) => texto(v.fiscal_id) === id).at(-1)
    desconhecido('fiscal fora do cadastro (Fiscal/Supervisor/Gerente)', `${id} = ${texto(ultima?.fiscal_nome)}`)
    fiscais.push({
      ...origem(id),
      id,
      nome: texto(ultima?.fiscal_nome),
      matricula: null,
      ativo: false,
      status: 'offline',
      jornadaMin: 480,
      usadoMin: 0,
      posicao: null,
      fotoUrl: null,
      papel: null,
      foraDoCadastro: true,
    })
  }
  const idsFiscais = new Set(fiscais.map((f) => f.id))

  // Checklists (um por cliente)
  const modeloPorCliente = new Map()
  const nomeCliente = new Map(clientes.map((c) => [String(c.id), texto(c.nome_fantasia) ?? texto(c.razao_social)]))
  const modelos = []
  for (const c of checklists) {
    const blocosBrutos = json(c.blocos_json)
    if (!Array.isArray(blocosBrutos)) {
      avisos.push(`CHECKLIST_CLIENTE ${c.id}: blocos_json ilegível, ignorado`)
      continue
    }
    const id = `CHK-${c.cliente_id}`
    const blocos = blocosBrutos.map((b) => ({
      id: String(b.id),
      titulo: texto(b.titulo),
      tipo: b.tipo,
      emoji: texto(b.emoji),
      cor: texto(b.cor),
      obsLabel: texto(b.obs_label),
      obsPlaceholder: texto(b.obs_placeholder),
      itens: (b.itens ?? []).map((i) => ({ id: String(i.id), label: texto(i.label) })),
    }))
    blocos.forEach((b) => ['nota_0_10', 'conforme', 'nao_conformidade', 'fotos', 'obs_gerais'].includes(b.tipo) || desconhecido('bloco.tipo', b.tipo))
    modeloPorCliente.set(String(c.cliente_id), id)
    modelos.push({
      ...origem(c.id),
      id,
      nome: `Checklist ${nomeCliente.get(String(c.cliente_id)) ?? c.cliente_id}`,
      versao: 1,
      ativo: true,
      importado: true,
      locaisUsando: 1,
      totalItens: blocos.reduce((s, b) => s + b.itens.length, 0),
      atualizadoEm: data(c.data_atualizacao) ?? data(c.data_criacao),
      atualizadoPor: texto(c.atualizado_por) ?? texto(c.criado_por),
      blocos,
    })
  }

  // Locais
  const locais = clientes.map((c) => {
    const raio = inteiro(c.raio_m)
    return {
      ...origem(c.id),
      id: String(c.id),
      nome: texto(c.nome_fantasia) ?? texto(c.razao_social),
      tipo: texto(c.tipo_cadastro),
      endereco: [texto(c.logradouro), texto(c.numero), texto(c.complemento)].filter(Boolean).join(', '),
      bairro: texto(c.bairro),
      municipio: texto(c.municipio),
      uf: texto(c.uf),
      cep: texto(c.cep),
      lat: numero(c.lat),
      lng: numero(c.lng),
      raioM: raio,
      raioEfetivoM: raio ?? RAIO_PADRAO_M,
      fiscalId: texto(c.fiscal_id),
      supervisorId: texto(c.supervisor_id),
      particularidades: texto(c.particularidades),
      modeloChecklistId: modeloPorCliente.get(String(c.id)) ?? null,
      ativo: texto(c.status)?.toLowerCase() !== 'inativo',
    }
  })
  const idsLocais = new Set(locais.map((l) => l.id))

  // Vistorias
  const passagem = (quando, lat, lng, dist, dentro, raio) => {
    if (vazio(quando)) return null
    const d = inteiro(dist)
    const dentroB = booleano(dentro)
    const la = numero(lat)
    const ln = numero(lng)
    return {
      capturadoEm: data(quando),
      lat: la,
      lng: ln,
      distanciaM: d,
      foraDoRaio: dentroB === null ? null : !dentroB,
      semCoordenada: la === null || ln === null,
      raioAplicadoM: raio,
    }
  }
  const assinatura = (url, nome, cargo, em) => (vazio(url) ? null : { url: texto(url), nome: texto(nome), cargo: texto(cargo), em: data(em) })
  const raioDoLocal = new Map(locais.map((l) => [l.id, l.raioEfetivoM]))

  const evidencias = []
  const vistorias = visitas.map((v) => {
    const id = String(v.id)
    const localId = texto(v.cliente_id)
    if (localId && !idsLocais.has(localId)) avisos.push(`VISITAS ${id}: cliente_id ${localId} não existe em CLIENTES`)
    if (!SITUACAO[v.status]) desconhecido('VISITAS.status', v.status)
    const raio = raioDoLocal.get(localId) ?? RAIO_PADRAO_M

    const fotos = json(v.fotos_evidencia_json)
    if (Array.isArray(fotos)) {
      fotos.forEach((f, i) => {
        const url = typeof f === 'string' ? f : f?.url ?? f?.foto_url ?? f?.src
        if (!url) return
        evidencias.push({
          id: `${id}-F${i + 1}`,
          vistoriaId: id,
          itemId: typeof f === 'object' ? texto(f.item_id ?? f.itemId) : null,
          url,
          legenda: typeof f === 'object' ? texto(f.legenda ?? f.descricao ?? f.label) : null,
          capturadoEm: typeof f === 'object' ? data(f.data ?? f.capturadoEm) : null,
        })
      })
    } else if (!vazio(v.fotos_evidencia_json)) desconhecido('VISITAS.fotos_evidencia_json (formato)', String(v.fotos_evidencia_json).slice(0, 80))

    return {
      ...origem(id),
      id,
      localId,
      fiscalId: texto(v.fiscal_id),
      fiscalNome: texto(v.fiscal_nome),
      tipo: v.tipo === 'ocorrencia' ? 'ocorrencia' : 'vistoria',
      previstoEm: null, // lá não há agendamento
      situacao: SITUACAO[v.status] ?? texto(v.status),
      statusGeral: ['tudo_conforme', 'atencao'].includes(v.status_geral) ? v.status_geral : null,
      checkin: passagem(v.checkin, v.lat_checkin, v.lng_checkin, v.distancia_checkin_m, v.dentro_perimetro_checkin, raio),
      checkout: passagem(v.checkout, v.lat_checkout, v.lng_checkout, v.distancia_checkout_m, v.dentro_perimetro, raio),
      duracaoMin: inteiro(v.duracao_min),
      totalItens: inteiro(v.total_itens) ?? 0,
      itensOk: inteiro(v.itens_ok) ?? 0,
      itensNok: inteiro(v.itens_nok) ?? 0,
      itensPendentes: inteiro(v.itens_pendentes) ?? 0,
      pendencias: inteiro(v.pendencias_abertas) ?? 0,
      pendenciasResolvidas: inteiro(v.pendencias_resolvidas) ?? 0,
      notaGeral: numero(v.nota_geral),
      notaFiscal: numero(v.nota_fiscal),
      observacoesFinais: observacao(v.observacoes_finais),
      fotoFachadaUrl: texto(v.foto_fachada_url),
      assinaturaCliente: assinatura(v.assinatura_url, v.assinatura_nome, v.assinatura_cargo, v.assinatura_data),
      assinaturaFiscal: assinatura(v.assinatura_fiscal_url, v.assinatura_fiscal_nome, null, v.assinatura_fiscal_data),
      proximaVisita: soData(v.proxima_visita),
      relatorioId: texto(v.relatorio_id),
      relatorioUrlCliente: texto(v.relatorio_url_cliente),
      relatorioUrlOperacional: texto(v.relatorio_url_operacional),
      modeloChecklistId: modeloPorCliente.get(localId) ?? null,
      versaoChecklist: 1,
      cadastradaEm: data(v.data_cadastro),
      editadaPor: texto(v.editado_por),
      editadaEm: data(v.data_edicao),
    }
  })

  // Respostas do checklist
  const respostas = itens.map((i) => {
    if (!vazio(i.status) && !RESULTADO[i.status] && i.status !== 'pendente') desconhecido('VISTORIA_ITENS.status', i.status)
    const temFuncionario = !vazio(i.funcionario_matricula) || !vazio(i.funcionario_nome)
    return {
      id: String(i.id),
      vistoriaId: texto(i.visita_id),
      localId: texto(i.cliente_id),
      blocoId: BLOCO_ANTIGO[texto(i.bloco)] ?? texto(i.bloco),
      blocoTitulo: texto(i.bloco_titulo) ?? (BLOCO_ANTIGO[texto(i.bloco)] ? texto(i.bloco) : null),
      itemId: texto(i.item_id),
      label: texto(i.item_label),
      resultado: RESULTADO[i.status] ?? null,
      nota: null, // a nota 0–10 dos blocos nota_0_10 ainda não foi localizada nas tabelas de lá
      observacao: observacao(i.nota),
      fotoUrl: texto(i.foto_url),
      geraPendencia: booleano(i.gera_pendencia) ?? false,
      pendenciaId: texto(i.pendencia_id),
      sensivel: booleano(i.sensivel) ?? false,
      funcionario: temFuncionario
        ? { matricula: texto(i.funcionario_matricula), nome: texto(i.funcionario_nome), cargo: texto(i.funcionario_cargo) }
        : null,
      registradoEm: data(i.data_registro),
    }
  })

  // Ocorrências (não conformidades)
  const hoje = new Date()
  const ocorrencias = pendencias.map((p) => {
    if (!GRAVIDADE[p.prioridade]) desconhecido('VISTORIA_PENDENCIAS.prioridade', p.prioridade)
    if (!STATUS_OC[p.status]) desconhecido('VISTORIA_PENDENCIAS.status', p.status)
    const prazo = data(p.agendamento_retorno)
    const status = STATUS_OC[p.status] ?? texto(p.status)
    const prazoData = prazo && /^\d{4}-/.test(prazo) ? new Date(prazo) : null
    return {
      ...origem(p.id),
      id: String(p.id),
      vistoriaId: texto(p.visita_origem_id),
      localId: texto(p.cliente_id),
      blocoId: texto(p.bloco),
      item: texto(p.item_label),
      titulo: texto(p.descricao) ?? texto(p.item_label),
      gravidade: GRAVIDADE[p.prioridade] ?? 'media',
      status,
      abertaEm: data(p.data_abertura),
      prazo,
      vencida: status !== 'resolvida' && prazoData !== null && prazoData < hoje,
      fiscalOrigem: texto(p.fiscal_origem),
      resolvidaEm: data(p.data_resolucao),
      resolvidaNaVistoriaId: texto(p.visita_resolucao_id),
      fiscalResolucao: texto(p.fiscal_resolucao),
      observacoes: observacao(p.observacoes),
      fotoUrl: texto(p.foto_url),
      sensivel: booleano(p.sensivel) ?? false,
      respostaCliente: vazio(p.resposta_cliente)
        ? null
        : {
            texto: texto(p.resposta_cliente),
            em: data(p.resposta_cliente_em),
            por: texto(p.resposta_cliente_por),
            marcouResolvido: booleano(p.cliente_marcou_resolvido) ?? false,
            assumida: booleano(p.assumida_pelo_cliente) ?? false,
          },
    }
  })

  // Laudos
  const laudos = relatorios.map((r) => ({
    ...origem(r.id),
    id: String(r.id),
    vistoriaId: texto(r.visita_id),
    localId: texto(r.cliente_id),
    status: texto(r.status),
    geradoEm: data(r.data_geracao),
    enviadoEm: data(r.data_envio),
    notaGeral: numero(r.nota_geral),
    resumoCliente: texto(r.ia_resumo_cliente),
    resumoOperacional: texto(r.ia_resumo_operacional),
    linkExpiraEm: data(r.link_expira_em),
    linkAbertoEm: data(r.link_aberto_em),
    linkAberturas: inteiro(r.link_aberturas) ?? 0,
  }))

  // Datas que não foram reconhecidas
  const datasEstranhas = new Set()
  for (const v of vistorias) for (const c of [v.checkin?.capturadoEm, v.checkout?.capturadoEm]) if (c && !/^\d{4}-/.test(c)) datasEstranhas.add(c)
  if (datasEstranhas.size) valoresDesconhecidos['datas não reconhecidas (amostra)'] = new Set([...datasEstranhas].slice(0, 10))

  const saidas = { pessoas, fiscais, locais, checklists: modelos, vistorias, respostas, evidencias, ocorrencias, laudos }

  const resumo = {
    geradoEm: agora,
    quantidades: Object.fromEntries(Object.entries(saidas).map(([k, v]) => [k, v.length])),
    locaisSemCoordenada: locais.filter((l) => l.lat === null || l.lng === null).length,
    locaisSemChecklistProprio: locais.filter((l) => !l.modeloChecklistId).length,
    vistoriasSemLocalValido: vistorias.filter((v) => !v.localId || !idsLocais.has(v.localId)).length,
    valoresDesconhecidos: Object.fromEntries(Object.entries(valoresDesconhecidos).map(([k, s]) => [k, [...s].slice(0, 20)])),
    avisos: avisos.slice(0, 50),
    totalAvisos: avisos.length,
  }
  return { saidas, resumo }
}

// Execução direta: npm run converter
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raiz = fileURLToPath(new URL('..', import.meta.url))
  const entrada = process.argv[2] ?? join(raiz, 'dados-sistema-integrado', 'bruto')
  const saida = process.argv[3] ?? join(raiz, 'dados-sistema-integrado', 'fiscalize')
  console.log(JSON.stringify(await converter(entrada, saida), null, 2))
}
