import { Line, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { fiscais, primeiroNome } from '../data/base'
import type { MapaProps } from '../components/Mapa'
import { ALTURA, centro, cidade, CORES, corDoEstado, LARGURA, locaisNoMapa, pontoNaRota, RIO, rota } from './city'

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const suave = (t: number) => t * t * (3 - 2 * t)

type Ancorar = (chave: string, obj: THREE.Object3D | null) => void

function Caixas({ itens, cor }: { itens: { x: number; z: number; w: number; d: number; h: number }[]; cor: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    itens.forEach((p, i) => {
      m.compose(new THREE.Vector3(p.x, p.h / 2, p.z), new THREE.Quaternion(), new THREE.Vector3(p.w, p.h, p.d))
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [itens])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, itens.length]} castShadow receiveShadow>
      <boxGeometry />
      <meshStandardMaterial color={cor} roughness={1} />
    </instancedMesh>
  )
}

function Arvores() {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    cidade.arvores.forEach((a, i) => {
      m.compose(new THREE.Vector3(a.x, a.s * 1.3, a.z), new THREE.Quaternion(), new THREE.Vector3(a.s, a.s * 1.25, a.s))
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cidade.arvores.length]} castShadow>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color={CORES.arvore} roughness={1} flatShading />
    </instancedMesh>
  )
}

function Chao() {
  const quadras = useMemo(() => cidade.quadras.map((q) => ({ x: q.x, z: q.z, w: 1.5, d: 1.5, h: 0.03 })), [])
  const rio = useMemo(() => {
    const dx = RIO.x2 - RIO.x1
    const dz = RIO.z2 - RIO.z1
    return { comp: Math.hypot(dx, dz), ang: Math.atan2(dx, dz), x: (RIO.x1 + RIO.x2) / 2, z: (RIO.z1 + RIO.z2) / 2 }
  }, [])
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[LARGURA + 140, ALTURA + 140]} />
        <meshStandardMaterial color={CORES.chao} roughness={1} />
      </mesh>
      <Caixas itens={quadras} cor={CORES.quadra} />
      <mesh position={[rio.x, 0.012, rio.z]} rotation={[-Math.PI / 2, 0, -rio.ang]}>
        <planeGeometry args={[RIO.meia * 2, rio.comp]} />
        <meshStandardMaterial color={CORES.rio} roughness={0.55} />
      </mesh>
    </>
  )
}

function Local({
  id,
  estado,
  selecionado,
  t,
  ancorar,
  aoSelecionar,
}: {
  id: string
  estado: MapaProps['estados'][string]
  selecionado: boolean
  t: RefObject<number>
  ancorar: Ancorar
  aoSelecionar: (id: string) => void
}) {
  const local = locaisNoMapa.find((l) => l.id === id)!
  const sede = cidade.sedes[id]
  const [x, z] = centro(local.celula)
  const corpo = useRef<THREE.Group>(null)
  const anel = useRef<THREE.Mesh>(null)
  const topo = useRef<THREE.Group>(null)
  const cor = corDoEstado(estado)
  const ativo = estado === 'andamento' || estado === 'fora'

  useEffect(() => {
    ancorar(id, topo.current)
    return () => ancorar(id, null)
  }, [id, ancorar])

  useFrame(({ clock }) => {
    const k = lerp(0.03, 1, suave(t.current))
    if (corpo.current) corpo.current.scale.y = k
    if (topo.current) topo.current.position.y = lerp(0.05, sede.h + 0.75, suave(t.current))
    if (anel.current && ativo && !reduz()) {
      const p = (clock.elapsedTime * 0.55) % 1
      anel.current.scale.setScalar(1 + p * 0.5)
      ;(anel.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - p)
    }
  })

  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation()
        aoSelecionar(id)
      }}
      onPointerOver={() => (document.body.style.cursor = 'var(--cursor-mao)')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <group ref={corpo}>
        <mesh position={[0, sede.h / 2 + 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[sede.w, sede.h, sede.d]} />
          <meshStandardMaterial color={CORES.tag} roughness={0.9} />
        </mesh>
        <mesh position={[0, (sede.h + 0.75) / 2, 0]}>
          <cylinderGeometry args={[0.035, 0.035, sede.h + 0.75, 8]} />
          <meshBasicMaterial color={CORES.tinta} />
        </mesh>
      </group>

      {/* raio de check-in no chão */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}>
        <ringGeometry args={[0.86, selecionado ? 1.06 : 0.98, 48]} />
        <meshBasicMaterial color={cor} />
      </mesh>
      {estado === 'andamento' && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.045}>
          <circleGeometry args={[0.86, 48]} />
          <meshBasicMaterial color={CORES.tag} transparent opacity={0.5} />
        </mesh>
      )}
      {ativo && (
        <mesh ref={anel} rotation-x={-Math.PI / 2} position-y={0.055}>
          <ringGeometry args={[0.98, 1.06, 48]} />
          <meshBasicMaterial color={cor} transparent opacity={0.5} />
        </mesh>
      )}

      <group ref={topo}>
        <mesh>
          <sphereGeometry args={[0.1, 16, 12]} />
          <meshBasicMaterial color={cor} />
        </mesh>
      </group>
    </group>
  )
}

