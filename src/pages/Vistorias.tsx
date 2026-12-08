import { Check, ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Punch } from '../components/Punch'
import { Situacao } from '../components/Situacao'
import { api, codigo, detalheVistoria, ehAutonomo, fiscais, HOJE, linksApi, negocioApi, ORIGEM, reais, type LinkRelatorio, type Servico } from '../data/base'
import { fiscalPorId, foraDoRaio, localPorId, useStore } from '../data/store'
import { CAMPO_ANEXO, ROTULO_PRIORIDADE, type DetalheVistoria, type SituacaoVistoria, type Vistoria } from '../data/types'

/** Valor de um campo de formulário, como o fiscal preencheu. */
function valorDoCampo(item: DetalheVistoria['itens'][number]): string {
  const v = item.valor
  if (v == null || (Array.isArray(v) && !v.length) || v === '') return '—'
  if (CAMPO_ANEXO(item.campo)) return `${v} ${v === '1' ? 'anexo' : 'anexos'}`
  if (item.campo === 'monetario') return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  if (item.campo === 'data' && typeof v === 'string') return v.split('-').reverse().join('/')
  return Array.isArray(v) ? v.join(', ') : v
}

type Filtro = 'todas' | SituacaoVistoria
const filtros: { id: Filtro; rotulo: string }[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'andamento', rotulo: 'Em andamento' },
  { id: 'agendada', rotulo: 'Agendadas' },
  { id: 'concluida', rotulo: 'Concluídas' },
  { id: 'atrasada', rotulo: 'Atrasadas' },
  { id: 'reavaliacao', rotulo: 'Em reavaliação' },
  { id: 'aprovada', rotulo: 'Aprovadas' },
]

type Coluna = 'previsto' | 'local' | 'fiscal'

function Radar({ distancia, raio }: { distancia: number; raio: number }) {
  // escala: o raio ocupa 46px; pontos distantes ficam presos na borda
  const px = Math.min(128, (distancia / raio) * 46)
  const fora = distancia > raio
  return (
    <div className="radar">
      <svg viewBox="0 0 400 150" role="img" aria-label={`Check-in a ${distancia} metros do ponto; raio permitido de ${raio} metros`}>
        <g stroke="var(--line)" strokeWidth="1">
          {[40, 100, 160, 220, 280, 340].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="150" />
          ))}
          {[35, 75, 115].map((y) => (
            <line key={y} x1="0" y1={y} x2="400" y2={y} />
          ))}
        </g>
        <circle cx="200" cy="75" r="46" fill="var(--tag)" fillOpacity="0.45" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="4 3" />
        <rect x="191" y="67" width="18" height="16" fill="var(--tag)" stroke="var(--ink)" strokeWidth="1.5" />
        <line x1="200" y1="75" x2={200 + px} y2={75 - px * 0.32} stroke={fora ? 'var(--bad)' : 'var(--ink)'} strokeWidth="1.5" />
        <circle cx={200 + px} cy={75 - px * 0.32} r="7" fill="#fff" />
        <circle cx={200 + px} cy={75 - px * 0.32} r="5" fill={fora ? 'var(--bad)' : 'var(--ink)'} />
        <text x="252" y="128" fontSize="11" fontFamily="var(--sans)" fill="var(--ink-2)">
          raio de <tspan fontFamily="var(--mono)">{raio} m</tspan>
        </text>
      </svg>
    </div>
  )
}

