import { ArrowDown, ArrowUp, Plus, Settings2, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EMPRESA, montaChecklist, SEGMENTOS, supervisao, type BlocoEditavel, type ItemEditavel, type ModeloChecklist, type TipoBloco } from '../data/base'
import { CAMPO_COM_OPCOES, CAMPOS, type CriteriosModelo, type TipoCampo } from '../data/types'
import { modeloDaBiblioteca, paraConstrutor } from '../data/biblioteca'
import { useStore } from '../data/store'

const EXTRAS: { tipo: TipoBloco; titulo: string; ajuda: string }[] = [
  { tipo: 'nao_conformidade', titulo: 'Não conformidades e plano de ação', ajuda: 'O fiscal descreve o que está errado e o que fazer.' },
  { tipo: 'fotos', titulo: 'Evidências fotográficas', ajuda: 'Espaço para as fotos da vistoria.' },
  { tipo: 'obs_gerais', titulo: 'Observações gerais e próximos passos', ajuda: 'Texto livre no fim do checklist.' },
]
const comItens = (b: BlocoEditavel) => b.tipo === 'conforme' || b.tipo === 'nota_0_10' || b.tipo === 'campos'
const SEM_CRITERIOS: CriteriosModelo = { notaMinima: null, reprovarComNcAlta: false, exigirAssinatura: false }
const novoGrupo = (n: number): BlocoEditavel => ({ titulo: `Grupo ${n}`, tipo: 'conforme', itens: [{ label: '' }] })
const mover = <T,>(lista: T[], i: number, d: -1 | 1) => {
  const j = i + d
  if (j < 0 || j >= lista.length) return lista
  const c = [...lista]
  ;[c[i], c[j]] = [c[j], c[i]]
  return c
}

