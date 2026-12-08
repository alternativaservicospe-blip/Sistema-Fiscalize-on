import { useNavigate } from 'react-router-dom'
import { AGORA_H, fiscais, HOJE, iniciais } from '../data/base'
import { localPorId, useStore } from '../data/store'

const INICIO = 8
const HORAS = 10 // 08h às 18h

const emHoras = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h + m / 60
}
const pct = (h: number) => `${((h - INICIO) / HORAS) * 100}%`

export function Agenda() {
  const { vistorias } = useStore()
  const ir = useNavigate()

  return (
    <>
      <div className="page-head">
        <div>
          <div className="title-row">
            <h1>Agenda</h1>
            <span className="date">{HOJE.rotulo}</span>
          </div>
          <p className="sub">
            O roteiro de cada fiscal contra o relógio. Bloco preto já foi feito, amarelo está acontecendo, tracejado ainda vai acontecer.
          </p>
        </div>
      </div>

      <div className="sheet table-wrap">
        <div className="agenda">
          <div className="corner" />
          <div className="hours">
            {Array.from({ length: HORAS + 1 }, (_, i) => (
              <span key={i} style={{ left: `${(i / HORAS) * 100}%`, translate: i === 0 ? '4px 0' : i === HORAS ? '-110% 0' : undefined }}>
                {String(INICIO + i).padStart(2, '0')}h
              </span>
            ))}
          </div>

          {fiscais.map((f) => {
            const dia = vistorias.filter((v) => v.fiscalId === f.id)
            return (
              <div key={f.id} style={{ display: 'contents' }}>
                <div className="who">
                  <span className={`avatar${f.status === 'offline' ? ' off' : ''}`} aria-hidden="true">
                    {iniciais(f.nome)}
                  </span>
                  <span>
                    {f.nome}
                    <small>
                      {dia.length} {dia.length === 1 ? 'vistoria' : 'vistorias'}
                    </small>
                  </span>
                </div>
                <div className="lane">
                  <span className="now" style={{ left: pct(AGORA_H) }} aria-hidden="true" />
                  {dia.map((v) => {
                    const ini = emHoras(v.checkin?.hora ?? v.previsto)
                    const fim = v.checkout ? emHoras(v.checkout) : ini + 0.75
                    const nome = localPorId(v.localId).nome
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`slot ${v.situacao}`}
                        style={{ left: pct(ini), width: `calc(${((Math.max(fim, ini + 0.55) - ini) / HORAS) * 100}% - 3px)` }}
                        onClick={() => ir(`/vistorias?v=${v.id}`)}
                        aria-label={`${v.checkin?.hora ?? v.previsto}, ${nome}`}
                      >
                        <b>{v.checkin?.hora ?? v.previsto}</b>
                        <span>{nome}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