function Detalhe({ v, fechar }: { v: Vistoria; fechar: () => void }) {
  const l = localPorId(v.localId)
  const f = fiscalPorId(v.fiscalId)
  const fora = foraDoRaio(v)
  const [det, setDet] = useState<DetalheVistoria | null>(null)
  const [falhou, setFalhou] = useState(false)
  useEffect(() => {
    let vivo = true
    setDet(null)
    setFalhou(false)
    detalheVistoria(v)
      .then((d) => vivo && setDet(d))
      .catch(() => vivo && setFalhou(true))
    return () => {
      vivo = false
    }
    // recarrega quando a situação muda (ex.: depois de concluir no modo campo)
  }, [v.id, v.situacao])
  const itens = det?.itens ?? []
  const respondidos = itens.filter((i) => i.resultado || (i.tipo === "campo" && valorDoCampo(i) !== "—")).length

  let grupoAtual = ''
  return (
    <aside className="sheet drawer" aria-label={`Vistoria ${v.id}`}>
      <div className="drawer-head">
        <div className="row">
          <h2>{l.nome}</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar detalhe">
            <X size={16} />
          </button>
        </div>
        <span>
          {l.endereco} · {l.bairro}
        </span>
        <span className="mono" title={v.id}>{codigo(v.id)}</span>
        {v.data && v.data !== HOJE.iso && <span>Vistoria de {v.data.split('-').reverse().join('/')}</span>}
        <div className="row meta">
          <Situacao v={v} />
          <span>
            {v.tipo} · {f.nome}
          </span>
        </div>
        {(v.ordemId || (v.prioridade && v.prioridade !== 'normal') || v.prazo || (v.situacao === 'agendada' && ORIGEM !== 'demo')) && (
          <div className="row meta">
            {v.ordemId && (
              <Link to={`/ordens?os=${encodeURIComponent(v.ordemId)}`} className="btn sm">
                Ordem de serviço
              </Link>
            )}
            {v.prioridade && v.prioridade !== 'normal' && <span className={`pill ${v.prioridade === 'urgente' ? 'alta' : v.prioridade === 'alta' ? 'media' : 'baixa'}`}>Prioridade {ROTULO_PRIORIDADE[v.prioridade].toLowerCase()}</span>}
            {v.prazo && <span>Prazo {v.prazo.split('-').reverse().join('/')}</span>}
            {v.situacao === 'agendada' && ORIGEM !== 'demo' && <span>{v.aceitaEm ? 'Aceita pelo fiscal' : 'Aguardando aceite do fiscal'}</span>}
          </div>
        )}
      </div>

      <section>
        <h3>Prova de presença</h3>
        {v.checkin ? (
          <>
            <dl className="proof" style={{ margin: 0 }}>
              <div>
                <dt>Check-in</dt>
                <dd>{v.checkin.hora}</dd>
              </div>
              <div className={fora ? 'bad' : ''}>
                <dt>Distância do ponto</dt>
                <dd>{v.checkin.distanciaM != null ? `${v.checkin.distanciaM} m` : 'sem medição'}</dd>
              </div>
              <div>
                <dt>Saída</dt>
                <dd>{v.checkout ?? '—'}</dd>
              </div>
            </dl>
            {v.checkin.distanciaM != null ? (
              <Radar distancia={v.checkin.distanciaM} raio={l.raioM} />
            ) : (
              <p className="note" style={{ marginTop: 8 }}>
                O sistema integrado não registrou a distância deste check-in{l.lat == null ? ' (local sem coordenada cadastrada)' : ''}.
              </p>
            )}
            {fora && v.checkin.distanciaM != null && (
              <p className="note bad" style={{ marginTop: 8 }}>
                Check-in feito a {v.checkin.distanciaM} m; o raio deste local é de {l.raioM} m. Confirme com o fiscal antes de aprovar.
              </p>
            )}
          </>
        ) : (
          <p className="note">
            {v.situacao === 'atrasada'
              ? `Previsto para ${v.previsto} e ainda sem check-in.`
              : `Check-in previsto para ${v.previsto}.`}
          </p>
        )}
      </section>

      <section>
        <h3>Histórico do local</h3>
        <Punch meses={l.meses} hoje={v.situacao} />
      </section>

      <section>
        <h3>
          Checklist{' '}
          {det && (
            <span className="mono" style={{ fontWeight: 500, color: 'var(--ink-2)' }}>
              {respondidos}/{itens.length}
            </span>
          )}
        </h3>
        {!det && !falhou && <p className="note">Carregando o checklist…</p>}
        {det?.criterios?.temCriterios && (
          <p className={`note ${det.criterios.atende ? '' : 'warn'}`} role="status">
            {det.criterios.atende
              ? `Atende aos critérios do modelo${det.criterios.nota != null ? ` (nota ${det.criterios.nota})` : ''}.`
              : `Não atende aos critérios: ${det.criterios.motivos.join('; ')}.`}{' '}
            Quem decide é você.
          </p>
        )}
        {falhou && <p className="note bad">Não foi possível carregar o checklist desta vistoria.</p>}
        <ul className="checklist">
          {itens.flatMap((item, i) => {
            const cab = item.grupo !== grupoAtual ? (grupoAtual = item.grupo) : null
            const res = item.resultado
            const nome = res === 'C' ? 'Conforme' : res === 'NC' ? 'Não conforme' : res === 'NA' ? 'Não se aplica' : 'Ainda não avaliado'
            return [
              cab && (
                <li key={`g-${cab}`} className="grupo">
                  {cab}
                </li>
              ),
              item.tipo === 'campo' ? (
                <li key={`${i}-${item.texto}`} className="item">
                  <span>
                    {item.texto}
                    <span className="obs vst-valor">{valorDoCampo(item)}</span>
                  </span>
                </li>
              ) : (
                <li key={`${i}-${item.texto}`} className="item">
                  <span>
                    {item.texto}
                    {item.observacao && <span className="obs">{item.observacao}</span>}
                  </span>
                  <span className={`res ${res ?? ''}`} title={nome} aria-label={nome}>
                    {res ?? '·'}
                  </span>
                </li>
              ),
            ]
          })}
        </ul>
      </section>

      {det && det.fotos.length > 0 && (
        <section>
          <h3>
            Evidências{' '}
            <span className="mono" style={{ fontWeight: 500, color: 'var(--ink-2)' }}>
              {det.fotos.length}
            </span>
          </h3>
          <div className="photos">
            {det.fotos.map((foto, i) => (
              <figure key={`${i}-${foto.src}`}>
                <a href={foto.src} target="_blank" rel="noreferrer">
                  <img src={foto.src} alt={foto.legenda} loading="lazy" />
                </a>
                <figcaption>{foto.legenda}</figcaption>
              </figure>
            ))}
          </div>
          {det.ilustrativas && (
            <p className="note" style={{ marginTop: 8 }}>
              Fotos ilustrativas geradas para a demonstração.
            </p>
          )}
        </section>
      )}

      <section>
        <h3>Linha do tempo</h3>
        <ol className="timeline">
          {(ORIGEM === 'demo' || !v.checkin) && (
            <li>
              <span className="mono">{v.previsto}</span> Horário previsto
            </li>
          )}
          {v.checkin && (
            <li>
              <span className="mono">{v.checkin.hora}</span> Check-in de {f.nome}
            </li>
          )}
          {v.checkout && (
            <li>
              <span className="mono">{v.checkout}</span> Vistoria concluída
              {v.pendencias > 0 ? `, ${v.pendencias} ${v.pendencias === 1 ? 'pendência aberta' : 'pendências abertas'}` : ''}
            </li>
          )}
        </ol>
      </section>

      <Decisao v={v} />
      <Historico v={v} />
      <Compartilhar v={v} />
      <Cobrar v={v} />
    </aside>
  )
}

