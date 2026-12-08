import { ChevronDown, ChevronRight } from 'lucide-react'
import { ocorrenciaPendente, ROTULO_OCORRENCIA } from '../data/types'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { HOJE, pessoaPorId, supervisao, type Envio, type ModeloChecklist } from '../data/base'
import { localPorId } from '../data/store'
import type { Vistoria } from '../data/types'
import { capaDoLocal, duracaoMin, fmtNota, pendenciasDoFiscal, SITUACAO, useFiscal, useHistorico } from './comum'

const fmtDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'America/Sao_Paulo' })
const rotuloDoDia = (iso: string | undefined) => {
  if (!iso || iso === HOJE.iso) return 'Hoje'
  return fmtDia.format(new Date(`${iso}T12:00:00-03:00`)).replace('-feira', '')
}

// ───────── histórico ─────────

export function CampoHistorico() {
  const fiscal = useFiscal()
  const { lista, carregando } = useHistorico(fiscal.id)
  const dias = new Map<string, Vistoria[]>()
  for (const v of lista) dias.set(v.data ?? HOJE.iso, [...(dias.get(v.data ?? HOJE.iso) ?? []), v])

  return (
    <div className="fx-pilha">
      <div className="fx-titulo">
        <h1>Histórico</h1>
        <p>Suas vistorias dos últimos 30 dias e o que a supervisão decidiu.</p>
      </div>
      {carregando && <p className="fx-vazio">Carregando…</p>}
      {!carregando && lista.length === 0 && (
        <p className="fx-vazio">
          <strong>Nenhuma vistoria no período</strong>
          Quando você concluir uma vistoria, ela aparece aqui.
        </p>
      )}
      {[...dias.entries()].map(([dia, vs]) => (
        <section key={dia} className="fx-secao">
          <div className="fx-secao-topo">
            <h2>{rotuloDoDia(dia)}</h2>
            <span>{vs.length}</span>
          </div>
          <ul className="fx-lista">
            {vs.map((v) => {
              const s = SITUACAO[v.situacao]
              const d = duracaoMin(v)
              const aberta = v.situacao === 'agendada' || v.situacao === 'atrasada' || v.situacao === 'andamento'
              const corpo = (
                <>
                  <span className="fx-hora">{v.checkin?.hora ?? v.previsto}</span>
                  <span>
                    <strong>{localPorId(v.localId).nome}</strong>
                    <small className={s.tom}>{s.rotulo}</small>
                    <small>
                      {[
                        v.pendencias > 0 ? `${v.pendencias} ${v.pendencias === 1 ? 'pendência' : 'pendências'}` : v.checkout ? 'sem pendências' : null,
                        v.notaGeral != null ? `nota ${fmtNota(v.notaGeral)}` : null,
                        d != null ? `${d} min` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                    {v.situacao === 'reavaliacao' && v.motivoDevolucao && <small className="ruim">{v.motivoDevolucao}</small>}
                  </span>
                </>
              )
              return (
                <li key={v.id}>
                  {aberta || v.data === HOJE.iso || !v.data ? (
                    <Link to={`/campo?v=${encodeURIComponent(v.id)}`} className="fx-linha">
                      {corpo}
                      <ChevronRight size={18} aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="fx-linha estatica">{corpo}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ───────── pendências ─────────

const GRAVIDADE = { alta: 'ruim', media: 'aviso', baixa: 'neutro' } as const

export function CampoPendencias() {
  const fiscal = useFiscal()
  const { lista } = useHistorico(fiscal.id)
  const todas = pendenciasDoFiscal(fiscal.id, lista)
  const abertas = todas.filter(ocorrenciaPendente)
  const resolvidas = todas.length - abertas.length

  return (
    <div className="fx-pilha">
      <div className="fx-titulo">
        <h1>Pendências</h1>
        <p>O que ficou não conforme nos seus locais e ainda precisa ser resolvido. Confira cada uma na próxima visita.</p>
      </div>
      {abertas.length === 0 ? (
        <p className="fx-vazio">
          <strong>Nenhuma pendência aberta</strong>
          {resolvidas > 0 ? `${resolvidas} já ${resolvidas === 1 ? 'foi resolvida' : 'foram resolvidas'}.` : 'Itens marcados como não conforme aparecem aqui.'}
        </p>
      ) : (
        <ul className="fx-lista">
          {abertas.map((o) => {
            const l = localPorId(o.localId)
            return (
              <li key={o.id}>
                <Link to={`/q/${encodeURIComponent(o.localId)}`} className="fx-linha">
                  <img src={capaDoLocal(l)} alt="" loading="lazy" />
                  <span>
                    <strong>{o.titulo}</strong>
                    <small>
                      {l.nome} · {o.item}
                    </small>
                    <small className={GRAVIDADE[o.gravidade]}>
                      {ROTULO_OCORRENCIA[o.status]} · gravidade {o.gravidade === 'media' ? 'média' : o.gravidade} · retorno: {o.prazo}
                    </small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {abertas.length > 0 && resolvidas > 0 && (
        <p className="fx-nota">
          {resolvidas} {resolvidas === 1 ? 'pendência já foi resolvida' : 'pendências já foram resolvidas'} nesses locais.
        </p>
      )}
    </div>
  )
}

// ───────── checklists recebidos ─────────

export function CampoChecklists() {
  const fiscal = useFiscal()
  const [dados, setDados] = useState<{ envios: Envio[]; modelos: ModeloChecklist[] } | null>(supervisao.disponivel() ? null : { envios: [], modelos: [] })
  const [aberto, setAberto] = useState<string | null>(null)

  useEffect(() => {
    if (!supervisao.disponivel()) return
    let vivo = true
    Promise.all([supervisao.envios(), supervisao.checklists()])
      .then(([envios, modelos]) => vivo && setDados({ envios, modelos }))
      .catch(() => vivo && setDados({ envios: [], modelos: [] }))
    return () => {
      vivo = false
    }
  }, [])

  // o envio mais recente de cada checklist que inclui este fiscal
  const recebidos = dados ? [...new Map(dados.envios.filter((e) => e.fiscais.includes(fiscal.id)).map((e) => [e.checklistId, e])).values()] : []

  return (
    <div className="fx-pilha">
      <div className="fx-titulo">
        <h1>Checklists</h1>
        <p>Os checklists que a supervisão enviou para você. É o que abre ao ler o QR Code desses locais.</p>
      </div>
      {!dados && <p className="fx-vazio">Carregando…</p>}
      {dados && recebidos.length === 0 && (
        <p className="fx-vazio">
          <strong>Nenhum checklist recebido ainda</strong>
          Enquanto o seu supervisor não enviar um, cada local usa o checklist que já tinha.
        </p>
      )}
      {recebidos.map((e) => {
        const m = dados?.modelos.find((c) => c.id === e.checklistId)
        const abrir = aberto === e.id
        return (
          <section key={e.id} className="fx-grupo">
            <button type="button" className="fx-grupo-topo botao" aria-expanded={abrir} onClick={() => setAberto(abrir ? null : e.id)}>
              <span>
                <h2>{e.checklistNome}</h2>
                <small>
                  De {pessoaPorId(e.supervisorId)?.nome ?? 'supervisão'} · {e.segmento} · {e.locais.length} {e.locais.length === 1 ? 'local' : 'locais'} · versão {e.versao}
                </small>
              </span>
              {abrir ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
            </button>
            {abrir &&
              m?.blocos
                .filter((b) => b.itens.length > 0)
                .map((b) => (
                  <div key={b.titulo} className="fx-item">
                    <p className="fx-sobre">
                      {b.titulo} · {b.tipo === 'nota_0_10' ? 'nota de 0 a 10' : 'conforme / não conforme'}
                    </p>
                    <ul className="fx-itens-lidos">
                      {b.itens.map((i) => (
                        <li key={i.label}>{i.label}</li>
                      ))}
                    </ul>
                  </div>
                ))}
          </section>
        )
      })}
    </div>
  )
}
