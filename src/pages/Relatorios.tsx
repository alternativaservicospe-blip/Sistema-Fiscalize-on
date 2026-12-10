import { FileSpreadsheet, FileText } from 'lucide-react'
import { useState } from 'react'
import { EMPRESA, naoConformidadesPorGrupo, ORIGEM, SERIE2, semanas, serie2PorSemana, SINCRONIZADO_EM, vistoriasPorSemana } from '../data/base'
import type { DadosRelatorio } from '../relatorios/exportar'

const W = 560
const H = 230
const M = { t: 18, r: 14, b: 28, l: 34 }
const iw = W - M.l - M.r
const ih = H - M.t - M.b
const ULTIMA = semanas.length - 1

/** Escala que cabe os dados: topo arredondado e 3 ou 4 marcas. */
const escala = (maior: number) => {
  const passo = [10, 20, 25, 50, 100, 200].find((p) => Math.ceil((maior * 1.08) / p) <= 4) ?? 500
  const topo = Math.max(passo, Math.ceil((maior * 1.08) / passo) * passo)
  return { topo, marcas: Array.from({ length: topo / passo + 1 }, (_, k) => k * passo) }
}

function Barras() {
  const [i, setI] = useState<number | null>(null)
  const { topo: max, marcas } = escala(Math.max(...vistoriasPorSemana, 1))
  const passo = iw / semanas.length
  const larg = Math.min(40, passo - 2)
  const y = (v: number) => M.t + ih - (v / max) * ih
  const maior = vistoriasPorSemana.indexOf(Math.max(...vistoriasPorSemana))

  return (
    <div className="chart-box" onMouseLeave={() => setI(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Vistorias concluídas por semana nas últimas oito semanas">
        {marcas.map((v) => (
          <g key={v}>
            <line className="grid" x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} />
            <text className="axis" x={M.l - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {vistoriasPorSemana.map((v, k) => {
          const x = M.l + passo * k + (passo - larg) / 2
          const h = M.t + ih - y(v)
          const parcial = k === ULTIMA
          return (
            <g key={k}>
              <path
                className={`bar${parcial ? ' partial' : ''}${i === k && !parcial ? ' on' : ''}`}
                d={`M${x},${y(0)} v${-(h - 4)} q0,-4 4,-4 h${larg - 8} q4,0 4,4 v${h - 4} z`}
              />
              {(k === maior || parcial) && (
                <text className="value" x={x + larg / 2} y={y(v) - 6} textAnchor="middle">
                  {v}
                </text>
              )}
              <text className="axis" x={x + larg / 2} y={H - 8} textAnchor="middle">
                {semanas[k]}
              </text>
              <rect x={M.l + passo * k} y={M.t} width={passo} height={ih} fill="transparent" onMouseEnter={() => setI(k)} />
            </g>
          )
        })}
        <line x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} stroke="var(--ink)" />
      </svg>
      {i != null && (
        <div className="tip" style={{ left: `${((M.l + passo * (i + 0.5)) / W) * 100}%`, top: `${(y(vistoriasPorSemana[i]) / H) * 100}%` }}>
          Semana de {semanas[i]}: <b>{vistoriasPorSemana[i]} vistorias</b>
          {i === ULTIMA ? ' (em curso)' : ''}
        </div>
      )}
    </div>
  )
}

function Linha() {
  const [i, setI] = useState<number | null>(null)
  const menor = Math.min(...serie2PorSemana)
  const min = Math.min(75, Math.floor((menor - 5) / 10) * 10)
  const max = 100
  const passo = iw / (semanas.length - 1)
  const x = (k: number) => M.l + passo * k
  const y = (v: number) => M.t + ih - ((v - min) / (max - min)) * ih
  const pts = serie2PorSemana.map((v, k) => `${x(k)},${y(v)}`).join(' ')
  const sel = i ?? ULTIMA

  return (
    <div className="chart-box" onMouseLeave={() => setI(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${SERIE2.titulo}, percentual por semana`}>
        {(100 - min > 40 ? [min, (min + 100) / 2, 100] : [80, 90, 100].filter((m) => m >= min)).map((v) => (
          <g key={v}>
            <line className="grid" x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} />
            <text className="axis" x={M.l - 8} y={y(v) + 4} textAnchor="end">
              {v}%
            </text>
          </g>
        ))}
        {i != null && <line x1={x(i)} x2={x(i)} y1={M.t} y2={M.t + ih} stroke="var(--ink-3)" strokeDasharray="3 3" />}
        <polyline points={pts} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(sel)} cy={y(serie2PorSemana[sel])} r="6.5" fill="var(--surface)" />
        <circle cx={x(sel)} cy={y(serie2PorSemana[sel])} r="4.5" fill="var(--ink)" />
        {i == null && (
          <text className="value" x={x(ULTIMA) - 2} y={y(serie2PorSemana[ULTIMA]) - 12} textAnchor="end">
            {serie2PorSemana[ULTIMA]}%
          </text>
        )}
        {semanas.map((s, k) => (
          <g key={s}>
            {k % 2 === 1 && (
              <text className="axis" x={x(k)} y={H - 8} textAnchor={k === ULTIMA ? 'end' : 'middle'}>
                {s}
              </text>
            )}
            <rect x={x(k) - passo / 2} y={M.t} width={passo} height={ih} fill="transparent" onMouseEnter={() => setI(k)} />
          </g>
        ))}
      </svg>
      {i != null && (
        <div className="tip" style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(serie2PorSemana[i]) / H) * 100}%` }}>
          Semana de {semanas[i]}: <b>{serie2PorSemana[i]}% {SERIE2.unidade}</b>
        </div>
      )}
    </div>
  )
}

/** Os números desta tela, para o PDF e o Excel. */
const dadosDoRelatorio = (): DadosRelatorio => ({
  empresa: EMPRESA?.nome ?? null,
  origem: ORIGEM,
  copiaDe: SINCRONIZADO_EM,
  semanas,
  emCurso: ULTIMA,
  vistorias: vistoriasPorSemana,
  serie2: { titulo: SERIE2.titulo, unidade: SERIE2.unidade, descricao: SERIE2.descricao, valores: serie2PorSemana },
  naoConformidades: naoConformidadesPorGrupo,
})

function Exportar() {
  const [gerando, setGerando] = useState<'pdf' | 'excel' | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const gerar = async (tipo: 'pdf' | 'excel') => {
    setErro(null)
    setGerando(tipo)
    try {
      const m = await import('../relatorios/exportar')
      await (tipo === 'pdf' ? m.exportarPdf : m.exportarExcel)(dadosDoRelatorio())
    } catch (e) {
      setErro(`Não foi possível gerar o arquivo: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setGerando(null)
    }
  }
  return (
    <div className="exportar">
      <div className="exportar-botoes" role="group" aria-label="Exportar relatório">
        <button type="button" className="btn" onClick={() => gerar('pdf')} disabled={!!gerando}>
          <FileText size={16} aria-hidden="true" />
          {gerando === 'pdf' ? 'Gerando PDF…' : 'Exportar PDF'}
        </button>
        <button type="button" className="btn" onClick={() => gerar('excel')} disabled={!!gerando}>
          <FileSpreadsheet size={16} aria-hidden="true" />
          {gerando === 'excel' ? 'Gerando Excel…' : 'Exportar Excel'}
        </button>
      </div>
      {erro && (
        <p className="note bad" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

export function Relatorios() {
  const maior = Math.max(...naoConformidadesPorGrupo.map((g) => g.total))
  const total = naoConformidadesPorGrupo.reduce((a, g) => a + g.total, 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Relatórios</h1>
          <p className="sub">
            {ORIGEM === 'demo'
              ? 'Últimas oito semanas. Os números são de demonstração e passam a vir do sistema integrado quando a API for ligada.'
              : 'Últimas oito semanas, calculadas a partir das vistorias do sistema integrado.'}
          </p>
        </div>
        <Exportar />
      </div>

      <div className="charts">
        <section className="sheet chart">
          <h2>Vistorias concluídas por semana</h2>
          <p className="lede">A semana de {semanas[ULTIMA]} ainda está em curso.</p>
          <Barras />
        </section>

        <section className="sheet chart">
          <h2>{SERIE2.titulo}</h2>
          <p className="lede">{SERIE2.descricao}</p>
          <Linha />
        </section>

        <section className="sheet chart">
          <h2>Não conformidades por grupo</h2>
          <p className="lede">{total} apontamentos no período.</p>
          {naoConformidadesPorGrupo.map((g) => (
            <div className="hbar" key={g.grupo} title={`${g.grupo}: ${g.total} (${Math.round((g.total / total) * 100)}%)`}>
              <span>{g.grupo}</span>
              <span className="track">
                <i style={{ width: `${(g.total / maior) * 100}%` }} />
              </span>
              <span className="mono">{g.total}</span>
            </div>
          ))}
        </section>

        <section className="sheet chart">
          <h2>Os mesmos números, em tabela</h2>
          <p className="lede">Para conferir valores exatos ou copiar.</p>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Semana de</th>
                  <th>Vistorias</th>
                  <th>{SERIE2.unidade[0].toUpperCase() + SERIE2.unidade.slice(1)}</th>
                </tr>
              </thead>
              <tbody>
                {semanas.map((s, k) => (
                  <tr key={s}>
                    <td>
                      {s}
                      {k === ULTIMA ? ' (em curso)' : ''}
                    </td>
                    <td className="mono">{vistoriasPorSemana[k]}</td>
                    <td className="mono">{serie2PorSemana[k]}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}
