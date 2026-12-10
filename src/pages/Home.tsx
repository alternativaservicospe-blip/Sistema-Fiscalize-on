import { ArrowRight, ArrowUpRight, CircleCheck, Clock, Footprints, MapPinOff, RotateCcw, Stamp, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { capaDoLocal, segmentoDoLocal } from '../campo/comum'
import { menuDoPerfil } from '../components/Shell'
import { Punch } from '../components/Punch'
import { EMPRESA, fiscais, HOJE, horaAgora, locais, MESES, modelosChecklist, ocorrencias, ORIGEM, primeiroNome, SERIE2, semanas, serie2PorSemana, vistoriasPorSemana } from '../data/base'
import { fiscalPorId, foraDoRaio, localPorId, resumoDoDia, useStore } from '../data/store'
import { ocorrenciaPendente, type SituacaoVistoria, type Vistoria } from '../data/types'

// O Início: o dia inteiro de relance. O que espera uma decisão, quem está em campo agora,
// o que vem a seguir e um atalho para cada tela. Tudo sai dos mesmos dados das outras telas.

const feita = (v: Vistoria) => v.situacao === 'concluida' || v.situacao === 'aprovada' || v.situacao === 'reavaliacao'
const min = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** "A, B e mais 2": nomes que cabem numa linha. */
function nomes(lista: string[], cabem = 2): string {
  const unicos = [...new Set(lista)]
  if (unicos.length <= cabem) return unicos.join(' e ')
  return `${unicos.slice(0, cabem).join(', ')} e mais ${unicos.length - cabem}`
}

const ROTULO: Record<SituacaoVistoria, string> = {
  agendada: 'agendada',
  andamento: 'em andamento',
  concluida: 'concluída',
  atrasada: 'atrasada',
  aprovada: 'aprovada',
  reavaliacao: 'em reavaliação',
  cancelada: 'cancelada',
}

function useAgora() {
  const [agora, setAgora] = useState(horaAgora)
  useEffect(() => {
    const t = window.setInterval(() => setAgora(horaAgora()), 15000)
    return () => window.clearInterval(t)
  }, [])
  return agora
}

interface Alerta {
  chave: string
  tom: 'bad' | 'warn' | 'tag'
  Icone: LucideIcon
  titulo: string
  detalhe: string
  to: string
  acao: string
}

/** O que cada tela diz de si no atalho: um dado vivo, não uma descrição. */
function resumoDaTela(to: string, d: { total: number; aFazer: number; emCampo: number; abertas: number }): string {
  switch (to) {
    case '/ao-vivo':
      return d.emCampo ? `${plural(d.emCampo, 'fiscal', 'fiscais')} em vistoria agora` : 'A maquete de cada local, com o fiscal dentro'
    case '/vistorias':
      return d.total ? `${plural(d.total, 'vistoria', 'vistorias')} hoje` : 'Nenhuma vistoria hoje'
    case '/ordens':
      return 'Demandas que viram vistorias'
    case '/agenda':
      return d.aFazer ? `${plural(d.aFazer, 'vistoria', 'vistorias')} ainda por fazer hoje` : 'Nada mais marcado para hoje'
    case '/fiscais':
      return `${plural(fiscais.length, 'fiscal', 'fiscais')} na equipe`
    case '/locais':
      return `${plural(locais.length, 'local', 'locais')} na carteira`
    case '/ocorrencias':
      return d.abertas ? `${plural(d.abertas, 'ocorrência aberta', 'ocorrências abertas')}` : 'Nenhuma ocorrência aberta'
    case '/relatorios':
      return semanas.length ? `As últimas ${semanas.length} semanas` : 'Indicadores da operação'
    case '/checklists':
      return modelosChecklist.length ? `${plural(modelosChecklist.length, 'modelo', 'modelos')} de checklist` : 'Modelos e biblioteca'
    case '/negocio':
      return 'Clientes, serviços e financeiro'
    case '/empresa':
      return EMPRESA?.nome ?? 'Cadastro, equipe e segmentos'
    case '/auditoria':
      return 'Quem fez o quê, e quando'
    default:
      return ''
  }
}

export function Home() {
  const { vistorias, eventos, perfil } = useStore()
  const agora = useAgora()
  const r = resumoDoDia(vistorias)
  const doDia = useMemo(() => vistorias.filter((v) => v.situacao !== 'cancelada').sort((a, b) => a.previsto.localeCompare(b.previsto)), [vistorias])

  const hora = Number(agora.slice(0, 2))
  const saudacao = hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  const emAndamento = doDia.filter((v) => v.situacao === 'andamento')
  const atrasadas = doDia.filter((v) => v.situacao === 'atrasada')
  const fora = doDia.filter(foraDoRaio)
  const aAprovar = doDia.filter((v) => v.situacao === 'concluida')
  const devolvidas = doDia.filter((v) => v.situacao === 'reavaliacao')
  const aSeguir = doDia.filter((v) => v.situacao === 'agendada')
  const pendentes = ocorrencias.filter(ocorrenciaPendente)
  const vencidas = pendentes.filter((o) => o.prazoISO && o.prazoISO < HOJE.iso)
  const graves = pendentes.filter((o) => o.gravidade === 'alta' && !vencidas.includes(o))

  // ── a frase do dia: o estado da operação em uma linha ──
  const frase =
    r.total === 0
      ? 'Nenhuma vistoria marcada para hoje. Quando um fiscal fizer check-in, o dia aparece aqui.'
      : r.concluidas === r.total
        ? `As ${r.total} vistorias de hoje estão feitas.`
        : [
            `${r.concluidas} de ${plural(r.total, 'vistoria feita', 'vistorias feitas')}`,
            r.emCampo ? `${plural(r.emCampo, 'fiscal', 'fiscais')} em vistoria agora` : null,
            r.atrasadas ? `${plural(r.atrasadas, 'atrasada', 'atrasadas')}` : null,
          ]
            .filter(Boolean)
            .join(', ') + '.'

  // ── o que espera uma decisão de quem está na gestão ──
  const vist = (lista: Vistoria[]) => (lista.length === 1 ? `/vistorias?v=${lista[0].id}` : '/vistorias')
  const onde = (lista: Vistoria[]) => nomes(lista.map((v) => localPorId(v.localId).nome))
  const alertas: Alerta[] = [
    atrasadas.length > 0 && {
      chave: 'atrasadas',
      tom: 'bad' as const,
      Icone: TriangleAlert,
      titulo: plural(atrasadas.length, 'vistoria atrasada', 'vistorias atrasadas'),
      detalhe: `${onde(atrasadas)} · prevista para ${atrasadas[0].previsto}${atrasadas.length > 1 ? ' a mais antiga' : ''}`,
      to: vist(atrasadas),
      acao: 'Ver',
    },
    fora.length > 0 && {
      chave: 'fora',
      tom: 'bad' as const,
      Icone: MapPinOff,
      titulo: plural(fora.length, 'check-in fora do raio', 'check-ins fora do raio'),
      detalhe: `${onde(fora)} · ${nomes(fora.map((v) => primeiroNome(fiscalPorId(v.fiscalId).nome)))}`,
      to: vist(fora),
      acao: 'Conferir',
    },
    vencidas.length > 0 && {
      chave: 'oc-vencidas',
      tom: 'bad' as const,
      Icone: Clock,
      titulo: plural(vencidas.length, 'ocorrência com prazo vencido', 'ocorrências com prazo vencido'),
      detalhe: nomes(vencidas.map((o) => o.titulo), 1),
      to: vencidas.length === 1 ? `/ocorrencias?o=${vencidas[0].id}` : '/ocorrencias',
      acao: 'Tratar',
    },
    aAprovar.length > 0 && {
      chave: 'aprovar',
      tom: 'tag' as const,
      Icone: Stamp,
      titulo: `${plural(aAprovar.length, 'vistoria espera', 'vistorias esperam')} a sua aprovação`,
      detalhe: onde(aAprovar),
      to: vist(aAprovar),
      acao: 'Aprovar',
    },
    graves.length > 0 && {
      chave: 'oc-graves',
      tom: 'warn' as const,
      Icone: TriangleAlert,
      titulo: plural(graves.length, 'ocorrência grave em aberto', 'ocorrências graves em aberto'),
      detalhe: `${nomes(graves.map((o) => o.titulo), 1)} · ${nomes(graves.map((o) => localPorId(o.localId).nome), 1)}`,
      to: graves.length === 1 ? `/ocorrencias?o=${graves[0].id}` : '/ocorrencias',
      acao: 'Abrir',
    },
    devolvidas.length > 0 && {
      chave: 'devolvidas',
      tom: 'warn' as const,
      Icone: RotateCcw,
      titulo: `${plural(devolvidas.length, 'vistoria devolvida', 'vistorias devolvidas')} para reavaliar`,
      detalhe: `${onde(devolvidas)} · com ${nomes(devolvidas.map((v) => primeiroNome(fiscalPorId(v.fiscalId).nome)))}`,
      to: vist(devolvidas),
      acao: 'Acompanhar',
    },
  ].filter((a): a is Alerta => !!a)

  // ── a carteira no mês corrente: cada local conta uma vez ──
  const carteira = useMemo(() => {
    const hojeFeito = new Set(vistorias.filter((v) => feita(v) || v.situacao === 'andamento').map((v) => v.localId))
    let feitas = 0
    let venc = 0
    for (const l of locais) {
      const e = l.meses[HOJE.mesAtual]
      if (e === 'feita' || hojeFeito.has(l.id)) feitas++
      else if (e === 'vencida') venc++
    }
    return { feitas, venc, falta: locais.length - feitas - venc, total: locais.length }
  }, [vistorias])

  // ── vitrine: os locais que mais pedem atenção primeiro (mês vencido, depois os de hoje) ──
  const vitrine = useMemo(() => {
    const hoje = new Map(doDia.map((v) => [v.localId, v]))
    const peso = (id: string, meses: string[]) => (meses.includes('vencida') ? 0 : hoje.get(id)?.situacao === 'andamento' ? 1 : hoje.has(id) ? 2 : 3)
    return [...locais]
      .sort((a, b) => peso(a.id, a.meses) - peso(b.id, b.meses))
      .slice(0, 6)
      .map((l) => ({ l, v: hoje.get(l.id) }))
  }, [doDia])
  const segmentos = useMemo(() => new Set(locais.map(segmentoDoLocal)).size, [])

  const ultima = semanas.length - 1
  const topo = Math.max(...vistoriasPorSemana, 1)
  const telas = menuDoPerfil(perfil).filter((t) => t.to !== '/')
  const ultimo = eventos[0]

  // a capa acompanha o ponteiro, de leve: as ilhas parecem flutuar
  const capa = useRef<HTMLElement>(null)
  const mover = (e: React.PointerEvent) => {
    const el = capa.current
    if (!el || e.pointerType !== 'mouse') return
    const b = el.getBoundingClientRect()
    el.style.setProperty('--px', ((e.clientX - b.left) / b.width - 0.5).toFixed(3))
    el.style.setProperty('--py', ((e.clientY - b.top) / b.height - 0.5).toFixed(3))
  }

  return (
    <div className="hm">
      <section className="hm-capa" ref={capa} onPointerMove={mover} aria-labelledby="hm-titulo">
        <img className="hm-capa-img" src="/img/inicio.jpg" alt="" />
        <div className="hm-capa-txt">
          <p className="hm-quando">
            <span>{HOJE.rotulo}</span>
            <span className="mono">{agora}</span>
            {ORIGEM === 'demo' && <span className="pill neutra">Demonstração</span>}
          </p>
          <h1 id="hm-titulo">
            {saudacao}
            {perfil ? `, ${primeiroNome(perfil.nome)}` : ''}.
          </h1>
          <p className="hm-frase">{frase}</p>
          <div className="hm-acoes">
            <Link to="/ao-vivo" className="btn primary">
              Acompanhar ao vivo
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/agenda" className="btn">
              Ver a agenda
            </Link>
          </div>
          {ultimo && (
            <p className="hm-ultimo" aria-live="polite">
              <i aria-hidden="true" />
              <span className="mono">{ultimo.hora}</span>
              {primeiroNome(fiscalPorId(ultimo.fiscalId).nome)} · {ultimo.tipo === 'concluida' ? 'concluiu em' : ultimo.tipo === 'fora_raio' ? 'check-in fora do raio em' : 'check-in em'}{' '}
              {localPorId(ultimo.localId).nome}
            </p>
          )}
        </div>
      </section>

      {/* a etiqueta do dia: um furo por vistoria, na ordem do horário */}
      {doDia.length > 0 && (
        <nav className="hm-tira" aria-label={`Vistorias de hoje: ${r.concluidas} de ${r.total} feitas`}>
          <p className="hm-tira-rotulo">
            <strong>Hoje</strong>
            <span className="mono">
              {r.concluidas}/{r.total}
            </span>
          </p>
          <div className={`hm-furos${doDia.length > 18 ? ' muitos' : ''}`}>
            {doDia.map((v, k) => {
              const estado = feita(v) ? 'feita' : v.situacao
              const rotulo = `${v.previsto} · ${localPorId(v.localId).nome} · ${ROTULO[v.situacao]}${foraDoRaio(v) ? ', fora do raio' : ''}`
              return (
                <Link key={v.id} to={`/vistorias?v=${v.id}`} className={`hm-furo ${estado}${foraDoRaio(v) ? ' fora' : ''}`} title={rotulo} aria-label={rotulo} style={{ ['--k' as string]: k }}>
                  <abbr>{v.previsto}</abbr>
                  <i className="hole" />
                </Link>
              )
            })}
          </div>
          <ul className="hm-legenda" aria-hidden="true">
            <li className="feita">
              <i className="hole" />
              feita
            </li>
            <li className="andamento">
              <i className="hole" />
              em andamento
            </li>
            <li className="agendada">
              <i className="hole" />
              agendada
            </li>
            <li className="atrasada">
              <i className="hole" />
              atrasada
            </li>
          </ul>
        </nav>
      )}

      <dl className="sheet counts hm-numeros">
        <div>
          <dd>
            {r.concluidas} <small>de {r.total}</small>
          </dd>
          <dt>
            <i className="dot ok" />
            vistorias concluídas
          </dt>
        </div>
        <div>
          <dd>{r.emCampo}</dd>
          <dt>
            <i className="dot tag" />
            fiscais em vistoria
          </dt>
        </div>
        <div className={r.atrasadas ? 'alert' : ''}>
          <dd>{r.atrasadas}</dd>
          <dt>
            <i className="dot bad" />
            {r.atrasadas === 1 ? 'atrasada' : 'atrasadas'}
          </dt>
        </div>
        <div>
          <dd>{pendentes.length}</dd>
          <dt>
            <i className="dot off" />
            {pendentes.length === 1 ? 'ocorrência aberta' : 'ocorrências abertas'}
          </dt>
        </div>
      </dl>

      <div className="hm-duo">
        <section className="sheet hm-fila" aria-labelledby="hm-fila-t">
          <div className="sheet-head">
            <h2 id="hm-fila-t">Precisa de você</h2>
            <span className="note">{alertas.length ? plural(alertas.length, 'assunto', 'assuntos') : 'em dia'}</span>
          </div>
          {alertas.length > 0 ? (
            <ul>
              {alertas.map(({ chave, tom, Icone, titulo, detalhe, to, acao }) => (
                <li key={chave}>
                  <Link to={to} className={tom}>
                    <span className="hm-fila-ic" aria-hidden="true">
                      <Icone size={18} strokeWidth={2.2} />
                    </span>
                    <span className="hm-fila-txt">
                      <strong>{titulo}</strong>
                      <small>{detalhe}</small>
                    </span>
                    <span className="hm-fila-acao">
                      {acao}
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hm-vazio">
              <CircleCheck size={22} aria-hidden="true" />
              <span>
                <strong>Nada esperando por você.</strong>
                Sem atraso, sem check-in fora do raio e sem vistoria para aprovar.
              </span>
            </p>
          )}
        </section>

        <section className="sheet hm-campo" aria-labelledby="hm-campo-t">
          <div className="sheet-head">
            <h2 id="hm-campo-t">Em campo agora</h2>
            <Link to="/ao-vivo" className="btn sm">
              Ao vivo
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <ul>
            {emAndamento.map((v) => {
              const l = localPorId(v.localId)
              const g = v.progresso?.grupos ?? []
              const t = g.reduce((s, a) => s + a.total, 0)
              const f = g.reduce((s, a) => s + a.feitos, 0)
              const ha = Math.max(0, min(agora) - min(v.checkin?.hora ?? agora))
              return (
                <li key={v.id}>
                  <Link to={`/ao-vivo?local=${encodeURIComponent(l.id)}`} className="hm-campo-item agora">
                    <img src={capaDoLocal(l)} alt="" loading="lazy" />
                    <span>
                      <strong>{l.nome}</strong>
                      <small>
                        {fiscalPorId(v.fiscalId).nome} · há <span className="mono">{ha} min</span>
                        {foraDoRaio(v) && <b className="hm-fora"> · fora do raio</b>}
                      </small>
                      {v.progresso?.grupoAtual && (
                        <small className="hm-area">
                          <Footprints size={12} aria-hidden="true" /> {v.progresso.grupoAtual}
                        </small>
                      )}
                      {t > 0 && (
                        <span className="vivo-barra" aria-label={`${f} de ${t} itens respondidos`}>
                          <i style={{ scale: `${f / t} 1` }} />
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
            {emAndamento.length === 0 && <li className="hm-nota">Nenhum fiscal dentro de um local neste momento.</li>}
            {aSeguir.slice(0, emAndamento.length ? 3 : 5).map((v, k) => {
              const l = localPorId(v.localId)
              return (
                <li key={v.id}>
                  {k === 0 && <p className="hm-sub">A seguir</p>}
                  <Link to={`/vistorias?v=${v.id}`} className="hm-campo-item">
                    <span className="hm-hora mono">{v.previsto}</span>
                    <span>
                      <strong>{l.nome}</strong>
                      <small>
                        {fiscalPorId(v.fiscalId).nome} · {v.tipo}
                      </small>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <div className="hm-duo iguais">
        {semanas.length > 0 && (
          <section className="sheet hm-semanas" aria-labelledby="hm-sem-t">
            <div className="sheet-head">
              <h2 id="hm-sem-t">Vistorias por semana</h2>
              <Link to="/relatorios" className="btn sm">
                Relatórios
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <ol className="hm-barras" aria-label={`Vistorias concluídas nas últimas ${semanas.length} semanas`}>
              {vistoriasPorSemana.map((n, k) => (
                <li key={semanas[k]} className={k === ultima ? 'atual' : undefined}>
                  <span className="mono">{n}</span>
                  <i style={{ height: `${Math.max(3, (n / topo) * 100)}%`, ['--k' as string]: k }} />
                  <small>{semanas[k]}</small>
                </li>
              ))}
            </ol>
            <p className="hm-rodape">
              A semana de {semanas[ultima]} está em curso.
              {serie2PorSemana[ultima] != null && (
                <>
                  {' '}
                  {SERIE2.titulo}: <b className="mono">{serie2PorSemana[ultima]}%</b> {SERIE2.unidade}.
                </>
              )}
            </p>
          </section>
        )}

        <section className="sheet hm-carteira" aria-labelledby="hm-cart-t">
          <div className="sheet-head">
            <h2 id="hm-cart-t">A carteira em {MESES[HOJE.mesAtual].toLowerCase()}</h2>
            <span className="note">{plural(carteira.total, 'local', 'locais')}</span>
          </div>
          <div className="hm-cart-corpo">
            <p className="hm-cart-num">
              <b>{carteira.feitas}</b>
              <span>
                de {carteira.total} locais
                <br />
                já vistoriados no mês
              </span>
            </p>
            {carteira.total > 0 && (
              <div className="hm-cart-barra" role="img" aria-label={`${carteira.feitas} vistoriados, ${carteira.falta} por vistoriar, ${carteira.venc} vencidos`}>
                {carteira.feitas > 0 && <i className="feita" style={{ flexGrow: carteira.feitas }} />}
                {carteira.falta > 0 && <i className="falta" style={{ flexGrow: carteira.falta }} />}
                {carteira.venc > 0 && <i className="venc" style={{ flexGrow: carteira.venc }} />}
              </div>
            )}
            <ul className="hm-cart-leg">
              <li>
                <i className="dot ok" />
                <span className="mono">{carteira.feitas}</span> vistoriados
              </li>
              <li>
                <i className="dot off" />
                <span className="mono">{carteira.falta}</span> por vistoriar
              </li>
              <li>
                <i className="dot bad" />
                <span className="mono">{carteira.venc}</span> {carteira.venc === 1 ? 'vencido' : 'vencidos'}
              </li>
            </ul>
          </div>
        </section>
      </div>

      {vitrine.length > 0 && (
        <>
          <div className="section-head">
            <h2>Seus locais</h2>
            <span className="hint">
              {plural(locais.length, 'local', 'locais')} em {plural(segmentos, 'segmento', 'segmentos')}
            </span>
            <Link to="/locais" className="btn sm">
              Ver todos
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <ul className="hm-vitrine">
            {vitrine.map(({ l, v }) => (
              <li key={l.id}>
                <Link to={`/ao-vivo?local=${encodeURIComponent(l.id)}`} aria-label={`${l.nome}: abrir a maquete`}>
                  <img src={capaDoLocal(l)} alt="" />
                  <span className="hm-vit-topo">
                    {v?.situacao === 'andamento' ? (
                      <span className="pill andamento">Fiscal no local</span>
                    ) : l.meses.includes('vencida') ? (
                      <span className="pill atrasada">Mês vencido</span>
                    ) : v ? (
                      <span className="pill neutra">Hoje · {v.previsto}</span>
                    ) : null}
                  </span>
                  <span className="hm-vit-pe">
                    <small>{segmentoDoLocal(l)}</small>
                    <strong>{l.nome}</strong>
                    <Punch meses={l.meses} hoje={v?.situacao} compact />
                  </span>
                  <span className="hm-vit-abrir" aria-hidden="true">
                    Abrir a maquete
                    <ArrowUpRight size={14} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="section-head">
        <h2>Ir para</h2>
      </div>
      <ul className="hm-telas">
        {telas.map(({ to, rotulo, Icone }) => (
          <li key={to}>
            <Link to={to}>
              <Icone size={20} strokeWidth={2.2} aria-hidden="true" />
              <strong>{rotulo}</strong>
              <small>{resumoDaTela(to, { total: r.total, aFazer: aSeguir.length + atrasadas.length, emCampo: r.emCampo, abertas: pendentes.length })}</small>
              <ArrowUpRight className="hm-seta" size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
