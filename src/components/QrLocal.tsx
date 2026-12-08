import { Download, Printer, TriangleAlert, X } from 'lucide-react'
import QRCode from 'qrcode'
import { forwardRef, useEffect, useState } from 'react'
import { checklistDoLocal, urlDoQr } from '../data/base'
import type { Local } from '../data/types'

/**
 * QR Code de um estabelecimento. Colado no local, leva o fiscal direto
 * ao checklist daquele lugar (rota /q/:localId).
 */
export const QrLocal = forwardRef<HTMLDialogElement, { local: Local | null }>(function QrLocal({ local }, ref) {
  const [svg, setSvg] = useState('')
  const [png, setPng] = useState('')
  const destino = local ? urlDoQr(local.id) : null
  const itens = local ? checklistDoLocal(local.id).length : 0

  useEffect(() => {
    if (!destino) return
    let vivo = true
    const opcoes = { errorCorrectionLevel: 'M' as const, margin: 1 }
    QRCode.toString(destino.url, { ...opcoes, type: 'svg', color: { dark: '#1c1d1b', light: '#ffffff' } }).then((s) => vivo && setSvg(s))
    QRCode.toDataURL(destino.url, { ...opcoes, width: 1024 }).then((s) => vivo && setPng(s))
    return () => {
      vivo = false
    }
  }, [destino?.url])

  const fechar = () => (ref as React.RefObject<HTMLDialogElement | null>).current?.close()

  const imprimir = () => {
    if (!local || !svg) return
    const w = window.open('', '_blank', 'width=600,height=800')
    if (!w) return
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>QR Code · ${esc(local.nome)}</title>
<style>
  @page { margin: 14mm; }
  body { font-family: system-ui, sans-serif; color: #1c1d1b; display: grid; place-items: center; min-height: 90vh; margin: 0; }
  .cartao { width: 120mm; border: 2px solid #1c1d1b; border-radius: 6mm; padding: 9mm; text-align: center; }
  .faixa { background: #ffd60a; margin: -9mm -9mm 7mm; padding: 4mm; border-radius: 4mm 4mm 0 0; font-weight: 800; letter-spacing: .04em; }
  h1 { font-size: 20pt; margin: 0 0 2mm; }
  p { margin: 0 0 6mm; font-size: 11pt; color: #444; }
  svg { width: 80mm; height: 80mm; }
  small { display: block; margin-top: 5mm; font-size: 9pt; color: #666; word-break: break-all; }
</style></head><body><div class="cartao">
  <div class="faixa">FISCALIZE ON · CHECKLIST</div>
  <h1>${esc(local.nome)}</h1>
  <p>${esc([local.endereco, local.bairro].filter(Boolean).join(' · '))}</p>
  ${svg}
  <small>Aponte a câmera do celular para abrir o checklist deste local.<br>${esc(destino!.url)}</small>
</div><script>window.onload = () => { window.print() }</script></body></html>`)
    w.document.close()
  }

  return (
    <dialog ref={ref} className="modal qr-modal" aria-labelledby="qr-titulo">
      {local && destino && (
        <>
          <div className="modal-head">
            <h2 id="qr-titulo">QR Code do local</h2>
            <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar">
              <X size={16} />
            </button>
          </div>
          <div className="modal-body qr-body">
            <div className="qr-cartao">
              <strong>{local.nome}</strong>
              <span>{[local.endereco, local.bairro].filter(Boolean).join(' · ')}</span>
              {svg ? <div className="qr-img" role="img" aria-label={`QR Code que abre o checklist de ${local.nome}`} dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="qr-img" />}
              <span className="note">
                Abre o checklist deste local · {itens} {itens === 1 ? 'item' : 'itens'}
              </span>
            </div>
            <code className="qr-url">{destino.url}</code>
            {!destino.acessivelNoCelular && (
              <p className="note bad qr-aviso">
                <TriangleAlert size={14} aria-hidden="true" />
                Este endereço só abre neste computador. Para o celular conseguir abrir, rode <code>npm run dev:rede</code> no lugar de <code>npm run dev</code> e gere o QR Code de novo.
              </p>
            )}
          </div>
          <div className="modal-foot">
            {png && (
              <a className="btn" href={png} download={`qrcode-${local.nome.replace(/[^\w-]+/g, '-').toLowerCase()}.png`}>
                <Download size={15} aria-hidden="true" />
                Baixar imagem
              </a>
            )}
            <button type="button" className="btn primary" onClick={imprimir} disabled={!svg}>
              <Printer size={15} aria-hidden="true" />
              Imprimir
            </button>
          </div>
        </>
      )}
    </dialog>
  )
})