export function Vistorias() {
  const { vistorias } = useStore()
  const [params, setParams] = useSearchParams()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [fiscal, setFiscal] = useState('todos')
  const [ordem, setOrdem] = useState<{ col: Coluna; asc: boolean }>({ col: 'previsto', asc: true })
  const pedida = params.get('v')
  // vistoria de outro dia (ex.: link vindo de Ocorrências): busca na API
  const [deFora, setDeFora] = useState<Vistoria | null>(null)
  useEffect(() => {
    if (!pedida || ORIGEM === 'demo' || vistorias.some((v) => v.id === pedida)) return
    let vivo = true
    api
      .vistoria(pedida)
      .then((v) => vivo && setDeFora(v))
      .catch(() => vivo && setDeFora(null))
    return () => {
      vivo = false
    }
  }, [pedida, vistorias])
  const aberta = vistorias.find((v) => v.id === pedida) ?? (deFora?.id === pedida ? deFora : null)

  const contagem = (f: Filtro) => (f === 'todas' ? vistorias.length : vistorias.filter((v) => v.situacao === f).length)

  const linhas = useMemo(() => {
    const chave = (v: Vistoria) =>
      ordem.col === 'previsto' ? v.previsto : ordem.col === 'local' ? localPorId(v.localId).nome : fiscalPorId(v.fiscalId).nome
    return vistorias
      .filter((v) => (filtro === 'todas' || v.situacao === filtro) && (fiscal === 'todos' || v.fiscalId === fiscal))
      .sort((a, b) => chave(a).localeCompare(chave(b), 'pt-BR') * (ordem.asc ? 1 : -1))
  }, [vistorias, filtro, fiscal, ordem])

  const Cab = ({ col, children }: { col: Coluna; children: string }) => (
    <th aria-sort={ordem.col === col ? (ordem.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setOrdem({ col, asc: ordem.col === col ? !ordem.asc : true })}>
        {children}
        {ordem.col === col && (ordem.asc ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
      </button>
    </th>
  )

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Vistorias</h1>
          <p className="sub">Cada vistoria com a prova do check-in, o checklist e as evidências. Abra uma linha para conferir e aprovar o laudo.</p>
        </div>
      </div>

      <div className="filters">
        <div className="seg" role="tablist" aria-label="Situação">
          {filtros.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.rotulo}
              <span className="n">{contagem(f.id)}</span>
            </button>
          ))}
        </div>
        <span className="grow" />
        <label>
          <span className="sr-only">Fiscal</span>
          <select className="select" value={fiscal} onChange={(e) => setFiscal(e.target.value)}>
            <option value="todos">Todos os fiscais</option>
            {fiscais.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={`split${aberta ? ' open' : ''}`}>
        <div className="sheet table-wrap">
          {linhas.length === 0 ? (
            <div className="empty">
              <strong>Nenhuma vistoria com esses filtros</strong>
              Troque a situação ou o fiscal para ver outras vistorias de hoje.
              <div style={{ marginTop: 12 }}>
                <button type="button" className="btn sm" onClick={() => (setFiltro('todas'), setFiscal('todos'))}>
                  Limpar filtros
                </button>
              </div>
            </div>
          ) : (
            <table className="data stack">
              <thead>
                <tr>
                  <Cab col="local">Local</Cab>
                  <Cab col="fiscal">Fiscal</Cab>
                  <th className="hide-sm hide-open">Tipo</th>
                  <Cab col="previsto">Previsto</Cab>
                  <th>Check-in</th>
                  <th className="hide-sm hide-open">Distância</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((v) => {
                  const l = localPorId(v.localId)
                  return (
                    <tr
                      key={v.id}
                      className="clickable"
                      tabIndex={0}
                      aria-selected={aberta?.id === v.id}
                      onClick={() => setParams({ v: v.id })}
                      onKeyDown={(e) => e.key === 'Enter' && setParams({ v: v.id })}
                    >
                      <td className="c-local">
                        <span className="strong">{l.nome}</span>
                        <span className="code" title={v.id}>{codigo(v.id)}</span>
                      </td>
                      <td className="c-a">{fiscalPorId(v.fiscalId).nome}</td>
                      <td className="hide-sm hide-open">{v.tipo}</td>
                      <td className="mono c-b" data-l="previsto">{v.previsto}</td>
                      <td className="mono c-c" data-l="check-in">{v.checkin?.hora ?? '—'}</td>
                      <td className="mono hide-sm hide-open" style={foraDoRaio(v) ? { color: 'var(--bad)', fontWeight: 600 } : undefined}>
                        {v.checkin?.distanciaM != null ? `${v.checkin.distanciaM} m` : '—'}
                      </td>
                      <td className="c-situ c-full">
                        <Situacao v={v} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
        {aberta && <Detalhe v={aberta} fechar={() => setParams({})} />}
      </div>
    </>
  )
}

const JUSTIFICATIVA_MIN = 10
const ROTULO_SITUACAO: Record<string, string> = {
  agendada: 'Agendada',
  atrasada: 'Atrasada',
  andamento: 'Em andamento',
  concluida: 'Aguardando análise',
  aprovada: 'Aprovada',
  reavaliacao_pendente: 'Devolvida ao fiscal',
  reavaliacao: 'Devolvida ao fiscal',
  cancelada: 'Cancelada',
}

/**
 * Análise da vistoria. Aprovar registra quem e quando; devolver e cancelar exigem o motivo.
 * O servidor confere a regra e a permissão: aqui só se mostra o que faz sentido para a situação.
 */
function Decisao({ v }: { v: Vistoria }) {
  const { decidir, perfil } = useStore()
  const [modo, setModo] = useState<null | 'devolver' | 'cancelar'>(null)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  useEffect(() => {
    setModo(null)
    setMotivo('')
  }, [v.id, v.situacao])
  const podeCancelar = perfil?.papel === 'central' || perfil?.papel === 'gerente'
  const cancelavel = podeCancelar && ['agendada', 'atrasada', 'andamento'].includes(v.situacao)

  const agir = async (acao: 'aprovar' | 'devolver' | 'cancelar') => {
    setEnviando(true)
    await decidir(v.id, acao, acao === 'aprovar' ? undefined : motivo.trim())
    setEnviando(false)
  }
  const curto = motivo.trim().length < JUSTIFICATIVA_MIN

  return (
    <>
      {v.situacao === 'concluida' && !modo && (
        <section>
          <div className="drawer-actions">
            <button type="button" className="btn primary" disabled={enviando} onClick={() => agir('aprovar')}>
              <Check size={16} aria-hidden="true" />
              Aprovar laudo
            </button>
            <button type="button" className="btn" disabled={enviando} onClick={() => setModo('devolver')}>
              <RotateCcw size={15} aria-hidden="true" />
              Devolver ao fiscal
            </button>
          </div>
        </section>
      )}
      {cancelavel && !modo && (
        <section>
          <button type="button" className="btn sm" onClick={() => setModo('cancelar')}>
            <X size={14} aria-hidden="true" />
            Cancelar vistoria
          </button>
        </section>
      )}
      {modo && (
        <section>
          <form
            className="vst-motivo"
            onSubmit={(e) => {
              e.preventDefault()
              if (!curto) agir(modo)
            }}
          >
            <label className="field">
              {modo === 'devolver' ? 'O que o fiscal precisa corrigir?' : 'Por que cancelar esta vistoria?'}
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} required autoFocus />
            </label>
            <p className="note">Obrigatório. Fica registrado no histórico da vistoria, com o seu nome e o horário.</p>
            <div className="drawer-actions">
              <button type="submit" className={`btn ${modo === 'cancelar' ? 'danger' : 'primary'}`} disabled={enviando || curto}>
                {modo === 'devolver' ? 'Devolver com este motivo' : 'Confirmar cancelamento'}
              </button>
              <button type="button" className="btn" onClick={() => setModo(null)}>
                Voltar
              </button>
            </div>
          </form>
        </section>
      )}
      {v.situacao === 'aprovada' && (
        <section>
          <p className="note" role="status">
            <Check size={14} aria-hidden="true" />
            Laudo aprovado{v.aprovadaPorNome ? ` por ${v.aprovadaPorNome}` : ''}.
          </p>
        </section>
      )}
      {v.situacao === 'reavaliacao' && (
        <section>
          <p className="note warn" role="status">
            <RotateCcw size={14} aria-hidden="true" />
            Devolvida ao fiscal para reavaliação{v.motivoDevolucao ? `: ${v.motivoDevolucao}` : '.'}
          </p>
        </section>
      )}
      {v.situacao === 'cancelada' && v.motivoCancelamento && (
        <section>
          <p className="note" role="status">
            Cancelada: {v.motivoCancelamento}
          </p>
        </section>
      )}
    </>
  )
}

function Historico({ v }: { v: Vistoria }) {
  if (!v.historico?.length) return null
  return (
    <section>
      <h3>Histórico</h3>
      <ol className="vst-historico">
        {v.historico.map((h, i) => (
          <li key={i}>
            <span className="mono">{new Date(h.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
            <span>
              {ROTULO_SITUACAO[h.de] ?? h.de} → <strong>{ROTULO_SITUACAO[h.para] ?? h.para}</strong>
              {h.nome ? ` · ${h.nome}` : ''}
              {h.motivo && <em>“{h.motivo}”</em>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Relatório para o cliente: link com validade, que abre sem login e pode ser revogado. */
function Compartilhar({ v }: { v: Vistoria }) {
  const { perfil } = useStore()
  const [links, setLinks] = useState<LinkRelatorio[]>([])
  const [dias, setDias] = useState(7)
  const [novo, setNovo] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const pode = ORIGEM === 'sistema-integrado' && perfil?.papel !== 'fiscal' && (v.situacao === 'concluida' || v.situacao === 'aprovada')
  useEffect(() => {
    setNovo(null)
    if (pode) linksApi.listar(v.id).then(setLinks).catch(() => {})
  }, [v.id, pode])
  if (!pode) return null

  const criar = async () => {
    setErro(null)
    try {
      const l = await linksApi.criar(v.id, dias)
      setNovo(linksApi.url(l.token!))
      setCopiado(false)
      setLinks(await linksApi.listar(v.id))
    } catch (x) {
      setErro(x instanceof Error ? x.message : String(x))
    }
  }
  const revogar = async (id: string) => {
    if (!window.confirm('Revogar este link? Quem tiver o endereço não consegue mais abrir.')) return
    await linksApi.revogar(id).catch(() => {})
    setLinks(await linksApi.listar(v.id))
  }
  const ativo = (l: LinkRelatorio) => !l.revogadoEm && new Date(l.expiraEm).getTime() > Date.now()

  return (
    <section>
      <h3>Compartilhar com o cliente</h3>
      <div className="oc-comentar">
        <select value={dias} onChange={(e) => setDias(Number(e.target.value))} aria-label="Validade do link">
          {[1, 7, 30, 90].map((d) => (
            <option key={d} value={d}>
              Vale {d} {d === 1 ? 'dia' : 'dias'}
            </option>
          ))}
        </select>
        <button type="button" className="btn sm primary" onClick={criar}>
          Gerar link
        </button>
      </div>
      {novo && (
        <div className="emp-recado" role="status">
          <p>
            Copie agora: o endereço completo não aparece de novo.
            <span className="mono ng-link">{novo}</span>
            <button
              type="button"
              className="btn sm"
              onClick={() => navigator.clipboard?.writeText(novo).then(() => setCopiado(true))}
            >
              {copiado ? 'Copiado' : 'Copiar link'}
            </button>
          </p>
        </div>
      )}
      {erro && <p className="note bad">{erro}</p>}
      {links.length > 0 && (
        <ul className="oc-anteriores">
          {links.map((l) => (
            <li key={l.id}>
              <span className="mono">{l.codigo}</span>
              <span>
                {ativo(l) ? `até ${new Date(l.expiraEm).toLocaleDateString('pt-BR')}` : l.revogadoEm ? 'revogado' : 'expirado'}
                <small> · {l.acessos} {l.acessos === 1 ? 'acesso' : 'acessos'}</small>
              </span>
              {ativo(l) ? (
                <button type="button" className="btn sm" onClick={() => revogar(l.id)}>
                  Revogar
                </button>
              ) : (
                <span />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Autônomo: transforma o atendimento numa receita a receber (uma cobrança por vistoria). */
function Cobrar({ v }: { v: Vistoria }) {
  const { perfil } = useStore()
  const [servicos, setServicos] = useState<Servico[]>([])
  const [servicoId, setServicoId] = useState('')
  const [valor, setValor] = useState('')
  const [venc, setVenc] = useState(HOJE.iso)
  const [feito, setFeito] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const pode = ehAutonomo(perfil) && (v.situacao === 'concluida' || v.situacao === 'aprovada')
  useEffect(() => {
    setFeito(null)
    setErro(null)
    if (pode) negocioApi.servicos().then((s) => setServicos(s.filter((x) => x.ativo))).catch(() => {})
  }, [v.id, pode])
  if (!pode) return null

  const cobrar = async () => {
    setErro(null)
    try {
      const s = servicos.find((x) => x.id === servicoId)
      const l = await negocioApi.lancar({
        tipo: 'receita',
        descricao: `${s?.nome ?? 'Vistoria'} · ${localPorId(v.localId).nome}`,
        valor,
        servicoId: servicoId || undefined,
        vistoriaId: v.id,
        vencimento: venc,
        categoria: 'Serviços',
      })
      setFeito(`Cobrança de ${reais(l.valor)} lançada, vence em ${venc.split('-').reverse().join('/')}.`)
    } catch (x) {
      setErro(x instanceof Error ? x.message : String(x))
    }
  }

  return (
    <section>
      <h3>Cobrar</h3>
      {feito ? (
        <p className="note">{feito}</p>
      ) : (
        <div className="vst-motivo">
          <label className="field">
            Serviço
            <select
              value={servicoId}
              onChange={(e) => {
                setServicoId(e.target.value)
                const s = servicos.find((x) => x.id === e.target.value)
                if (s) setValor((s.preco / 100).toFixed(2).replace('.', ','))
              }}
            >
              <option value="">Sem serviço do catálogo</option>
              {servicos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} · {reais(s.preco)}
                </option>
              ))}
            </select>
          </label>
          <div className="two">
            <label className="field">
              Valor (R$)
              <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder="0,00" />
            </label>
            <label className="field">
              Vencimento
              <input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
            </label>
          </div>
          {erro && <p className="note bad">{erro}</p>}
          <button type="button" className="btn sm primary" disabled={!valor.trim()} onClick={cobrar}>
            Lançar a receber
          </button>
        </div>
      )}
    </section>
  )
}