/** Montagem do checklist pelo supervisor (/checklists/novo, /checklists/:id, ?base= para partir de um modelo). */
export function EditarChecklist() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const ir = useNavigate()
  const { perfil } = useStore()
  const base = params.get('base')
  const daBiblioteca = modeloDaBiblioteca(params.get('biblioteca'))

  const [carregado, setCarregado] = useState(!id && !base)
  const [proibido, setProibido] = useState(false)
  const inicial = daBiblioteca && !id ? paraConstrutor(daBiblioteca) : null
  const [nome, setNome] = useState(inicial?.nome ?? '')
  const [segmento, setSegmento] = useState(() => params.get('segmento') ?? EMPRESA?.segmentos[0] ?? 'Condomínio')
  const [grupos, setGrupos] = useState<BlocoEditavel[]>(inicial?.grupos ?? [novoGrupo(1)])
  const [extras, setExtras] = useState<TipoBloco[]>(['nao_conformidade', 'fotos', 'obs_gerais'])
  const [versao, setVersao] = useState<number | null>(null)
  const [descricao, setDescricao] = useState(inicial?.descricao ?? '')
  const [categoria, setCategoria] = useState(inicial?.categoria ?? '')
  const [orientacoes, setOrientacoes] = useState(inicial?.orientacoes ?? '')
  const [criterios, setCriterios] = useState<CriteriosModelo>(inicial?.criterios ?? SEM_CRITERIOS)
  // qual item está com as opções abertas ("g-i")
  const [aberto, setAberto] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const preencher = (m: ModeloChecklist, copia: boolean) => {
    setNome(copia ? `${m.id === 'CHK-PADRAO' ? 'Condomínio' : m.nome.replace(/^Checklist /, '')} (cópia)` : m.nome)
    setSegmento(m.segmento ?? params.get('segmento') ?? EMPRESA?.segmentos[0] ?? 'Condomínio')
    const g = m.blocos.filter(comItens).map((b) => ({ ...b, titulo: b.titulo.replace(/^\d+\.\s*/, ''), itens: b.itens.map((i) => ({ ...i })) }))
    setGrupos(g.length ? g : [novoGrupo(1)])
    setExtras(m.blocos.filter((b) => !comItens(b)).map((b) => b.tipo))
    setVersao(copia ? null : m.versao)
    setDescricao(m.descricao ?? '')
    setCategoria(m.categoria ?? '')
    setOrientacoes(m.orientacoes ?? '')
    setCriterios({ ...SEM_CRITERIOS, ...(m.criterios ?? {}) })
  }

  useEffect(() => {
    if (!id && !base) return
    let vivo = true
    Promise.all([supervisao.checklists(), supervisao.padrao()]).then(([lista, padrao]) => {
      if (!vivo) return
      const todos = [...(padrao ? [padrao] : []), ...lista]
      if (id) {
        const m = todos.find((c) => c.id === id)
        if (!m || m.importado || m.autorId !== perfil?.id) setProibido(true)
        else preencher(m, false)
      } else {
        const m = todos.find((c) => c.id === base)
        if (m) preencher(m, true)
      }
      setCarregado(true)
    })
    return () => {
      vivo = false
    }
  }, [id, base, perfil?.id])

  if (!montaChecklist(perfil)) return <Navigate to="/checklists" replace />
  if (!supervisao.disponivel()) return <Navigate to="/checklists" replace />
  if (!carregado) return <p className="note">Carregando…</p>
  if (proibido)
    return (
      <div className="sheet empty">
        <strong>Este checklist não pode ser editado por você</strong>
        Só quem montou o checklist pode editá-lo. Os modelos do sistema integrado podem ser usados como base.
        <div style={{ marginTop: 12 }}>
          <Link to="/checklists" className="btn sm">
            Voltar
          </Link>
        </div>
      </div>
    )

  const total = grupos.reduce((n, g) => n + g.itens.filter((i) => i.label.trim()).length, 0)
  const mudaGrupo = (gi: number, f: (g: BlocoEditavel) => BlocoEditavel) => setGrupos((gs) => gs.map((g, k) => (k === gi ? f(g) : g)))
  const mudaItem = (gi: number, ii: number, m: Partial<ItemEditavel>) => mudaGrupo(gi, (x) => ({ ...x, itens: x.itens.map((y, k) => (k === ii ? { ...y, ...m } : y)) }))
  const semOpcoes = grupos.some((g) => g.tipo === 'campos' && g.itens.some((i) => i.label.trim() && CAMPO_COM_OPCOES(i.campo) && (i.opcoes ?? []).filter((o) => o.trim()).length < 2))

  if (!perfil) return null

  const salvar = async () => {
    setErro(null)
    setSalvando(true)
    try {
      const blocos: BlocoEditavel[] = [
        ...grupos.map((g) => ({ ...g, itens: g.itens.filter((i) => i.label.trim()) })),
        ...EXTRAS.filter((e) => extras.includes(e.tipo)).map((e) => ({ id: e.tipo, titulo: e.titulo, tipo: e.tipo, itens: [] })),
      ]
      await supervisao.salvarChecklist(id ?? null, { nome, segmento, autorId: perfil.id, blocos, descricao, categoria, orientacoes, criterios })
      ir('/checklists')
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{id ? 'Editar checklist' : 'Novo checklist'}</h1>
          <p className="sub">
            {id
              ? `Versão ${versao}. Ao salvar vira a versão ${(versao ?? 0) + 1}; vistorias já feitas continuam com a versão em que foram respondidas.`
              : inicial
                ? `A partir do modelo "${daBiblioteca?.nome}" da biblioteca. Ajuste o que quiser: ao salvar, ele vira um checklist seu.`
                : 'Monte os grupos e itens que o fiscal vai responder. Depois de salvar, envie para a sua equipe.'}
          </p>
        </div>
      </div>

      <div className="ed-layout">
        <div className="ed-principal">
          <section className="sheet ck-sec">
            <div className="two">
              <label className="field">
                Nome do checklist
                <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Ronda mensal da fábrica" required />
              </label>
              <label className="field">
                Segmento
                <select value={segmento} onChange={(e) => setSegmento(e.target.value)}>
                  {[...new Set([segmento, ...(EMPRESA?.segmentos.length ? EMPRESA.segmentos : SEGMENTOS)])].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="two">
              <label className="field">
                Categoria (opcional)
                <input value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ex.: Inspeção de segurança" maxLength={80} />
              </label>
              <label className="field">
                Descrição (opcional)
                <input value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Para que serve este modelo" maxLength={1000} />
              </label>
            </div>
            <label className="field">
              Procedimentos e orientações para o fiscal (opcional)
              <textarea value={orientacoes} onChange={(e) => setOrientacoes(e.target.value)} rows={3} maxLength={4000} placeholder="Ex.: Comece pela portaria. Use EPI na casa de máquinas." />
            </label>
          </section>

          {grupos.map((g, gi) => (
            <section key={gi} className="sheet ck-sec ed-grupo" aria-label={`Grupo ${gi + 1}`}>
              <div className="ed-grupo-topo">
                <span className="ed-num mono">{gi + 1}</span>
                <label className="field grow">
                  <span className="sr-only">Título do grupo</span>
                  <input value={g.titulo} onChange={(e) => mudaGrupo(gi, (x) => ({ ...x, titulo: e.target.value }))} placeholder="Título do grupo" />
                </label>
                <label className="field">
                  <span className="sr-only">Como o fiscal responde</span>
                  <select
                    value={g.tipo}
                    onChange={(e) => {
                      const tipo = e.target.value as TipoBloco
                      mudaGrupo(gi, (x) => ({ ...x, tipo, itens: x.itens.map((i) => (tipo === 'campos' ? { ...i, campo: i.campo ?? 'texto_curto' } : i)) }))
                    }}
                  >
                    <option value="conforme">Resposta C / NC / NA</option>
                    <option value="nota_0_10">Nota de 0 a 10</option>
                    <option value="campos">Formulário (campos)</option>
                  </select>
                </label>
                <span className="ed-icones">
                  <button type="button" className="icon-btn" onClick={() => setGrupos((x) => mover(x, gi, -1))} disabled={gi === 0} aria-label="Subir grupo">
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => setGrupos((x) => mover(x, gi, 1))} disabled={gi === grupos.length - 1} aria-label="Descer grupo">
                    <ArrowDown size={15} />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => setGrupos((x) => x.filter((_, k) => k !== gi))} disabled={grupos.length === 1} aria-label="Remover grupo">
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>

              <ol className="ed-itens">
                {g.itens.map((it, ii) => (
                  <li key={ii} className={aberto === `${gi}-${ii}` ? 'ed-item-aberto' : undefined}>
                    {g.tipo === 'campos' && (
                      <select
                        className="ed-campo"
                        value={it.campo ?? 'texto_curto'}
                        onChange={(e) => mudaItem(gi, ii, { campo: e.target.value as TipoCampo })}
                        aria-label={`Tipo do campo ${ii + 1}`}
                      >
                        {CAMPOS.map((c) => (
                          <option key={c.tipo} value={c.tipo}>
                            {c.rotulo}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      value={it.label}
                      onChange={(e) => mudaItem(gi, ii, { label: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          const campo = e.currentTarget
                          mudaGrupo(gi, (x) => ({ ...x, itens: [...x.itens.slice(0, ii + 1), { label: '', ...(x.tipo === 'campos' ? { campo: 'texto_curto' as const } : {}) }, ...x.itens.slice(ii + 1)] }))
                          requestAnimationFrame(() => (campo.closest('li')?.nextElementSibling?.querySelector('input') as HTMLInputElement | null)?.focus())
                        }
                      }}
                      placeholder={g.tipo === 'campos' ? 'Pergunta ou nome do campo' : 'O que o fiscal deve verificar'}
                      aria-label={`Item ${ii + 1} do grupo ${gi + 1}`}
                    />
                    <span className="ed-icones">
                      <button
                        type="button"
                        className={`icon-btn${it.obrigatorio || it.exigeFotoNC || it.gravidadeNC || it.ajuda ? ' ed-tem' : ''}`}
                        onClick={() => setAberto((a) => (a === `${gi}-${ii}` ? null : `${gi}-${ii}`))}
                        aria-expanded={aberto === `${gi}-${ii}`}
                        aria-label="Regras do item"
                        title="Obrigatório, ajuda, foto, gravidade"
                      >
                        <Settings2 size={14} />
                      </button>
                      <button type="button" className="icon-btn" onClick={() => mudaGrupo(gi, (x) => ({ ...x, itens: mover(x.itens, ii, -1) }))} disabled={ii === 0} aria-label="Subir item">
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => mudaGrupo(gi, (x) => ({ ...x, itens: mover(x.itens, ii, 1) }))}
                        disabled={ii === g.itens.length - 1}
                        aria-label="Descer item"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => mudaGrupo(gi, (x) => ({ ...x, itens: x.itens.filter((_, k) => k !== ii) }))}
                        disabled={g.itens.length === 1}
                        aria-label="Remover item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                    {g.tipo === 'campos' && CAMPO_COM_OPCOES(it.campo) && (
                      <label className="ed-opcoes">
                        Opções, uma por linha
                        <textarea
                          rows={3}
                          value={(it.opcoes ?? []).join('\n')}
                          onChange={(e) => mudaItem(gi, ii, { opcoes: e.target.value.split('\n') })}
                          placeholder={'Ex.:\nBom\nRegular\nRuim'}
                        />
                      </label>
                    )}
                    {aberto === `${gi}-${ii}` && (
                      <div className="ed-regras">
                        <label className="ed-check">
                          <input type="checkbox" checked={!!it.obrigatorio} onChange={(e) => mudaItem(gi, ii, { obrigatorio: e.target.checked })} />
                          Obrigatório: não deixa concluir sem resposta
                        </label>
                        {g.tipo === 'conforme' && (
                          <>
                            <label className="ed-check">
                              <input type="checkbox" checked={!!it.exigeFotoNC} onChange={(e) => mudaItem(gi, ii, { exigeFotoNC: e.target.checked })} />
                              Exigir foto quando não conforme
                            </label>
                            <label className="field inline">
                              Gravidade da ocorrência, se não conforme
                              <select value={it.gravidadeNC ?? ''} onChange={(e) => mudaItem(gi, ii, { gravidadeNC: (e.target.value || undefined) as ItemEditavel['gravidadeNC'] })}>
                                <option value="">Média (padrão)</option>
                                <option value="alta">Alta (prazo 3 dias)</option>
                                <option value="media">Média</option>
                                <option value="baixa">Baixa</option>
                              </select>
                            </label>
                          </>
                        )}
                        <label className="field">
                          Ajuda para o fiscal (opcional)
                          <input value={it.ajuda ?? ''} onChange={(e) => mudaItem(gi, ii, { ajuda: e.target.value })} maxLength={300} placeholder="Ex.: confira a etiqueta de validade" />
                        </label>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
              <button type="button" className="btn sm" style={{ justifySelf: 'start' }} onClick={() => mudaGrupo(gi, (x) => ({ ...x, itens: [...x.itens, { label: '', ...(x.tipo === 'campos' ? { campo: 'texto_curto' as const } : {}) }] }))}>
                <Plus size={14} aria-hidden="true" />
                Adicionar item
              </button>
            </section>
          ))}

          <button type="button" className="btn" style={{ justifySelf: 'start' }} onClick={() => setGrupos((x) => [...x, novoGrupo(x.length + 1)])}>
            <Plus size={15} aria-hidden="true" />
            Adicionar grupo
          </button>
        </div>

        <aside className="sheet ck-sec ed-lateral">
          <h2>Seções extras</h2>
          {EXTRAS.map((e) => (
            <label key={e.tipo} className="ed-extra">
              <input type="checkbox" checked={extras.includes(e.tipo)} onChange={() => setExtras((x) => (x.includes(e.tipo) ? x.filter((t) => t !== e.tipo) : [...x, e.tipo]))} />
              <span>
                {e.titulo}
                <small>{e.ajuda}</small>
              </span>
            </label>
          ))}
          <h2>Critérios</h2>
          <label className="field inline">
            Nota mínima (0 a 10)
            <input
              type="number"
              min={0}
              max={10}
              step={0.5}
              value={criterios.notaMinima ?? ''}
              onChange={(e) => setCriterios((c) => ({ ...c, notaMinima: e.target.value === '' ? null : Number(e.target.value) }))}
              placeholder="sem"
              style={{ width: 80 }}
            />
          </label>
          <label className="ed-extra">
            <input type="checkbox" checked={criterios.reprovarComNcAlta} onChange={(e) => setCriterios((c) => ({ ...c, reprovarComNcAlta: e.target.checked }))} />
            <span>
              Não atende se houver NC grave
              <small>Itens marcados com gravidade alta.</small>
            </span>
          </label>
          <label className="ed-extra">
            <input type="checkbox" checked={criterios.exigirAssinatura} onChange={(e) => setCriterios((c) => ({ ...c, exigirAssinatura: e.target.checked }))} />
            <span>
              Exigir assinatura no final
              <small>O fiscal assina na tela antes de concluir.</small>
            </span>
          </label>
          <p className="note">Os critérios mostram se a vistoria atende. Quem aprova ou devolve é a pessoa que analisa.</p>
          {semOpcoes && <p className="note bad">Campos de seleção precisam de pelo menos 2 opções.</p>}
          <p className="note">
            {total} {total === 1 ? 'item' : 'itens'} em {grupos.length} {grupos.length === 1 ? 'grupo' : 'grupos'}
          </p>
          {erro && (
            <p className="note bad" role="alert">
              {erro}
            </p>
          )}
          <div className="ck-rodape">
            <Link to="/checklists" className="btn">
              Cancelar
            </Link>
            <button type="button" className="btn primary" disabled={salvando || !nome.trim() || total === 0 || semOpcoes} onClick={salvar}>
              {salvando ? 'Salvando…' : 'Salvar checklist'}
            </button>
          </div>
        </aside>
      </div>
    </>
  )
}
