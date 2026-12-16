import { Environment, Html, Lightformer, OrbitControls, Sparkles } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

// A maquete viva de um estabelecimento: o terreno flutuando no escuro, o prédio do segmento,
// as áreas do checklist marcadas no chão e o fiscal andando entre elas conforme responde.

export interface AreaPlanta {
  nome: string
  total: number
  feitos: number
  nok: number
}
export interface PlantaProps {
  /** id do local: a mesma semente gera sempre a mesma maquete */
  semente: string
  /** segmento do local (base.ts SEGMENTOS) */
  tipo: string
  areas: AreaPlanta[]
  /** área onde o fiscal está; null = na portaria */
  areaAtual: string | null
  /** nome do fiscal dentro do local; null = ninguém no local agora */
  fiscal: string | null
  selecionada: string | null
  aoSelecionar: (nome: string | null) => void
  girar: boolean
}

const COR = {
  vazio: '#8a8a82',
  ativo: '#ffd60a',
  feito: '#4cd68a',
  nok: '#ff7a66',
  tinta: '#1d1c19',
}
/** Onde os rótulos (HTML) são montados. Fixo desde o início: sem isso, o drei troca de elemento depois do
 *  primeiro quadro e remonta cada rótulo no mesmo nó, o que dava erro ao mudar de local. */
const Rotulos = createContext<RefObject<HTMLDivElement | null> | null>(null)
const usePortal = () => useContext(Rotulos) as RefObject<HTMLElement>

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Gerador determinístico: cada local tem a sua maquete, sempre igual. */
function sorteio(semente: string) {
  let s = [...semente].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ───────── materiais ─────────

/** Fachada com janelas: algumas acesas, como numa maquete iluminada por dentro. */
function useFachada(colunas: number, andares: number, semente: string, parede: string, acesas = 0.55) {
  return useMemo(() => {
    const r = sorteio(semente + colunas + andares)
    const px = 32
    const tela = (emissiva: boolean) => {
      const c = document.createElement('canvas')
      c.width = colunas * px
      c.height = andares * px
      const g = c.getContext('2d')!
      g.fillStyle = emissiva ? '#000' : parede
      g.fillRect(0, 0, c.width, c.height)
      return { c, g }
    }
    const cor = tela(false)
    const luz = tela(true)
    for (let a = 0; a < andares; a++) {
      for (let k = 0; k < colunas; k++) {
        const x = k * px + 6
        const y = a * px + 7
        const acesa = r() < acesas
        const quente = ['#ffd99a', '#ffc46b', '#fff0c9', '#ffb84d'][Math.floor(r() * 4)]
        cor.g.fillStyle = acesa ? quente : '#20262c'
        cor.g.fillRect(x, y, px - 12, px - 13)
        cor.g.fillStyle = 'rgba(0,0,0,0.35)'
        cor.g.fillRect(x, y + px - 15, px - 12, 2)
        if (acesa) {
          luz.g.fillStyle = quente
          luz.g.fillRect(x, y, px - 12, px - 13)
        }
      }
    }
    const mapa = new THREE.CanvasTexture(cor.c)
    const emissivo = new THREE.CanvasTexture(luz.c)
    mapa.colorSpace = emissivo.colorSpace = THREE.SRGBColorSpace
    mapa.anisotropy = emissivo.anisotropy = 4
    const lado = new THREE.MeshStandardMaterial({ map: mapa, emissiveMap: emissivo, emissive: '#ffffff', emissiveIntensity: 1.5, roughness: 0.75, metalness: 0.05 })
    const topo = new THREE.MeshStandardMaterial({ color: parede, roughness: 0.9 })
    return [lado, lado, topo, topo, lado, lado]
  }, [colunas, andares, semente, parede, acesas])
}

function Predio({ p, w, h, d, colunas, andares, semente, parede = '#b9b4a8', acesas }: { p: [number, number]; w: number; h: number; d: number; colunas: number; andares: number; semente: string; parede?: string; acesas?: number }) {
  const mat = useFachada(colunas, andares, semente, parede, acesas)
  return (
    <group position={[p[0], 0, p[1]]}>
      <mesh position-y={h / 2} material={mat} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {/* platibanda e casa de máquinas */}
      <mesh position-y={h + 0.08} castShadow>
        <boxGeometry args={[w + 0.25, 0.16, d + 0.25]} />
        <meshStandardMaterial color="#8d887c" roughness={0.9} />
      </mesh>
      <mesh position={[w * 0.18, h + 0.45, -d * 0.15]} castShadow>
        <boxGeometry args={[w * 0.3, 0.6, d * 0.3]} />
        <meshStandardMaterial color="#77736a" roughness={0.9} />
      </mesh>
    </group>
  )
}

function Caixa({ p, t, cor, rug = 0.85, metal = 0, luz }: { p: [number, number, number]; t: [number, number, number]; cor: string; rug?: number; metal?: number; luz?: string }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={t} />
      <meshStandardMaterial color={cor} roughness={rug} metalness={metal} emissive={luz ?? '#000'} emissiveIntensity={luz ? 1.6 : 0} />
    </mesh>
  )
}

// ───────── peças do terreno ─────────

function Arvore({ p, s = 1, palmeira = false }: { p: [number, number]; s?: number; palmeira?: boolean }) {
  const copa = useRef<THREE.Group>(null)
  const fase = useMemo(() => p[0] * 1.7 + p[1], [p])
  useFrame(({ clock }) => {
    if (copa.current) copa.current.rotation.z = Math.sin(clock.elapsedTime * 0.9 + fase) * 0.045
  })
  return (
    <group position={[p[0], 0, p[1]]} scale={s}>
      <mesh position-y={palmeira ? 0.9 : 0.45} castShadow>
        <cylinderGeometry args={[0.06, 0.09, palmeira ? 1.8 : 0.9, 6]} />
        <meshStandardMaterial color="#5b4636" roughness={1} />
      </mesh>
      <group ref={copa} position-y={palmeira ? 1.8 : 1.15}>
        {palmeira ? (
          [0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} rotation={[0.9, (i * Math.PI) / 3, 0]} position-y={0.05} castShadow>
              <coneGeometry args={[0.16, 1.1, 4]} />
              <meshStandardMaterial color="#3f7a4a" roughness={1} flatShading />
            </mesh>
          ))
        ) : (
          <mesh castShadow>
            <icosahedronGeometry args={[0.62, 1]} />
            <meshStandardMaterial color="#3c6e47" roughness={1} flatShading />
          </mesh>
        )}
      </group>
    </group>
  )
}

