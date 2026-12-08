import { ChevronDown, ChevronRight, Library, Search, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BIBLIOTECA, perguntasDoModelo, ROTULO_TIPO_MODELO, type ModeloBiblioteca, type TipoModelo } from '../data/biblioteca'
import { EMPRESA, montaChecklist } from '../data/base'
import { AREAS, areaDoSegmento, combina, modeloSugerido } from '../data/segmentos'
import { useStore } from '../data/store'

const TIPOS: (TipoModelo | 'todos')[] = ['todos', 'geral', 'segmento', 'transversal']

/** Biblioteca de modelos: o ponto de partida de cada checklist (/checklists/biblioteca). */
export function Biblioteca() {
  const { perfil } = useStore()
  const pode = montaChecklist(perfil)
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<TipoModelo | 'todos'>('todos')
  const [area, setArea] = useState('')
  const [aberto, setAberto] = useState<string | null>(null)

  // modelos sugeridos para os segmentos da empresa, e para qual segmento cada um vale
  const sugeridos = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const s of EMPRESA?.segmentos ?? []) m.set(modeloSugerido(s), [...(m.get(modeloSugerido(s)) ?? []), s])
    return m
  }, [])

  const lista = BIBLIOTECA.filter((m) => {
    if (tipo !== 'todos' && m.tipo !== tipo) return false
    if (area && m.areas.length && !m.areas.includes(area)) return false
    if (!busca.trim()) return true
    // busca pelo nome, categoria, descrição, pergunta ou segmento atendido
    const segmentos = m.areas.flatMap((a) => AREAS.find((x) => x.id === a)?.segmentos ?? [])
    return [m.nome, m.categoria, m.descricao, ...m.grupos.flatMap(([t, i]) => [t, ...i]), ...segmentos].some((t) => combina(t, busca))
  }).sort((a, b) => Number(sugeridos.has(b.id)) - Number(sugeridos.has(a.id)))

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Biblioteca de modelos</h1>
          <p className="sub">
            Modelos prontos para começar: um geral, um para cada tipo de operação e outros que servem a qualquer empresa. Escolha, ajuste no construtor e salve como
            seu. Os checklists já salvos e as vistorias feitas não mudam.
          </p>
        </div>
        <Link to="/checklists" className="btn">
          Voltar aos checklists
        </Link>
      </div>

      <section className="sheet bib-filtros" aria-label="Filtros">
        <label className="field bib-busca">
          Pesquisar
          <span className="bib-busca-campo">
            <Search size={15} aria-hidden="true" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, pergunta ou segmento (ex.: padaria, extintor)" />
          </span>
        </label>
        <label className="field">
          Área
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Todas</option>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="seg" role="group" aria-label="Tipo de modelo">
          {TIPOS.map((t) => (
            <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)}>
              {t === 'todos' ? 'Todos' : ROTULO_TIPO_MODELO[t]}
            </button>
          ))}
        </div>
      </section>

      <p className="note">
        {lista.length} {lista.length === 1 ? 'modelo' : 'modelos'}
        {sugeridos.size > 0 && ' · os marcados com estrela combinam com os segmentos da sua empresa'}
      </p>

      {lista.length === 0 ? (
        <div className="sheet empty">
          <strong>Nenhum modelo encontrado</strong>
          Tente outra palavra ou limpe os filtros. Você sempre pode montar um checklist do zero.
        </div>
      ) : (
        <ul className="bib-lista">
          {lista.map((m) => (
            <Cartao key={m.id} m={m} pode={pode} paraSegmentos={sugeridos.get(m.id)} aberto={aberto === m.id} alternar={() => setAberto(aberto === m.id ? null : m.id)} />
          ))}
        </ul>
      )}
    </>
  )
}

function Cartao({ m, pode, paraSegmentos, aberto, alternar }: { m: ModeloBiblioteca; pode: boolean; paraSegmentos?: string[]; aberto: boolean; alternar: () => void }) {
  const segmento = paraSegmentos?.[0] ?? EMPRESA?.segmentos.find((s) => m.areas.includes(areaDoSegmento(s)?.id ?? '')) ?? ''
  const areas = m.areas.map((a) => AREAS.find((x) => x.id === a)?.nome).filter(Boolean)
  const criticos = m.grupos.reduce((n, [, i]) => n + i.filter((t) => t.startsWith('!')).length, 0)
  return (
    <li className="sheet bib-cartao">
      <div className="bib-topo">
        <span className="bib-icone" aria-hidden="true">
          <Library size={18} />
        </span>
        <div className="bib-info">
          <strong>
            {m.nome}
            {paraSegmentos && <Star className="bib-estrela" size={14} aria-label="Combina com a sua empresa" />}
          </strong>
          <small>
            {ROTULO_TIPO_MODELO[m.tipo]} · {m.categoria} · versão 1
          </small>
        </div>
      </div>
      <p className="bib-desc">{m.descricao}</p>
      <ul className="bib-dados">
        <li>{perguntasDoModelo(m)} perguntas</li>
        <li>{m.grupos.length + 1} grupos</li>
        {criticos > 0 && <li>{criticos} itens críticos</li>}
        <li>{areas.length ? areas.join(', ') : 'Qualquer segmento'}</li>
      </ul>
      {paraSegmentos && <p className="note">Sugerido para: {paraSegmentos.join(', ')}</p>}
      <div className="bib-acoes">
        <button type="button" className="btn sm" aria-expanded={aberto} onClick={alternar}>
          {aberto ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
          Ver perguntas
        </button>
        {pode && (
          <Link to={`/checklists/novo?biblioteca=${encodeURIComponent(m.id)}${segmento ? `&segmento=${encodeURIComponent(segmento)}` : ''}`} className="btn sm primary">
            Usar este modelo
          </Link>
        )}
      </div>
      {aberto && (
        <div className="bib-perguntas">
          <p className="note">Identificação da fiscalização: tipo (legal, auditoria interna ou inspeção operacional), motivo, setor e quem acompanhou.</p>
          {m.grupos.map(([titulo, itens]) => (
            <div key={titulo}>
              <h3 className="ck-h3">{titulo}</h3>
              <ol>
                {itens.map((t) => (
                  <li key={t}>
                    {t.replace(/^!/, '')}
                    {t.startsWith('!') && <span className="bib-critico">crítico</span>}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </li>
  )
}
