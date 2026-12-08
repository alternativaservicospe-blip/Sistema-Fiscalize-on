import { Camera, Eraser, LocateFixed, PenLine, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { evidenciasApi, type Evidencia } from '../data/base'
import type { ItemChecklist, RespostaCampo } from '../data/types'

/** Evidências da vistoria (fotos, PDF, vídeo), por item ou gerais. */
export type PropsAnexos = { lista: Evidencia[]; vistoriaId: string; itemId: string | null; aoMudar: (fn: (l: Evidencia[]) => Evidencia[]) => void }

// ───────── evidências de um item (ou gerais) ─────────

export function Anexos({ lista, vistoriaId, itemId, aoMudar }: PropsAnexos) {
  const entrada = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const escolher = async (arquivos: FileList | null) => {
    if (!arquivos?.length) return
    setEnviando(true)
    setErro(null)
    try {
      for (const f of [...arquivos]) {
        const e = await evidenciasApi.enviar(vistoriaId, f, { itemId: itemId ?? undefined })
        aoMudar((l) => [...l, e])
      }
    } catch (x) {
      setErro(x instanceof Error ? x.message : String(x))
    } finally {
      setEnviando(false)
      if (entrada.current) entrada.current.value = ''
    }
  }
  const retirar = async (e: Evidencia) => {
    if (!window.confirm('Retirar esta evidência da vistoria? Ela continua guardada no histórico.')) return
    try {
      await evidenciasApi.retirar(e.id, 'Retirada pelo fiscal durante a vistoria')
      aoMudar((l) => l.filter((x) => x.id !== e.id))
    } catch (x) {
      setErro(x instanceof Error ? x.message : String(x))
    }
  }

  return (
    <div className="fx-anexos">
      {lista.map((e) => (
        <figure key={e.id} className="fx-anexo">
          {e.tipo.startsWith('image/') ? <img src={e.url} alt={e.legenda ?? 'Evidência'} /> : <span className="fx-anexo-tipo">{e.tipo === 'application/pdf' ? 'PDF' : 'Vídeo'}</span>}
          <button type="button" className="fx-anexo-tirar" onClick={() => retirar(e)} aria-label="Retirar evidência">
            <X size={14} aria-hidden="true" />
          </button>
        </figure>
      ))}
      <button type="button" className="fx-anexo-add" onClick={() => entrada.current?.click()} disabled={enviando}>
        <Camera size={18} aria-hidden="true" />
        {enviando ? 'Enviando…' : 'Foto'}
      </button>
      <input ref={entrada} type="file" accept="image/*,video/mp4,application/pdf" capture="environment" multiple hidden onChange={(e) => escolher(e.target.files)} />
      {erro && <p className="fx-nota aviso">{erro}</p>}
    </div>
  )
}

// ───────── assinatura: desenhada no celular, guardada como evidência (PNG) ─────────

export function Assinatura({ lista, vistoriaId, itemId, aoMudar }: PropsAnexos) {
  const tela = useRef<HTMLCanvasElement>(null)
  const desenhando = useRef(false)
  const [rabiscou, setRabiscou] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const salva = lista[0]

  useEffect(() => {
    const c = tela.current
    if (!c) return
    const r = c.getBoundingClientRect()
    c.width = r.width * devicePixelRatio
    c.height = r.height * devicePixelRatio
    const g = c.getContext('2d')!
    g.scale(devicePixelRatio, devicePixelRatio)
    g.lineWidth = 2.4
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = '#111'
  }, [salva])

  const ponto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const limpar = () => {
    const c = tela.current
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    setRabiscou(false)
  }
  const salvar = () =>
    tela.current?.toBlob(async (b) => {
      if (!b) return
      setEnviando(true)
      setErro(null)
      try {
        const e = await evidenciasApi.enviar(vistoriaId, new File([b], 'assinatura.png', { type: 'image/png' }), { itemId: itemId ?? undefined, legenda: 'Assinatura' })
        aoMudar((l) => [...l, e])
      } catch (x) {
        setErro(x instanceof Error ? x.message : String(x))
      } finally {
        setEnviando(false)
      }
    }, 'image/png')
  const refazer = async () => {
    await evidenciasApi.retirar(salva.id, 'Assinatura refeita').catch(() => {})
    aoMudar((l) => l.filter((x) => x.id !== salva.id))
    setRabiscou(false)
  }

  if (salva)
    return (
      <div className="fx-assinatura feita">
        <img src={salva.url} alt="Assinatura registrada" />
        <button type="button" className="fx-btn sm" onClick={refazer}>
          Refazer
        </button>
      </div>
    )
  return (
    <div className="fx-assinatura">
      <canvas
        ref={tela}
        aria-label="Área para assinar com o dedo"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          desenhando.current = true
          const [x, y] = ponto(e)
          const g = e.currentTarget.getContext('2d')!
          g.beginPath()
          g.moveTo(x, y)
        }}
        onPointerMove={(e) => {
          if (!desenhando.current) return
          const [x, y] = ponto(e)
          const g = e.currentTarget.getContext('2d')!
          g.lineTo(x, y)
          g.stroke()
          setRabiscou(true)
        }}
        onPointerUp={() => (desenhando.current = false)}
      />
      <div className="fx-assinatura-acoes">
        <button type="button" className="fx-btn sm" onClick={limpar} disabled={!rabiscou}>
          <Eraser size={15} aria-hidden="true" /> Limpar
        </button>
        <button type="button" className="fx-btn sm marca" onClick={salvar} disabled={!rabiscou || enviando}>
          <PenLine size={15} aria-hidden="true" /> {enviando ? 'Salvando…' : 'Salvar assinatura'}
        </button>
      </div>
      {erro && <p className="fx-nota aviso">{erro}</p>}
    </div>
  )
}

