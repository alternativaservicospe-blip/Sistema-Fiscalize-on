import { HOJE, MESES } from '../data/base'
import type { EstadoMes, SituacaoVistoria } from '../data/types'

const nomes: Record<EstadoMes, string> = {
  feita: 'vistoriado',
  pendente: 'pendente',
  vencida: 'vencido',
  futura: 'ainda não chegou',
  sem_registro: 'antes dos registros no sistema',
}

/**
 * A etiqueta picotada: doze meses, um furo por vistoria feita.
 * `hoje` fura o mês corrente quando a vistoria de hoje já teve check-in.
 */
export function Punch({
  meses,
  hoje,
  compact,
  animar,
}: {
  meses: EstadoMes[]
  hoje?: SituacaoVistoria
  compact?: boolean
  animar?: boolean
}) {
  const estados = meses.map((e, i) =>
    i === HOJE.mesAtual && (hoje === 'concluida' || hoje === 'andamento' || hoje === 'aprovada' || hoje === 'reavaliacao') ? 'feita' : e,
  )
  const feitas = estados.filter((e) => e === 'feita').length
  const vencidas = estados.flatMap((e, i) => (e === 'vencida' ? [MESES[i]] : []))
  const resumo =
    `${feitas} de 12 meses vistoriados` + (vencidas.length ? `; vencido em ${vencidas.join(', ')}` : '')

  return (
    <span className={`punch${compact ? ' compact' : ''}`} role="img" aria-label={resumo}>
      {estados.map((e, i) => (
        <span
          key={MESES[i]}
          className={`cell ${e}${i === HOJE.mesAtual ? ' atual' : ''}${animar && i === HOJE.mesAtual && e === 'feita' ? ' novo' : ''}`}
          title={`${MESES[i]}: ${nomes[e]}`}
        >
          <abbr>{MESES[i]}</abbr>
          <i className="hole" />
        </span>
      ))}
    </span>
  )
}
