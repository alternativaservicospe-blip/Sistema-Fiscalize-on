import { Check, ChevronDown, ChevronRight, Library, Pencil, Plus, Send, Users } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  EMPRESA,
  fiscais,
  montaChecklist,
  pessoaPorId,
  SEGMENTOS,
  supervisao,
  type Envio,
  type Equipe,
  type ModeloChecklist,
} from '../data/base'
import { useStore } from '../data/store'
import { modeloDaBiblioteca } from '../data/biblioteca'
import { modeloSugerido } from '../data/segmentos'

interface Dados {
  checklists: ModeloChecklist[]
  padrao: ModeloChecklist | null
  equipes: Record<string, Equipe>
  envios: Envio[]
}

const quando = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'
const nomeDe = (id: string) => pessoaPorId(id)?.nome ?? fiscais.find((f) => f.id === id)?.nome ?? 'Alguém'
const contaItens = (m: ModeloChecklist) => m.blocos.reduce((n, b) => n + b.itens.length, 0)

export function Checklists() {
  const { perfil } = useStore()
  const [d, setD] = useState<Dados | null>(null)
  const [falha, setFalha] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    try {
      const [checklists, padrao, equipes, envios] = await Promise.all([
        supervisao.checklists(),
        supervisao.padrao(),
        supervisao.equipes(),
        supervisao.envios(),
      ])
      setD({ checklists, padrao, equipes, envios })
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e))
    }
  }, [])
  useEffect(() => {
    if (supervisao.disponivel()) carregar()
  }, [carregar])

  const cabecalho = (titulo: string, sub: string, acao?: React.ReactNode) => (
    <div className="page-head">
      <div>
        <h1>{titulo}</h1>
        <p className="sub">{sub}</p>
      </div>
      {acao}
    </div>
  )

  if (!supervisao.disponivel())
    return (
      <>
        {cabecalho('Checklists', 'Montagem e envio de checklists pelo supervisor.')}
        <div className="sheet empty">
          <strong>Disponível com os dados do sistema integrado</strong>
          Rode <code>npm run puxar</code> e abra o site de novo.
        </div>
      </>
    )
  if (falha) return <div className="sheet empty">Não foi possível carregar os checklists: {falha}</div>
  if (!d || !perfil) return <p className="note">Carregando…</p>

  if (perfil.papel === 'fiscal') return <Recebidos d={d} fiscalId={perfil.id} cabecalho={cabecalho} />
  if (!montaChecklist(perfil)) return <VisaoGeral d={d} cabecalho={cabecalho} />
  return <DoSupervisor d={d} supervisorId={perfil.id} recarregar={carregar} cabecalho={cabecalho} />
}

type Cab = (titulo: string, sub: string, acao?: React.ReactNode) => React.ReactNode

// ───────── supervisor / gerente ─────────

