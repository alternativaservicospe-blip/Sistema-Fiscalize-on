import {
  BedDouble,
  Briefcase,
  Building2,
  Car,
  Check,
  Dumbbell,
  Factory,
  GraduationCap,
  HardHat,
  HeartPulse,
  Landmark,
  Leaf,
  Plus,
  Scissors,
  Search,
  ShoppingBag,
  Tractor,
  Truck,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { AREAS, areaDoSegmento, combina } from '../data/segmentos'

const ICONES: Record<string, LucideIcon> = {
  comercio: ShoppingBag,
  alimentacao: UtensilsCrossed,
  saude: HeartPulse,
  industria: Factory,
  construcao: HardHat,
  transporte: Truck,
  servicos: Briefcase,
  educacao: GraduationCap,
  hotelaria: BedDouble,
  beleza: Scissors,
  automotivo: Car,
  agropecuaria: Tractor,
  financeiro: Landmark,
  esporte: Dumbbell,
  meio_ambiente: Leaf,
  condominios: Building2,
}

/**
 * Escolha dos segmentos da empresa numa tela só: as 16 áreas como abas, os tipos da área aberta
 * logo abaixo e uma busca que procura em todas e oferece criar o segmento quando ele não existe.
 */
export function SeletorSegmentos({ valor, mudar }: { valor: string[]; mudar: (v: string[]) => void }) {
  const [busca, setBusca] = useState('')
  const [area, setArea] = useState(() => areaDoSegmento(valor[0] ?? '')?.id ?? AREAS[0].id)
  const alternar = (s: string) => mudar(valor.includes(s) ? valor.filter((x) => x !== s) : [...valor, s])

  const termo = busca.trim().replace(/\s+/g, ' ').slice(0, 80)
  const achados = termo ? AREAS.flatMap((a) => a.segmentos.filter((s) => combina(s, termo)).map((s) => ({ s, area: a }))) : []
  // um segmento aparece em mais de uma área (ex.: Centros de distribuição): mostra uma vez só
  const unicos = achados.filter((x, i) => achados.findIndex((y) => y.s === x.s) === i)
  const exato = termo && (unicos.some((x) => combina(x.s, termo) && combina(termo, x.s)) || valor.some((v) => combina(v, termo) && combina(termo, v)))
  const aberta = AREAS.find((a) => a.id === area) ?? AREAS[0]

  const criar = () => {
    if (!termo || exato) return
    mudar([...valor, termo])
    setBusca('')
  }

  return (
    <div className="sg">
      <div className="sg-topo">
        <label className="sg-busca">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Pesquisar ou criar segmento</span>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (unicos.length === 1) {
                  alternar(unicos[0].s)
                  setBusca('')
                } else criar()
              }
              if (e.key === 'Escape') setBusca('')
            }}
            placeholder="Pesquise em todas as áreas: padaria, oficina, hospital…"
          />
          {busca && (
            <button type="button" className="sg-limpar" aria-label="Limpar busca" onClick={() => setBusca('')}>
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>
        <ul className="sg-escolhidos" aria-label="Segmentos escolhidos" aria-live="polite">
          {valor.length === 0 && <li className="sg-vazio">Nenhum segmento escolhido</li>}
          {valor.map((s) => (
            <li key={s}>
              {s}
              <button type="button" aria-label={`Tirar ${s}`} onClick={() => alternar(s)}>
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {!termo && (
        <div className="sg-abas" role="tablist" aria-label="Áreas">
          {AREAS.map((a) => {
            const Icone = ICONES[a.id] ?? Briefcase
            const n = a.segmentos.filter((s) => valor.includes(s)).length
            return (
              <button key={a.id} type="button" role="tab" aria-selected={a.id === aberta.id} className="sg-aba" onClick={() => setArea(a.id)}>
                <Icone size={15} aria-hidden="true" />
                {a.nome}
                {n > 0 && <b>{n}</b>}
              </button>
            )
          })}
        </div>
      )}

      <div className="sg-painel" role={termo ? undefined : 'tabpanel'} aria-label={termo ? `Resultados para ${termo}` : aberta.nome}>
        {termo ? (
          <>
            <p className="sg-legenda">
              {unicos.length ? `${unicos.length} ${unicos.length === 1 ? 'tipo encontrado' : 'tipos encontrados'}` : `Nenhum tipo com “${termo}” no catálogo.`}
            </p>
            <div className="sg-chips">
              {unicos.map(({ s, area: a }) => (
                <button key={s} type="button" className="ck-chip" aria-pressed={valor.includes(s)} onClick={() => alternar(s)}>
                  {valor.includes(s) && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                  {s}
                  <small>{a.nome}</small>
                </button>
              ))}
              {!exato && (
                <button type="button" className="sg-criar" onClick={criar}>
                  <Plus size={13} aria-hidden="true" />
                  Criar “{termo}”
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="sg-legenda">
              {aberta.nome} · {aberta.segmentos.length} tipos. Não achou? Escreva na busca e crie o seu.
            </p>
            <div className="sg-chips">
              {aberta.segmentos.map((s) => (
                <button key={s} type="button" className="ck-chip" aria-pressed={valor.includes(s)} onClick={() => alternar(s)}>
                  {valor.includes(s) && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                  {s}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
