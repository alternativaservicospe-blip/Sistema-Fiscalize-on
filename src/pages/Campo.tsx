import { ArrowRight, ChevronRight, QrCode, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { aguardando, capaDoLocal, feita, locaisDoFiscal, pendenciasDoFiscal, useFiscal, useHistorico } from '../campo/comum'
import { LerQr } from '../campo/LerQr'
import { VistoriaEmCampo } from '../campo/VistoriaEmCampo'
import { HOJE, horaAgora, primeiroNome } from '../data/base'
import { localPorId, useStore } from '../data/store'
import { ocorrenciaPendente, ROTULO_PRIORIDADE, type EstadoMes } from '../data/types'

const saudacao = () => {
  const h = Number(horaAgora().slice(0, 2))
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

const MES: Partial<Record<EstadoMes, { rotulo: string; tom: string }>> = {
  feita: { rotulo: 'Vistoria do mês feita', tom: 'ok' },
  pendente: { rotulo: 'Falta a vistoria do mês', tom: 'aviso' },
  vencida: { rotulo: 'Vistoria do mês vencida', tom: 'ruim' },
}

/** Início do fiscal; com `?v=` na URL, a vistoria em andamento. */
export function Campo() {
  const [params] = useSearchParams()
  const v = params.get('v')
  return v ? <VistoriaEmCampo vistoriaId={v} /> : <Inicio />
}

function Inicio() {
  const { vistorias, aceitar } = useStore()
  const fiscal = useFiscal()
  const { lista } = useHistorico(fiscal.id)
  const [lendo, setLendo] = useState(false)
  const [busca, setBusca] = useState('')

  const meuDia = vistorias.filter((v) => v.fiscalId === fiscal.id).sort((a, b) => a.previsto.localeCompare(b.previsto))
  const emAndamento = meuDia.find((v) => v.situacao === 'andamento')
  const roteiro = meuDia.filter(aguardando)
  const feitasHoje = meuDia.filter(feita).length
  const devolvidas = lista.filter((v) => v.situacao === 'reavaliacao')
  const pendencias = pendenciasDoFiscal(fiscal.id, lista).filter(ocorrenciaPendente).length

  const meusLocais = useMemo(() => locaisDoFiscal(fiscal.id), [fiscal.id])
  const achados = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase('pt-BR')
    return q ? meusLocais.filter((l) => `${l.nome} ${l.bairro} ${l.endereco}`.toLocaleLowerCase('pt-BR').includes(q)) : meusLocais
  }, [busca, meusLocais])
  const [verTodos, setVerTodos] = useState(false)
  const visiveis = verTodos || busca ? achados.slice(0, 60) : achados.slice(0, 6)

  return (
    <>
      <section className="fx-heroi" style={{ backgroundImage: 'url(/img/campo.jpg)' }}>
        <p className="fx-sobre">{HOJE.rotulo}</p>
        <h1>
          {saudacao()}, {primeiroNome(fiscal.nome)}
        </h1>
        <p className="fx-resumo">
          {feitasHoje === 0 && !emAndamento && roteiro.length === 0
            ? 'Nenhuma vistoria registrada hoje ainda.'
            : [
                feitasHoje > 0 && `${feitasHoje} ${feitasHoje === 1 ? 'vistoria feita' : 'vistorias feitas'} hoje`,
                emAndamento && '1 em andamento',
                roteiro.length > 0 && `${roteiro.length} no roteiro`,
              ]
                .filter(Boolean)
                .join(' · ')}
        </p>
      </section>

      <div className="fx-pilha">
        {emAndamento ? (
          <Link to={`/campo?v=${encodeURIComponent(emAndamento.id)}`} className="fx-cta">
            <span className="fx-cta-icone" aria-hidden="true">
              <ArrowRight size={24} strokeWidth={2.4} />
            </span>
            <span>
              <strong>Continuar a vistoria</strong>
              <small>
                {localPorId(emAndamento.localId).nome} · desde {emAndamento.checkin?.hora}
              </small>
            </span>
          </Link>
        ) : (
          <button type="button" className="fx-cta" onClick={() => setLendo(true)}>
            <span className="fx-cta-icone" aria-hidden="true">
              <QrCode size={26} strokeWidth={2.2} />
            </span>
            <span>
              <strong>Ler QR Code do local</strong>
              <small>A leitura na entrada registra a sua chegada</small>
            </span>
          </button>
        )}

        <dl className="fx-numeros">
          <div>
            <dt>Feitas hoje</dt>
            <dd>{feitasHoje}</dd>
          </div>
          <Link to="/campo/pendencias" className={pendencias ? 'aviso' : undefined}>
            <dt>Pendências abertas</dt>
            <dd>{pendencias}</dd>
          </Link>
          <Link to="/campo/historico" className={devolvidas.length ? 'ruim' : undefined}>
            <dt>Para reavaliar</dt>
            <dd>{devolvidas.length}</dd>
          </Link>
        </dl>

        {devolvidas.length > 0 && (
          <section className="fx-secao">
            <h2>Devolvidas pela supervisão</h2>
            <ul className="fx-lista">
              {devolvidas.slice(0, 3).map((v) => (
                <li key={v.id}>
                  <Link to={`/q/${encodeURIComponent(v.localId)}`} className="fx-linha">
                    <img src={capaDoLocal(localPorId(v.localId))} alt="" loading="lazy" />
                    <span>
                      <strong>{localPorId(v.localId).nome}</strong>
                      <small className="ruim">{v.motivoDevolucao ?? 'Revisão solicitada'}</small>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {roteiro.length > 0 && (
          <section className="fx-secao">
            <h2>Roteiro de hoje</h2>
            <ul className="fx-lista">
              {roteiro.map((v) => (
                <li key={v.id} className="fx-roteiro-item">
                  <Link to={`/campo?v=${encodeURIComponent(v.id)}`} className="fx-linha">
                    <span className="fx-hora">{v.previsto}</span>
                    <span>
                      <strong>{localPorId(v.localId).nome}</strong>
                      <small className={v.situacao === 'atrasada' ? 'aviso' : undefined}>
                        {v.situacao === 'atrasada' ? 'Atrasada · ' : ''}
                        {localPorId(v.localId).bairro || v.tipo}
                      </small>
                      {(v.prioridade === 'alta' || v.prioridade === 'urgente' || v.prazo) && (
                        <small className={v.prioridade === 'urgente' ? 'ruim' : v.prioridade === 'alta' ? 'aviso' : undefined}>
                          {v.prioridade === 'alta' || v.prioridade === 'urgente' ? `Prioridade ${ROTULO_PRIORIDADE[v.prioridade].toLowerCase()}` : ''}
                          {(v.prioridade === 'alta' || v.prioridade === 'urgente') && v.prazo ? ' · ' : ''}
                          {v.prazo ? `prazo ${v.prazo.split('-').reverse().slice(0, 2).join('/')}` : ''}
                        </small>
                      )}
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                  {!v.aceitaEm && (
                    <button type="button" className="fx-btn sm fx-aceitar" onClick={() => aceitar(v.id)}>
                      Aceitar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="fx-secao">
          <div className="fx-secao-topo">
            <h2>Seus locais</h2>
            <span>{meusLocais.length}</span>
          </div>
          <label className="fx-busca">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Buscar local</span>
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome ou bairro" />
          </label>
          <ul className="fx-cartoes">
            {visiveis.map((l) => {
              const mes = MES[l.meses[HOJE.mesAtual]]
              return (
                <li key={l.id}>
                  <Link to={`/q/${encodeURIComponent(l.id)}`} className="fx-cartao">
                    <img src={capaDoLocal(l)} alt="" loading="lazy" />
                    <span className="fx-cartao-texto">
                      <strong>{l.nome}</strong>
                      <small>{l.bairro || l.endereco || 'Sem endereço'}</small>
                      {mes && <small className={mes.tom}>{mes.rotulo}</small>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {achados.length === 0 && <p className="fx-vazio">Nenhum local com esse nome.</p>}
          {!busca && !verTodos && achados.length > 6 && (
            <button type="button" className="fx-btn" onClick={() => setVerTodos(true)}>
              Ver os {achados.length} locais
            </button>
          )}
        </section>
      </div>

      {lendo && <LerQr locais={meusLocais} fechar={() => setLendo(false)} />}
    </>
  )
}
