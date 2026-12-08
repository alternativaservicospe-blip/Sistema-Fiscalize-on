import type { EstadoMes, Evento, Fiscal, ItemChecklist, Local, Ocorrencia, Vistoria } from './types'

// DADOS DE DEMONSTRAÇÃO. Nada aqui vem do sistema real.
// Substituir por chamadas à API do sistema integrado (ver src/data/store.tsx).

export const HOJE = { iso: '2026-11-26', rotulo: 'quinta, 26 nov', mesAtual: 10 }

/** A demonstração começa às 11:30 e o relógio anda a partir daí. */
export const AGORA_H = 11.5
const abertura = Date.now()
let adiantado = 0
/** Cada ação do fiscal consome tempo de demonstração (deslocamento, vistoria). */
export const avancarDemo = (min: number) => {
  adiantado += min
}
export const horaDemo = () => {
  const min = Math.round(AGORA_H * 60) + adiantado + Math.floor((Date.now() - abertura) / 60000)
  const hh = String(Math.floor(min / 60) % 24).padStart(2, '0')
  return hh + ':' + String(min % 60).padStart(2, '0')
}

export const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
export const USUARIA = { nome: 'Carla Menezes', papel: 'Gestora de fiscalização' }

const m = (s: string): EstadoMes[] =>
  s.split('').map((c) => (c === 'x' ? 'feita' : c === 'v' ? 'vencida' : c === 'o' ? 'pendente' : 'futura'))

export const locais: Local[] = [
  { id: 'LOC-00458', nome: 'Galpão Distrito Industrial', endereco: 'Rua das Indústrias, 880', bairro: 'Distrito Industrial', raioM: 50, celula: [10, 2], meses: m('xxxxxxxxxxo.') },
  { id: 'LOC-00391', nome: 'Loja Av. Brasil 1420', endereco: 'Av. Brasil, 1420', bairro: 'Centro', raioM: 30, celula: [6, 6], meses: m('xxxxxxxxxxo.') },
  { id: 'LOC-00723', nome: 'Condomínio Jardim Sul', endereco: 'Rua dos Ipês, 215', bairro: 'Jardim Sul', raioM: 40, celula: [3, 2], meses: m('xxxxxxxxxvo.') },
  { id: 'LOC-00677', nome: 'Supermercado Central', endereco: 'Rua Sete de Setembro, 96', bairro: 'Centro', raioM: 30, celula: [7, 3], meses: m('xxxxxxxxoxo.') },
  { id: 'LOC-00541', nome: 'Posto São Lucas', endereco: 'Rod. BR-116, km 12', bairro: 'Vila Esperança', raioM: 60, celula: [12, 6], meses: m('xxxxxoxxxxo.') },
  { id: 'LOC-00812', nome: 'Escola Vila Nova', endereco: 'Rua Padre Anchieta, 41', bairro: 'Vila Nova', raioM: 40, celula: [2, 6], meses: m('xxxxxxxxxxo.') },
  { id: 'LOC-00233', nome: 'Depósito Vila Esperança', endereco: 'Rua do Comércio, 1310', bairro: 'Vila Esperança', raioM: 50, celula: [11, 8], meses: m('xxxxxxxxxxo.') },
  { id: 'LOC-00905', nome: 'Clínica Boa Vista', endereco: 'Av. das Acácias, 77', bairro: 'Boa Vista', raioM: 30, celula: [5, 8], meses: m('xxxxvxxxxxo.') },
  { id: 'LOC-00164', nome: 'Oficina Parque do Lago', endereco: 'Rua do Lago, 502', bairro: 'Parque do Lago', raioM: 40, celula: [1, 8], meses: m('xxoxxxxxxxo.') },
  { id: 'LOC-00350', nome: 'Edifício Centro Empresarial', endereco: 'Praça da Matriz, 12', bairro: 'Centro', raioM: 30, celula: [8, 5], meses: m('xxxxxxxxxxo.') },
  { id: 'LOC-00619', nome: 'Farmácia Jardim América', endereco: 'Rua Tupi, 340', bairro: 'Jardim América', raioM: 30, celula: [9, 0], meses: m('xxxxxxxxxxo.') },
  { id: 'LOC-00087', nome: 'Creche Cidade Universitária', endereco: 'Av. do Saber, 900', bairro: 'Cidade Universitária', raioM: 40, celula: [0, 4], meses: m('xxxxxxxxxoo.') },
]