function Poste({ p }: { p: [number, number] }) {
  return (
    <group position={[p[0], 0, p[1]]}>
      <mesh position-y={0.9}>
        <cylinderGeometry args={[0.03, 0.04, 1.8, 6]} />
        <meshStandardMaterial color="#2a2a28" roughness={0.6} metalness={0.6} />
      </mesh>
      <mesh position-y={1.85}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color="#fff2cc" emissive="#ffcf70" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <pointLight position-y={1.8} color="#ffc266" intensity={5} distance={7} decay={2} />
    </group>
  )
}

function Carro({ p, cor, giro = 0 }: { p: [number, number]; cor: string; giro?: number }) {
  return (
    <group position={[p[0], 0, p[1]]} rotation-y={giro}>
      <Caixa p={[0, 0.2, 0]} t={[1.05, 0.26, 0.5]} cor={cor} rug={0.35} metal={0.5} />
      <Caixa p={[-0.05, 0.42, 0]} t={[0.58, 0.2, 0.44]} cor="#1c2227" rug={0.2} metal={0.6} />
    </group>
  )
}

/** Carros passando na rua em frente: faróis acesos, indo e voltando. */
function Transito() {
  const a = useRef<THREE.Group>(null)
  const b = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (a.current) a.current.position.x = ((t * 3.2) % 40) - 20
    if (b.current) b.current.position.x = 20 - ((t * 2.4 + 14) % 40)
  })
  const farol = (
    <mesh position={[0.54, 0.22, 0]}>
      <boxGeometry args={[0.03, 0.08, 0.42]} />
      <meshStandardMaterial color="#fff" emissive="#fff3c4" emissiveIntensity={4} toneMapped={false} />
    </mesh>
  )
  return (
    <>
      <group ref={a} position-z={10.3}>
        <Carro p={[0, 0]} cor="#c9c5bb" />
        {farol}
      </group>
      <group ref={b} position-z={11.6} rotation-y={Math.PI}>
        <Carro p={[0, 0]} cor="#7c2f2a" />
        {farol}
      </group>
    </>
  )
}

