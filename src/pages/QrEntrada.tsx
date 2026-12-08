import { ArrowLeft, MapPin, QrCode } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { capaDoLocal, useFiscal } from '../campo/comum'
import { checklistDoLocal, existeLocal, fiscais, horaAgora, ORIGEM } from '../data/base'
import { fiscalPorId, localPorId, useStore } from '../data/store'

const aberta = (s: string) => s === 'agendada' || s === 'atrasada' || s === 'andamento'

/**
 * Destino do QR Code colado no estabelecimento (/q/:localId).
 * Se já existe vistoria aberta hoje nesse local, segue para ela;
 * senão, o fiscal inicia uma ali mesmo e cai no check-in e no checklist do local.
 */
export function QrEntrada() {
  const { localId = '' } = useParams()
  const ir = useNavigate()
  const { vistorias, criarVistoria, perfil } = useStore()
  const eu = useFiscal()
  const l = localPorId(localId)
  const emAberto = vistorias.filter((v) => v.localId === localId && aberta(v.situacao))
  const itens = checklistDoLocal(localId)
  const grupos = [...new Set(itens.map((i) => i.grupo))]

  // quem leu o QR é o fiscal; na prévia da gestão dá para escolher por quem a vistoria é feita
  const ehFiscal = perfil?.papel === 'fiscal'
  const sugerido = ehFiscal ? eu.id : (l.fiscalId ?? eu.id)
  const [fiscalId, setFiscalId] = useState(() => (ehFiscal || fiscais.some((f) => f.id === sugerido) ? sugerido : (fiscais[0]?.id ?? '')))
  const [criando, setCriando] = useState(false)

  const iniciar = async () => {
    setCriando(true)
    const v = await criarVistoria({ localId, fiscalId, previsto: horaAgora(), tipo: ORIGEM === 'demo' ? 'Rotina' : 'Vistoria' })
    setCriando(false)
    if (v) ir(`/campo?v=${encodeURIComponent(v.id)}`)
  }

  const barra = (
    <header className="fx-barra">
      <Link to="/campo" className="fx-icone" aria-label="Voltar ao início">
        <ArrowLeft size={20} aria-hidden="true" />
      </Link>
      <strong>QR Code do local</strong>
    </header>
  )

  if (!existeLocal(localId)) {
    return (
      <>
        {barra}
        <div className="fx-pilha fx-centro">
          <p className="fx-vazio">
            <strong>QR Code não reconhecido</strong>
            Este código não corresponde a nenhum local cadastrado. Confira com a supervisão se a etiqueta foi gerada no Fiscalize ON.
          </p>
        </div>
      </>
    )
  }

  return (
    <>
      {barra}
      <section className="fx-capa" style={{ backgroundImage: `url(${capaDoLocal(l)})` }}>
        <p className="fx-sobre">
          <QrCode size={14} aria-hidden="true" /> Etiqueta lida
        </p>
        <h1>{l.nome}</h1>
        {(l.endereco || l.bairro) && (
          <p className="fx-resumo">
            <MapPin size={14} aria-hidden="true" /> {[l.endereco, l.bairro].filter(Boolean).join(' · ')}
          </p>
        )}
      </section>

      <div className="fx-pilha">
        {emAberto.length > 0 && (
          <section className="fx-secao">
            <h2>Vistoria aberta hoje neste local</h2>
            <ul className="fx-lista">
              {emAberto.map((v) => (
                <li key={v.id}>
                  <Link className="fx-linha" to={`/campo?v=${encodeURIComponent(v.id)}`}>
                    <span className="fx-hora">{v.checkin?.hora ?? v.previsto}</span>
                    <span>
                      <strong>{v.situacao === 'andamento' ? 'Continuar o checklist' : 'Fazer o check-in'}</strong>
                      <small>{v.fiscalId === eu.id ? 'Sua vistoria' : fiscalPorId(v.fiscalId).nome}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="fx-secao">
          <div className="fx-secao-topo">
            <h2>Checklist deste local</h2>
            <span>{itens.length} itens</span>
          </div>
          <ul className="fx-lista">
            {grupos.map((g) => (
              <li key={g} className="fx-linha estatica compacta">
                <span>
                  <strong>{g}</strong>
                </span>
                <span className="fx-hora">{itens.filter((i) => i.grupo === g).length}</span>
              </li>
            ))}
          </ul>
        </section>

        {emAberto.length === 0 && !ehFiscal && (
          <label className="fx-campo">
            Fiscal que faz a vistoria
            <select value={fiscalId} onChange={(e) => setFiscalId(e.target.value)}>
              {fiscais.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {emAberto.length === 0 && (
        <div className="fx-acao">
          <button type="button" className="fx-btn grande marca" disabled={!fiscalId || criando} onClick={iniciar}>
            {criando ? 'Abrindo…' : 'Iniciar vistoria'}
          </button>
        </div>
      )}
    </>
  )
}