function Fiscal({ id, t, ancorar }: { id: string; t: RefObject<number>; ancorar: Ancorar }) {
  const f = fiscais.find((x) => x.id === id)!
  const pts = useMemo(() => rota(f.de, f.para), [f])
  const grupo = useRef<THREE.Group>(null)
  const fim = useMemo<[number, number]>(() => {
    if (f.status === 'vistoria') {
      const [x, z] = centro(f.para)
      return [x + 0.55, z + 0.5]
    }
    if (f.status === 'pausa') return pts[0]
    return pontoNaRota(pts, 0.6)
  }, [f, pts])

  useEffect(() => {
    ancorar(id, grupo.current)
    return () => ancorar(id, null)
  }, [id, ancorar])

  useFrame(({ clock }) => {
    if (!grupo.current) return
    let [x, z] = fim
    if (f.status === 'deslocamento' && !reduz()) {
      ;[x, z] = pontoNaRota(pts, 0.12 + ((clock.elapsedTime / 70) % 0.8))
    }
    grupo.current.position.set(x, lerp(0.06, 0.16, t.current), z)
  })

  const trilha = useMemo(
    () => (f.status === 'pausa' ? null : pts.map(([x, z]) => new THREE.Vector3(x, 0.06, z))),
    [f, pts],
  )

  return (
    <>
      {trilha && trilha.length > 1 && (
        <Line points={trilha} color={CORES.tinta} lineWidth={2} dashed dashSize={0.16} gapSize={0.14} />
      )}
      <group ref={grupo}>
        <mesh>
          <sphereGeometry args={[0.2, 20, 14]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.15, 20, 14]} />
          <meshBasicMaterial color={CORES.tinta} depthTest={false} />
        </mesh>
      </group>
    </>
  )
}