/** A etiqueta amarela da marca, pendurada no prédio principal, balançando. */
function Etiqueta({ p }: { p: [number, number, number] }) {
  const g = useRef<THREE.Group>(null)
  const forma = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.5, -1.5)
    s.lineTo(0.5, -1.5)
    s.lineTo(0.5, -0.25)
    s.lineTo(0.25, 0)
    s.lineTo(-0.25, 0)
    s.lineTo(-0.5, -0.25)
    s.closePath()
    const furo = new THREE.Path()
    furo.absarc(0, -0.28, 0.1, 0, Math.PI * 2, true)
    s.holes.push(furo)
    return s
  }, [])
  useFrame(({ clock }) => {
    if (g.current) {
      g.current.rotation.z = Math.sin(clock.elapsedTime * 1.1) * 0.12
      g.current.rotation.y = Math.sin(clock.elapsedTime * 0.6) * 0.5
    }
  })
  return (
    <group position={p}>
      <group ref={g}>
        <mesh position-y={-0.3}>
          <cylinderGeometry args={[0.012, 0.012, 0.6, 4]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position-y={-0.35} castShadow>
          <extrudeGeometry args={[forma, { depth: 0.03, bevelEnabled: false }]} />
          <meshStandardMaterial color="#ffd60a" roughness={0.7} emissive="#ffd60a" emissiveIntensity={0.25} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
}

function Guarita({ p }: { p: [number, number] }) {
  return (
    <group position={[p[0], 0, p[1]]}>
      <Caixa p={[0, 0.55, 0]} t={[1.5, 1.1, 1.2]} cor="#cfc9bb" />
      <Caixa p={[0, 0.62, 0.61]} t={[1.1, 0.5, 0.02]} cor="#ffd99a" luz="#ffc46b" />
      <Caixa p={[0.2, 1.16, 0.3]} t={[2.6, 0.1, 2.1]} cor="#6f6b62" />
      {/* cancela */}
      <Caixa p={[1.9, 0.5, 0.9]} t={[2.2, 0.06, 0.06]} cor="#ffd60a" luz="#b89600" />
      <Caixa p={[0.85, 0.3, 0.9]} t={[0.12, 0.6, 0.12]} cor="#2a2a28" />
    </group>
  )
}

function Muro() {
  // contorno do terreno, com a abertura do portão à direita na frente
  const trechos: [number, number, number, number][] = [
    [0, -8.6, 23.4, 0.14],
    [-11.7, 0, 0.14, 17.2],
    [11.7, 0, 0.14, 17.2],
    [-4.2, 8.6, 15, 0.14],
    [10.6, 8.6, 2.2, 0.14],
  ]
  return (
    <>
      {trechos.map(([x, z, w, d], i) => (
        <Caixa key={i} p={[x, 0.32, z]} t={[w, 0.64, d]} cor="#a39e92" />
      ))}
    </>
  )
}

// ───────── os terrenos, por segmento ─────────

type Ancora = { p: [number, number]; serve: RegExp }

/** Onde ficam as áreas do checklist em cada tipo de terreno. A primeira é sempre a portaria. */
const ANCORAS: Record<string, Ancora[]> = {
  condominio: [
    { p: [6.4, 6.3], serve: /portaria|seguran|acesso|recep|controle/i },
    { p: [-2.4, 2.2], serve: /equipe|funcion|pessoal|operacion|atendimento/i },
    { p: [6.2, -3.6], serve: /zelad|limpeza|conserva|lazer|jardim|piscina|área|area/i },
    { p: [-7.6, -4.8], serve: /estrutura|predial|manuten|elétric|eletric|hidr|incêndio|incendio|equipamento/i },
    { p: [-7.4, 4.6], serve: /garagem|estaciona|veícul|veicul/i },
    { p: [1.6, 5.4], serve: /./ },
    { p: [9.4, 1.4], serve: /./ },
    { p: [0.4, -6.6], serve: /./ },
  ],
  empresa: [
    { p: [7.2, 6.3], serve: /portaria|seguran|acesso|recep|controle/i },
    { p: [6.4, 2.6], serve: /equipe|funcion|pessoal|administra|escrit|atendimento/i },
    { p: [-3.4, 2.4], serve: /produ|fábrica|fabrica|opera|linha|processo|qualidade|limpeza|zelad|conserva/i },
    { p: [7.6, -3.4], serve: /estrutura|predial|manuten|tanque|silo|utilidade|elétric|eletric|incêndio|incendio|equipamento/i },
    { p: [-8.4, 5.6], serve: /doca|carga|expedi|estoque|almox|logíst|logist|veícul|veicul|pátio|patio/i },
    { p: [1.2, 6], serve: /./ },
    { p: [-9.6, -6.6], serve: /./ },
    { p: [2.4, -7], serve: /./ },
  ],
  baixo: [
    { p: [6.8, 6.3], serve: /portaria|seguran|acesso|recep|entrada|controle/i },
    { p: [-1.6, 1.2], serve: /equipe|funcion|pessoal|atendimento|sala|loja|venda/i },
    { p: [6.6, -1.8], serve: /zelad|limpeza|conserva|pátio|patio|quadra|jardim|área|area/i },
    { p: [-8, -5.4], serve: /estrutura|predial|manuten|elétric|eletric|incêndio|incendio|equipamento/i },
    { p: [-8, 5.4], serve: /estoque|depósito|deposito|cozinha|refeit|estaciona/i },
    { p: [1.6, 5.8], serve: /./ },
    { p: [9.6, 3], serve: /./ },
    { p: [0.6, -7], serve: /./ },
  ],
}

/** Três terrenos-base: torre com lazer (condomínio, hotel), planta industrial e prédio baixo (todo o resto, com variações). */
const familia = (tipo: string) => (tipo === 'Condomínio' || tipo === 'Hotel e resort' ? 'condominio' : tipo === 'Indústria' ? 'empresa' : 'baixo')
const escritorio = (tipo: string) => tipo === 'Empresarial' || tipo === 'Empresa'
const comToldo = (tipo: string) => tipo === 'Comércio'

/** Liga cada área do checklist a um ponto do terreno: pelo nome quando dá, senão no próximo ponto livre. */
export function posicionar(areas: string[], tipo: string): Map<string, [number, number]> {
  const livres = [...ANCORAS[familia(tipo)]]
  const mapa = new Map<string, [number, number]>()
  const pegar = (i: number, nome: string) => mapa.set(nome, livres.splice(i, 1)[0].p)
  const depois: string[] = []
  for (const nome of areas) {
    const i = livres.findIndex((a) => a.serve.source !== '.' && a.serve.test(nome))
    if (i >= 0) pegar(i, nome)
    else depois.push(nome)
  }
  depois.forEach((nome, k) => {
    if (livres.length) pegar(livres.length > 1 ? 1 : 0, nome)
    else mapa.set(nome, [Math.cos(k * 1.3) * 9, Math.sin(k * 1.3) * 6.5])
  })
  return mapa
}

function Condominio({ semente }: { semente: string }) {
  const r = useMemo(() => sorteio(semente), [semente])
  const { andares, duas, parede } = useMemo(() => ({ andares: 10 + Math.floor(r() * 9), duas: r() > 0.45, parede: ['#c4bdaf', '#b3b8bd', '#cbb9a4', '#a9aca6'][Math.floor(r() * 4)] }), [r])
  const h = andares * 0.52
  return (
    <>
      <Predio p={[-3.4, -3]} w={5} h={h} d={4.6} colunas={7} andares={andares} semente={semente} parede={parede} />
      {duas && <Predio p={[2.6, -5]} w={3.6} h={h * 0.72} d={3.6} colunas={5} andares={Math.round(andares * 0.72)} semente={semente + 'b'} parede={parede} />}
      {/* térreo: hall iluminado */}
      <Caixa p={[-3.4, 0.5, -0.62]} t={[2.4, 1, 0.16]} cor="#ffd99a" luz="#ffbe5c" />
      <Caixa p={[-3.4, 1.12, -0.2]} t={[3.2, 0.1, 1.2]} cor="#6f6b62" />
      {/* piscina e deck */}
      <Caixa p={[6.2, 0.04, -3.6]} t={[5.4, 0.08, 4.2]} cor="#9c8a70" />
      <mesh position={[6.2, 0.09, -3.6]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[3.6, 2.2]} />
        <meshStandardMaterial color="#35b7c9" emissive="#1c8ea0" emissiveIntensity={1.1} roughness={0.15} metalness={0.3} />
      </mesh>
      {/* garagem */}
      <Caixa p={[-7.4, 0.02, 4.6]} t={[6, 0.04, 5]} cor="#34343a" rug={0.95} />
      <Carro p={[-8.6, 3.4]} cor="#d7d3c8" giro={Math.PI / 2} />
      <Carro p={[-7.2, 3.4]} cor="#2f4a6b" giro={Math.PI / 2} />
      <Carro p={[-5.9, 5.6]} cor="#8c8a84" giro={-Math.PI / 2} />
      <Guarita p={[6.4, 7.4]} />
      {[[8.8, -6.4], [3.6, -1.2], [9.6, -1], [-10, -7], [-10.2, 0.2], [3.4, 3.2], [0.6, 7.2], [-1.6, 7.2]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} palmeira={i % 2 === 0} s={0.9 + (i % 3) * 0.12} />
      ))}
      <Etiqueta p={[-0.6, h + 0.2, -0.6]} />
    </>
  )
}