export const fiscais: Fiscal[] = [
  { id: 'F01', nome: 'Marina Duarte', status: 'vistoria', jornadaMin: 480, usadoMin: 205, de: [11, 8], para: [10, 2] },
  { id: 'F02', nome: 'Caio Bezerra', status: 'deslocamento', jornadaMin: 480, usadoMin: 190, de: [6, 6], para: [8, 5] },
  { id: 'F03', nome: 'Rafael Antunes', status: 'vistoria', jornadaMin: 480, usadoMin: 170, de: [2, 6], para: [3, 2] },
  { id: 'F04', nome: 'Fernanda Lima', status: 'deslocamento', jornadaMin: 480, usadoMin: 215, de: [5, 8], para: [7, 3] },
  { id: 'F05', nome: 'Diego Rocha', status: 'pausa', jornadaMin: 360, usadoMin: 150, de: [0, 4], para: [1, 8] },
  { id: 'F06', nome: 'Lívia Meireles', status: 'offline', jornadaMin: 480, usadoMin: 0, de: [9, 0], para: [9, 0] },
]

export const vistoriasIniciais: Vistoria[] = [
  { id: 'VST-2611-001', localId: 'LOC-00812', fiscalId: 'F03', tipo: 'Rotina', previsto: '08:30', situacao: 'concluida', checkin: { hora: '08:34', distanciaM: 8, precisaoM: 5 }, checkout: '09:12', pendencias: 0 },
  { id: 'VST-2611-002', localId: 'LOC-00233', fiscalId: 'F01', tipo: 'Rotina', previsto: '09:00', situacao: 'concluida', checkin: { hora: '09:04', distanciaM: 15, precisaoM: 6 }, checkout: '09:51', pendencias: 1 },
  { id: 'VST-2611-003', localId: 'LOC-00087', fiscalId: 'F05', tipo: 'Retorno', previsto: '09:15', situacao: 'concluida', checkin: { hora: '09:11', distanciaM: 6, precisaoM: 4 }, checkout: '09:40', pendencias: 0 },
  { id: 'VST-2611-004', localId: 'LOC-00905', fiscalId: 'F04', tipo: 'Rotina', previsto: '09:30', situacao: 'concluida', checkin: { hora: '09:36', distanciaM: 21, precisaoM: 8 }, checkout: '10:18', pendencias: 0 },
  { id: 'VST-2611-005', localId: 'LOC-00723', fiscalId: 'F03', tipo: 'Denúncia', previsto: '10:00', situacao: 'andamento', checkin: { hora: '10:05', distanciaM: 340, precisaoM: 12 }, pendencias: 0 },
  { id: 'VST-2611-006', localId: 'LOC-00391', fiscalId: 'F02', tipo: 'Rotina', previsto: '10:15', situacao: 'concluida', checkin: { hora: '10:31', distanciaM: 9, precisaoM: 5 }, checkout: '11:02', pendencias: 2 },
  { id: 'VST-2611-007', localId: 'LOC-00458', fiscalId: 'F01', tipo: 'Rotina', previsto: '10:30', situacao: 'andamento', checkin: { hora: '10:42', distanciaM: 12, precisaoM: 5 }, pendencias: 0 },
  { id: 'VST-2611-008', localId: 'LOC-00677', fiscalId: 'F04', tipo: 'Rotina', previsto: '11:30', situacao: 'agendada', pendencias: 0 },
  { id: 'VST-2611-009', localId: 'LOC-00619', fiscalId: 'F06', tipo: 'Rotina', previsto: '09:00', situacao: 'atrasada', pendencias: 0 },
  { id: 'VST-2611-010', localId: 'LOC-00164', fiscalId: 'F05', tipo: 'Retorno', previsto: '13:00', situacao: 'agendada', pendencias: 0 },
  { id: 'VST-2611-011', localId: 'LOC-00541', fiscalId: 'F02', tipo: 'Rotina', previsto: '14:00', situacao: 'agendada', pendencias: 0 },
  { id: 'VST-2611-012', localId: 'LOC-00350', fiscalId: 'F02', tipo: 'Rotina', previsto: '15:30', situacao: 'agendada', pendencias: 0 },
]

export const eventosIniciais: Evento[] = [
  { id: 'E7', hora: '10:42', fiscalId: 'F01', localId: 'LOC-00458', tipo: 'checkin', detalhe: 'a 12 m do ponto' },
  { id: 'E6', hora: '10:31', fiscalId: 'F02', localId: 'LOC-00391', tipo: 'concluida', detalhe: '2 pendências' },
  { id: 'E5', hora: '10:18', fiscalId: 'F04', localId: 'LOC-00905', tipo: 'concluida', detalhe: 'sem pendências' },
  { id: 'E4', hora: '10:05', fiscalId: 'F03', localId: 'LOC-00723', tipo: 'fora_raio', detalhe: 'a 340 m do ponto' },
  { id: 'E3', hora: '09:51', fiscalId: 'F01', localId: 'LOC-00233', tipo: 'concluida', detalhe: '1 pendência' },
  { id: 'E2', hora: '09:40', fiscalId: 'F05', localId: 'LOC-00087', tipo: 'concluida', detalhe: 'sem pendências' },
  { id: 'E1', hora: '09:12', fiscalId: 'F03', localId: 'LOC-00812', tipo: 'concluida', detalhe: 'sem pendências' },
]

