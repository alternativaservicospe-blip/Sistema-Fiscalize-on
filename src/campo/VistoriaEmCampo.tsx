import { ArrowLeft, BookOpen, Check, MapPin, Paperclip, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { checklistDoLocal, evidenciasApi, ORIGEM, regrasDoLocal, type Evidencia } from '../data/base'
import { localPorId, useStore } from '../data/store'
import { CAMPO_ANEXO, type ItemChecklist, type RespostaCampo, type ResultadoItem, type Vistoria } from '../data/types'
import { Anexos, Assinatura, CampoFormulario } from './Campos'
import { aguardando, apagarRascunho, capaDoLocal, duracaoMin, fmtNota, gravarRascunho, lerRascunho, notaDe, respondido } from './comum'

const SEGURAR_MS = 900
/** chave do item nas evidências (o servidor confere por ela) */
const chaveItem = (it: ItemChecklist) => it.itemId ?? it.texto
const OPCOES: { r: ResultadoItem; rotulo: string }[] = [
  { r: 'C', rotulo: 'Conforme' },
  { r: 'NC', rotulo: 'Não conforme' },
  { r: 'NA', rotulo: 'Não se aplica' },
]

/** A vistoria no celular do fiscal: chegada, checklist, revisão e comprovante. */
export function VistoriaEmCampo({ vistoriaId }: { vistoriaId: string }) {
  const { vistorias } = useStore()
  const v = vistorias.find((x) => x.id === vistoriaId)

  if (!v) {
    return (
      <div className="fx-pilha fx-centro">
        <p className="fx-vazio">
          <strong>Vistoria não encontrada</strong>
          Ela pode ser de outro dia. Veja no histórico ou comece uma nova pelo QR Code do local.
        </p>
        <Link to="/campo" className="fx-btn">
          Voltar ao início
        </Link>
      </div>
    )
  }
  if (aguardando(v)) return <Chegada v={v} />
  if (v.situacao === 'andamento') return <Checklist v={v} />
  return <Comprovante v={v} />
}

function Barra({ titulo, etapa }: { titulo: string; etapa: 1 | 2 | 3 }) {
  return (
    <header className="fx-barra">
      <Link to="/campo" className="fx-icone" aria-label="Voltar ao início">
        <ArrowLeft size={20} aria-hidden="true" />
      </Link>
      <strong>{titulo}</strong>
      <ol className="fx-passos" aria-label={`Etapa ${etapa} de 3`}>
        {['Chegada', 'Checklist', 'Envio'].map((p, i) => (
          <li key={p} className={i + 1 <= etapa ? 'on' : undefined}>
            {p}
          </li>
        ))}
      </ol>
    </header>
  )
}

// ───────── 1. chegada ─────────

function Chegada({ v }: { v: Vistoria }) {
  const { fazerCheckin } = useStore()
  const l = localPorId(v.localId)
  const [distancia, setDistancia] = useState(18)
  const [p, setP] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const raf = useRef(0)
  const fora = distancia > l.raioM
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const confirmar = async () => {
    cancelAnimationFrame(raf.current)
    setP(0)
    setEnviando(true)
    await fazerCheckin(v.id, distancia)
    setEnviando(false)
  }
  const segurar = () => {
    const inicio = performance.now()
    const passo = (t: number) => {
      const f = Math.min(1, (t - inicio) / SEGURAR_MS)
      setP(f)
      if (f >= 1) void confirmar()
      else raf.current = requestAnimationFrame(passo)
    }
    raf.current = requestAnimationFrame(passo)
  }
  const soltar = () => {
    cancelAnimationFrame(raf.current)
    setP(0)
  }

  // posição do fiscal no desenho: o raio ocupa 62 unidades
  const d = Math.min(150, (distancia * 62) / l.raioM)
  const x = 180 + d * 0.86
  const y = 100 - d * 0.42

  return (
    <>
      <Barra titulo="Chegada" etapa={1} />
      <section className="fx-capa" style={{ backgroundImage: `url(${capaDoLocal(l)})` }}>
        <p className="fx-sobre">
          {v.tipo} · prevista para {v.previsto}
        </p>
        <h1>{l.nome}</h1>
        {(l.endereco || l.bairro) && (
          <p className="fx-resumo">
            <MapPin size={14} aria-hidden="true" /> {[l.endereco, l.bairro].filter(Boolean).join(' · ')}
          </p>
        )}
      </section>

      <div className="fx-pilha">
        <section className="fx-painel">
          <svg className="fx-cerca" viewBox="0 0 360 200" role="img" aria-label={`Você está a ${distancia} metros do ponto. Raio do local: ${l.raioM} metros.`}>
            <circle cx="180" cy="100" r="62" className="raio" />
            <circle cx="180" cy="100" r="31" className="raio fino" />
            <rect x="170" y="90" width="20" height="20" rx="3" className="ponto" />
            <line x1="180" y1="100" x2={x} y2={y} className={fora ? 'fio fora' : 'fio'} />
            <circle cx={x} cy={y} r="9" className={fora ? 'voce fora' : 'voce'} />
          </svg>
          <div className="fx-distancia">
            <strong>{distancia} m</strong>
            <span>do ponto · raio de {l.raioM} m</span>
          </div>
          <p className={`fx-nota ${fora ? 'aviso' : 'ok'}`} role="status">
            {fora ? <TriangleAlert size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
            {fora
              ? 'Fora do raio. O check-in é aceito, mas vai sinalizado para a supervisão.'
              : 'Dentro do raio. A chegada fica registrada com hora e posição.'}
          </p>
          <label className="fx-faixa">
            Simular a distância (ambiente de teste)
            <input type="range" min={0} max={200} value={distancia} onChange={(e) => setDistancia(Number(e.target.value))} />
          </label>
        </section>
      </div>

      <div className="fx-acao">
        <button
          type="button"
          className="fx-btn grande marca fx-segurar"
          style={{ '--p': p } as React.CSSProperties}
          disabled={enviando}
          onPointerDown={segurar}
          onPointerUp={soltar}
          onPointerLeave={soltar}
          onClick={(e) => e.detail === 0 && void confirmar()}
        >
          {enviando ? 'Registrando…' : 'Segure para fazer o check-in'}
        </button>
      </div>
    </>
  )
}

// ───────── 2. checklist ─────────

function Checklist({ v }: { v: Vistoria }) {
  const { concluir, informarProgresso } = useStore()
  const l = localPorId(v.localId)
  const itens = useMemo(() => checklistDoLocal(v.localId), [v.localId])
  const regras = useMemo(() => regrasDoLocal(v.localId), [v.localId])
  const [brutas, setRespostas] = useState<RespostaCampo[]>(() => lerRascunho(v.id, itens.length))
  const [revisando, setRevisando] = useState(false)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => gravarRascunho(v.id, brutas), [v.id, brutas])

  // evidências: sobem na hora (a vistoria está em andamento) e ficam guardadas no servidor
  const comApi = ORIGEM === 'sistema-integrado'
  const [evid, setEvid] = useState<Evidencia[]>([])
  useEffect(() => {
    if (comApi) evidenciasApi.listar(v.id).then(setEvid).catch(() => {})
  }, [comApi, v.id])
  const anexos = (itemId: string | null) => ({
    lista: evid.filter((e) => e.itemId === itemId),
    vistoriaId: v.id,
    itemId,
    aoMudar: (fn: (l: Evidencia[]) => Evidencia[]) => setEvid(fn),
  })
  // campos de foto, arquivo e assinatura contam como respondidos quando há evidência anexada
  const respostas = useMemo(
    () =>
      brutas.map((r, i) => {
        if (!CAMPO_ANEXO(itens[i]?.campo)) return r
        const n = evid.filter((e) => e.itemId === chaveItem(itens[i])).length
        return { ...r, valor: n ? String(n) : null }
      }),
    [brutas, evid, itens],
  )
  // o que impede de concluir (o servidor confere de novo)
  const faltando = itens.filter((it, i) => it.obrigatorio && !respondido(respostas[i]))
  const semFotoNC = comApi ? itens.filter((it, i) => it.exigeFotoNC && respostas[i]?.resultado === 'NC' && !evid.some((e) => e.itemId === chaveItem(it))) : []
  const pedeAssinatura = comApi && !!regras.criterios?.exigirAssinatura
  const assinou = evid.some((e) => e.itemId === '__assinatura')
  const bloqueios = faltando.length + semFotoNC.length + (pedeAssinatura && !assinou ? 1 : 0)

  const grupos = useMemo(() => {
    const m = new Map<string, { item: ItemChecklist; i: number }[]>()
    itens.forEach((item, i) => m.set(item.grupo, [...(m.get(item.grupo) ?? []), { item, i }]))
    return [...m.entries()]
  }, [itens])

  // onde o fiscal está: o grupo do último item em que ele mexeu
  const [grupoAtual, setGrupoAtual] = useState<string | null>(null)
  const mudar = (i: number, r: Partial<RespostaCampo>) => {
    setGrupoAtual(itens[i].grupo)
    setRespostas((rs) => rs.map((x, k) => (k === i ? { ...x, ...r } : x)))
  }

  // o painel da gestão acompanha: manda o resumo por grupo pouco depois de cada resposta
  useEffect(() => {
    const t = window.setTimeout(() => {
      informarProgresso(v.id, {
        grupoAtual: grupoAtual ?? grupos.find(([, lista]) => lista.some(({ i }) => !respondido(respostas[i])))?.[0] ?? null,
        grupos: grupos.map(([nome, lista]) => ({
          nome,
          total: lista.length,
          feitos: lista.filter(({ i }) => respondido(respostas[i])).length,
          nok: lista.filter(({ i }) => respostas[i].resultado === 'NC').length,
        })),
      })
    }, 500)
    return () => window.clearTimeout(t)
  }, [v.id, respostas, grupoAtual, grupos, informarProgresso])
  const feitos = respostas.filter(respondido).length
  const emBranco = itens.length - feitos
  const ncs = itens.map((item, i) => ({ item, r: respostas[i] })).filter((x) => x.r?.resultado === 'NC')
  const nota = notaDe(respostas)

  const enviar = async () => {
    setEnviando(true)
    await concluir(v.id, respostas)
    setEnviando(false)
  }

  if (revisando) {
    return (
      <>
        <Barra titulo="Revisar e enviar" etapa={3} />
        <div className="fx-pilha">
          <section className="fx-painel">
            <p className="fx-sobre">{l.nome}</p>
            <dl className="fx-numeros">
              <div className="ok">
                <dt>Conformes</dt>
                <dd>{respostas.filter((r) => r.resultado === 'C').length}</dd>
              </div>
              <div className={ncs.length ? 'ruim' : undefined}>
                <dt>Não conformes</dt>
                <dd>{ncs.length}</dd>
              </div>
              <div>
                <dt>Nota</dt>
                <dd>{nota == null ? '—' : fmtNota(nota)}</dd>
              </div>
            </dl>
            {evid.length > 0 && (
              <p className="fx-nota ok">
                <Paperclip size={15} aria-hidden="true" />
                {evid.length} {evid.length === 1 ? 'evidência anexada' : 'evidências anexadas'}.
              </p>
            )}
            {emBranco > 0 && (
              <p className="fx-nota aviso">
                <TriangleAlert size={15} aria-hidden="true" />
                {emBranco} {emBranco === 1 ? 'item ficou em branco' : 'itens ficaram em branco'}. Item em branco não vira pendência nem entra na nota.
              </p>
            )}
          </section>

          {(faltando.length > 0 || semFotoNC.length > 0) && (
            <section className="fx-secao">
              <h2>Antes de concluir</h2>
              <ul className="fx-lista">
                {faltando.map((it) => (
                  <li key={'f' + chaveItem(it)} className="fx-linha estatica">
                    <span>
                      <strong>{it.texto}</strong>
                      <small>Obrigatório · {it.grupo}</small>
                    </span>
                  </li>
                ))}
                {semFotoNC.map((it) => (
                  <li key={'s' + chaveItem(it)} className="fx-linha estatica">
                    <span>
                      <strong>{it.texto}</strong>
                      <small>Não conforme: anexe a foto</small>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {pedeAssinatura && (
            <section className="fx-secao">
              <h2>Assinatura</h2>
              <p className="fx-sobre">Este checklist exige assinatura no final.</p>
              <Assinatura {...anexos('__assinatura')} />
            </section>
          )}

          <section className="fx-secao">
            <h2>{ncs.length === 0 ? 'Nenhuma pendência' : ncs.length === 1 ? '1 item vira pendência' : `${ncs.length} itens viram pendência`}</h2>
            {ncs.length === 0 ? (
              <p className="fx-vazio">Nada marcado como não conforme nesta vistoria.</p>
            ) : (
              <ul className="fx-lista">
                {ncs.map(({ item, r }) => (
                  <li key={item.grupo + item.texto} className="fx-linha estatica">
                    <span>
                      <strong>{item.texto}</strong>
                      <small>{r.observacao?.trim() || `${item.grupo} · sem observação`}</small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="fx-acao dupla">
          <button type="button" className="fx-btn grande" onClick={() => setRevisando(false)} disabled={enviando}>
            Voltar
          </button>
          <button type="button" className="fx-btn grande marca" onClick={enviar} disabled={enviando || bloqueios > 0}>
            {enviando ? 'Enviando…' : bloqueios > 0 ? `Falta ${bloqueios} ${bloqueios === 1 ? 'item' : 'itens'}` : 'Concluir vistoria'}
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <Barra titulo={l.nome} etapa={2} />
      <div className="fx-pilha">
        <p className="fx-nota ok">
          <Check size={15} aria-hidden="true" />
          Check-in às {v.checkin?.hora}
          {v.checkin?.distanciaM != null ? `, a ${v.checkin.distanciaM} m do ponto` : ''}. As respostas ficam salvas neste aparelho.
        </p>
        {regras.orientacoes && (
          <details className="fx-orientacoes">
            <summary>
              <BookOpen size={15} aria-hidden="true" /> Procedimentos e orientações
            </summary>
            <p>{regras.orientacoes}</p>
          </details>
        )}

        {grupos.map(([grupo, lista]) => {
          const ok = lista.filter(({ i }) => respondido(respostas[i])).length
          return (
            <section key={grupo} className="fx-grupo">
              <div className="fx-grupo-topo">
                <h2>{grupo}</h2>
                <span className={ok === lista.length ? 'ok' : undefined}>
                  {ok}/{lista.length}
                </span>
              </div>
              {lista.map(({ item, i }) => {
                const r = respostas[i]
                return (
                  <div key={i} className="fx-item">
                    <p>
                      {item.texto}
                      {item.obrigatorio && <span className="fx-obrig" title="Obrigatório"> *</span>}
                    </p>
                    {item.ajuda && <small className="fx-ajuda">{item.ajuda}</small>}
                    {item.tipo === 'campo' ? (
                      <CampoFormulario item={item} r={r} mudar={(x) => mudar(i, x)} anexos={anexos(chaveItem(item))} />
                    ) : item.tipo === 'nota_0_10' ? (
                      <div className="fx-notas" role="group" aria-label={`Nota de 0 a 10: ${item.texto}`}>
                        {Array.from({ length: 11 }, (_, n) => (
                          <button key={n} type="button" aria-pressed={r.nota === n} onClick={() => mudar(i, { nota: r.nota === n ? null : n })}>
                            {n}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="fx-escolha" role="group" aria-label={item.texto}>
                        {OPCOES.map(({ r: op, rotulo }) => (
                          <button
                            key={op}
                            type="button"
                            className={op}
                            aria-pressed={r.resultado === op}
                            onClick={() => mudar(i, { resultado: r.resultado === op ? null : op })}
                          >
                            {rotulo}
                          </button>
                        ))}
                      </div>
                    )}
                    {r.resultado === 'NC' && (
                      <label className="fx-obs">
                        O que está errado? Vira pendência para acompanhar.
                        <textarea rows={2} value={r.observacao ?? ''} onChange={(e) => mudar(i, { observacao: e.target.value })} placeholder="Descreva o problema e onde fica" />
                      </label>
                    )}
                    {comApi && item.tipo !== 'campo' && (r.resultado === 'NC' || anexos(chaveItem(item)).lista.length > 0) && <Anexos {...anexos(chaveItem(item))} />}
                    {item.exigeFotoNC && r.resultado === 'NC' && !anexos(chaveItem(item)).lista.length && <small className="fx-ajuda aviso">Foto obrigatória para não conforme.</small>}
                  </div>
                )
              })}
            </section>
          )
        })}

        {comApi && (
          <section className="fx-grupo">
            <div className="fx-grupo-topo">
              <h2>Evidências gerais</h2>
              <span>{anexos(null).lista.length}</span>
            </div>
            <div className="fx-item">
              <small className="fx-ajuda">Fotos, vídeos ou PDFs da vistoria como um todo. Ficam guardados com data, autor e código de integridade.</small>
              <Anexos {...anexos(null)} />
            </div>
          </section>
        )}
      </div>

      <div className="fx-acao">
        <div className="fx-progresso" aria-hidden="true">
          <span style={{ scale: `${itens.length ? feitos / itens.length : 0} 1` }} />
        </div>
        <button type="button" className="fx-btn grande marca" disabled={feitos === 0} onClick={() => setRevisando(true)}>
          {feitos === 0 ? 'Responda os itens' : `Revisar e enviar · ${feitos} de ${itens.length}`}
        </button>
      </div>
    </>
  )
}

// ───────── 3. comprovante ─────────

function Comprovante({ v }: { v: Vistoria }) {
  const l = localPorId(v.localId)
  const itens = checklistDoLocal(v.localId)
  const [respostas] = useState(() => lerRascunho(v.id, itens.length))
  const nota = v.notaGeral ?? notaDe(respostas)
  const duracao = duracaoMin(v)
  const devolvida = v.situacao === 'reavaliacao'

  return (
    <>
      <section className="fx-capa alta" style={{ backgroundImage: 'url(/img/concluida.jpg)' }}>
        <p className="fx-sobre">{l.nome}</p>
        <h1>{devolvida ? 'Devolvida para reavaliar' : v.situacao === 'aprovada' ? 'Vistoria aprovada' : 'Vistoria enviada'}</h1>
        <p className="fx-resumo">
          {devolvida
            ? (v.motivoDevolucao ?? 'A supervisão pediu uma revisão.')
            : v.situacao === 'aprovada'
              ? 'A supervisão aprovou o laudo.'
              : 'O laudo está com a supervisão para aprovação.'}
        </p>
      </section>
      <div className="fx-pilha">
        <dl className="fx-numeros">
          <div>
            <dt>Nota</dt>
            <dd>{nota == null ? '—' : fmtNota(nota)}</dd>
          </div>
          <div className={v.pendencias ? 'ruim' : 'ok'}>
            <dt>Pendências</dt>
            <dd>{v.pendencias}</dd>
          </div>
          <div>
            <dt>Duração</dt>
            <dd>{duracao == null ? '—' : duracao === 0 ? '<1 min' : `${duracao} min`}</dd>
          </div>
        </dl>
        <p className="fx-nota">
          Check-in às {v.checkin?.hora ?? '—'} e saída às {v.checkout ?? '—'}.
          {v.pendencias > 0 ? ' Cada item não conforme virou uma pendência, acompanhada até ser resolvida.' : ''}
        </p>
        <Link to="/campo" className="fx-btn grande marca" onClick={() => apagarRascunho(v.id)}>
          Voltar ao início
        </Link>
        {devolvida && (
          <Link to={`/q/${encodeURIComponent(v.localId)}`} className="fx-btn grande">
            Refazer a vistoria neste local
          </Link>
        )}
      </div>
    </>
  )
}
