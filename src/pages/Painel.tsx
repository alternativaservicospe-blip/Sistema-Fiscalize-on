import { ArrowRight, Footprints, MapPin, Pause, Play, RotateCw, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { capaDoLocal, segmentoDoLocal } from '../campo/comum'
import { visualDoSegmento } from '../data/segmentos'
import { Punch } from '../components/Punch'
import { Situacao } from '../components/Situacao'
import { checklistDoLocal, detalheVistoria, HOJE, horaAgora, locais, ORIGEM, primeiroNome, SINCRONIZADO_EM } from '../data/base'
import { fiscalPorId, foraDoRaio, localPorId, resumoDoDia, useStore } from '../data/store'
import type { DetalheVistoria, Vistoria } from '../data/types'
import type { AreaPlanta } from '../three/Planta'

const Planta = lazy(() => import('../three/Planta'))

const rotuloEvento = { checkin: 'Check-in', concluida: 'Concluída', fora_raio: 'Fora do raio' } as const
const classeEvento = { checkin: 'andamento', concluida: 'concluida', fora_raio: 'fora' } as const

const feita = (v: Vistoria) => v.situacao === 'concluida' || v.situacao === 'aprovada' || v.situacao === 'reavaliacao'
const min = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const temWebGL = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
})()

/** Há quanto tempo o fiscal está no local (atualiza sozinho). */
function useAgora() {
  const [agora, setAgora] = useState(horaAgora)
  useEffect(() => {
    const t = window.setInterval(() => setAgora(horaAgora()), 15000)
    return () => window.clearInterval(t)
  }, [])
  return agora
}