export const checklist: ItemChecklist[] = [
  { grupo: 'Segurança contra incêndio', texto: 'Extintores dentro da validade e com etiqueta' },
  { grupo: 'Segurança contra incêndio', texto: 'Saídas de emergência desobstruídas' },
  { grupo: 'Segurança contra incêndio', texto: 'Sinalização de rota de fuga visível' },
  { grupo: 'Instalações elétricas', texto: 'Quadro elétrico fechado e identificado' },
  { grupo: 'Instalações elétricas', texto: 'Sem fiação exposta ou emendas aparentes' },
  { grupo: 'Conservação', texto: 'Piso sem risco de queda' },
  { grupo: 'Conservação', texto: 'Área externa limpa e sem entulho' },
  { grupo: 'Documentação', texto: 'Alvará de funcionamento afixado' },
  { grupo: 'Documentação', texto: 'Laudo da vistoria anterior disponível' },
]

export const ocorrencias: Ocorrencia[] = [
  { id: 'OC-0412', vistoriaId: 'VST-2611-006', localId: 'LOC-00391', titulo: 'Saída de emergência bloqueada por caixas', item: 'Saídas de emergência desobstruídas', gravidade: 'alta', status: 'aberta', abertaEm: '26 nov, 10:52', prazo: '27 nov', foto: '/demo/saida-bloqueada.jpg' },
  { id: 'OC-0411', vistoriaId: 'VST-2611-006', localId: 'LOC-00391', titulo: 'Quadro elétrico aberto, cabo sem identificação', item: 'Quadro elétrico fechado e identificado', gravidade: 'media', status: 'aberta', abertaEm: '26 nov, 10:47', prazo: '03 dez', foto: '/demo/quadro-eletrico.jpg' },
  { id: 'OC-0410', vistoriaId: 'VST-2611-002', localId: 'LOC-00233', titulo: 'Extintor com etiqueta vencida em outubro', item: 'Extintores dentro da validade e com etiqueta', gravidade: 'media', status: 'em_correcao', abertaEm: '26 nov, 09:38', prazo: '30 nov', foto: '/demo/extintor.jpg' },
  { id: 'OC-0398', vistoriaId: 'VST-1911-004', localId: 'LOC-00723', titulo: 'Entulho acumulado na área externa', item: 'Área externa limpa e sem entulho', gravidade: 'baixa', status: 'em_correcao', abertaEm: '19 nov, 15:10', prazo: '28 nov' },
  { id: 'OC-0391', vistoriaId: 'VST-1711-009', localId: 'LOC-00905', titulo: 'Alvará não afixado na recepção', item: 'Alvará de funcionamento afixado', gravidade: 'baixa', status: 'resolvida', abertaEm: '17 nov, 11:22', prazo: '24 nov' },
  { id: 'OC-0377', vistoriaId: 'VST-1211-002', localId: 'LOC-00164', titulo: 'Fiação exposta junto ao elevador de carga', item: 'Sem fiação exposta ou emendas aparentes', gravidade: 'alta', status: 'resolvida', abertaEm: '12 nov, 14:03', prazo: '14 nov' },
]

export const fotosEvidencia = [
  { src: '/demo/extintor.jpg', legenda: 'Extintor e etiqueta de validade' },
  { src: '/demo/quadro-eletrico.jpg', legenda: 'Quadro elétrico, cabo sem identificação' },
  { src: '/demo/saida-bloqueada.jpg', legenda: 'Saída de emergência obstruída' },
  { src: '/demo/fachada.jpg', legenda: 'Fachada e doca no momento do check-in' },
]

// Séries dos relatórios (últimas 8 semanas, demonstração)
export const semanas = ['05 out', '12 out', '19 out', '26 out', '02 nov', '09 nov', '16 nov', '23 nov']
export const vistoriasPorSemana = [52, 58, 49, 61, 57, 63, 60, 38]
export const pontualidadePorSemana = [86, 88, 84, 91, 90, 93, 92, 89]
export const naoConformidadesPorGrupo = [
  { grupo: 'Segurança contra incêndio', total: 34 },
  { grupo: 'Instalações elétricas', total: 21 },
  { grupo: 'Conservação', total: 15 },
  { grupo: 'Documentação', total: 9 },
]

export const iniciais = (nome: string) =>
  nome.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
export const primeiroNome = (nome: string) => nome.split(' ')[0]
export const localPorId = (id: string) => locais.find((l) => l.id === id)!
export const fiscalPorId = (id: string) => fiscais.find((f) => f.id === id)!
