import { CalendarPlus, History, Plus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fiscais, HOJE, locais, ordensApi, ORIGEM } from '../data/base'
import { fiscalPorId, localPorId, useStore } from '../data/store'
import { ROTULO_ORDEM, ROTULO_PRIORIDADE, type OrdemServico, type Prioridade, type StatusOrdem } from '../data/types'

type Filtro = 'abertas' | 'todas' | StatusOrdem
const FILTROS: Filtro[] = ['abertas', 'aberta', 'em_execucao', 'em_analise', 'concluida', 'cancelada', 'todas']
const encerrada = (o: OrdemServico) => o.status === 'concluida' || o.status === 'cancelada'
const PILL_ORDEM: Record<StatusOrdem, string> = { aberta: 'aberta', em_execucao: 'andamento', em_analise: 'pendencia', concluida: 'concluida', cancelada: 'cancelada' }
const PILL_PRIORIDADE: Record<Prioridade, string> = { baixa: 'baixa', normal: 'neutra', alta: 'media', urgente: 'alta' }
const SITUACAO_VISTORIA: Record<string, string> = {
  agendada: 'Agendada',
  atrasada: 'Atrasada',
  andamento: 'Em andamento',
  concluida: 'Aguardando análise',
  aprovada: 'Aprovada',
  reavaliacao_pendente: 'Devolvida',
  cancelada: 'Cancelada',
}
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
const dataBr = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—')
const quando = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

