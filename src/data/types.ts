// Tipos que as telas consomem. Os dados vêm da API (src/data/base.ts converte
// o contrato docs/openapi.yaml para estes tipos) ou da demonstração (demo.ts).

export type SituacaoVistoria = 'agendada' | 'andamento' | 'concluida' | 'atrasada' | 'reavaliacao' | 'aprovada' | 'cancelada'
/** sem_registro: mês anterior ao início dos registros no sistema integrado */
export type EstadoMes = 'feita' | 'pendente' | 'vencida' | 'futura' | 'sem_registro'
export type StatusFiscal = 'vistoria' | 'deslocamento' | 'pausa' | 'offline'
export type Gravidade = 'alta' | 'media' | 'baixa'
export type StatusOcorrencia = 'aberta' | 'em_analise' | 'aguardando_providencias' | 'em_correcao' | 'resolvida' | 'reaberta' | 'cancelada'
/** Ainda pede atenção: nem resolvida nem cancelada. */
export const ocorrenciaPendente = (o: { status: StatusOcorrencia }) => o.status !== 'resolvida' && o.status !== 'cancelada'
export const ROTULO_OCORRENCIA: Record<StatusOcorrencia, string> = {
  aberta: 'Aberta',
  em_analise: 'Em análise',
  aguardando_providencias: 'Aguardando providências',
  em_correcao: 'Em correção',
  resolvida: 'Resolvida',
  reaberta: 'Reaberta',
  cancelada: 'Cancelada',
}
export type ResultadoItem = 'C' | 'NC' | 'NA'

export interface Local {
  id: string
  nome: string
  endereco: string
  bairro: string
  raioM: number
  /** célula da maquete (coluna, linha); null = fora do mapa de hoje */
  celula: [number, number] | null
  /** JAN..DEZ do ano corrente */
  meses: EstadoMes[]
  lat?: number | null
  lng?: number | null
  modeloChecklistId?: string | null
  /** fiscal fixo do local (CLIENTES.fiscal_id) */
  fiscalId?: string | null
  /** segmento (base.ts SEGMENTOS): Indústria, Empresarial, Comércio, Lanchonete e restaurante, Condomínio... */
  tipo?: string | null
  /** empresa que cadastrou o local no Fiscalize ON (null = copiado do sistema integrado) */
  empresaId?: string | null
}

export interface Fiscal {
  id: string
  nome: string
  status: StatusFiscal
  jornadaMin: number
  usadoMin: number
  /** célula onde está agora e para onde vai (maquete) */
  de: [number, number]
  para: [number, number]
  /** conta que fez visita mas não tem perfil de fiscal/supervisor/gerente (teste, outro setor) */
  foraDoCadastro?: boolean
}

export interface Checkin {
  hora: string
  /** null = sem medição (local sem coordenada ou registro antigo) */
  distanciaM: number | null
  precisaoM: number | null
  /** decisão do servidor; quando ausente, compara distância e raio */
  fora?: boolean | null
}

export interface Vistoria {
  id: string
  localId: string
  fiscalId: string
  tipo: string
  previsto: string
  situacao: SituacaoVistoria
  checkin?: Checkin
  checkout?: string
  pendencias: number
  /** extras vindos do sistema integrado */
  data?: string
  notaGeral?: number | null
  fotoFachadaUrl?: string | null
  motivoDevolucao?: string | null
  /** andamento do checklist, enviado pelo celular do fiscal enquanto ele responde */
  progresso?: ProgressoCampo | null
  /** cada mudança de situação: quem, quando e por quê */
  historico?: MudancaSituacao[]
  aprovadaPorNome?: string | null
  motivoCancelamento?: string | null
  prioridade?: Prioridade
  /** prazo para executar (AAAA-MM-DD) */
  prazo?: string | null
  ordemId?: string | null
  /** quando o fiscal confirmou que recebeu (o check-in também conta) */
  aceitaEm?: string | null
}

export type Prioridade = 'baixa' | 'normal' | 'alta' | 'urgente'
export const ROTULO_PRIORIDADE: Record<Prioridade, string> = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' }

export type StatusOrdem = 'aberta' | 'em_execucao' | 'em_analise' | 'concluida' | 'cancelada'
export const ROTULO_ORDEM: Record<StatusOrdem, string> = {
  aberta: 'Aberta',
  em_execucao: 'Em execução',
  em_analise: 'Em análise',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
}
/** Ordem de serviço: a demanda que origina uma ou várias vistorias. */
export interface OrdemServico {
  id: string
  numero: string
  solicitante: string | null
  localId: string
  tipoServico: string
  descricao: string | null
  prioridade: Prioridade
  prazo: string
  responsavelId: string | null
  responsavelNome: string | null
  fiscalSugeridoId: string | null
  abertaEm: string
  status: StatusOrdem
  vencida: boolean
  motivoCancelamento?: string | null
  historico: MudancaSituacao[]
  vistorias: { id: string; fiscalId: string; previstoEm: string | null; situacao: string; aceitaEm: string | null }[]
}

export interface MudancaSituacao {
  em: string
  de: string
  para: string
  pessoaId: string | null
  nome: string | null
  motivo: string | null
}

