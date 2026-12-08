import { useEffect, useState } from 'react'
import { api, fiscais, locais, ocorrencias, ORIGEM } from '../data/base'
import { fiscalPorId, useStore } from '../data/store'
import type { Fiscal, Local, RespostaCampo, SituacaoVistoria, Vistoria } from '../data/types'
import { visualDoSegmento } from '../data/segmentos'

// O que as telas do fiscal têm em comum: de quem é o celular, a capa de cada local,
// o histórico do fiscal e o rascunho das respostas.

const CAPAS: Record<string, string> = {
  Indústria: 'industria',
  Empresarial: 'empresa',
  Comércio: 'comercio',
  Supermercado: 'mercado',
  'Lanchonete e restaurante': 'lanchonete',
  'Hotel e resort': 'resort',
  Condomínio: 'condominio',
  Escola: 'escola',
  Clínica: 'clinica',
  Outro: 'outro',
  Empresa: 'empresa', // nome antigo do segmento
}
const ORDEM = Object.values(CAPAS).slice(0, -1)

const CONDOMINIOS = ['condominio', 'condominio-2', 'condominio-3', 'condominio-4']

/**
 * Imagem do segmento do local. Os condomínios têm quatro capas, sorteadas pelo id (sempre a mesma para o mesmo local),
 * para a lista não repetir uma só. Na demonstração os locais não têm segmento: o id escolhe o segmento.
 */
/** Segmento do local; na demonstração os locais não têm, então o id escolhe um. */
export function segmentoDoLocal(l: Local): string {
  if (l.tipo) return l.tipo
  if (ORIGEM !== 'demo') return 'Condomínio'
  const n = [...l.id].reduce((s, c) => s + c.charCodeAt(0), 0)
  return Object.keys(CAPAS)[n % ORDEM.length]
}

/** Foto do segmento (cartões de escolha do segmento). */
export const capaDoSegmento = (seg: string) => `/img/seg-${CAPAS[visualDoSegmento(seg)] ?? "outro"}.jpg`

export function capaDoLocal(l: Local): string {
  const n = [...l.id].reduce((s, c) => s + c.charCodeAt(0), 0)
  const seg = l.tipo ? (CAPAS[visualDoSegmento(l.tipo)] ?? 'outro') : ORIGEM === 'demo' ? ORDEM[n % ORDEM.length] : 'condominio'
  return `/img/seg-${seg === 'condominio' ? CONDOMINIOS[n % CONDOMINIOS.length] : seg}.jpg`
}

export const aguardando = (v: Vistoria) => v.situacao === 'agendada' || v.situacao === 'atrasada'
export const feita = (v: Vistoria) => v.situacao === 'concluida' || v.situacao === 'aprovada' || v.situacao === 'reavaliacao'

export const SITUACAO: Record<SituacaoVistoria, { rotulo: string; tom: 'ok' | 'aviso' | 'ruim' | 'neutro' | 'marca' }> = {
  agendada: { rotulo: 'Agendada', tom: 'neutro' },
  atrasada: { rotulo: 'Atrasada', tom: 'aviso' },
  andamento: { rotulo: 'Em andamento', tom: 'marca' },
  concluida: { rotulo: 'Aguardando aprovação', tom: 'neutro' },
  aprovada: { rotulo: 'Aprovada', tom: 'ok' },
  reavaliacao: { rotulo: 'Devolvida para reavaliar', tom: 'ruim' },
  cancelada: { rotulo: 'Cancelada', tom: 'neutro' },
}

/** De quem é o celular: o fiscal que entrou; na prévia da gestão, o fiscal com vistoria aberta hoje. */
export function useFiscal(): Fiscal {
  const { perfil, vistorias } = useStore()
  const [id] = useState(() => {
    if (perfil?.papel === 'fiscal') return perfil.id
    if (ORIGEM === 'demo') return fiscais[1]?.id ?? fiscais[0]?.id ?? ''
    const alvo = vistorias.find((v) => v.situacao === 'andamento') ?? vistorias.find(aguardando)
    return alvo?.fiscalId ?? fiscais[0]?.id ?? ''
  })
  const f = fiscalPorId(id)
  return perfil?.papel === 'fiscal' ? { ...f, nome: perfil.nome } : f
}

