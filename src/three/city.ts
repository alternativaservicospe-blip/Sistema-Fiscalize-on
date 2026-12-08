// Cidade de demonstração, gerada de forma determinística.
// A mesma geometria alimenta a maquete 3D e o mapa plano em SVG,
// para que as duas visões mostrem exatamente o mesmo lugar.
// Com a API real, `celula` dá lugar a latitude/longitude projetadas.

import { fiscais, locais } from '../data/base'

export const COLS = 14
export const ROWS = 10
const CELL = 1.5
const GAP = 0.4
export const PASSO = CELL + GAP
export const MEIA_RUA = PASSO / 2

export const LARGURA = COLS * PASSO
export const ALTURA = ROWS * PASSO

export interface Predio {
  x: number
  z: number
  w: number
  d: number
  h: number
}

export const centro = ([col, row]: [number, number]): [number, number] => [
  (col - (COLS - 1) / 2) * PASSO,
  (row - (ROWS - 1) / 2) * PASSO,
]

// rio: uma faixa levemente diagonal
export const RIO = { x1: -5.4, z1: -ALTURA / 2 - 0.5, x2: -3.9, z2: ALTURA / 2 + 0.5, meia: 0.55 }
const rioX = (z: number) => RIO.x1 + ((z - RIO.z1) / (RIO.z2 - RIO.z1)) * (RIO.x2 - RIO.x1)
const noRio = (x: number, z: number, folga: number) => Math.abs(x - rioX(z)) < RIO.meia + folga

const PARQUES = new Set(['1,1', '2,1', '12,3', '7,8'])

function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Cada local precisa de uma quadra própria, fora do rio e dos parques.
 * Locais que caem na mesma quadra (ou numa inválida) vão para a quadra livre mais próxima.
 * Os fiscais acompanham a mudança. Sem espaço, o local fica fora do mapa (celula = null).
 */
function acomodar() {
  const valida = (c: number, r: number) => {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS || PARQUES.has(`${c},${r}`)) return false
    const [x, z] = centro([c, r])
    return !noRio(x, z, CELL / 2 - 0.1)
  }
  const ocupadas = new Set<string>()
  const movidas = new Map<string, [number, number]>()
  for (const l of locais) {
    if (!l.celula) continue
    const [c0, r0] = l.celula
    let melhor: [number, number] | null = null
    for (let raio = 0; raio < Math.max(COLS, ROWS) && !melhor; raio++) {
      let dist = Infinity
      for (let dc = -raio; dc <= raio; dc++) {
        for (let dr = -raio; dr <= raio; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== raio) continue
          const c = c0 + dc
          const r = r0 + dr
          if (!valida(c, r) || ocupadas.has(`${c},${r}`)) continue
          const d = Math.hypot(dc, dr)
          if (d < dist) (dist = d), (melhor = [c, r])
        }
      }
    }
    if (!movidas.has(`${c0},${r0}`) && melhor) movidas.set(`${c0},${r0}`, melhor)
    l.celula = melhor
    if (melhor) ocupadas.add(melhor.join(','))
  }
  for (const f of fiscais) {
    f.de = movidas.get(f.de.join(',')) ?? f.de
    f.para = movidas.get(f.para.join(',')) ?? f.para
  }
}

function gerar() {
  acomodar()
  const r = rng(2611)
  const predios: Predio[] = []
  const arvores: { x: number; z: number; s: number }[] = []
  const quadras: { x: number; z: number; parque: boolean }[] = []
  const sedes: Record<string, Predio> = {}
  const porCelula = new Map(locais.flatMap((l) => (l.celula ? [[l.celula.join(','), l.id] as const] : [])))

  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const [cx, cz] = centro([col, row])
      if (noRio(cx, cz, CELL / 2 - 0.1)) continue
      const chave = `${col},${row}`
      const parque = PARQUES.has(chave)
      quadras.push({ x: cx, z: cz, parque })

      const localId = porCelula.get(chave)
      if (localId) {
        const p = { x: cx, z: cz, w: 0.95, d: 0.8, h: 0.45 + r() * 0.5 }
        sedes[localId] = p
        continue
      }
      if (parque) {
        const n = 5 + Math.floor(r() * 4)
        for (let i = 0; i < n; i++) {
          arvores.push({ x: cx + (r() - 0.5) * 1.2, z: cz + (r() - 0.5) * 1.2, s: 0.11 + r() * 0.07 })
        }
        continue
      }

      const perto = 1 - Math.min(1, Math.hypot(cx - 1.5, cz) / 11)
      const nx = r() > 0.45 ? 2 : 3
      const nz = r() > 0.5 ? 2 : 1
      const lw = (CELL - 0.1) / nx
      const ld = (CELL - 0.1) / nz
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) {
          if (r() < 0.12) {
            if (r() < 0.6) {
              arvores.push({
                x: cx - CELL / 2 + lw * (i + 0.5),
                z: cz - CELL / 2 + ld * (j + 0.5),
                s: 0.1 + r() * 0.06,
              })
            }
            continue
          }
          predios.push({
            x: cx - CELL / 2 + 0.05 + lw * (i + 0.5),
            z: cz - CELL / 2 + 0.05 + ld * (j + 0.5),
            w: lw - 0.1 - r() * 0.08,
            d: ld - 0.1 - r() * 0.1,
            h: 0.18 + r() * 0.35 + perto * perto * r() * 2.1,
          })
        }
      }
    }
  }
  return { predios, arvores, quadras, sedes }
}

export const cidade = gerar()

/** Caminho pelas ruas entre duas quadras: sai pela rua de baixo, vira na esquina. */
export function rota(de: [number, number], para: [number, number]): [number, number][] {
  const [ax, az] = centro(de)
  const [bx, bz] = centro(para)
  if (de[0] === para[0] && de[1] === para[1]) return [[ax, az + MEIA_RUA]]
  return [
    [ax, az + MEIA_RUA],
    [bx + MEIA_RUA, az + MEIA_RUA],
    [bx + MEIA_RUA, bz],
  ]
}

/** Ponto a uma fração `p` (0..1) do comprimento do caminho. */
export function pontoNaRota(pts: [number, number][], p: number): [number, number] {
  if (pts.length === 1) return pts[0]
  const seg = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]))
  const total = seg.reduce((a, b) => a + b, 0)
  let resto = Math.max(0, Math.min(1, p)) * total
  for (let i = 0; i < seg.length; i++) {
    if (resto <= seg[i] || i === seg.length - 1) {
      const f = seg[i] === 0 ? 0 : resto / seg[i]
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]
    }
    resto -= seg[i]
  }
  return pts[pts.length - 1]
}

export const CORES = {
  chao: '#d9dde2',
  quadra: '#e9ecef',
  parque: '#dfe6e3',
  predio: '#fbfcfd',
  rio: '#9fb6c8',
  arvore: '#cdd6d4',
  tinta: '#1c1d1b',
  tag: '#ffd60a',
  ok: '#1f8a4c',
  ruim: '#d5372a',
  neutro: '#8b8c88',
}

export type EstadoLocal = 'concluida' | 'andamento' | 'atrasada' | 'agendada' | 'fora' | 'sem'

export const corDoEstado = (e: EstadoLocal) =>
  e === 'concluida' ? CORES.ok : e === 'andamento' ? CORES.tinta : e === 'atrasada' || e === 'fora' ? CORES.ruim : CORES.neutro

/** Locais que ganharam quadra na maquete (os de hoje, com dados reais). */
export const locaisNoMapa = locais.filter((l): l is typeof l & { celula: [number, number] } => l.celula !== null)
