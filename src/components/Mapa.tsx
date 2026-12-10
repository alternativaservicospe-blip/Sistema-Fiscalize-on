import { Component, lazy, Suspense, useMemo, type ReactNode } from 'react'
import { fiscais, primeiroNome } from '../data/base'
import { ALTURA, centro, cidade, CORES, corDoEstado, LARGURA, locaisNoMapa, pontoNaRota, RIO, rota, type EstadoLocal } from '../three/city'

export interface MapaProps {
  visao3d: boolean
  estados: Record<string, EstadoLocal>
  selecionado: string | null
  aoSelecionar: (id: string | null) => void
}

const Maquette = lazy(() => import('../three/Maquette'))

const temWebGL = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()

/** O mesmo mapa, plano, em SVG: aparece enquanto a maquete carrega e quando não há WebGL. */
export function MapaPlano({ estados, selecionado, aoSelecionar }: MapaProps) {
  const vb = `${-LARGURA / 2 - 0.6} ${-ALTURA / 2 - 0.6} ${LARGURA + 1.2} ${ALTURA + 1.2}`
  const pessoas = useMemo(
    () =>
      fiscais
        .filter((f) => f.status !== 'offline')
        .map((f) => {
          const pts = rota(f.de, f.para)
          const [cx, cz] = centro(f.para)
          const pos: [number, number] =
            f.status === 'vistoria' ? [cx + 0.55, cz + 0.5] : f.status === 'pausa' ? pts[0] : pontoNaRota(pts, 0.6)
          return { f, pts, pos }
        }),
    [],
  )
  return (
    <svg viewBox={vb} preserveAspectRatio="xMidYMid meet" className="map-fill" role="img" aria-label="Mapa dos locais de vistoria e dos fiscais em campo">
      <rect x={-LARGURA / 2 - 0.6} y={-ALTURA / 2 - 0.6} width={LARGURA + 1.2} height={ALTURA + 1.2} fill={CORES.chao} />
      <line x1={RIO.x1} y1={RIO.z1} x2={RIO.x2} y2={RIO.z2} stroke={CORES.rio} strokeWidth={RIO.meia * 2} />
      {cidade.quadras.map((q) => (
        <rect key={`${q.x},${q.z}`} x={q.x - 0.75} y={q.z - 0.75} width={1.5} height={1.5} fill={q.parque ? CORES.parque : CORES.quadra} />
      ))}
      {cidade.predios.map((p, i) => (
        <rect key={i} x={p.x - p.w / 2} y={p.z - p.d / 2} width={p.w} height={p.d} fill={CORES.predio} stroke="var(--line)" strokeWidth={0.02} />
      ))}
      {cidade.arvores.map((a, i) => (
        <circle key={i} cx={a.x} cy={a.z} r={a.s} fill={CORES.arvore} />
      ))}
      {pessoas.map(({ f, pts }) =>
        pts.length > 1 ? (
          <polyline key={f.id} points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={CORES.tinta} strokeWidth={0.07} strokeDasharray="0.16 0.14" />
        ) : null,
      )}
      {locaisNoMapa.map((l) => {
        const [x, z] = centro(l.celula)
        const e = estados[l.id] ?? 'sem'
        const s = cidade.sedes[l.id]
        return (
          <g key={l.id} onClick={() => aoSelecionar(l.id)} style={{ cursor: 'var(--cursor-mao)' }}>
            <title>{l.nome}</title>
            {e === 'andamento' && <circle cx={x} cy={z} r={0.86} fill={CORES.tag} opacity={0.5} />}
            <circle cx={x} cy={z} r={0.92} fill="none" stroke={corDoEstado(e)} strokeWidth={selecionado === l.id ? 0.2 : 0.12} />
            <rect x={x - s.w / 2} y={z - s.d / 2} width={s.w} height={s.d} fill={CORES.tag} stroke={CORES.tinta} strokeWidth={0.04} />
          </g>
        )
      })}
      {pessoas.map(({ f, pos }) => (
        <g key={f.id}>
          <circle cx={pos[0]} cy={pos[1]} r={0.2} fill="#fff" />
          <circle cx={pos[0]} cy={pos[1]} r={0.15} fill={CORES.tinta} />
          <text x={pos[0] + 0.32} y={pos[1] + 0.14} textAnchor="start" fontSize={0.42} fontWeight={650} fill={CORES.tinta} stroke="#fff" strokeWidth={0.12} paintOrder="stroke">
            {primeiroNome(f.nome)}
          </text>
        </g>
      ))}
    </svg>
  )
}

class Guarda extends Component<{ reserva: ReactNode; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false }
  static getDerivedStateFromError() {
    return { falhou: true }
  }
  render() {
    return this.state.falhou ? this.props.reserva : this.props.children
  }
}

export function Mapa(props: MapaProps) {
  const plano = <MapaPlano {...props} />
  if (!temWebGL) return plano
  return (
    <Guarda reserva={plano}>
      <Suspense fallback={plano}>
        <div className="map-fill">
          <Maquette {...props} />
        </div>
      </Suspense>
    </Guarda>
  )
}
