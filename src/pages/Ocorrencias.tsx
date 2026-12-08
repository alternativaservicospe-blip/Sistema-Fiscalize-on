import { History, MessageSquare, Plus, Repeat, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { codigo, locais, ocorrencias as iniciais, ocorrenciasApi, ORIGEM } from '../data/base'
import { localPorId } from '../data/store'
import { ocorrenciaPendente, ROTULO_OCORRENCIA, type Gravidade, type Ocorrencia, type StatusOcorrencia } from '../data/types'

type Filtro = 'pendentes' | 'todas' | StatusOcorrencia
const FILTROS: Filtro[] = ['pendentes', 'aberta', 'em_analise', 'aguardando_providencias', 'em_correcao', 'reaberta', 'resolvida', 'cancelada', 'todas']
const ROTULO_FILTRO = (f: Filtro) => (f === 'pendentes' ? 'Pendentes' : f === 'todas' ? 'Todas' : ROTULO_OCORRENCIA[f])
/** cor da etiqueta: reaproveita as classes de situação */
const PILL: Record<StatusOcorrencia, string> = {
  aberta: 'aberta',
  em_analise: 'aberta',
  aguardando_providencias: 'pendencia',
  em_correcao: 'andamento',
  resolvida: 'resolvida',
  reaberta: 'atrasada',
  cancelada: 'cancelada',
}
const rotuloGravidade: Record<Gravidade, string> = { alta: 'Gravidade alta', media: 'Gravidade média', baixa: 'Gravidade baixa' }
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
const MIN = 10
const dataBr = (iso?: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleString('pt-BR', { dateStyle: 'short', ...(iso.length > 10 ? { timeStyle: 'short' } : {}) }) : '—')
const hojeIso = () => new Date().toISOString().slice(0, 10)
const vencida = (o: Ocorrencia) => ocorrenciaPendente(o) && !!o.prazoISO && o.prazoISO < hojeIso()

/**
 * Ocorrências com ciclo de vida próprio: aberta → em análise → aguardando providências → em correção → resolvida
 * (ou cancelada, ou reaberta). Fechar a vistoria não fecha a ocorrência. As regras são conferidas no servidor.
 */
export function Ocorrencias() {
  const comApi = ORIGEM === 'sistema-integrado'
  const [lista, setLista] = useState<Ocorrencia[]>(iniciais)
  const [filtro, setFiltro] = useState<Filtro>('pendentes')
  const [params, setParams] = useSearchParams()
  const aberta = params.get('o')
  const [novo, setNovo] = useState(false)

  const recarregar = () => {
    if (comApi) ocorrenciasApi.listar().then(setLista).catch(() => {})
  }
  useEffect(recarregar, [comApi])

  const casa = (o: Ocorrencia, f: Filtro) => (f === 'todas' ? true : f === 'pendentes' ? ocorrenciaPendente(o) : o.status === f)
  const visiveis = lista.filter((o) => casa(o, filtro))
  const n = (f: Filtro) => lista.filter((o) => casa(o, f)).length
  const abrir = (id: string | null) => setParams(id ? { o: id } : {})

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ocorrências</h1>
          <p className="sub">Cada problema tem o seu ciclo: análise, providências, correção e resolução, com histórico. Encerrar a vistoria não encerra a ocorrência.</p>
        </div>
        {comApi && (
          <button type="button" className="btn primary" onClick={() => (setNovo(true), abrir(null))}>
            <Plus size={16} aria-hidden="true" />
            Registrar ocorrência
          </button>
        )}
      </div>

      <div className="filters">
        <div className="seg oc-filtros" role="tablist" aria-label="Status da ocorrência">
          {FILTROS.filter((f) => f === 'pendentes' || f === 'todas' || n(f) > 0).map((f) => (
            <button key={f} type="button" role="tab" aria-selected={filtro === f} onClick={() => setFiltro(f)}>
              {ROTULO_FILTRO(f)}
              <span className="n">{n(f)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={`split${aberta || novo ? ' open' : ''}`}>
        <div className="occ">
          {visiveis.slice(0, 200).map((o) => (
            <button key={o.id} type="button" className={`sheet occ-item oc-linha${aberta === o.id ? ' atual' : ''}`} onClick={() => (setNovo(false), abrir(o.id))}>
              {o.foto ? <img src={o.foto} alt="" loading="lazy" /> : <span className="noimg">sem foto</span>}
              <div>
                <h3>{o.titulo}</h3>
                <div className="occ-meta">
                  <span className="mono" title={o.id}>
                    {codigo(o.id)}
                  </span>
                  <span>{localPorId(o.localId).nome}</span>
                  <span className={`pill ${o.gravidade}`}>{rotuloGravidade[o.gravidade]}</span>
                </div>
                {!!o.anteriores?.mesmoItem && (
                  <div className="occ-meta oc-reinc">
                    <Repeat size={13} aria-hidden="true" />
                    Já apareceu {o.anteriores.mesmoItem} {o.anteriores.mesmoItem === 1 ? "vez" : "vezes"} antes neste local
                  </div>
                )}
              </div>
              <div className="occ-side">
                <span className={`pill ${PILL[o.status]}`}>{ROTULO_OCORRENCIA[o.status]}</span>
                <span>
                  Aberta em <span className="mono">{o.abertaEm}</span>
                </span>
                <span className={vencida(o) ? 'oc-vencida' : undefined}>
                  Prazo <span className="mono">{o.prazo}</span>
                  {vencida(o) && ' · vencido'}
                </span>
              </div>
            </button>
          ))}
          {visiveis.length > 200 && <p className="note">Mostrando as 200 mais recentes de {visiveis.length}.</p>}
          {visiveis.length === 0 && (
            <div className="sheet empty">
              <strong>Nada por aqui</strong>
              Nenhuma ocorrência com esse status.
            </div>
          )}
        </div>

        {novo && <NovaOcorrencia fechar={() => setNovo(false)} criada={(id) => (setNovo(false), recarregar(), abrir(id))} />}
        {aberta && !novo && <Detalhe id={aberta} fechar={() => abrir(null)} mudou={recarregar} />}
      </div>
    </>
  )
}

// ───────── detalhe: ações permitidas, histórico, comentários, reincidência ─────────

const ACAO: Partial<Record<StatusOcorrencia, string>> = {
  em_analise: 'Pôr em análise',
  aguardando_providencias: 'Pedir providências',
  em_correcao: 'Em correção',
  resolvida: 'Resolver',
  cancelada: 'Cancelar',
  reaberta: 'Reabrir',
}

function Detalhe({ id, fechar, mudou }: { id: string; fechar: () => void; mudou: () => void }) {
  const comApi = ORIGEM === 'sistema-integrado'
  const [o, setO] = useState<(Ocorrencia & { transicoes: StatusOcorrencia[]; doLocal: Ocorrencia[] }) | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [para, setPara] = useState<StatusOcorrencia | null>(null)
  const [texto, setTexto] = useState('')
  const [prazo, setPrazo] = useState('')
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const local = useMemo(() => (o ? localPorId(o.localId) : null), [o])

  const carregar = () =>
    ocorrenciasApi
      .detalhe(id)
      .then(setO)
      .catch((e) => setErro(msg(e)))
  useEffect(() => {
    setO(null)
    setPara(null)
    setErro(null)
    if (comApi) carregar()
    else setO({ ...(iniciais.find((x) => x.id === id) as Ocorrencia), transicoes: [], doLocal: [] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const exige = para === 'resolvida' ? 'Como foi resolvida?' : para === 'cancelada' || para === 'reaberta' ? 'Motivo' : para === 'aguardando_providencias' ? 'Quais providências?' : null
  const curto = para === 'resolvida' || para === 'cancelada' || para === 'reaberta' ? texto.trim().length < MIN : para === 'aguardando_providencias' ? !texto.trim() : false

  const mudar = async (e: FormEvent) => {
    e.preventDefault()
    if (!para) return
    setEnviando(true)
    setErro(null)
    try {
      await ocorrenciasApi.mudarStatus(id, {
        para,
        motivo: para === 'cancelada' || para === 'reaberta' ? texto : undefined,
        resolucao: para === 'resolvida' ? texto : undefined,
        providencias: para === 'aguardando_providencias' ? texto : undefined,
        prazo: prazo || undefined,
      })
      setPara(null)
      setTexto('')
      setPrazo('')
      await carregar()
      mudou()
    } catch (x) {
      setErro(msg(x))
    } finally {
      setEnviando(false)
    }
  }
  const comentar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await ocorrenciasApi.comentar(id, comentario)
      setComentario('')
      await carregar()
    } catch (x) {
      setErro(msg(x))
    }
  }

  return (
    <aside className="sheet drawer" aria-label="Ocorrência">
      <div className="drawer-head">
        <div className="row">
          <h2>{o?.titulo ?? 'Carregando…'}</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar detalhe">
            <X size={16} />
          </button>
        </div>
        {o && local && (
          <>
            <span>
              {local.nome} · {o.categoria ?? o.item}
            </span>
            <span className="mono">{codigo(o.id)}</span>
            <div className="row meta">
              <span className={`pill ${PILL[o.status]}`}>{ROTULO_OCORRENCIA[o.status]}</span>
              <span className={`pill ${o.gravidade}`}>{rotuloGravidade[o.gravidade]}</span>
            </div>
          </>
        )}
      </div>

      {erro && <p className="note bad">{erro}</p>}
      {o && (
        <>
          <section>
            <dl className="oc-dados">
              <div>
                <dt>Aberta</dt>
                <dd>
                  {o.abertaEm}
                  {o.fiscalOrigem ? ` · ${o.fiscalOrigem}` : ''}
                </dd>
              </div>
              <div className={vencida(o) ? 'bad' : ''}>
                <dt>Prazo</dt>
                <dd>
                  {o.prazo}
                  {vencida(o) ? ' (vencido)' : ''}
                </dd>
              </div>
              {o.descricao && (
                <div>
                  <dt>Descrição</dt>
                  <dd>{o.descricao}</dd>
                </div>
              )}
              {o.providencias && (
                <div>
                  <dt>Providências</dt>
                  <dd>{o.providencias}</dd>
                </div>
              )}
              {o.resolucao && (
                <div>
                  <dt>Resolução</dt>
                  <dd>{o.resolucao}</dd>
                </div>
              )}
            </dl>
            {o.vistoriaId && (
              <Link to={`/vistorias?v=${encodeURIComponent(o.vistoriaId)}`} className="btn sm">
                Abrir a vistoria de origem
              </Link>
            )}
          </section>

          {comApi && o.transicoes.length > 0 && (
            <section>
              <h3>Próximo passo</h3>
              {!para ? (
                <div className="drawer-actions oc-acoes">
                  {o.transicoes.map((t) => (
                    <button key={t} type="button" className={`btn sm${t === 'resolvida' ? ' primary' : ''}`} onClick={() => (setPara(t), setTexto(''))}>
                      {ACAO[t] ?? ROTULO_OCORRENCIA[t]}
                    </button>
                  ))}
                </div>
              ) : (
                <form className="vst-motivo" onSubmit={mudar}>
                  <p className="note">
                    Mudar para <strong>{ROTULO_OCORRENCIA[para]}</strong>
                  </p>
                  {exige && (
                    <label className="field">
                      {exige}
                      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} required autoFocus />
                    </label>
                  )}
                  {para === 'aguardando_providencias' && (
                    <label className="field">
                      Novo prazo (opcional)
                      <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} min={hojeIso()} />
                    </label>
                  )}
                  <div className="drawer-actions">
                    <button type="submit" className={`btn ${para === 'cancelada' ? 'danger' : 'primary'}`} disabled={enviando || curto}>
                      Confirmar
                    </button>
                    <button type="button" className="btn" onClick={() => setPara(null)}>
                      Voltar
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {o.anteriores && o.anteriores.noLocal > 0 && (
            <section className="oc-reinc-bloco">
              <h3>
                <Repeat size={15} aria-hidden="true" /> Histórico neste local
              </h3>
              <p className="note">
                {o.anteriores.noLocal} {o.anteriores.noLocal === 1 ? 'ocorrência anterior' : 'ocorrências anteriores'} aqui, {o.anteriores.pendentesNoLocal} ainda pendente
                {o.anteriores.pendentesNoLocal === 1 ? '' : 's'}.
                {o.anteriores.mesmoItem > 0 && ` O mesmo item já apareceu ${o.anteriores.mesmoItem} ${o.anteriores.mesmoItem === 1 ? 'vez' : 'vezes'} (última em ${dataBr(o.anteriores.ultimaDoMesmoItem)}).`}
              </p>
              <p className="note">Conta só repetições registradas. Se é reincidência no sentido legal, depende das regras da sua organização.</p>
              <ul className="oc-anteriores">
                {o.doLocal.slice(0, 6).map((x) => (
                  <li key={x.id}>
                    <span className="mono">{dataBr(x.abertaEmISO)}</span>
                    <span>{x.titulo}</span>
                    <span className={`pill ${PILL[x.status]}`}>{ROTULO_OCORRENCIA[x.status]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!!o.historico?.length && (
            <section>
              <h3>
                <History size={15} aria-hidden="true" /> Histórico
              </h3>
              <ol className="vst-historico">
                {o.historico.map((h, i) => (
                  <li key={i}>
                    <span className="mono">{dataBr(h.em)}</span>
                    <span>
                      {h.de ? `${ROTULO_OCORRENCIA[h.de as StatusOcorrencia] ?? h.de} → ` : ''}
                      <strong>{ROTULO_OCORRENCIA[h.para as StatusOcorrencia] ?? h.para}</strong>
                      {h.nome ? ` · ${h.nome}` : ''}
                      {h.motivo && <em>“{h.motivo}”</em>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {comApi && (
            <section>
              <h3>
                <MessageSquare size={15} aria-hidden="true" /> Comentários
              </h3>
              {!!o.comentarios?.length && (
                <ul className="oc-comentarios">
                  {o.comentarios.map((c, i) => (
                    <li key={i}>
                      <small>
                        {c.nome ?? 'Alguém'} · {dataBr(c.em)}
                      </small>
                      <p>{c.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
              <form className="oc-comentar" onSubmit={comentar}>
                <input value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Escreva um comentário" maxLength={2000} aria-label="Comentário" />
                <button type="submit" className="btn sm" disabled={!comentario.trim()}>
                  Enviar
                </button>
              </form>
            </section>
          )}
        </>
      )}
    </aside>
  )
}

// ───────── registro manual ─────────

function NovaOcorrencia({ fechar, criada }: { fechar: () => void; criada: (id: string) => void }) {
  const [d, setD] = useState({ localId: '', titulo: '', categoria: '', gravidade: '' as Gravidade | '', descricao: '', prazo: '' })
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const campo = (k: keyof typeof d) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })) })

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      const o = await ocorrenciasApi.registrar({ ...d, gravidade: d.gravidade as Gravidade, prazo: d.prazo || undefined })
      criada(o.id)
    } catch (x) {
      setErro(msg(x))
      setEnviando(false)
    }
  }

  return (
    <aside className="sheet drawer" aria-label="Registrar ocorrência">
      <div className="drawer-head">
        <div className="row">
          <h2>Registrar ocorrência</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
        <span>Um problema encontrado fora do checklist, ou informado por alguém.</span>
      </div>
      <form className="vst-motivo" onSubmit={enviar}>
        <label className="field">
          Local
          <select {...campo('localId')} required>
            <option value="">Escolha</option>
            {locais.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          O problema, em uma frase
          <input {...campo('titulo')} required maxLength={160} />
        </label>
        <div className="two">
          <label className="field">
            Categoria
            <input {...campo('categoria')} placeholder="Ex.: Segurança" maxLength={60} />
          </label>
          <label className="field">
            Gravidade
            <select {...campo('gravidade')} required>
              <option value="">Escolha</option>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
          </label>
        </div>
        <label className="field">
          Descrição
          <textarea {...campo('descricao')} rows={3} />
        </label>
        <label className="field">
          Prazo para resolver (se vazio, 7 dias)
          <input type="date" {...campo('prazo')} min={hojeIso()} />
        </label>
        {erro && <p className="note bad">{erro}</p>}
        <button type="submit" className="btn primary" disabled={enviando}>
          {enviando ? 'Registrando…' : 'Registrar'}
        </button>
      </form>
    </aside>
  )
}