function Empresa({ semente }: { semente: string }) {
  const r = useMemo(() => sorteio(semente), [semente])
  const { naves, silos, cor } = useMemo(() => ({ naves: 3 + Math.floor(r() * 2), silos: 2 + Math.floor(r() * 3), cor: ['#8f9aa3', '#a39a8c', '#7f8f8a'][Math.floor(r() * 3)] }), [r])
  const fumaca = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    fumaca.current?.children.forEach((m, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 5) % 1
      m.position.set(t * 1.2, t * 3.4, 0)
      m.scale.setScalar(0.25 + t * 0.9)
      ;((m as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.5 * (1 - t)
    })
  })
  const larguraNave = 11 / naves
  return (
    <>
      {/* galpão de produção com cobertura em naves */}
      <Predio p={[-3.6, -3.2]} w={11} h={3.2} d={7} colunas={14} andares={2} semente={semente} parede={cor} acesas={0.75} />
      {Array.from({ length: naves }, (_, i) => (
        <mesh key={i} position={[-3.6 - 5.5 + larguraNave * (i + 0.5), 3.45, -3.2]} rotation={[Math.PI / 2, Math.PI / 2, 0]} scale={[1, 1, 0.42]} castShadow>
          <cylinderGeometry args={[larguraNave / 1.72, larguraNave / 1.72, 7, 3]} />
          <meshStandardMaterial color="#5f666c" roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
      {/* chaminé e fumaça */}
      <mesh position={[-8.2, 3.2, -6.4]} castShadow>
        <cylinderGeometry args={[0.28, 0.36, 6.4, 12]} />
        <meshStandardMaterial color="#7d7469" roughness={0.9} />
      </mesh>
      <group ref={fumaca} position={[-8.2, 6.5, -6.4]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.5, 10, 10]} />
            <meshStandardMaterial color="#cfcfcf" transparent opacity={0.3} depthWrite={false} roughness={1} />
          </mesh>
        ))}
      </group>
      {/* silos e tanques */}
      {Array.from({ length: silos }, (_, i) => (
        <group key={i} position={[5.6 + (i % 2) * 2, 0, -5.6 + Math.floor(i / 2) * 2.2]}>
          <mesh position-y={1.9} castShadow>
            <cylinderGeometry args={[0.85, 0.85, 3.8, 20]} />
            <meshStandardMaterial color="#c9cdd0" roughness={0.28} metalness={0.85} />
          </mesh>
          <mesh position-y={4.05} castShadow>
            <coneGeometry args={[0.87, 0.5, 20]} />
            <meshStandardMaterial color="#aeb3b7" roughness={0.3} metalness={0.85} />
          </mesh>
        </group>
      ))}
      {/* escritório */}
      <Predio p={[6.6, 0.8]} w={4.2} h={2.4} d={2.6} colunas={7} andares={3} semente={semente + 'e'} parede="#d2ccbf" />
      {/* doca e caminhões */}
      <Caixa p={[-8.4, 0.35, 1.4]} t={[5, 0.7, 2]} cor="#77736a" />
      {[0, 1].map((i) => (
        <group key={i} position={[-9.6 + i * 2.4, 0, 4.2]}>
          <Caixa p={[0, 0.72, 0]} t={[0.9, 1, 2.6]} cor="#e8e4da" rug={0.6} />
          <Caixa p={[0, 0.48, 1.7]} t={[0.86, 0.66, 0.7]} cor={i ? '#2c4f7a' : '#b3261e'} rug={0.4} metal={0.4} />
        </group>
      ))}
      <Caixa p={[1.8, 0.02, 5.6]} t={[7, 0.04, 3.2]} cor="#34343a" rug={0.95} />
      <Carro p={[0.2, 5.2]} cor="#d7d3c8" giro={Math.PI / 2} />
      <Carro p={[1.6, 5.2]} cor="#3a3f45" giro={Math.PI / 2} />
      <Guarita p={[7.2, 7.4]} />
      {[[10.4, -1.6], [10.4, 4.2], [-10.6, 7.4], [3.4, 2.4]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} s={1.05} />
      ))}
      <Etiqueta p={[2.2, 3.4, 0.5]} />
    </>
  )
}

function Baixo({ semente, tipo }: { semente: string; tipo: string }) {
  const r = useMemo(() => sorteio(semente), [semente])
  const andares = useMemo(() => (comToldo(tipo) ? 1 : 2 + Math.floor(r() * 2)), [r, tipo])
  const parede = tipo === 'Clínica' ? '#e6e4dc' : tipo === 'Escola' ? '#d9c79f' : comToldo(tipo) ? '#c2b6a4' : '#a8a79f'
  const h = andares * 1.15
  return (
    <>
      <Predio p={[-2, -3.4]} w={12} h={h} d={5} colunas={12} andares={andares} semente={semente} parede={parede} acesas={0.7} />
      {tipo === 'Escola' && (
        <>
          <Predio p={[-7, 1.6]} w={3} h={h} d={5} colunas={3} andares={andares} semente={semente + 'a'} parede={parede} acesas={0.6} />
          {/* quadra */}
          <mesh position={[6.6, 0.03, -1.8]} rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[6, 3.6]} />
            <meshStandardMaterial color="#2f7d5b" roughness={0.9} />
          </mesh>
          <Caixa p={[6.6, 0.04, -1.8]} t={[0.05, 0.02, 3.6]} cor="#f2f2ee" />
          <Caixa p={[6.6, 0.04, -3.6]} t={[6, 0.02, 0.05]} cor="#f2f2ee" />
          <Caixa p={[6.6, 0.04, 0]} t={[6, 0.02, 0.05]} cor="#f2f2ee" />
        </>
      )}
      {comToldo(tipo) &&
        [-6.5, -3.5, -0.5, 2.5].map((x, i) => (
          <group key={x} position={[x, 0, -0.8]}>
            <Caixa p={[0, 0.5, -0.06]} t={[2.4, 0.9, 0.06]} cor="#ffe2ad" luz="#ffc46b" />
            <mesh position={[0, 1.12, 0.3]} rotation-x={0.5} castShadow>
              <boxGeometry args={[2.6, 0.06, 0.9]} />
              <meshStandardMaterial color={['#a3312a', '#2f5d50', '#2c4f7a', '#8a6a1f'][i]} roughness={0.8} />
            </mesh>
          </group>
        ))}
      {tipo === 'Clínica' && (
        <>
          <Caixa p={[1.4, 1.5, 0.2]} t={[4.4, 0.12, 2.6]} cor="#f1efe8" />
          <Caixa p={[-0.5, 0.75, 1.3]} t={[0.14, 1.5, 0.14]} cor="#8d887c" />
          <Caixa p={[3.3, 0.75, 1.3]} t={[0.14, 1.5, 0.14]} cor="#8d887c" />
          <Caixa p={[1.4, 0.55, -0.86]} t={[2.2, 1.1, 0.06]} cor="#d8f1ff" luz="#9fd8ff" />
        </>
      )}
      {tipo !== 'Escola' && <Caixa p={[6.6, 0.02, -1.8]} t={[6.4, 0.04, 5]} cor="#34343a" rug={0.95} />}
      {tipo !== 'Escola' && <Carro p={[5.4, -2.4]} cor="#d7d3c8" giro={Math.PI / 2} />}
      {tipo !== 'Escola' && <Carro p={[7, -2.4]} cor="#7c2f2a" giro={Math.PI / 2} />}
      <Guarita p={[6.8, 7.4]} />
      {[[-10, 6.8], [-6.6, 6.8], [-3, 6.6], [10.4, 5], [10.2, -6.6], [-10.4, -6.8]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} s={1 + (i % 2) * 0.2} />
      ))}
      <Etiqueta p={[4.3, h + 0.2, -0.8]} />
    </>
  )
}

