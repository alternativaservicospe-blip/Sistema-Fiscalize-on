import { Check, ChevronDown, ChevronRight, Plus, Search, X } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { capaDoSegmento } from '../campo/comum'
import { AREAS, areaDoSegmento, combina } from '../data/segmentos'

/**
 * Escolha dos segmentos da empresa: as áreas do catálogo com os seus tipos de estabelecimento,
 * busca sem acento e a opção de criar um segmento que não está na lista.
 */
export function SeletorSegmentos({ valor, mudar }: { valor: string[]; mudar: (v: string[]) => void }) {
  const [busca, setBusca] = useState('')
  const [abertas, setAbertas] = useState<string[]>(() => [...new Set(valor.map((s) => areaDoSegmento(s)?.id).filter((x): x is string => !!x))])
  const [novo, setNovo] = useState('')
  const alternar = (s: string) => mudar(valor.includes(s) ? valor.filter((x) => x !== s) : [...valor, s])
  const abrir = (id: string) => setAbertas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))

  const criar = () => {
    const nome = novo.trim().replace(/\s+/g, ' ').slice(0, 80)
    if (!nome) return
    const existente = AREAS.flatMap((a) => a.segmentos).find((s) => combina(s, nome) && combina(nome, s))
    const final = existente ?? nome
    if (!valor.includes(final)) mudar([...valor, final])
    setNovo('')
  }
  const enter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      criar()
    }
  }

  const buscando = busca.trim().length > 0
  const areas = AREAS.map((a) => ({ ...a, achados: a.segmentos.filter((s) => combina(s, busca) || combina(a.nome, busca)) })).filter((a) => a.achados.length)
  // segmentos criados pela empresa (os nomes antigos continuam ligados a uma área)
  const fora = valor.filter((s) => !areaDoSegmento(s))

  return (
    <div className="sg">
      {valor.length > 0 && (
        <ul className="sg-escolhidos" aria-label="Segmentos escolhidos">
          {valor.map((s) => (
            <li key={s}>
              <img src={capaDoSegmento(s)} alt="" loading="lazy" />
              {s}
              <button type="button" aria-label={`Tirar ${s}`} onClick={() => alternar(s)}>
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="field sg-busca">
        <span className="sr-only">Pesquisar segmento</span>
        <span className="bib-busca-campo">
          <Search size={15} aria-hidden="true" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar: padaria, oficina, hospital, construtora…" />
        </span>
      </label>

      <ul className="sg-areas">
        {areas.map((a) => {
          const aberta = buscando || abertas.includes(a.id)
          const marcados = a.segmentos.filter((s) => valor.includes(s)).length
          return (
            <li key={a.id} className="sg-area">
              <button type="button" className="sg-area-cab" aria-expanded={aberta} onClick={() => abrir(a.id)}>
                <img src={capaDoSegmento(a.segmentos[0])} alt="" loading="lazy" />
                <span>
                  <strong>{a.nome}</strong>
                  <small>
                    {a.segmentos.length} tipos{marcados > 0 && ` · ${marcados} ${marcados === 1 ? 'escolhido' : 'escolhidos'}`}
                  </small>
                </span>
                {aberta ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
              </button>
              {aberta && (
                <div className="ck-chips sg-chips" role="group" aria-label={a.nome}>
                  {(buscando ? a.achados : a.segmentos).map((s) => (
                    <button key={s} type="button" className="ck-chip" aria-pressed={valor.includes(s)} onClick={() => alternar(s)}>
                      {valor.includes(s) && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </li>
          )
        })}
        {areas.length === 0 && <li className="note">Nenhum segmento com “{busca}”. Crie abaixo.</li>}
      </ul>

      <div className="sg-novo">
        <label className="field">
          Não achou? Crie o seu segmento
          <input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={enter} placeholder="Ex.: Marinas, Estacionamentos" maxLength={80} />
        </label>
        <button type="button" className="btn" disabled={!novo.trim()} onClick={criar}>
          <Plus size={15} aria-hidden="true" />
          Adicionar
        </button>
      </div>
      {fora.length > 0 && <p className="note">Fora do catálogo: {fora.join(', ')}. Usam o modelo geral e a maquete padrão.</p>}
    </div>
  )
}