/** Quanto do checklist o fiscal já respondeu, por grupo (cada grupo é uma área do local). */
export interface ProgressoCampo {
  grupos: { nome: string; total: number; feitos: number; nok: number }[]
  /** grupo do último item respondido: onde o fiscal está agora */
  grupoAtual: string | null
  atualizadoEm?: string | null
}

export interface Ocorrencia {
  id: string
  vistoriaId: string
  localId: string
  titulo: string
  item: string
  gravidade: Gravidade
  status: StatusOcorrencia
  abertaEm: string
  prazo: string
  foto?: string
  /** data ISO de abertura e prazo (AAAA-MM-DD), para ordenar e saber se venceu */
  abertaEmISO?: string | null
  prazoISO?: string | null
  categoria?: string | null
  descricao?: string | null
  providencias?: string | null
  resolucao?: string | null
  fiscalOrigem?: string | null
  origem?: 'sistema-integrado' | 'fiscalize'
  historico?: MudancaSituacao[]
  comentarios?: { em: string; pessoaId: string | null; nome: string | null; texto: string }[]
  anteriores?: { noLocal: number; pendentesNoLocal: number; mesmoItem: number; ultimaDoMesmoItem: string | null }
}

export interface Evento {
  id: string
  hora: string
  fiscalId: string
  localId: string
  tipo: 'checkin' | 'concluida' | 'fora_raio'
  detalhe: string
}

export interface ItemChecklist {
  grupo: string
  texto: string
  /** com a API: ids do bloco e do item, gravados na resposta */
  blocoId?: string
  itemId?: string
  /** como o fiscal responde; ausente = C / NC / NA; 'campo' = campo de formulário */
  tipo?: 'conforme' | 'nota_0_10' | 'campo'
  campo?: TipoCampo
  obrigatorio?: boolean
  opcoes?: string[]
  ajuda?: string
  /** C/NC/NA: exige foto quando não conforme; gravidade da ocorrência gerada */
  exigeFotoNC?: boolean
  gravidadeNC?: Gravidade
}

/** Tipos de campo do construtor de modelos. */
export type TipoCampo =
  | 'texto_curto'
  | 'texto_longo'
  | 'numero'
  | 'data'
  | 'hora'
  | 'sim_nao'
  | 'selecao_unica'
  | 'selecao_multipla'
  | 'lista'
  | 'monetario'
  | 'endereco'
  | 'arquivo'
  | 'foto'
  | 'assinatura'
  | 'checklist'
  | 'localizacao'
export const CAMPOS: { tipo: TipoCampo; rotulo: string; opcoes?: true; anexo?: true }[] = [
  { tipo: 'texto_curto', rotulo: 'Texto curto' },
  { tipo: 'texto_longo', rotulo: 'Texto longo' },
  { tipo: 'numero', rotulo: 'Número' },
  { tipo: 'monetario', rotulo: 'Valor (R$)' },
  { tipo: 'data', rotulo: 'Data' },
  { tipo: 'hora', rotulo: 'Horário' },
  { tipo: 'sim_nao', rotulo: 'Sim ou não' },
  { tipo: 'selecao_unica', rotulo: 'Seleção única', opcoes: true },
  { tipo: 'selecao_multipla', rotulo: 'Seleção múltipla', opcoes: true },
  { tipo: 'lista', rotulo: 'Lista suspensa', opcoes: true },
  { tipo: 'checklist', rotulo: 'Lista de verificação', opcoes: true },
  { tipo: 'endereco', rotulo: 'Endereço' },
  { tipo: 'localizacao', rotulo: 'Localização (GPS)' },
  { tipo: 'foto', rotulo: 'Fotografia', anexo: true },
  { tipo: 'arquivo', rotulo: 'Arquivo (PDF, vídeo)', anexo: true },
  { tipo: 'assinatura', rotulo: 'Assinatura', anexo: true },
]
export const CAMPO_COM_OPCOES = (c?: TipoCampo) => !!CAMPOS.find((x) => x.tipo === c)?.opcoes
export const CAMPO_ANEXO = (c?: TipoCampo) => !!CAMPOS.find((x) => x.tipo === c)?.anexo

/** Critérios do modelo: informam a análise (quem aprova é a pessoa). */
export interface CriteriosModelo {
  notaMinima: number | null
  reprovarComNcAlta: boolean
  exigirAssinatura: boolean
}

/** O que o fiscal marca em cada item no campo. */
export interface RespostaCampo {
  resultado: ResultadoItem | null
  /** só nos grupos de nota de 0 a 10 */
  nota?: number | null
  observacao?: string
  /** campos de formulário: texto, número, data, opções escolhidas... (anexos contam pelo servidor) */
  valor?: string | string[] | null
}

/** Detalhe de uma vistoria (gaveta da tela Vistorias). */
export interface DetalheVistoria {
  itens: (ItemChecklist & { resultado: ResultadoItem | null; observacao: string | null; fotoUrl: string | null; valor?: string | string[] | null })[]
  criterios?: { nota: number | null; atende: boolean; motivos: string[]; temCriterios: boolean } | null
  fotos: { src: string; legenda: string }[]
  ilustrativas: boolean
}
