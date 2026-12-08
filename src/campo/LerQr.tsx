import { Camera, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Local } from '../data/types'
import { capaDoLocal } from './comum'

interface Detector {
  detect: (origem: HTMLVideoElement) => Promise<{ rawValue: string }[]>
}
const criarDetector = (): Detector | null => {
  const D = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
  try {
    return D ? new D({ formats: ['qr_code'] }) : null
  } catch {
    return null
  }
}

/** Leitura do QR Code do local pela câmera; quando o aparelho não permite, o fiscal escolhe o local na lista. */
export function LerQr({ locais, fechar }: { locais: Local[]; fechar: () => void }) {
  const ir = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<'abrindo' | 'lendo' | 'indisponivel'>('abrindo')
  const [busca, setBusca] = useState('')

  useEffect(() => {
    const detector = criarDetector()
    if (!detector || !navigator.mediaDevices?.getUserMedia) {
      setCamera('indisponivel')
      return
    }
    let fluxo: MediaStream | null = null
    let relogio = 0
    let vivo = true
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (s) => {
        if (!vivo) return s.getTracks().forEach((t) => t.stop())
        fluxo = s
        if (!video.current) return
        video.current.srcObject = s
        await video.current.play().catch(() => {})
        setCamera('lendo')
        relogio = window.setInterval(async () => {
          if (!video.current) return
          const achados = await detector.detect(video.current).catch(() => [])
          const id = achados.map((a) => /\/q\/([^/?#]+)/.exec(a.rawValue)?.[1]).find(Boolean)
          if (id) ir(`/q/${id}`)
        }, 350)
      })
      .catch(() => vivo && setCamera('indisponivel'))
    return () => {
      vivo = false
      window.clearInterval(relogio)
      fluxo?.getTracks().forEach((t) => t.stop())
    }
  }, [ir])

  const achados = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase('pt-BR')
    return (q ? locais.filter((l) => `${l.nome} ${l.bairro} ${l.endereco}`.toLocaleLowerCase('pt-BR').includes(q)) : locais).slice(0, 30)
  }, [busca, locais])

  return (
    <div className="fx-folha" role="dialog" aria-modal="true" aria-label="Ler QR Code do local">
      <div className="fx-folha-topo">
        <h2>Ler QR Code do local</h2>
        <button type="button" className="fx-icone" onClick={fechar} aria-label="Fechar">
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      {camera === 'indisponivel' ? (
        <div className="fx-aviso">
          <Camera size={18} aria-hidden="true" />
          <p>
            Este navegador não abre a câmera aqui dentro. Aponte a <strong>câmera do celular</strong> para a etiqueta do local e toque no link que aparecer, ou
            escolha o local na lista abaixo.
          </p>
        </div>
      ) : (
        <div className="fx-visor">
          <video ref={video} muted playsInline />
          <span className="fx-mira" aria-hidden="true" />
          <p role="status">{camera === 'abrindo' ? 'Abrindo a câmera…' : 'Aponte para a etiqueta na entrada do local'}</p>
        </div>
      )}

      <label className="fx-busca">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">Buscar local</span>
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ou busque o local pelo nome" />
      </label>
      <ul className="fx-lista fx-rolagem">
        {achados.map((l) => (
          <li key={l.id}>
            <button type="button" className="fx-linha" onClick={() => ir(`/q/${encodeURIComponent(l.id)}`)}>
              <img src={capaDoLocal(l)} alt="" loading="lazy" />
              <span>
                <strong>{l.nome}</strong>
                <small>{[l.endereco, l.bairro].filter(Boolean).join(' · ') || 'Sem endereço cadastrado'}</small>
              </span>
            </button>
          </li>
        ))}
        {achados.length === 0 && <li className="fx-vazio">Nenhum local com esse nome.</li>}
      </ul>
    </div>
  )
}