/** Locais atendidos pelo fiscal; sem vínculo no cadastro, todos. */
export function locaisDoFiscal(fiscalId: string): Local[] {
  const meus = locais.filter((l) => l.fiscalId === fiscalId)
  return meus.length ? meus : locais
}

/** Vistorias do fiscal nos últimos 30 dias, com as de hoje sempre atualizadas pela tela. */
export function useHistorico(fiscalId: string): { lista: Vistoria[]; carregando: boolean } {
  const { vistorias } = useStore()
  const [antigas, setAntigas] = useState<Vistoria[] | null>(ORIGEM === 'demo' ? [] : null)
  useEffect(() => {
    if (ORIGEM === 'demo') return
    let vivo = true
    api
      .doFiscal(fiscalId)
      .then((vs) => vivo && setAntigas(vs))
      .catch(() => vivo && setAntigas([]))
    return () => {
      vivo = false
    }
  }, [fiscalId])
  const hoje = vistorias.filter((v) => v.fiscalId === fiscalId)
  const ids = new Set(hoje.map((v) => v.id))
  const lista = [...hoje, ...(antigas ?? []).filter((v) => !ids.has(v.id))].sort(
    (a, b) => (b.data ?? '9999').localeCompare(a.data ?? '9999') || b.previsto.localeCompare(a.previsto),
  )
  return { lista, carregando: antigas === null }
}

/** Pendências (não conformidades em aberto) nos locais do fiscal. */
export function pendenciasDoFiscal(fiscalId: string, historico: Vistoria[]) {
  const meus = new Set([...locais.filter((l) => l.fiscalId === fiscalId).map((l) => l.id), ...historico.map((v) => v.localId)])
  return ocorrencias.filter((o) => meus.has(o.localId))
}

// ── rascunho: as respostas ficam guardadas no aparelho até a vistoria ser enviada ──

const chave = (vistoriaId: string) => `fiscalize:rascunho:${vistoriaId}`

export function lerRascunho(vistoriaId: string, total: number): RespostaCampo[] {
  const vazio = () => Array.from({ length: total }, (): RespostaCampo => ({ resultado: null }))
  try {
    const r = JSON.parse(localStorage.getItem(chave(vistoriaId)) ?? 'null')
    return Array.isArray(r) && r.length === total ? r : vazio()
  } catch {
    return vazio()
  }
}
export function gravarRascunho(vistoriaId: string, r: RespostaCampo[]) {
  try {
    localStorage.setItem(chave(vistoriaId), JSON.stringify(r))
  } catch {
    /* sem armazenamento: vale só enquanto a tela estiver aberta */
  }
}
export function apagarRascunho(vistoriaId: string) {
  try {
    localStorage.removeItem(chave(vistoriaId))
  } catch {
    /* nada a apagar */
  }
}

export const respondido = (r: RespostaCampo) =>
  r.resultado != null || r.nota != null || (Array.isArray(r.valor) ? r.valor.length > 0 : r.valor != null && String(r.valor).trim() !== '')

/** Nota de 0 a 10: conformes sobre o que foi avaliado (itens em branco e "não se aplica" ficam de fora). */
export function notaDe(r: RespostaCampo[]): number | null {
  const c = r.filter((x) => x.resultado === 'C').length
  const nc = r.filter((x) => x.resultado === 'NC').length
  return c + nc === 0 ? null : Math.round((c / (c + nc)) * 100) / 10
}

const min = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
/** Duração em minutos, limitada a 120 (um checklist esquecido aberto não conta como jornada). */
export function duracaoMin(v: Vistoria): number | null {
  if (!v.checkin || !v.checkout) return null
  const d = min(v.checkout) - min(v.checkin.hora)
  return Number.isFinite(d) && d >= 0 ? Math.min(120, d) : null
}

export const fmtNota = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
