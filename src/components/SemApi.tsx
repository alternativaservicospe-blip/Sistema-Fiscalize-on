import { RefreshCw } from 'lucide-react'
import { API_LOCAL, MOTIVO_DEMO } from '../data/base'

/**
 * Aviso das telas que só funcionam com a API (cadastro, ordens, auditoria): diz o motivo real
 * de o app estar na demonstração e, no computador (npm run dev), deixa tentar de novo. O app também tenta sozinho a cada
 * poucos segundos e recarrega quando a API volta (vigiarApi).
 */
export function SemApi({ titulo }: { titulo: string }) {
  return (
    <div className="sheet empty sem-api" role="status">
      <strong>{titulo}</strong>
      {MOTIVO_DEMO ?? 'Esta tela precisa da API local ligada.'}
      {API_LOCAL && (
        <span className="sem-api-acao">
          <span className="sem-api-tentando">Tentando conectar de novo sozinho…</span>
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            <RefreshCw size={16} aria-hidden="true" /> Tentar agora
          </button>
        </span>
      )}
    </div>
  )
}