// ───────── terrenos próprios: lanchonete, supermercado, resort e empresarial ─────────

function Mesa({ p }: { p: [number, number] }) {
  return (
    <group position={[p[0], 0, p[1]]}>
      <mesh position-y={0.42} castShadow>
        <cylinderGeometry args={[0.36, 0.36, 0.04, 20]} />
        <meshStandardMaterial color="#d8d8d4" roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position-y={0.21}>
        <cylinderGeometry args={[0.04, 0.07, 0.42, 8]} />
        <meshStandardMaterial color="#8a8a86" roughness={0.4} metalness={0.7} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos(i * 2.1) * 0.6, 0.24, Math.sin(i * 2.1) * 0.6]} castShadow>
          <cylinderGeometry args={[0.14, 0.12, 0.08, 14]} />
          <meshStandardMaterial color="#a3261f" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** Lanchonete de esquina: quiosque com toldo listrado, letreiro aceso, mesas na calçada e o hot dog gigante no telhado. */
function Lanchonete({ semente }: { semente: string }) {
  const mat = useFachada(5, 1, semente, '#e9e2d0', 1)
  const mostarda = useMemo(() => {
    const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-1.45 + i * 0.24, 0.02, i % 2 ? 0.1 : -0.1))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.045, 6)
  }, [])
  const hotdog = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (hotdog.current) hotdog.current.rotation.y = Math.sin(clock.elapsedTime * 0.5) * 0.12
  })
  return (
    <>
      {/* piso de calçada do quiosque */}
      <Caixa p={[-0.5, 0.03, -1.4]} t={[15, 0.06, 9.6]} cor="#6b675f" rug={0.95} />
      {/* quiosque */}
      <Caixa p={[-2, 0.45, -3.2]} t={[5.4, 0.9, 3]} cor="#a3261f" rug={0.6} />
      <mesh position={[-2, 1.5, -3.2]} material={mat} castShadow>
        <boxGeometry args={[5.4, 1.2, 3]} />
      </mesh>
      <Caixa p={[-2, 2.25, -3.2]} t={[5.8, 0.3, 3.4]} cor="#efe8d6" rug={0.5} />
      <Caixa p={[-2, 2.08, -3.2]} t={[5.84, 0.07, 3.44]} cor="#a3261f" />
      {/* letreiro aceso */}
      <Caixa p={[-2, 2.85, -1.75]} t={[3.6, 0.8, 0.14]} cor="#fff4d6" luz="#ffd98a" />
      {/* toldo listrado */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-4.4 + i * 0.6, 1.95, -1.25]} rotation-x={0.55} castShadow>
          <boxGeometry args={[0.6, 0.05, 1.1]} />
          <meshStandardMaterial color={i % 2 ? '#f2ecdc' : '#b02a22'} roughness={0.85} />
        </mesh>
      ))}
      {/* o hot dog do telhado */}
      <group ref={hotdog} position={[-2, 3.75, -3.4]}>
        <mesh rotation-z={Math.PI / 2} castShadow>
          <capsuleGeometry args={[0.55, 2.5, 8, 20]} />
          <meshStandardMaterial color="#d9a152" roughness={0.75} />
        </mesh>
        <mesh position-y={0.42} rotation-z={Math.PI / 2} castShadow>
          <capsuleGeometry args={[0.3, 3.1, 8, 18]} />
          <meshStandardMaterial color="#a63a2b" roughness={0.45} />
        </mesh>
        <mesh geometry={mostarda} position-y={0.72}>
          <meshStandardMaterial color="#ffd60a" emissive="#b38f00" emissiveIntensity={0.5} roughness={0.5} />
        </mesh>
        <Caixa p={[-0.9, -0.75, 0]} t={[0.08, 0.5, 0.08]} cor="#55524c" />
        <Caixa p={[0.9, -0.75, 0]} t={[0.08, 0.5, 0.08]} cor="#55524c" />
      </group>
      {/* varal de luzes até o poste */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-4.9 - i * 0.42, 2.1 - Math.sin((i / 8) * Math.PI) * 0.45, -1.4 + i * 0.18]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#fff2cc" emissive="#ffcf70" emissiveIntensity={3} toneMapped={false} />
        </mesh>
      ))}
      <Poste p={[-8.5, 0.1]} />
      <pointLight position={[-2, 1.6, -0.6]} color="#ffb85c" intensity={10} distance={8} decay={2} />
      {[[1.9, -0.4], [3.9, 1.9], [-5.2, 1.6], [0.2, 2.6], [3.4, -3.4]].map(([x, z]) => (
        <Mesa key={x} p={[x, z]} />
      ))}
      {/* lambreta */}
      <group position={[2, 0, -2.4]} rotation-y={0.5}>
        <Caixa p={[0, 0.28, 0]} t={[0.7, 0.28, 0.24]} cor="#efe6d2" rug={0.4} />
        <Caixa p={[0.3, 0.5, 0]} t={[0.08, 0.5, 0.3]} cor="#efe6d2" rug={0.4} />
        <Caixa p={[-0.15, 0.46, 0]} t={[0.36, 0.08, 0.22]} cor="#7a4a2c" />
      </group>
      <Guarita p={[6.8, 7.4]} />
      {[[9.8, -6.4], [9.9, 2.4], [-10.2, -6.6], [-10.2, 6.8], [6.2, -6.8]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} s={1 + (i % 2) * 0.15} />
      ))}
      <Etiqueta p={[0.9, 2.1, -1.1]} />
    </>
  )
}

