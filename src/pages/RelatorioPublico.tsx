import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Marca } from '../components/Shell'
import { fotoPublica, lerRelatorioPublico, type RelatorioPublico as Relatorio } from '../data/base'
import { ROTULO_OCORRENCIA, type StatusOcorrencia } from '../data/types'

const RES = { ok: 'Conforme', nok: 'Não conforme', na: 'Não se aplica' } as const
const quando = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const SITUACAO: Record<string, string> = { concluida: 'Concluída, em análise', aprovada: 'Aprovada', reavaliacao_pendente: 'Em revisão' }

/**
 * Relatório da vistoria aberto pelo link que o profissional mandou ao cliente.
 * Sem login: vale enquanto o link estiver dentro da validade e não for revogado.
 */
export function RelatorioPublico() {
  const { token = '' } = useParams()
  const [r, setR] = useState<Relatorio | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    lerRelatorioPublico(token)
      .then(setR)
      .catch((e) => setErro(e instanceof Error ? e.message : String(e)))
  }, [token])

  if (erro)
    return (
      <main className="rp rp-vazio">
        <Marca size={40} />
        <h1>Relatório indisponível</h1>
        <p>{erro}</p>
        <p>Peça um novo link a quem fez a vistoria.</p>
      </main>
    )
  if (!r) return <main className="rp rp-vazio">Carregando…</main>

  const v = r.vistoria
  const grupos = [...new Set(v.respostas.map((x) => x.grupo))]
  const nc = v.respostas.filter((x) => x.resultado === 'nok').length

  return (
    <main className="rp">
      <header className="rp-topo">
        <div>
          <p className="rp-emissor">{r.emitidoPor}</p>
          {r.documentoEmissor && <p className="rp-doc">{r.documentoEmissor}</p>}
        </div>
        <div className="rp-codigo">
          <strong>{r.codigo}</strong>
          <span>Link válido até {quando(r.validoAte)}</span>
        </div>
      </header>

      <h1>Relatório de vistoria</h1>
      <section className="rp-resumo">
        <dl>
          <div>
            <dt>Local</dt>
            <dd>
              {v.local?.nome ?? '—'}
              {v.local?.endereco && <small>{v.local.endereco}</small>}
            </dd>
          </div>
          <div>
            <dt>Responsável pela vistoria</dt>
            <dd>{v.fiscal ?? '—'}</dd>
          </div>
          <div>
            <dt>Início e fim</dt>
            <dd>
              {quando(v.inicio)} → {quando(v.fim)}
            </dd>
          </div>
          <div>
            <dt>Situação</dt>
            <dd>
              {SITUACAO[v.situacao] ?? v.situacao}
              {v.aprovadaEm && <small>Aprovada em {quando(v.aprovadaEm)}</small>}
            </dd>
          </div>
        </dl>
        <p className="rp-numeros">
          <span>{v.respostas.filter((x) => x.resultado === 'ok').length} conformes</span>
          <span className={nc ? 'ruim' : undefined}>{nc} não conformes</span>
          {v.criterios?.nota != null && <span>nota {v.criterios.nota}</span>}
        </p>
        {v.criterios?.temCriterios && (
          <p className={`rp-criterios ${v.criterios.atende ? 'ok' : 'ruim'}`}>
            {v.criterios.atende ? 'Atende aos critérios do modelo.' : `Não atende aos critérios: ${v.criterios.motivos.join('; ')}.`}
          </p>
        )}
      </section>

      {grupos.map((g) => (
        <section key={g} className="rp-grupo">
          <h2>{g || 'Itens'}</h2>
          <table>
            <tbody>
              {v.respostas
                .filter((x) => x.grupo === g)
                .map((x, i) => (
                  <tr key={i}>
                    <td>
                      {x.item}
                      {x.observacao && <small>{x.observacao}</small>}
                    </td>
                    <td className={`rp-res ${x.resultado ?? ''}`}>
                      {x.resultado ? RES[x.resultado] : x.nota != null ? `Nota ${x.nota}` : Array.isArray(x.valor) ? x.valor.join(', ') : (x.valor ?? '—')}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ))}

      {v.ocorrencias.length > 0 && (
        <section className="rp-grupo">
          <h2>Pendências apontadas</h2>
          <table>
            <tbody>
              {v.ocorrencias.map((o, i) => (
                <tr key={i}>
                  <td>
                    {o.titulo}
                    <small>
                      Gravidade {o.gravidade === 'media' ? 'média' : o.gravidade}
                      {o.prazo ? ` · prazo ${o.prazo.slice(0, 10).split('-').reverse().join('/')}` : ''}
                    </small>
                  </td>
                  <td>{ROTULO_OCORRENCIA[o.status as StatusOcorrencia] ?? o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {v.fotos.length > 0 && (
        <section className="rp-grupo">
          <h2>Fotos</h2>
          <div className="rp-fotos">
            {v.fotos.map((f) => (
              <figure key={f.id}>
                <img src={fotoPublica(token, f.id)} alt={f.legenda ?? 'Foto da vistoria'} loading="lazy" />
                <figcaption>
                  {f.legenda}
                  <span className="mono">SHA-256 {f.hash.slice(0, 16)}…</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <footer className="rp-rodape">
        <p>Fotos e localização são evidências complementares registradas no momento da vistoria. O código de cada foto permite conferir que o arquivo não foi alterado.</p>
        <button type="button" className="rp-imprimir" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" />
          Imprimir ou salvar em PDF
        </button>
        <p className="rp-marca">
          <Marca size={18} /> Gerado pelo Fiscalize ON
        </p>
      </footer>
    </main>
  )
}