export function Painel() {
  const { vistorias, eventos, ultimoEvento } = useStore()
  const r = resumoDoDia(vistorias)
  const agora = useAgora()
  const ordenadas = useMemo(() => [...vistorias].sort((a, b) => a.previsto.localeCompare(b.previsto)), [vistorias])

  // ── o local em cena: o que tem fiscal dentro, senão o primeiro do dia, senão o primeiro da carteira ──
  // /ao-vivo?local=ID abre direto a maquete de um local
  const [params] = useSearchParams()
  const [escolhido, setEscolhido] = useState<string | null>(() => params.get('local'))
  const padrao = vistorias.find((v) => v.situacao === 'andamento')?.localId ?? ordenadas[0]?.localId ?? locais[0]?.id ?? ''
  const localId = escolhido ?? padrao
  const l = localPorId(localId)
  const tipo = segmentoDoLocal(l)

  // a vistoria desse local hoje: a que está em andamento, senão a mais recente
  const doLocal = ordenadas.filter((v) => v.localId === localId && v.situacao !== 'cancelada')
  const v = doLocal.find((x) => x.situacao === 'andamento') ?? doLocal.at(-1) ?? null
  const dentro = v?.situacao === 'andamento'

  // respostas de uma vistoria já enviada, para pintar as áreas com o resultado real
  const [detalhe, setDetalhe] = useState<{ id: string; d: DetalheVistoria } | null>(null)
  useEffect(() => {
    if (!v || !feita(v)) return
    let vivo = true
    detalheVistoria(v)
      .then((d) => vivo && setDetalhe({ id: v.id, d }))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [v?.id, v?.situacao]) // eslint-disable-line react-hooks/exhaustive-deps
  const respostas = v && detalhe?.id === v.id ? detalhe.d.itens : null

  const itens = useMemo(() => checklistDoLocal(localId), [localId])
  const nomes = useMemo(() => [...new Set(itens.map((i) => i.grupo))], [itens])

  // simulação do percurso: só quando não há fiscal no local, e sempre avisada na tela
  const [sim, setSim] = useState<number | null>(null)
  useEffect(() => setSim(null), [localId, dentro])
  useEffect(() => {
    if (sim == null) return
    const t = window.setTimeout(() => setSim(sim + 1 > nomes.length ? null : sim + 1), 3600)
    return () => window.clearTimeout(t)
  }, [sim, nomes.length])

  const areas: AreaPlanta[] = useMemo(
    () =>
      nomes.map((nome, k) => {
        const total = itens.filter((i) => i.grupo === nome).length
        if (sim != null) return { nome, total, feitos: k < sim ? total : 0, nok: 0 }
        if (dentro) {
          const g = v?.progresso?.grupos.find((x) => x.nome === nome)
          return { nome, total, feitos: g?.feitos ?? 0, nok: g?.nok ?? 0 }
        }
        if (respostas) {
          const meus = respostas.filter((x) => x.grupo === nome)
          return { nome, total: meus.length || total, feitos: meus.filter((x) => x.resultado != null).length, nok: meus.filter((x) => x.resultado === 'NC').length }
        }
        return { nome, total, feitos: 0, nok: 0 }
      }),
    [nomes, itens, sim, dentro, v?.progresso, respostas],
  )
  const feitos = areas.reduce((s, a) => s + a.feitos, 0)
  const total = areas.reduce((s, a) => s + a.total, 0)
  const areaAtual = sim != null ? (nomes[Math.min(sim, nomes.length - 1)] ?? null) : dentro ? (v?.progresso?.grupoAtual ?? null) : null
  const fiscalNome = sim != null ? 'Simulação' : dentro && v ? primeiroNome(fiscalPorId(v.fiscalId).nome) : null

  const [selecionada, setSelecionada] = useState<string | null>(null)
  useEffect(() => setSelecionada(null), [localId])
  const [girar, setGirar] = useState(true)

  const estado = !v
    ? { tom: 'neutra', texto: 'Sem vistoria hoje' }
    : dentro
      ? { tom: foraDoRaio(v) ? 'fora' : 'andamento', texto: `${primeiroNome(fiscalPorId(v.fiscalId).nome)} está no local há ${Math.max(0, min(agora) - min(v.checkin?.hora ?? agora))} min` }
      : feita(v)
        ? { tom: 'concluida', texto: `Vistoria concluída às ${v.checkout ?? '—'}${v.pendencias ? ` · ${v.pendencias} ${v.pendencias === 1 ? 'pendência' : 'pendências'}` : ''}` }
        : { tom: v.situacao === 'atrasada' ? 'atrasada' : 'agendada', texto: `${v.situacao === 'atrasada' ? 'Atrasada' : 'Agendada'} para ${v.previsto} · ${primeiroNome(fiscalPorId(v.fiscalId).nome)}` }

  // lista da esquerda: um cartão por local com vistoria hoje
  const deHoje = useMemo(() => {
    const m = new Map<string, Vistoria>()
    for (const x of ordenadas) if (x.situacao !== 'cancelada') m.set(x.localId, m.get(x.localId)?.situacao === 'andamento' ? m.get(x.localId)! : x)
    return [...m.values()].sort((a, b) => Number(b.situacao === 'andamento') - Number(a.situacao === 'andamento'))
  }, [ordenadas])

  const itensDaArea = selecionada ? itens.filter((i) => i.grupo === selecionada) : []

  return (
    <>
      <div className="page-head">
        <div className="title-row">
          <h1>Ao vivo</h1>
          <span className="date">{HOJE.rotulo}</span>
        </div>
        {ORIGEM === 'demo' ? (
          <span className="pill neutra demo-pill">Demonstração</span>
        ) : (
          <span className="pill neutra demo-pill" title={SINCRONIZADO_EM ? `Cópia de ${new Date(SINCRONIZADO_EM).toLocaleString('pt-BR')}` : undefined}>
            Dados do sistema integrado
          </span>
        )}
      </div>

      <div className="vivo">
        <aside className="sheet vivo-lista">
          <div className="sheet-head">
            <h2>Locais de hoje</h2>
            <span className="note">{deHoje.length}</span>
          </div>
          <ul>
            {deHoje.map((x) => {
              const lx = localPorId(x.localId)
              const g = x.progresso?.grupos ?? []
              const t = g.reduce((s, a) => s + a.total, 0)
              const f = g.reduce((s, a) => s + a.feitos, 0)
              return (
                <li key={x.localId}>
                  <button type="button" aria-pressed={x.localId === localId} onClick={() => setEscolhido(x.localId)}>
                    <img src={capaDoLocal(lx)} alt="" loading="lazy" />
                    <span>
                      <strong>{lx.nome}</strong>
                      <small>{fiscalPorId(x.fiscalId).nome}</small>
                      <Situacao v={x} />
                      {x.situacao === 'andamento' && t > 0 && (
                        <span className="vivo-barra" aria-label={`${f} de ${t} itens`}>
                          <i style={{ scale: `${f / t} 1` }} />
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
            {deHoje.length === 0 && (
              <li className="vivo-vazio">
                <strong>Nenhuma vistoria hoje ainda</strong>
                Quando um fiscal ler o QR Code de um local, ele aparece aqui e na maquete, sem recarregar a página.
              </li>
            )}
          </ul>
          <label className="field vivo-outro">
            Ver outro local
            <select value={localId} onChange={(e) => setEscolhido(e.target.value)}>
              {[...new Set(locais.map(segmentoDoLocal))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((s) => (
                <optgroup key={s} label={s}>
                  {locais
                    .filter((x) => segmentoDoLocal(x) === s)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nome}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
        </aside>

        <section className="vivo-palco" aria-label={`Maquete de ${l.nome}`}>
          {temWebGL ? (
            <Suspense fallback={<img className="vivo-capa" src={capaDoLocal(l)} alt="" />}>
              <Planta semente={localId} tipo={visualDoSegmento(tipo)} areas={areas} areaAtual={areaAtual} fiscal={fiscalNome} selecionada={selecionada} aoSelecionar={setSelecionada} girar={girar} />
            </Suspense>
          ) : (
            <img className="vivo-capa" src={capaDoLocal(l)} alt="" />
          )}

          <div className="vivo-topo">
            <p className="vivo-seg">{tipo}</p>
            <h2>{l.nome}</h2>
            {(l.endereco || l.bairro) && (
              <p className="vivo-end">
                <MapPin size={13} aria-hidden="true" /> {[l.endereco, l.bairro].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <p className={`vivo-estado ${sim != null ? 'sim' : estado.tom}`} role="status">
            <i aria-hidden="true" />
            {sim != null ? 'Simulação do percurso · não há fiscal no local agora' : estado.texto}
            {(dentro || sim != null) && total > 0 && (
              <b>
                {feitos}/{total}
              </b>
            )}
          </p>

          <div className="vivo-controles">
            <button type="button" className="btn sm" aria-pressed={girar} onClick={() => setGirar((g) => !g)}>
              {girar ? <Pause size={14} aria-hidden="true" /> : <RotateCw size={14} aria-hidden="true" />}
              {girar ? 'Parar o giro' : 'Girar'}
            </button>
            {!dentro && nomes.length > 0 && (
              <button type="button" className="btn sm" onClick={() => setSim(sim == null ? 0 : null)}>
                {sim == null ? <Play size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                {sim == null ? 'Simular o percurso' : 'Parar a simulação'}
              </button>
            )}
            {v && (
              <Link to={`/vistorias?v=${v.id}`} className="btn sm">
                Abrir a vistoria
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
          <span className="vivo-dica">Arraste para girar, role para aproximar, clique numa área</span>
        </section>

        <aside className="sheet vivo-areas">
          <div className="sheet-head">
            <h2>{selecionada ?? 'Áreas do checklist'}</h2>
            {selecionada ? (
              <button type="button" className="btn sm" onClick={() => setSelecionada(null)}>
                Todas as áreas
              </button>
            ) : (
              <span className="note">{total} itens</span>
            )}
          </div>
          {selecionada ? (
            <ul className="vivo-itens">
              {itensDaArea.map((i) => {
                const res = respostas?.find((x) => x.grupo === i.grupo && x.texto === i.texto)
                return (
                  <li key={i.texto} className={res?.resultado ?? undefined}>
                    <span>
                      {i.texto}
                      {res?.observacao && <small>{res.observacao}</small>}
                    </span>
                    {res?.resultado && <b>{res.resultado}</b>}
                  </li>
                )
              })}
              {!respostas && <li className="vivo-nota">As respostas de cada item aparecem aqui quando o fiscal envia a vistoria.</li>}
            </ul>
          ) : (
            <ul className="vivo-grupos">
              {areas.map((a) => {
                const pronta = a.total > 0 && a.feitos >= a.total
                return (
                  <li key={a.nome}>
                    <button type="button" className={a.nok ? 'nok' : pronta ? 'ok' : a.nome === areaAtual ? 'ativa' : undefined} onClick={() => setSelecionada(a.nome)}>
                      <span className="vivo-grupo-nome">
                        {a.nome === areaAtual && <Footprints size={14} aria-hidden="true" />}
                        {a.nome}
                      </span>
                      <span className="mono">
                        {a.feitos}/{a.total}
                      </span>
                      <span className="vivo-barra">
                        <i style={{ scale: `${a.total ? a.feitos / a.total : 0} 1` }} />
                      </span>
                      {a.nok > 0 && (
                        <small>
                          {a.nok} não {a.nok === 1 ? 'conforme' : 'conformes'}
                        </small>
                      )}
                      {a.nome === areaAtual && fiscalNome && <small>{fiscalNome} está aqui</small>}
                    </button>
                  </li>
                )
              })}
              {areas.length === 0 && <li className="vivo-nota">Este local ainda não tem checklist.</li>}
            </ul>
          )}
        </aside>
      </div>

      <div className="painel-grid baixo">
        <dl className="sheet counts" style={{ margin: 0 }}>
          <div>
            <dd>
              {r.concluidas} <small>de {r.total}</small>
            </dd>
            <dt>
              <i className="dot ok" />
              vistorias concluídas
            </dt>
          </div>
          <div>
            <dd>{r.emCampo}</dd>
            <dt>
              <i className="dot tag" />
              fiscais em vistoria
            </dt>
          </div>
          <div className={r.atrasadas ? 'alert' : ''}>
            <dd>{r.atrasadas}</dd>
            <dt>
              <i className="dot bad" />
              {r.atrasadas === 1 ? 'atrasada' : 'atrasadas'}
            </dt>
          </div>
          <div className={r.foraRaio ? 'alert' : ''}>
            <dd>{r.foraRaio}</dd>
            <dt>
              <i className="dot bad" />
              check-in fora do raio
            </dt>
          </div>
        </dl>

        <section className="sheet feed" aria-labelledby="feed-titulo">
          <div className="sheet-head">
            <h2 id="feed-titulo">Check-ins</h2>
            <span className="note">{eventos.length} registros hoje</span>
          </div>
          <ol aria-live="polite">
            {eventos.map((e) => (
              <li key={e.id} className={`${e.tipo}${e.id === ultimoEvento ? ' novo' : ''}`}>
                <span className="hora">{e.hora}</span>
                <span className="quem">
                  {fiscalPorId(e.fiscalId).nome}
                  <span className="onde">{localPorId(e.localId).nome}</span>
                </span>
                <span className="estado">
                  <span className={`pill ${classeEvento[e.tipo]}`}>{rotuloEvento[e.tipo]}</span>
                  {e.detalhe}
                </span>
              </li>
            ))}
            {eventos.length === 0 && <li className="vivo-nota">Nenhum check-in hoje ainda.</li>}
          </ol>
        </section>
      </div>

      {ordenadas.length > 0 && (
        <>
          <div className="section-head">
            <h2>Vistorias do dia</h2>
            <Link to="/vistorias" className="btn sm">
              Ver todas
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="sheet table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>Local</th>
                  <th>Fiscal</th>
                  <th>Previsto</th>
                  <th>Check-in</th>
                  <th>Situação</th>
                  <th>Últimos 12 meses</th>
                  <th>
                    <span className="sr-only">Abrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ordenadas.map((x) => {
                  const lx = localPorId(x.localId)
                  return (
                    <tr key={x.id} className="clickable" aria-selected={localId === lx.id} onClick={() => setEscolhido(lx.id)}>
                      <td className="c-local">
                        <span className="strong">{lx.nome}</span>
                      </td>
                      <td className="c-a">{fiscalPorId(x.fiscalId).nome}</td>
                      <td className="mono c-b" data-l="previsto">
                        {x.previsto}
                      </td>
                      <td className="mono c-c" data-l="check-in">
                        {x.checkin?.hora ?? '—'}
                      </td>
                      <td className="c-situ">
                        <Situacao v={x} />
                      </td>
                      <td className="c-punch">
                        <Punch meses={lx.meses} hoje={x.situacao} animar={x.checkin != null && eventos[0]?.id === ultimoEvento && eventos[0]?.localId === lx.id} />
                      </td>
                      <td className="c-abrir">
                        <Link to={`/vistorias?v=${x.id}`} className="btn sm" onClick={(e) => e.stopPropagation()} aria-label={`Abrir a vistoria de ${lx.nome}`}>
                          Abrir
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
