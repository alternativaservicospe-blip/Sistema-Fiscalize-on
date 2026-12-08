import { forwardRef, useState, type FormEvent } from 'react'
import { useStore } from '../data/store'
import { api, EMPRESA, fiscais, modelosChecklist, ORIGEM, SEGMENTOS, type NovoLocal as Dados } from '../data/base'
import type { Local } from '../data/types'

const vazio = (): Dados => ({
  nome: '',
  tipo: '',
  endereco: '',
  bairro: '',
  lat: '',
  lng: '',
  raioM: '50',
  fiscalId: '',
  modeloChecklistId: 'CHK-PADRAO',
})


/** Cadastro de estabelecimento pelo supervisor. Ao salvar, o local já ganha QR Code. */
export const NovoLocal = forwardRef<HTMLDialogElement, { aoCriar: (l: Local) => void }>(function NovoLocal({ aoCriar }, ref) {
  const { perfil } = useStore()
  const [d, setD] = useState<Dados>(vazio)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const campo = (k: keyof Dados) => ({
    value: d[k],
    onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })),
  })

  const dialogo = () => (ref as React.RefObject<HTMLDialogElement | null>).current
  const fechar = () => {
    dialogo()?.close()
    setErro(null)
  }

  const usarPosicaoAtual = () => {
    if (!navigator.geolocation) return setErro('Este navegador não informa a localização.')
    navigator.geolocation.getCurrentPosition(
      (p) => setD((x) => ({ ...x, lat: p.coords.latitude.toFixed(7), lng: p.coords.longitude.toFixed(7) })),
      () => setErro('Não foi possível obter a localização. Preencha latitude e longitude à mão.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setSalvando(true)
    setErro(null)
    try {
      // o local entra na carteira de quem cadastrou (e recebe o checklist que ele enviou para o segmento)
      const supervisorId = perfil && (perfil.papel === 'supervisor' || perfil.papel === 'gerente') ? perfil.id : ''
      const l = await api.criarLocal({ ...d, supervisorId })
      setD(vazio())
      dialogo()?.close()
      aoCriar(l)
    } catch (x) {
      setErro(x instanceof Error ? x.message : String(x))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <dialog ref={ref} className="modal" aria-labelledby="novo-local-titulo">
      <form onSubmit={enviar}>
        <div className="modal-head">
          <h2 id="novo-local-titulo">Novo estabelecimento</h2>
        </div>
        <div className="modal-body">
          <label className="field">
            Nome
            <input {...campo('nome')} required placeholder="Ex.: Fábrica Norte, Lanchonete do Centro, Edifício Mar Azul" />
          </label>
          <div className="two">
            <label className="field">
              Tipo
              <select {...campo('tipo')} required>
                <option value="" disabled>
                  Escolha o segmento
                </option>
                {(EMPRESA?.segmentos.length ? EMPRESA.segmentos : SEGMENTOS).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Bairro
              <input {...campo('bairro')} />
            </label>
          </div>
          <label className="field">
            Endereço
            <input {...campo('endereco')} placeholder="Rua, número" />
          </label>
          <div className="two">
            <label className="field">
              Latitude
              <input {...campo('lat')} inputMode="decimal" placeholder="-8.1141" />
            </label>
            <label className="field">
              Longitude
              <input {...campo('lng')} inputMode="decimal" placeholder="-34.8966" />
            </label>
          </div>
          <button type="button" className="btn sm" onClick={usarPosicaoAtual} style={{ justifySelf: 'start' }}>
            Usar a localização deste aparelho
          </button>
          <div className="two">
            <label className="field">
              Raio do check-in (m)
              <input {...campo('raioM')} type="number" min={5} step={5} />
            </label>
            <label className="field">
              Fiscal responsável
              <select {...campo('fiscalId')}>
                <option value="">Sem fiscal fixo</option>
                {fiscais.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            Checklist do QR Code
            <select {...campo('modeloChecklistId')}>
              {ORIGEM === 'demo' || modelosChecklist.length === 0 ? (
                <option value="CHK-PADRAO">Checklist padrão</option>
              ) : (
                modelosChecklist.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id === 'CHK-PADRAO' ? 'Padrão de condomínio' : m.nome.replace(/^Checklist /, 'Igual ao de ')} · {m.itens} itens
                  </option>
                ))
              )}
            </select>
          </label>
          {erro && (
            <p className="note bad" role="alert">
              {erro}
            </p>
          )}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn" onClick={fechar}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Cadastrar e gerar QR Code'}
          </button>
        </div>
      </form>
    </dialog>
  )
})