/** Ordens de serviço: a demanda (quem pediu, onde, o quê, prioridade, prazo) que gera uma ou várias vistorias. */
export function Ordens() {
  const comApi = ORIGEM === 'sistema-integrado'
  const [lista, setLista] = useState<OrdemServico[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('abertas')
  const [params, setParams] = useSearchParams()
  const aberta = params.get('os')
  const [nova, setNova] = useState(false)

  const recarregar = () =>
    ordensApi
      .listar()
      .then(setLista)
      .catch((e) => setErro(msg(e)))
  useEffect(() => {
    if (comApi) recarregar()
  }, [comApi])

  const casa = (o: OrdemServico, f: Filtro) => (f === 'todas' ? true : f === 'abertas' ? !encerrada(o) : o.status === f)
  const visiveis = (lista ?? []).filter((o) => casa(o, filtro))
  const n = (f: Filtro) => (lista ?? []).filter((o) => casa(o, f)).length
  const abrir = (id: string | null) => setParams(id ? { os: id } : {})
  const atual = lista?.find((o) => o.id === aberta) ?? null

  if (!comApi)
    return (
      <div className="sheet empty">
        <strong>Ordens de serviço precisam da API local</strong>Rode npm run dev.
      </div>
    )

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ordens de serviço</h1>
          <p className="sub">A demanda que origina o trabalho: quem pediu, onde, o quê, com prioridade e prazo. Cada ordem gera uma ou várias vistorias.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => (setNova(true), abrir(null))}>
          <Plus size={16} aria-hidden="true" />
          Abrir ordem
        </button>
      </div>

      {erro && <p className="note bad">{erro}</p>}
      {lista && (
        <div className="filters">
          <div className="seg oc-filtros" role="tablist" aria-label="Situação da ordem">
            {FILTROS.filter((f) => f === 'abertas' || f === 'todas' || n(f) > 0).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filtro === f} onClick={() => setFiltro(f)}>
                {f === 'abertas' ? 'Em aberto' : f === 'todas' ? 'Todas' : ROTULO_ORDEM[f]}
                <span className="n">{n(f)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={`split${atual || nova ? ' open' : ''}`}>
        <div className="sheet">
          {!lista && !erro && <p className="note">Carregando…</p>}
          {lista && visiveis.length === 0 && (
            <div className="empty">
              <strong>{lista.length ? 'Nenhuma ordem com essa situação' : 'Nenhuma ordem de serviço ainda'}</strong>
              {lista.length ? 'Troque o filtro.' : 'Abra a primeira: escolha o local, o serviço, a prioridade e o prazo.'}
            </div>
          )}
          {visiveis.length > 0 && (
            <table className="aud-tabela os-tabela">
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Local e serviço</th>
                  <th>Prioridade</th>
                  <th>Prazo</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((o) => (
                  <tr key={o.id} className={aberta === o.id ? 'atual' : undefined} onClick={() => (setNova(false), abrir(o.id))}>
                    <td className="mono">
                      <button type="button" className="os-link" onClick={() => (setNova(false), abrir(o.id))}>
                        {o.numero}
                      </button>
                    </td>
                    <td>
                      {localPorId(o.localId).nome}
                      <small>{o.tipoServico}</small>
                    </td>
                    <td>
                      <span className={`pill ${PILL_PRIORIDADE[o.prioridade]}`}>{ROTULO_PRIORIDADE[o.prioridade]}</span>
                    </td>
                    <td className={o.vencida ? 'oc-vencida' : undefined}>
                      <span className="mono">{dataBr(o.prazo)}</span>
                      {o.vencida && <small>vencido</small>}
                    </td>
                    <td>
                      <span className={`pill ${PILL_ORDEM[o.status]}`}>{ROTULO_ORDEM[o.status]}</span>
                      <small>
                        {o.vistorias.length} {o.vistorias.length === 1 ? 'vistoria' : 'vistorias'}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {nova && <NovaOrdem fechar={() => setNova(false)} aberta={(o) => (setNova(false), setLista((l) => [o, ...(l ?? [])]), abrir(o.id))} />}
        {atual && !nova && <Detalhe o={atual} fechar={() => abrir(null)} mudou={recarregar} />}
      </div>
    </>
  )
}

// ───────── detalhe: vistorias da ordem, gerar nova, cancelar ─────────

function Detalhe({ o, fechar, mudou }: { o: OrdemServico; fechar: () => void; mudou: () => void }) {
  const { incluirVistoria } = useStore()
  const [modo, setModo] = useState<null | 'gerar' | 'cancelar'>(null)
  const [fiscalId, setFiscalId] = useState(o.fiscalSugeridoId ?? localPorId(o.localId).fiscalId ?? '')
  const [dia, setDia] = useState(HOJE.iso)
  const [hora, setHora] = useState('09:00')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  useEffect(() => {
    setModo(null)
    setErro(null)
  }, [o.id])

  const gerar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      const v = await ordensApi.gerarVistoria(o.id, { fiscalId, previstoEm: `${dia}T${hora}:00-03:00` })
      if (dia === HOJE.iso) incluirVistoria(v)
      setModo(null)
      mudou()
    } catch (x) {
      setErro(msg(x))
    } finally {
      setEnviando(false)
    }
  }
  const cancelar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      await ordensApi.cancelar(o.id, motivo)
      setModo(null)
      setMotivo('')
      mudou()
    } catch (x) {
      setErro(msg(x))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <aside className="sheet drawer" aria-label={`Ordem ${o.numero}`}>
      <div className="drawer-head">
        <div className="row">
          <h2>{o.numero}</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar detalhe">
            <X size={16} />
          </button>
        </div>
        <span>
          {localPorId(o.localId).nome} · {o.tipoServico}
        </span>
        <div className="row meta">
          <span className={`pill ${PILL_ORDEM[o.status]}`}>{ROTULO_ORDEM[o.status]}</span>
          <span className={`pill ${PILL_PRIORIDADE[o.prioridade]}`}>Prioridade {ROTULO_PRIORIDADE[o.prioridade].toLowerCase()}</span>
        </div>
      </div>

      <section>
        <dl className="oc-dados">
          <div className={o.vencida ? 'bad' : ''}>
            <dt>Prazo</dt>
            <dd>
              {dataBr(o.prazo)}
              {o.vencida ? ' (vencido)' : ''}
            </dd>
          </div>
          <div>
            <dt>Aberta</dt>
            <dd>
              {quando(o.abertaEm)}
              {o.responsavelNome ? ` · responsável ${o.responsavelNome}` : ''}
            </dd>
          </div>
          {o.solicitante && (
            <div>
              <dt>Solicitante</dt>
              <dd>{o.solicitante}</dd>
            </div>
          )}
          {o.descricao && (
            <div>
              <dt>Descrição</dt>
              <dd>{o.descricao}</dd>
            </div>
          )}
          {o.motivoCancelamento && (
            <div>
              <dt>Motivo do cancelamento</dt>
              <dd>{o.motivoCancelamento}</dd>
            </div>
          )}
        </dl>
      </section>

      <section>
        <h3>Vistorias desta ordem</h3>
        {o.vistorias.length === 0 ? (
          <p className="note">Nenhuma ainda. Gere a primeira e escolha o fiscal.</p>
        ) : (
          <ul className="oc-anteriores">
            {o.vistorias.map((v) => (
              <li key={v.id}>
                <span className="mono">{quando(v.previstoEm)}</span>
                <span>
                  <Link to={`/vistorias?v=${encodeURIComponent(v.id)}`}>{fiscalPorId(v.fiscalId).nome}</Link>
                  {v.situacao === 'agendada' && <small className="os-aceite">{v.aceitaEm ? ' · aceita' : ' · aguardando aceite'}</small>}
                </span>
                <span className="pill neutra">{SITUACAO_VISTORIA[v.situacao] ?? v.situacao}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!encerrada(o) && !modo && (
        <section>
          <div className="drawer-actions">
            <button type="button" className="btn primary" onClick={() => setModo('gerar')}>
              <CalendarPlus size={15} aria-hidden="true" />
              Gerar vistoria
            </button>
            <button type="button" className="btn" onClick={() => setModo('cancelar')}>
              Cancelar ordem
            </button>
          </div>
        </section>
      )}
      {modo === 'gerar' && (
        <section>
          <form className="vst-motivo" onSubmit={gerar}>
            <label className="field">
              Fiscal
              <select value={fiscalId} onChange={(e) => setFiscalId(e.target.value)} required>
                <option value="">Escolha</option>
                {fiscais.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </label>
            <div className="two">
              <label className="field">
                Dia
                <input type="date" value={dia} min={HOJE.iso} onChange={(e) => setDia(e.target.value)} required />
              </label>
              <label className="field">
                Horário
                <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} required />
              </label>
            </div>
            {dia > o.prazo && <p className="note warn">Depois do prazo da ordem ({dataBr(o.prazo)}).</p>}
            <p className="note">A vistoria herda a prioridade e o prazo da ordem. O fiscal recebe e aceita no celular.</p>
            <div className="drawer-actions">
              <button type="submit" className="btn primary" disabled={enviando || !fiscalId}>
                {enviando ? 'Gerando…' : 'Gerar e atribuir'}
              </button>
              <button type="button" className="btn" onClick={() => setModo(null)}>
                Voltar
              </button>
            </div>
          </form>
        </section>
      )}
      {modo === 'cancelar' && (
        <section>
          <form className="vst-motivo" onSubmit={cancelar}>
            <label className="field">
              Por que cancelar esta ordem?
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} required autoFocus />
            </label>
            <p className="note">Obrigatório. As vistorias ainda não iniciadas desta ordem também são canceladas, com o mesmo motivo.</p>
            <div className="drawer-actions">
              <button type="submit" className="btn danger" disabled={enviando || motivo.trim().length < 10}>
                Confirmar cancelamento
              </button>
              <button type="button" className="btn" onClick={() => setModo(null)}>
                Voltar
              </button>
            </div>
          </form>
        </section>
      )}
      {erro && <p className="note bad">{erro}</p>}

      {o.historico.length > 0 && (
        <section>
          <h3>
            <History size={15} aria-hidden="true" /> Histórico
          </h3>
          <ol className="vst-historico">
            {o.historico.map((h, i) => (
              <li key={i}>
                <span className="mono">{quando(h.em)}</span>
                <span>
                  {h.de ? `${ROTULO_ORDEM[h.de as StatusOrdem] ?? h.de} → ` : ''}
                  <strong>{ROTULO_ORDEM[h.para as StatusOrdem] ?? h.para}</strong>
                  {h.nome ? ` · ${h.nome}` : ''}
                  {h.motivo && <em>“{h.motivo}”</em>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  )
}

// ───────── abrir ordem ─────────

function NovaOrdem({ fechar, aberta }: { fechar: () => void; aberta: (o: OrdemServico) => void }) {
  const [d, setD] = useState({ localId: '', tipoServico: '', solicitante: '', descricao: '', prioridade: 'normal' as Prioridade, prazo: '', fiscalId: '' })
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const campo = (k: keyof typeof d) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })) })

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      aberta(await ordensApi.abrir({ ...d, fiscalId: d.fiscalId || undefined }))
    } catch (x) {
      setErro(msg(x))
      setEnviando(false)
    }
  }

  return (
    <aside className="sheet drawer" aria-label="Abrir ordem de serviço">
      <div className="drawer-head">
        <div className="row">
          <h2>Abrir ordem de serviço</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
        <span>O número é gerado na hora (OS-ano-sequência).</span>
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
          Tipo de serviço
          <input {...campo('tipoServico')} required maxLength={120} placeholder="Ex.: Vistoria de segurança, Inspeção sanitária" />
        </label>
        <label className="field">
          Solicitante (opcional)
          <input {...campo('solicitante')} maxLength={120} placeholder="Quem pediu: síndico, cliente, setor" />
        </label>
        <label className="field">
          Descrição (opcional)
          <textarea {...campo('descricao')} rows={3} maxLength={2000} />
        </label>
        <div className="two">
          <label className="field">
            Prioridade
            <select {...campo('prioridade')}>
              {(['baixa', 'normal', 'alta', 'urgente'] as Prioridade[]).map((p) => (
                <option key={p} value={p}>
                  {ROTULO_PRIORIDADE[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Prazo
            <input type="date" {...campo('prazo')} min={HOJE.iso} required />
          </label>
        </div>
        <label className="field">
          Fiscal sugerido (opcional)
          <select {...campo('fiscalId')}>
            <option value="">Definir ao gerar a vistoria</option>
            {fiscais.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </select>
        </label>
        {erro && <p className="note bad">{erro}</p>}
        <button type="submit" className="btn primary" disabled={enviando}>
          {enviando ? 'Abrindo…' : 'Abrir ordem'}
        </button>
      </form>
    </aside>
  )
}
