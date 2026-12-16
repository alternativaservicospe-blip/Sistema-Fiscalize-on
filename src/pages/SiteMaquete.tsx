import { Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import Planta, { type AreaPlanta } from '../three/Planta'

// A maquete de verdade, a mesma da tela Ao vivo, com um percurso simulado para a Home.

const LOCAIS = [
  { nome: 'Lanchonete', tipo: 'Lanchonete e restaurante', img: 'lanchonete' },
  { nome: 'Indústria', tipo: 'Indústria', img: 'industria' },
  { nome: 'Supermercado', tipo: 'Supermercado', img: 'mercado' },
  { nome: 'Hotel', tipo: 'Hotel e resort', img: 'resort' },
  { nome: 'Escola', tipo: 'Escola', img: 'escola' },
  { nome: 'Clínica', tipo: 'Clínica', img: 'clinica' },
]

// nok: itens não conformes que a simulação encontra na área
const CHECKLIST = [
  { nome: 'Segurança contra incêndio', total: 3, nok: 0 },
  { nome: 'Instalações elétricas', total: 2, nok: 1 },
  { nome: 'Conservação', total: 2, nok: 0 },
  { nome: 'Documentação', total: 2, nok: 0 },
]
const TOTAL = CHECKLIST.reduce((s, a) => s + a.total, 0)

const temWebGL = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
})()

export default function SiteMaquete() {
  const [k, setK] = useState(0)
  const [passo, setPasso] = useState(0)
  const [andando, setAndando] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const local = LOCAIS[k]

  // uma área a cada 3,6 s; no fim, a volta recomeça
  useEffect(() => {
    if (!andando) return
    const t = window.setTimeout(() => setPasso((p) => (p >= CHECKLIST.length ? 0 : p + 1)), 3600)
    return () => window.clearTimeout(t)
  }, [andando, passo, k])

  const areas: AreaPlanta[] = useMemo(() => CHECKLIST.map((a, i) => ({ nome: a.nome, total: a.total, feitos: i < passo ? a.total : 0, nok: i < passo ? a.nok : 0 })), [passo])
  const feitos = areas.reduce((s, a) => s + a.feitos, 0)
  const atual = CHECKLIST[Math.min(passo, CHECKLIST.length - 1)].nome

  return (
    <div className="st-maq">
      <div className="st-maq-palco">
        {temWebGL ? (
          <Planta semente={`home-${local.img}`} tipo={local.tipo} areas={areas} areaAtual={atual} fiscal="Fiscal" selecionada={selecionada} aoSelecionar={setSelecionada} girar={andando} />
        ) : (
          <img src={`/img/seg-${local.img}.jpg`} alt={`Maquete: ${local.nome}`} />
        )}
      </div>
      <div className="st-maq-topo">
        <h2 id="st-janela-titulo">{local.nome}</h2>
        <p>
          Simulação do percurso{' '}
          <b className="mono">
            {feitos}/{TOTAL}
          </b>
        </p>
      </div>
      <div className="st-maq-pe">
        <div role="group" aria-label="Tipo de local" className="st-maq-tipos">
          {LOCAIS.map((l, i) => (
            <button
              key={l.img}
              type="button"
              aria-pressed={i === k}
              onClick={() => {
                setK(i)
                setPasso(0)
                setSelecionada(null)
              }}
            >
              {l.nome}
            </button>
          ))}
        </div>
        <button type="button" className="st-btn" onClick={() => setAndando(!andando)}>
          {andando ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          {andando ? 'Pausar' : 'Continuar'}
        </button>
      </div>
    </div>
  )
}