/** Supermercado: caixa larga com frente de vidro, letreiro no alto e o estacionamento na frente. */
function Supermercado({ semente }: { semente: string }) {
  const r = useMemo(() => sorteio(semente), [semente])
  const carros = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ i, cor: ['#d7d3c8', '#7c2f2a', '#2f4a6b', '#3a3f45', '#8c8a84'][Math.floor(r() * 5)], tem: r() > 0.35 })), [r])
  return (
    <>
      <Caixa p={[-1, 2, -5]} t={[19, 4, 5.6]} cor="#b9b4a8" />
      <Caixa p={[-1, 4.1, -5]} t={[19.4, 0.22, 6]} cor="#77736a" />
      {/* frente de vidro e marquise */}
      <Caixa p={[-1, 1.3, -2.17]} t={[15, 2.4, 0.08]} cor="#ffe9bd" luz="#ffcf7a" />
      {Array.from({ length: 9 }, (_, i) => (
        <Caixa key={i} p={[-8.5 + i * 1.875, 1.3, -2.12]} t={[0.08, 2.4, 0.1]} cor="#3d3d3a" />
      ))}
      <Caixa p={[-1, 2.75, -1.5]} t={[16, 0.14, 1.6]} cor="#6f6b62" />
      <Caixa p={[-1, 3.9, -2.1]} t={[6, 1, 0.16]} cor="#fff4d6" luz="#ffd98a" />
      <pointLight position={[-1, 2, -0.6]} color="#ffc266" intensity={14} distance={10} decay={2} />
      {/* carrinhos enfileirados */}
      {Array.from({ length: 7 }, (_, i) => (
        <Caixa key={i} p={[5.4 + i * 0.3, 0.26, -1.2]} t={[0.24, 0.3, 0.4]} cor="#c9cdd0" rug={0.3} metal={0.8} />
      ))}
      {/* estacionamento */}
      <Caixa p={[-1, 0.02, 3.4]} t={[20.4, 0.04, 8.2]} cor="#2f2f33" rug={0.9} />
      {carros.map(({ i, cor, tem }) => {
        const x = -9 + (i % 6) * 2.5
        const z = i < 6 ? 1.4 : 5.6
        return (
          <group key={i}>
            <Caixa p={[x + 1.25, 0.045, z]} t={[0.06, 0.005, 1.8]} cor="#e9e4d2" />
            {tem && <Carro p={[x, z]} cor={cor} giro={Math.PI / 2} />}
          </group>
        )
      })}
      <Poste p={[-4, 3.5]} />
      <Poste p={[3.5, 3.5]} />
      <Guarita p={[6.8, 7.4]} />
      {[[10.6, -1], [10.6, 5.6], [-11, 7.2]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} s={1.05} />
      ))}
      <Etiqueta p={[4.6, 4, -1.9]} />
    </>
  )
}

/** Hotel e resort: hotel em arco, piscina-lagoa com ilha, bangalôs de palha, areia e palmeiras. */
function Resort({ semente }: { semente: string }) {
  const r = useMemo(() => sorteio(semente), [semente])
  const andares = useMemo(() => 3 + Math.floor(r() * 2), [r])
  const agua = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (agua.current) agua.current.emissiveIntensity = 1.1 + Math.sin(clock.elapsedTime * 1.4) * 0.25
  })
  const alas = [-2, -1, 0, 1, 2]
  return (
    <>
      {/* o hotel em arco, abraçando a piscina */}
      {alas.map((k) => {
        const ang = k * 0.36
        return (
          <group key={k} position={[-1 + Math.sin(ang) * 9.4, 0, 2.4 - Math.cos(ang) * 9.4]} rotation-y={-ang}>
            <Predio p={[0, 0]} w={3.5} h={andares * 0.85} d={2.3} colunas={5} andares={andares} semente={semente + k} parede="#d8c9ad" acesas={0.8} />
          </group>
        )
      })}
      {/* areia, lagoa e ilha */}
      <mesh position={[-0.6, 0.02, 1]} rotation-x={-Math.PI / 2} scale={[1, 0.62, 1]} receiveShadow>
        <circleGeometry args={[7.4, 48]} />
        <meshStandardMaterial color="#d9c08a" roughness={1} />
      </mesh>
      <mesh position={[-0.6, 0.05, 0.6]} rotation-x={-Math.PI / 2} scale={[1, 0.56, 1]}>
        <circleGeometry args={[5.2, 48]} />
        <meshStandardMaterial ref={agua} color="#2fc4cf" emissive="#178f9c" emissiveIntensity={1.1} roughness={0.12} metalness={0.3} />
      </mesh>
      <mesh position={[-0.6, 0.09, 0.6]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.95, 24]} />
        <meshStandardMaterial color="#d9c08a" roughness={1} />
      </mesh>
      <Arvore p={[-0.6, 0.6]} palmeira s={1.1} />
      <pointLight position={[-0.6, 1.4, 0.6]} color="#5fe3ee" intensity={10} distance={9} decay={2} />
      {/* bangalôs de palha */}
      {[[7.6, 0.2], [8.6, 3.6], [-8.8, 3.4], [-7.6, 0.2]].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position-y={0.5} castShadow>
            <cylinderGeometry args={[0.85, 0.85, 1, 14]} />
            <meshStandardMaterial color="#c9a877" roughness={0.9} emissive="#ffb85c" emissiveIntensity={0.25} />
          </mesh>
          <mesh position-y={1.45} castShadow>
            <coneGeometry args={[1.35, 1.1, 14]} />
            <meshStandardMaterial color="#8a6a3c" roughness={1} flatShading />
          </mesh>
        </group>
      ))}
      {/* guarda-sóis e espreguiçadeiras */}
      {[[-4.6, 4.2], [-2, 4.9], [1, 4.9], [3.6, 4.2]].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <Caixa p={[0.5, 0.14, 0]} t={[0.36, 0.08, 0.9]} cor="#f2ecdc" />
          <mesh position-y={0.55}>
            <cylinderGeometry args={[0.025, 0.025, 1.1, 6]} />
            <meshStandardMaterial color="#6b5a45" />
          </mesh>
          <mesh position-y={1.1} castShadow>
            <coneGeometry args={[0.6, 0.3, 12]} />
            <meshStandardMaterial color="#efe6d2" roughness={0.9} />
          </mesh>
        </group>
      ))}
      <Guarita p={[6.4, 7.4]} />
      {[[10.4, -5.6], [-10.6, -5.2], [5.4, -1.4], [-6.4, -1.2], [10.2, 6.4], [-10.4, 6.8], [-3.4, 7], [2.2, 7.2], [9.6, -2.4], [-10, -1.6]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} palmeira s={0.95 + (i % 3) * 0.14} />
      ))}
      <Etiqueta p={[1.6, andares * 0.85 + 0.2, -5.6]} />
    </>
  )
}

