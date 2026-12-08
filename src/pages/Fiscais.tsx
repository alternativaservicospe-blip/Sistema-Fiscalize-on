import { Link } from 'react-router-dom'
import { fiscais, iniciais, ORIGEM } from '../data/base'
import { localPorId, useStore } from '../data/store'
import type { StatusFiscal } from '../data/types'

const status: Record<StatusFiscal, { rotulo: string; classe: string }> = {
  vistoria: { rotulo: 'Em vistoria', classe: 'andamento' },
  deslocamento: ORIGEM === 'demo' ? { rotulo: 'Em deslocamento', classe: 'neutra' } : { rotulo: 'Em campo hoje', classe: 'concluida' },
  pausa: { rotulo: 'Em pausa', classe: 'neutra' },
  offline: ORIGEM === 'demo' ? { rotulo: 'Sem sinal', classe: 'atrasada' } : { rotulo: 'Sem visita hoje', classe: 'neutra' },
}

const horas = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`

export function Fiscais() {
  const { vistorias } = useStore()
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Fiscais</h1>
          <p className="sub">Quem está em campo, em que parada do roteiro e quanto da jornada já foi usado.</p>
        </div>
      </div>

      <div className="people">
        {fiscais.map((f) => {
          const dia = vistorias.filter((v) => v.fiscalId === f.id).sort((a, b) => a.previsto.localeCompare(b.previsto))
          const ultimo = [...dia].reverse().find((v) => v.checkin)
          const proxima = dia.find((v) => v.situacao === 'agendada' || v.situacao === 'atrasada')
          const s = status[f.status]
          return (
            <article key={f.id} className="sheet person">
              <div className="person-head">
                <span className={`avatar lg${f.status === 'offline' ? ' off' : ''}`} aria-hidden="true">
                  {iniciais(f.nome)}
                </span>
                <span className="name">{f.nome}</span>
                <span className={`pill ${s.classe}`}>{s.rotulo}</span>
              </div>

              <div>
                <div className="stops" aria-label={`Roteiro de hoje: ${dia.length} paradas`}>
                  {dia.map((v, i) => (
                    <Link
                      key={v.id}
                      to={`/vistorias?v=${v.id}`}
                      className={`stop ${v.situacao}`}
                      title={`${v.previsto} · ${localPorId(v.localId).nome}`}
                      style={{ textDecoration: 'none' }}
                    >
                      {i + 1}
                    </Link>
                  ))}
                  {dia.length === 0 && <span className="note">Sem vistorias hoje</span>}
                </div>
              </div>

              <div className="shift">
                <div className="row">
                  <span>Jornada</span>
                  <span className="mono">
                    {horas(f.usadoMin)} de {horas(f.jornadaMin)}
                  </span>
                </div>
                <div className="bar" role="img" aria-label={`${Math.round((f.usadoMin / f.jornadaMin) * 100)}% da jornada usada`}>
                  <i style={{ width: `${(f.usadoMin / f.jornadaMin) * 100}%` }} />
                </div>
              </div>

              <dl className="kv">
                <dt>Último check-in</dt>
                <dd>
                  {ultimo ? (
                    <>
                      <span className="mono">{ultimo.checkin!.hora}</span> · {localPorId(ultimo.localId).nome}
                    </>
                  ) : (
                    'Nenhum hoje'
                  )}
                </dd>
                <dt>Próxima parada</dt>
                <dd>
                  {proxima ? (
                    <>
                      <span className="mono">{proxima.previsto}</span> · {localPorId(proxima.localId).nome}
                    </>
                  ) : (
                    dia.some((v) => v.situacao === 'andamento') ? 'Em vistoria agora' : 'Roteiro concluído'
                  )}
                </dd>
              </dl>
            </article>
          )
        })}
      </div>
    </>
  )
}