// ───────── um campo de formulário, conforme o tipo escolhido no construtor ─────────

const texto = (v: RespostaCampo['valor']) => (Array.isArray(v) ? '' : (v ?? ''))
const lista = (v: RespostaCampo['valor']) => (Array.isArray(v) ? v : [])

export function CampoFormulario({ item, r, mudar, anexos }: { item: ItemChecklist; r: RespostaCampo; mudar: (r: Partial<RespostaCampo>) => void; anexos: PropsAnexos }) {
  const v = r.valor
  const setV = (valor: RespostaCampo['valor']) => mudar({ valor })
  const [gps, setGps] = useState<string | null>(null)
  const rotulo = item.texto

  switch (item.campo) {
    case 'texto_longo':
      return <textarea className="fx-input" rows={3} value={texto(v)} onChange={(e) => setV(e.target.value)} aria-label={rotulo} />
    case 'numero':
      return <input className="fx-input" type="number" inputMode="decimal" value={texto(v)} onChange={(e) => setV(e.target.value)} aria-label={rotulo} />
    case 'monetario':
      return (
        <span className="fx-moeda">
          R$
          <input className="fx-input" type="number" inputMode="decimal" step="0.01" min="0" value={texto(v)} onChange={(e) => setV(e.target.value)} aria-label={rotulo} />
        </span>
      )
    case 'data':
      return <input className="fx-input" type="date" value={texto(v)} onChange={(e) => setV(e.target.value)} aria-label={rotulo} />
    case 'hora':
      return <input className="fx-input" type="time" value={texto(v)} onChange={(e) => setV(e.target.value)} aria-label={rotulo} />
    case 'sim_nao':
      return (
        <div className="fx-escolha duas" role="group" aria-label={rotulo}>
          {['Sim', 'Não'].map((o) => (
            <button key={o} type="button" className={o === 'Sim' ? 'C' : 'NC'} aria-pressed={v === o} onClick={() => setV(v === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      )
    case 'selecao_unica':
      return (
        <div className="fx-opcoes" role="radiogroup" aria-label={rotulo}>
          {(item.opcoes ?? []).map((o) => (
            <button key={o} type="button" role="radio" aria-checked={v === o} onClick={() => setV(v === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      )
    case 'selecao_multipla':
    case 'checklist':
      return (
        <div className={item.campo === 'checklist' ? 'fx-marcar' : 'fx-opcoes'} role="group" aria-label={rotulo}>
          {(item.opcoes ?? []).map((o) => {
            const on = lista(v).includes(o)
            return (
              <button key={o} type="button" aria-pressed={on} onClick={() => setV(on ? lista(v).filter((x) => x !== o) : [...lista(v), o])}>
                {item.campo === 'checklist' && <span className="fx-caixa" aria-hidden="true" />}
                {o}
              </button>
            )
          })}
        </div>
      )
    case 'lista':
      return (
        <select className="fx-input" value={texto(v)} onChange={(e) => setV(e.target.value || null)} aria-label={rotulo}>
          <option value="">Escolha</option>
          {(item.opcoes ?? []).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      )
    case 'endereco': {
      const [rua = '', cidade = '', cep = ''] = texto(v).split(' — ')
      const junta = (a: string, b: string, c: string) => setV([a, b, c].some((x) => x.trim()) ? [a, b, c].join(' — ') : null)
      return (
        <div className="fx-endereco">
          <input className="fx-input" value={rua} onChange={(e) => junta(e.target.value, cidade, cep)} placeholder="Rua e número" aria-label={`${rotulo}: rua e número`} />
          <input className="fx-input" value={cidade} onChange={(e) => junta(rua, e.target.value, cep)} placeholder="Cidade / UF" aria-label={`${rotulo}: cidade`} />
          <input className="fx-input" value={cep} onChange={(e) => junta(rua, cidade, e.target.value)} placeholder="CEP" inputMode="numeric" aria-label={`${rotulo}: CEP`} />
        </div>
      )
    }
    case 'localizacao':
      return (
        <div className="fx-gps">
          {texto(v) && <span className="mono">{texto(v)}</span>}
          <button
            type="button"
            className="fx-btn sm"
            onClick={() => {
              if (!navigator.geolocation) return setGps('Este aparelho não informa a localização.')
              setGps('Buscando…')
              navigator.geolocation.getCurrentPosition(
                (p) => {
                  setGps(null)
                  setV(`${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)} (±${Math.round(p.coords.accuracy)} m)`)
                },
                () => setGps('Sem permissão ou sem sinal de GPS.'),
                { enableHighAccuracy: true, timeout: 15000 },
              )
            }}
          >
            <LocateFixed size={15} aria-hidden="true" /> {texto(v) ? 'Registrar de novo' : 'Registrar localização'}
          </button>
          <small>Só é coletada quando você toca no botão. É evidência complementar, não prova absoluta.</small>
          {gps && <small>{gps}</small>}
        </div>
      )
    case 'assinatura':
      return <Assinatura {...anexos} />
    case 'foto':
    case 'arquivo':
      return <Anexos {...anexos} />
    default:
      return <input className="fx-input" value={texto(v)} onChange={(e) => setV(e.target.value)} aria-label={rotulo} />
  }
}