/** Empresarial: torre de escritórios envidraçada sobre um embasamento com recepção, praça e espelho de água. */
function Empresarial({ semente }: { semente: string }) {
  const r = useMemo(() => sorteio(semente), [semente])
  const { andares, vidro } = useMemo(() => ({ andares: 14 + Math.floor(r() * 8), vidro: ['#6f8794', '#5f7f86', '#7a8799'][Math.floor(r() * 3)] }), [r])
  const h = andares * 0.5
  return (
    <>
      {/* embasamento com recepção iluminada */}
      <Caixa p={[-2.4, 0.8, -3.6]} t={[10, 1.6, 6.4]} cor="#8d887c" />
      <Caixa p={[-2.4, 0.75, -0.38]} t={[5, 1.2, 0.08]} cor="#ffe9bd" luz="#ffcf7a" />
      <Caixa p={[-2.4, 1.75, 0.3]} t={[6, 0.12, 1.6]} cor="#55524c" />
      <group position-y={1.6}>
        <Predio p={[-2.4, -3.8]} w={6} h={h} d={5} colunas={10} andares={andares} semente={semente} parede={vidro} acesas={0.78} />
      </group>
      <Predio p={[6.6, -5.4]} w={4} h={h * 0.4} d={3.6} colunas={6} andares={Math.round(andares * 0.4)} semente={semente + 'b'} parede={vidro} acesas={0.7} />
      {/* praça e espelho de água */}
      <Caixa p={[-1.4, 0.03, 3.4]} t={[13, 0.06, 6]} cor="#7b776e" rug={0.9} />
      <mesh position={[2.6, 0.08, 3.2]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.5, 32]} />
        <meshStandardMaterial color="#3aa9c4" emissive="#1c7f97" emissiveIntensity={1.2} roughness={0.15} metalness={0.3} />
      </mesh>
      <pointLight position={[-2.4, 1.2, 0.8]} color="#ffc266" intensity={12} distance={9} decay={2} />
      <Caixa p={[7.4, 0.02, 0.6]} t={[6.6, 0.04, 6]} cor="#2f2f33" rug={0.9} />
      <Carro p={[6, -0.6]} cor="#d7d3c8" giro={Math.PI / 2} />
      <Carro p={[7.5, -0.6]} cor="#3a3f45" giro={Math.PI / 2} />
      <Carro p={[9, 1.8]} cor="#2f4a6b" giro={-Math.PI / 2} />
      <Guarita p={[6.8, 7.4]} />
      {[[-9.6, 2], [-9.6, 5], [-6.4, 6.6], [-0.8, 6.2], [-10, -6.6]].map(([x, z], i) => (
        <Arvore key={i} p={[x, z]} s={1 + (i % 2) * 0.2} />
      ))}
      <Etiqueta p={[0.9, h + 1.8, -1.1]} />
    </>
  )
}

/** A maquete de cada segmento. */
function Terreno({ tipo, semente }: { tipo: string; semente: string }) {
  if (tipo === 'Condomínio') return <Condominio semente={semente} />
  if (tipo === 'Hotel e resort') return <Resort semente={semente} />
  if (tipo === 'Indústria') return <Empresa semente={semente} />
  if (tipo === 'Lanchonete e restaurante') return <Lanchonete semente={semente} />
  if (tipo === 'Supermercado') return <Supermercado semente={semente} />
  if (escritorio(tipo)) return <Empresarial semente={semente} />
  return <Baixo semente={semente} tipo={tipo} />
}

// ───────── áreas do checklist e o fiscal ─────────

function Area({ a, p, ativa, selecionada, aoSelecionar }: { a: AreaPlanta; p: [number, number]; ativa: boolean; selecionada: boolean; aoSelecionar: () => void }) {
  const portal = usePortal()
  const anel = useRef<THREE.Mesh>(null)
  const [sobre, setSobre] = useState(false)
  const pronta = a.total > 0 && a.feitos >= a.total
  const cor = a.nok > 0 ? COR.nok : pronta ? COR.feito : ativa || a.feitos > 0 ? COR.ativo : COR.vazio
  useFrame(({ clock }) => {
    if (!anel.current) return
    const pulso = ativa ? 1 + Math.sin(clock.elapsedTime * 3.2) * 0.09 : 1
    anel.current.scale.setScalar((sobre || selecionada ? 1.12 : 1) * pulso)
  })
  useEffect(() => () => void (document.body.style.cursor = ''), [])
  return (
    <group position={[p[0], 0.06, p[1]]}>
      <mesh ref={anel} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.92, 1.1, 48]} />
        <meshBasicMaterial color={cor} transparent opacity={ativa || selecionada ? 1 : 0.85} toneMapped={false} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        onClick={(e) => {
          e.stopPropagation()
          aoSelecionar()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setSobre(true)
          document.body.style.cursor = 'var(--cursor-mao)'
        }}
        onPointerOut={() => {
          setSobre(false)
          document.body.style.cursor = ''
        }}
      >
        <circleGeometry args={[1.1, 40]} />
        <meshBasicMaterial color={cor} transparent opacity={selecionada ? 0.34 : sobre ? 0.26 : 0.14} toneMapped={false} />
      </mesh>
      {ativa && <pointLight position-y={1.2} color={cor} intensity={3} distance={5} />}
      <Html portal={portal} position-y={1.5} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <span className={`pl-rotulo${selecionada ? ' sel' : ''}${ativa ? ' ativa' : ''}`} style={{ '--c': cor } as React.CSSProperties}>
          <b>{a.nome}</b>
          <i>
            {a.feitos}/{a.total}
            {a.nok > 0 ? ` · ${a.nok} NC` : ''}
          </i>
        </span>
      </Html>
    </group>
  )
}