function DoSupervisor({ d, supervisorId, recarregar, cabecalho }: { d: Dados; supervisorId: string; recarregar: () => Promise<void>; cabecalho: Cab }) {
  const meus = d.checklists.filter((c) => c.autorId === supervisorId)
  const modelos = [...(d.padrao ? [d.padrao] : []), ...d.checklists.filter((c) => c.importado)]
  const meusEnvios = d.envios.filter((e) => e.supervisorId === supervisorId)
  const [envio, setEnvio] = useState<ModeloChecklist | null>(null)
  const [verTodos, setVerTodos] = useState(false)

  return (
    <>
      {cabecalho(
        'Checklists',
        supervisorId === EMPRESA?.responsavelId
          ? `Monte o checklist de cada segmento da ${EMPRESA.nome} e envie para os seus fiscais. Ele passa a valer nos estabelecimentos da empresa: é o que abre quando o fiscal lê o QR Code.`
          : 'Monte o checklist do seu segmento e envie para a sua equipe. Ele passa a valer nos seus locais: é o que abre quando o fiscal escaneia o QR Code.',
        <span className="ck-acoes">
          <Link to="/checklists/biblioteca" className="btn">
            <Library size={16} aria-hidden="true" />
            Biblioteca de modelos
          </Link>
          <Link to="/checklists/novo" className="btn primary">
            <Plus size={16} aria-hidden="true" />
            Novo checklist
          </Link>
        </span>,
      )}

      <div className="ck-grade">
        <MinhaEquipe equipe={d.equipes[supervisorId]} supervisorId={supervisorId} aoSalvar={recarregar} />

        <section className="sheet ck-sec">
          <div className="sheet-head">
            <h2>Meus checklists</h2>
            <span className="note">{meus.length}</span>
          </div>
          {meus.length === 0 ? (
            <div className="empty">
              <strong>Você ainda não montou nenhum checklist</strong>
              Comece do zero em “Novo checklist” ou use um dos modelos abaixo como base.
            </div>
          ) : (
            <ul className="ck-lista">
              {meus.map((c) => {
                const alteradoDepois = c.enviadoEm && c.atualizadoEm && c.atualizadoEm > c.enviadoEm
                return (
                  <li key={c.id}>
                    <span className="ck-info">
                      <strong>{c.nome}</strong>
                      <span className="note">
                        {c.segmento} · {contaItens(c)} itens · versão {c.versao}
                      </span>
                      {c.enviadoEm ? (
                        <span className={`note ${alteradoDepois ? 'warn' : ''}`}>
                          <Check size={13} aria-hidden="true" />
                          Enviado em {quando(c.enviadoEm)}
                          {alteradoDepois ? ' · alterado depois do envio: envie de novo' : ''}
                        </span>
                      ) : (
                        <span className="note">Rascunho: ainda não enviado</span>
                      )}
                    </span>
                    <span className="ck-acoes">
                      <Link to={`/checklists/${encodeURIComponent(c.id)}`} className="btn sm">
                        <Pencil size={13} aria-hidden="true" />
                        Editar
                      </Link>
                      <button type="button" className="btn sm primary" onClick={() => setEnvio(c)}>
                        <Send size={13} aria-hidden="true" />
                        {c.enviadoEm ? 'Enviar de novo' : 'Enviar para a equipe'}
                      </button>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <SugeridosDaBiblioteca segmentos={d.equipes[supervisorId]?.segmentos ?? EMPRESA?.segmentos ?? []} />

      <section className="sheet ck-sec">
        <div className="sheet-head">
          <h2>Modelos para começar</h2>
          <span className="note">copiados do sistema integrado · {modelos.length}</span>
        </div>
        <ul className="ck-lista">
          {(verTodos ? modelos : modelos.slice(0, 6)).map((m) => (
            <li key={m.id}>
              <span className="ck-info">
                <strong>{m.id === 'CHK-PADRAO' ? 'Padrão de condomínio' : m.nome}</strong>
                <span className="note">
                  {contaItens(m)} itens · {m.blocos.filter((b) => b.itens.length).map((b) => b.titulo.replace(/^\d+\.\s*/, '')).join(', ')}
                </span>
              </span>
              <span className="ck-acoes">
                <Link to={`/checklists/novo?base=${encodeURIComponent(m.id)}`} className="btn sm">
                  Usar como base
                </Link>
              </span>
            </li>
          ))}
        </ul>
        {modelos.length > 6 && (
          <button type="button" className="btn sm" style={{ justifySelf: 'start' }} onClick={() => setVerTodos((v) => !v)}>
            {verTodos ? 'Mostrar menos' : `Ver todos os ${modelos.length}`}
          </button>
        )}
      </section>

      {meusEnvios.length > 0 && (
        <section className="sheet ck-sec">
          <div className="sheet-head">
            <h2>Envios</h2>
          </div>
          <ul className="ck-lista">
            {meusEnvios.map((e) => (
              <li key={e.id}>
                <span className="ck-info">
                  <strong>
                    {e.checklistNome} <span className="mono">v{e.versao}</span>
                  </strong>
                  <span className="note">
                    {quando(e.enviadoEm)} · {e.segmento} · {e.locais.length} locais · {e.fiscais.map(nomeDe).join(', ') || 'sem fiscais na equipe'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <EnviarChecklist
        checklist={envio}
        supervisorId={supervisorId}
        fechar={() => setEnvio(null)}
        aoEnviar={async () => {
          setEnvio(null)
          await recarregar()
        }}
      />
    </>
  )
}

function MinhaEquipe({ equipe, supervisorId, aoSalvar }: { equipe?: Equipe; supervisorId: string; aoSalvar: () => Promise<void> }) {
  const [segmentos, setSegmentos] = useState<string[]>(equipe?.segmentos ?? ['Condomínio'])
  const ehResponsavel = supervisorId === EMPRESA?.responsavelId
  const [time, setTime] = useState<string[]>(equipe?.fiscais ?? [])
  const [salvando, setSalvando] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  // quem pode estar na equipe: os fiscais do cadastro (inclusive supervisores que vão a campo), menos ele mesmo
  const candidatos = fiscais.filter((f) => f.id !== supervisorId).sort((a, b) => Number(time.includes(b.id)) - Number(time.includes(a.id)))
  const alterna = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v])

  const salvar = async () => {
    setSalvando(true)
    setErro(null)
    try {
      await supervisao.salvarEquipe(supervisorId, { fiscais: time, segmentos })
      setSalvo(true)
      await aoSalvar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="sheet ck-sec">
      <div className="sheet-head">
        <h2>
          <Users size={17} aria-hidden="true" style={{ verticalAlign: '-3px' }} /> Minha equipe
        </h2>
      </div>
      {!equipe?.ajustada && (
        <p className="note">
          {ehResponsavel ? 'Os fiscais e os segmentos que você cadastrou em Minha empresa. Ajuste se precisar.' : 'Montada a partir dos clientes do sistema integrado. Ajuste se precisar.'}
        </p>
      )}
      <div>
        <h3 className="ck-h3">Segmento</h3>
        <div className="ck-chips" role="group" aria-label="Tipos de estabelecimento que você supervisiona">
          {[...new Set([...(EMPRESA?.segmentos.length ? EMPRESA.segmentos : SEGMENTOS), ...segmentos])].map((s) => (
            <button
              key={s}
              type="button"
              className="ck-chip"
              aria-pressed={segmentos.includes(s)}
              onClick={() => (setSalvo(false), setSegmentos((x) => alterna(x, s)))}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="ck-h3">Fiscais</h3>
        <ul className="ck-time">
          {candidatos.map((f) => (
            <li key={f.id}>
              <label>
                <input type="checkbox" checked={time.includes(f.id)} onChange={() => (setSalvo(false), setTime((x) => alterna(x, f.id)))} />
                {f.nome}
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div className="ck-rodape">
        <button type="button" className="btn" disabled={salvando || segmentos.length === 0} onClick={salvar}>
          {salvando ? 'Salvando…' : 'Salvar equipe'}
        </button>
        {salvo && (
          <span className="note" role="status">
            <Check size={13} aria-hidden="true" />
            Equipe salva
          </span>
        )}
        {segmentos.length === 0 && <span className="note bad">Escolha ao menos um segmento.</span>}
        {erro && <span className="note bad">{erro}</span>}
      </div>
    </section>
  )
}

function EnviarChecklist({
  checklist,
  supervisorId,
  fechar,
  aoEnviar,
}: {
  checklist: ModeloChecklist | null
  supervisorId: string
  fechar: () => void
  aoEnviar: () => Promise<void>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [alcance, setAlcance] = useState<{ locais: { id: string; nome: string }[]; fiscais: string[] } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!checklist) return ref.current?.close()
    setAlcance(null)
    setErro(null)
    ref.current?.showModal()
    supervisao.alcance(checklist.id, supervisorId).then(setAlcance, (e) => setErro(String(e?.message ?? e)))
  }, [checklist, supervisorId])

  const enviar = async () => {
    if (!checklist) return
    setEnviando(true)
    try {
      await supervisao.enviar(checklist.id, supervisorId)
      await aoEnviar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <dialog ref={ref} className="modal" aria-labelledby="enviar-titulo" onClose={fechar}>
      {checklist && (
        <>
          <div className="modal-head">
            <h2 id="enviar-titulo">Enviar “{checklist.nome}”</h2>
          </div>
          <div className="modal-body">
            {!alcance && !erro && <p className="note">Calculando para onde vai…</p>}
            {alcance && (
              <>
                <p>
                  O checklist passa a valer em <strong>{alcance.locais.length} locais</strong> do segmento <strong>{checklist.segmento}</strong> que você
                  supervisiona. É ele que abre quando o fiscal escaneia o QR Code desses locais.
                </p>
                <p>
                  Fiscais da equipe que recebem:{' '}
                  <strong>{alcance.fiscais.length ? alcance.fiscais.map(nomeDe).join(', ') : 'nenhum, ajuste a equipe antes'}</strong>
                </p>
                {alcance.locais.length > 0 && (
                  <details>
                    <summary>Ver os locais</summary>
                    <ul className="ck-locais">
                      {alcance.locais.map((l) => (
                        <li key={l.id}>{l.nome}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {alcance.locais.length === 0 && (
                  <p className="note bad">
                    Nenhum local seu é do segmento {checklist.segmento}. Confira o segmento do checklist ou cadastre o estabelecimento em Locais.
                  </p>
                )}
              </>
            )}
            {erro && <p className="note bad">{erro}</p>}
          </div>
          <div className="modal-foot">
            <button type="button" className="btn" onClick={() => ref.current?.close()}>
              Cancelar
            </button>
            <button type="button" className="btn primary" disabled={!alcance || alcance.locais.length === 0 || enviando} onClick={enviar}>
              <Send size={14} aria-hidden="true" />
              {enviando ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}

// ───────── fiscal ─────────

function Recebidos({ d, fiscalId, cabecalho }: { d: Dados; fiscalId: string; cabecalho: Cab }) {
  // o envio mais recente de cada checklist que inclui este fiscal
  const recebidos = [...new Map(d.envios.filter((e) => e.fiscais.includes(fiscalId)).map((e) => [e.checklistId, e])).values()]
  const [aberto, setAberto] = useState<string | null>(null)

  return (
    <>
      {cabecalho('Meus checklists', 'Os checklists que a supervisão enviou para você. Ao escanear o QR Code de um desses locais, é este checklist que abre.')}
      {recebidos.length === 0 ? (
        <div className="sheet empty">
          <strong>Nenhum checklist recebido ainda</strong>
          Quando o seu supervisor enviar um checklist para a equipe, ele aparece aqui. Até lá, cada local usa o checklist que já tinha.
        </div>
      ) : (
        <div className="ck-grade um">
          {recebidos.map((e) => {
            const m = d.checklists.find((c) => c.id === e.checklistId)
            const abrir = aberto === e.id
            return (
              <section key={e.id} className="sheet ck-sec">
                <div className="ck-info">
                  <strong>{e.checklistNome}</strong>
                  <span className="note">
                    De {nomeDe(e.supervisorId)} · {quando(e.enviadoEm)} · {e.segmento} · {e.locais.length} locais
                  </span>
                </div>
                {m && (
                  <>
                    <button type="button" className="btn sm" style={{ justifySelf: 'start' }} aria-expanded={abrir} onClick={() => setAberto(abrir ? null : e.id)}>
                      {abrir ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                      Ver os {contaItens(m)} itens
                    </button>
                    {abrir && <ItensDoModelo m={m} />}
                  </>
                )}
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}

function ItensDoModelo({ m }: { m: ModeloChecklist }) {
  return (
    <ul className="checklist">
      {m.blocos
        .filter((b) => b.itens.length)
        .flatMap((b) => [
          <li key={`g-${b.id}`} className="grupo">
            {b.titulo} <span className="note">{b.tipo === 'nota_0_10' ? '· nota de 0 a 10' : '· C / NC / NA'}</span>
          </li>,
          ...b.itens.map((i) => (
            <li key={`${b.id}-${i.id}`} className="item">
              {i.label}
            </li>
          )),
        ])}
    </ul>
  )
}

// ───────── central ─────────

function VisaoGeral({ d, cabecalho }: { d: Dados; cabecalho: Cab }) {
  const criados = d.checklists.filter((c) => !c.importado)
  return (
    <>
      {cabecalho('Checklists', 'Visão geral: equipes de cada supervisor, checklists montados e envios. Quem monta e envia é o supervisor, o gestor ou o responsável pela empresa cadastrada.')}
      <section className="sheet table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Supervisor</th>
              <th>Segmento</th>
              <th>Equipe</th>
              <th>Checklists montados</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(d.equipes).map((e) => (
              <tr key={e.supervisorId}>
                <td>{nomeDe(e.supervisorId)}</td>
                <td>{e.segmentos.join(', ')}</td>
                <td>{e.fiscais.map(nomeDe).join(', ') || '—'}</td>
                <td className="mono">{criados.filter((c) => c.autorId === e.supervisorId).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="sheet ck-sec">
        <div className="sheet-head">
          <h2>Envios</h2>
          <span className="note">{d.envios.length}</span>
        </div>
        {d.envios.length === 0 ? (
          <p className="note">Nenhum checklist enviado ainda.</p>
        ) : (
          <ul className="ck-lista">
            {d.envios.map((e) => (
              <li key={e.id}>
                <span className="ck-info">
                  <strong>{e.checklistNome}</strong>
                  <span className="note">
                    {nomeDe(e.supervisorId)} · {quando(e.enviadoEm)} · {e.segmento} · {e.locais.length} locais
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

/** Os modelos da biblioteca que combinam com os segmentos de quem monta o checklist. */
function SugeridosDaBiblioteca({ segmentos }: { segmentos: string[] }) {
  const porModelo = new Map<string, string[]>()
  for (const s of segmentos) porModelo.set(modeloSugerido(s), [...(porModelo.get(modeloSugerido(s)) ?? []), s])
  const lista = [...porModelo].map(([id, segs]) => ({ m: modeloDaBiblioteca(id), segs })).filter((x) => x.m)
  if (!lista.length) return null
  return (
    <section className="sheet ck-sec">
      <div className="sheet-head">
        <h2>Sugeridos para os seus segmentos</h2>
        <Link to="/checklists/biblioteca" className="note">
          Ver a biblioteca inteira
        </Link>
      </div>
      <ul className="ck-lista">
        {lista.map(({ m, segs }) => (
          <li key={m!.id}>
            <span className="ck-info">
              <strong>{m!.nome}</strong>
              <span className="note">
                {m!.descricao} · para {segs.join(', ')}
              </span>
            </span>
            <span className="ck-acoes">
              <Link to={`/checklists/novo?biblioteca=${encodeURIComponent(m!.id)}&segmento=${encodeURIComponent(segs[0])}`} className="btn sm primary">
                Usar este modelo
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