function Cena({ visao3d, estados, selecionado, aoSelecionar, camada }: MapaProps & { camada: RefObject<HTMLDivElement | null> }) {
  const controles = useRef<OrbitControlsImpl>(null)
  const t = useRef(visao3d ? 1 : 0)
  const predios = useRef<THREE.Group>(null)
  const az3 = useRef(Math.PI / 4)
  const pol3 = useRef(0.96)
  const zoomAlvo = useRef<number | null>(null)
  const ancoras = useRef(new Map<string, THREE.Object3D>())
  const v = useMemo(() => new THREE.Vector3(), [])
  const { camera, size } = useThree()

  const ancorar = useCallback<Ancorar>((chave, obj) => {
    if (obj) ancoras.current.set(chave, obj)
    else ancoras.current.delete(chave)
  }, [])

  useEffect(() => {
    zoomAlvo.current = visao3d
      ? // a cidade sangra um pouco pelas pontas do losango; todos os locais ficam no quadro
        Math.min(size.width / 27, size.height / 16.6)
      : Math.min(size.width / (LARGURA + 1.6), size.height / (ALTURA + 1.6))
  }, [visao3d, size.width, size.height])

  // prioridade 1: roda depois dos filhos e assume a renderização,
  // para os rótulos em HTML saírem no mesmo quadro que a cena
  useFrame(({ gl, scene }, dt) => {
    const c = controles.current
    if (!c) return
    const destino = visao3d ? 1 : 0
    const k = reduz() ? 1 : 1 - Math.exp(-dt * 5.5)
    const animando = Math.abs(destino - t.current) > 0.002
    t.current = animando ? t.current + (destino - t.current) * k : destino

    if (animando || !visao3d) {
      const e = suave(t.current)
      c.minPolarAngle = c.maxPolarAngle = lerp(0.001, pol3.current, e)
      c.minAzimuthAngle = c.maxAzimuthAngle = lerp(0, az3.current, e)
    } else {
      c.minPolarAngle = 0.45
      c.maxPolarAngle = 1.22
      c.minAzimuthAngle = -Infinity
      c.maxAzimuthAngle = Infinity
      az3.current = c.getAzimuthalAngle()
      pol3.current = c.getPolarAngle()
    }
    c.enableRotate = visao3d && !animando
    // no plano, arrastar move o mapa; na maquete, gira
    c.mouseButtons.LEFT = visao3d ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN
    c.touches.ONE = visao3d ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN

    if (predios.current) predios.current.scale.y = lerp(0.03, 1, suave(t.current))
    if (zoomAlvo.current != null) {
      camera.zoom += (zoomAlvo.current - camera.zoom) * k
      if (Math.abs(zoomAlvo.current - camera.zoom) < 0.02) zoomAlvo.current = null
      camera.updateProjectionMatrix()
    }
    c.update()
    gl.render(scene, camera)

    const div = camada.current
    if (!div) return
    for (const el of div.children as HTMLCollectionOf<HTMLElement>) {
      const obj = ancoras.current.get(el.dataset.k ?? '')
      if (!obj) continue
      obj.getWorldPosition(v)
      v.y += Number(el.dataset.dy ?? 0.3)
      v.project(camera)
      let x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      if (!el.dataset.lado) {
        // etiqueta de local nunca sai cortada pela borda do quadro
        const meia = el.offsetWidth / 2 + 6
        x = Math.min(Math.max(x, meia), size.width - meia)
      }
      // nome do fiscal vai ao lado do ponto, para não cobrir a etiqueta do local
      const encaixe = el.dataset.lado ? 'translate(11px, -50%)' : 'translate(-50%, -100%)'
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) ${encaixe}`
      el.style.opacity = '1'
    }
  }, 1)

  return (
    <>
      <hemisphereLight args={['#ffffff', '#b9c1cc', 1.2]} />
      <directionalLight
        position={[9, 16, 5]}
        intensity={2.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-17}
        shadow-camera-right={17}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={50}
      />
      <Chao />
      <group ref={predios}>
        <Caixas itens={cidade.predios} cor={CORES.predio} />
        <Arvores />
      </group>
      {locaisNoMapa.map((l) => (
        <Local
          key={l.id}
          id={l.id}
          estado={estados[l.id] ?? 'sem'}
          selecionado={selecionado === l.id}
          t={t}
          ancorar={ancorar}
          aoSelecionar={aoSelecionar}
        />
      ))}
      {fiscais
        .filter((f) => f.status !== 'offline')
        .map((f) => (
          <Fiscal key={f.id} id={f.id} t={t} ancorar={ancorar} />
        ))}
      <OrbitControls ref={controles} makeDefault enableDamping={false} minZoom={10} maxZoom={110} zoomSpeed={0.9} panSpeed={0.9} />
    </>
  )
}

export default function Maquette(props: MapaProps) {
  const camada = useRef<HTMLDivElement>(null)
  const { estados, selecionado, aoSelecionar } = props
  return (
    <>
      <Canvas
        flat
        shadows
        orthographic
        dpr={[1, 2]}
        camera={{ position: [14, 13.6, 14], zoom: 21, near: 0.1, far: 120 }}
        onPointerMissed={() => aoSelecionar(null)}
        aria-label="Maquete 3D da cidade com os locais de vistoria e os fiscais em campo"
        role="img"
      >
        <color attach="background" args={[CORES.chao]} />
        <Cena {...props} camada={camada} />
      </Canvas>
      <div ref={camada} className="map-labels">
        {fiscais
          .filter((f) => f.status !== 'offline')
          .map((f) => (
            <span key={f.id} data-k={f.id} data-dy="0" data-lado="1" className="map-name">
              {primeiroNome(f.nome)}
            </span>
          ))}
        {locaisNoMapa.map((l) => {
          const e = estados[l.id] ?? 'sem'
          const mostra = selecionado === l.id || e === 'andamento' || e === 'atrasada' || e === 'fora'
          return mostra ? (
            <button
              key={l.id}
              type="button"
              data-k={l.id}
              data-dy="0.12"
              className={`map-tag ${e}${selecionado === l.id ? ' sel' : ''}`}
              onClick={() => aoSelecionar(l.id)}
            >
              {l.nome}
            </button>
          ) : null
        })}
      </div>
    </>
  )
}
