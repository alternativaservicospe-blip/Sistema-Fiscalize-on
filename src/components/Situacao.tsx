import { Ban, Check, CheckCheck, Clock, Play, RotateCcw, TriangleAlert } from 'lucide-react'
import { foraDoRaio } from '../data/store'
import type { SituacaoVistoria, Vistoria } from '../data/types'

const rotulos: Record<SituacaoVistoria, string> = {
  agendada: 'Agendada',
  andamento: 'Em andamento',
  concluida: 'Concluída',
  atrasada: 'Atrasada',
  aprovada: 'Aprovada',
  reavaliacao: 'Em reavaliação',
  cancelada: 'Cancelada',
}

const icones = {
  agendada: Clock,
  andamento: Play,
  concluida: Check,
  atrasada: TriangleAlert,
  aprovada: CheckCheck,
  reavaliacao: RotateCcw,
  cancelada: Ban,
} satisfies Record<SituacaoVistoria, unknown>

/** Situação da vistoria: sempre ícone + texto, nunca só cor. */
export function Situacao({ v, notas = true }: { v: Vistoria; notas?: boolean }) {
  const Icone = icones[v.situacao]
  const feita = v.situacao === 'concluida' || v.situacao === 'aprovada' || v.situacao === 'reavaliacao'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span className={`pill ${v.situacao}`}>
        <Icone size={12} strokeWidth={3} aria-hidden="true" />
        {rotulos[v.situacao]}
      </span>
      {notas && foraDoRaio(v) && (
        <span className="note bad">
          <TriangleAlert size={13} aria-hidden="true" />
          fora do raio
        </span>
      )}
      {notas && feita && v.pendencias > 0 && (
        <span className="note warn">
          {v.pendencias} {v.pendencias === 1 ? 'pendência' : 'pendências'}
        </span>
      )}
    </span>
  )
}
