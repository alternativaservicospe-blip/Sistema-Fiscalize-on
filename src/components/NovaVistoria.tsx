import { forwardRef, useState, type FormEvent } from 'react'
import { fiscais, locais, ORIGEM } from '../data/base'

// Com dados reais, os mesmos tipos do sistema integrado (VISITAS.tipo)
const TIPOS = ORIGEM === 'demo' ? ['Rotina', 'Retorno', 'Denúncia'] : ['Vistoria', 'Ocorrência']
import { useStore } from '../data/store'
import type { Vistoria } from '../data/types'

export const NovaVistoria = forwardRef<HTMLDialogElement>(function NovaVistoria(_, ref) {
  const { criarVistoria } = useStore()
  const [localId, setLocalId] = useState(locais[0].id)
  const [fiscalId, setFiscalId] = useState(fiscais[0].id)
  const [previsto, setPrevisto] = useState('16:30')
  const [tipo, setTipo] = useState<Vistoria['tipo']>(TIPOS[0])

  const fechar = () => (ref as React.RefObject<HTMLDialogElement | null>).current?.close()

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    criarVistoria({ localId, fiscalId, previsto, tipo })
    fechar()
  }

  return (
    <dialog ref={ref} className="modal" aria-labelledby="nova-titulo">
      <form onSubmit={enviar}>
        <div className="modal-head">
          <h2 id="nova-titulo">Nova vistoria</h2>
        </div>
        <div className="modal-body">
          <label className="field">
            Local
            <select value={localId} onChange={(e) => setLocalId(e.target.value)}>
              {locais.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Fiscal
            <select value={fiscalId} onChange={(e) => setFiscalId(e.target.value)}>
              {fiscais.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="two">
            <label className="field">
              Horário previsto
              <input type="time" value={previsto} onChange={(e) => setPrevisto(e.target.value)} required />
            </label>
            <label className="field">
              Tipo
              <select value={tipo} onChange={(e) => setTipo(e.target.value as Vistoria['tipo'])}>
                {TIPOS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" className="btn primary">
            Agendar vistoria
          </button>
        </div>
      </form>
    </dialog>
  )
})