/** O fiscal: colete amarelo e uma lanterna, andando até a área onde está respondendo. */
function Fiscal({ nome, destino }: { nome: string; destino: [number, number] }) {
  const portal = usePortal()
  const g = useRef<THREE.Group>(null)
  const corpo = useRef<THREE.Group>(null)
  const pos = useRef<THREE.Vector3 | null>(null)
  useFrame(({ clock }, dt) => {
    if (!g.current || !corpo.current) return
    const alvo = new THREE.Vector3(destino[0] + 0.5, 0, destino[1] + 0.35)
    if (!pos.current) pos.current = alvo.clone()
    const falta = alvo.clone().sub(pos.current)
    const d = falta.length()
    const andando = d > 0.05
    if (andando) {
      pos.current.add(falta.normalize().multiplyScalar(Math.min(d, (reduz() ? 40 : 2.4) * dt)))
      g.current.rotation.y = Math.atan2(falta.x, falta.z)
    }
    g.current.position.copy(pos.current)
    // parado, ele olha em volta devagar; andando, o passo balança
    corpo.current.position.y = andando ? Math.abs(Math.sin(clock.elapsedTime * 9)) * 0.07 : Math.sin(clock.elapsedTime * 2) * 0.012
    if (!andando) g.current.rotation.y += Math.sin(clock.elapsedTime * 0.7) * 0.004
  })
  return (
    <group ref={g}>
      <group ref={corpo}>
        <mesh position-y={0.2} castShadow>
          <capsuleGeometry args={[0.1, 0.22, 4, 10]} />
          <meshStandardMaterial color="#23262b" roughness={0.9} />
        </mesh>
        <mesh position-y={0.52} castShadow>
          <capsuleGeometry args={[0.15, 0.2, 4, 12]} />
          <meshStandardMaterial color="#ffd60a" emissive="#ffd60a" emissiveIntensity={0.55} roughness={0.6} />
        </mesh>
        <mesh position-y={0.86} castShadow>
          <sphereGeometry args={[0.12, 16, 16]} />
          <meshStandardMaterial color="#c99a78" roughness={0.8} />
        </mesh>
        <mesh position-y={0.95}>
          <sphereGeometry args={[0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f2f2ee" roughness={0.5} />
        </mesh>
      </group>
      <pointLight position={[0, 0.9, 0.3]} color="#ffe9a8" intensity={4} distance={4.5} decay={2} />
      <Html portal={portal} position-y={1.5} center zIndexRange={[8, 6]} style={{ pointerEvents: 'none' }}>
        <span className="pl-fiscal">{nome}</span>
      </Html>
    </group>
  )
}

function Camera({ foco, girar }: { foco: [number, number] | null; girar: boolean }) {
  const ref = useRef<OrbitControlsImpl>(null)
  useFrame((_, dt) => {
    if (!ref.current) return
    const alvo = foco ? new THREE.Vector3(foco[0], 0.6, foco[1]) : new THREE.Vector3(0, 1.4, 0)
    ref.current.target.lerp(alvo, Math.min(1, dt * 3))
    ref.current.update()
  })
  return (
    <OrbitControls
      ref={ref}
      enablePan={false}
      enableDamping
      minDistance={9}
      maxDistance={38}
      minPolarAngle={0.35}
      maxPolarAngle={1.42}
      autoRotate={girar && !reduz()}
      autoRotateSpeed={0.55}
    />
  )
}

function Cena({ semente, tipo, areas, areaAtual, fiscal, selecionada, aoSelecionar, girar }: PlantaProps) {
  const laje = useRef<THREE.Group>(null)
  const pontos = useMemo(() => posicionar(areas.map((a) => a.nome), tipo), [areas, tipo])
  const portaria = ANCORAS[familia(tipo)][0].p
  const destino = (areaAtual && pontos.get(areaAtual)) || portaria
  useFrame(({ clock }) => {
    if (laje.current && !reduz()) laje.current.position.y = Math.sin(clock.elapsedTime * 0.5) * 0.08
  })
  return (
    <>
      <color attach="background" args={['#131311']} />
      <fog attach="fog" args={['#131311', 34, 70]} />
      <hemisphereLight args={['#93a4c8', '#1a1814', 0.55]} />
      <directionalLight
        position={[-14, 22, 10]}
        intensity={1.5}
        color="#c9d4ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
      />
      <spotLight position={[16, 18, 14]} angle={0.5} penumbra={1} intensity={260} color="#ffc98a" distance={60} />
      <Environment resolution={64}>
        <Lightformer intensity={1.2} color="#8fa3d9" position={[0, 8, -10]} scale={[20, 6, 1]} />
        <Lightformer intensity={2} color="#ffbf73" position={[10, 3, 8]} scale={[6, 6, 1]} />
      </Environment>

      <group ref={laje} onPointerMissed={() => aoSelecionar(null)}>
        {/* a laje flutuando: terreno, calçada e rua */}
        <Caixa p={[0, -0.9, 1.8]} t={[25.4, 1.8, 23.2]} cor="#5d584f" rug={1} />
        <Caixa p={[0, -2.2, 1.8]} t={[22, 0.9, 20]} cor="#3d362e" rug={1} />
        <mesh position={[0, 0.011, 0]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[23.4, 17.2]} />
          <meshStandardMaterial color={tipo === 'Indústria' || tipo === 'Supermercado' || tipo === 'Lanchonete e restaurante' ? '#55534d' : '#4f6146'} roughness={1} />
        </mesh>
        <mesh position={[0, 0.012, 9.25]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[25.4, 1.2]} />
          <meshStandardMaterial color="#8d8a82" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.012, 11.6]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[25.4, 3.6]} />
          <meshStandardMaterial color="#26262a" roughness={0.6} metalness={0.15} />
        </mesh>
        {[-10, -6, -2, 2, 6, 10].map((x) => (
          <Caixa key={x} p={[x, 0.016, 10.95]} t={[1.6, 0.004, 0.09]} cor="#e9e4d2" />
        ))}
        <Muro />
        {[[-9, 9.3], [-1, 9.3], [10.6, 9.3]].map(([x, z]) => (
          <Poste key={x} p={[x, z]} />
        ))}

        <Terreno tipo={tipo} semente={semente} />
        <Transito />

        {areas.map((a) => (
          <Area
            key={a.nome}
            a={a}
            p={pontos.get(a.nome) ?? [0, 0]}
            ativa={!!fiscal && a.nome === areaAtual}
            selecionada={a.nome === selecionada}
            aoSelecionar={() => aoSelecionar(a.nome === selecionada ? null : a.nome)}
          />
        ))}
        {fiscal && <Fiscal nome={fiscal} destino={destino} />}
        <Sparkles count={60} scale={[24, 7, 20]} position={[0, 4, 0]} size={2.2} speed={0.25} opacity={0.5} color="#ffd98a" />
      </group>

      <Camera foco={selecionada ? (pontos.get(selecionada) ?? null) : null} girar={girar && !selecionada} />
    </>
  )
}

export default function Planta(props: PlantaProps) {
  const caixa = useRef<HTMLDivElement>(null)
  return (
    <div ref={caixa} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <Canvas shadows dpr={[1, 1.8]} camera={{ position: [23, 17, 29], fov: 36 }} gl={{ antialias: true }}>
        <Rotulos.Provider value={caixa}>
          <Cena key={props.semente + props.tipo} {...props} />
        </Rotulos.Provider>
      </Canvas>
    </div>
  )
}
