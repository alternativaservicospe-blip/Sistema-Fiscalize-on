// Exportação dos relatórios em PDF e Excel, no padrão visual do Fiscalize ON:
// tinta quase preta (--ink), amarelo de marca (--tag) nas ênfases, papel branco e linhas claras.
// As bibliotecas (jsPDF, write-excel-file) só carregam quando alguém exporta.

export interface DadosRelatorio {
  empresa: string | null
  /** 'sistema-integrado' ou 'demo' */
  origem: string
  /** quando os dados foram copiados do sistema integrado (ISO), se houver */
  copiaDe: string | null
  semanas: string[]
  /** índice da semana ainda em curso (a última) */
  emCurso: number
  vistorias: number[]
  serie2: { titulo: string; unidade: string; descricao: string; valores: number[] }
  naoConformidades: { grupo: string; total: number }[]
}

// cores do app (styles/app.css), em hexadecimal para o PDF e o Excel
const COR = {
  ink: '#1D1C18',
  ink2: '#4A4843',
  ink3: '#6E6C66',
  tag: '#FFD60A',
  tagSoft: '#FFF5C4',
  linha: '#D7DADE',
  linhaSuave: '#E9EBEE',
  fundo: '#F3F4F6',
  branco: '#FFFFFF',
}

const hoje = () => new Date()
const dataHora = (d: Date) => d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const nomeArquivo = (ext: string) => `fiscalize-on-relatorio-${hoje().toISOString().slice(0, 10)}.${ext}`
const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** Baixa o arquivo (sem abrir o PDF numa aba nova). */
function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Os números de cima do relatório (iguais no PDF e no Excel). */
function indicadores(d: DadosRelatorio) {
  const fechadas = d.vistorias.filter((_, k) => k !== d.emCurso)
  const totalNc = soma(d.naoConformidades.map((g) => g.total))
  const ultimaFechada = d.emCurso > 0 ? d.serie2.valores[d.emCurso - 1] : d.serie2.valores.at(-1) ?? 0
  return [
    { rotulo: 'Vistorias no período', valor: String(soma(d.vistorias)), nota: `${d.semanas.length} semanas` },
    { rotulo: 'Média por semana', valor: String(Math.round(soma(fechadas) / Math.max(1, fechadas.length))), nota: 'semanas fechadas' },
    { rotulo: d.serie2.titulo, valor: `${ultimaFechada}%`, nota: 'última semana fechada' },
    { rotulo: 'Não conformidades', valor: String(totalNc), nota: `${d.naoConformidades.length} grupos` },
  ]
}

const origemTexto = (d: DadosRelatorio) =>
  d.origem === 'demo' ? 'Dados de demonstração' : `Dados do sistema integrado${d.copiaDe ? `, cópia de ${dataHora(new Date(d.copiaDe))}` : ''}`

// ───────────────────────── PDF ─────────────────────────

export async function exportarPdf(d: DadosRelatorio) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const L = 210
  const MX = 14
  const larg = L - MX * 2
  const gerado = hoje()

  const cor = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)] as [number, number, number]
  const preencher = (hex: string) => doc.setFillColor(...cor(hex))
  const tracar = (hex: string) => doc.setDrawColor(...cor(hex))
  const tinta = (hex: string) => doc.setTextColor(...cor(hex))
  const fonte = (tam: number, peso: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', peso)
    doc.setFontSize(tam)
  }

  // ── cabeçalho: faixa escura, marca amarela, fio amarelo embaixo ──
  preencher(COR.ink)
  doc.rect(0, 0, L, 30, 'F')
  preencher(COR.tag)
  doc.roundedRect(MX, 9, 12, 12, 2, 2, 'F')
  // o "check" da marca
  tracar(COR.ink)
  doc.setLineWidth(1.1)
  doc.lines([[2.4, 2.4], [5, -5.2]], MX + 3.2, 15.2)
  fonte(17, 'bold')
  tinta(COR.tag)
  doc.text('Fiscalize ON', MX + 16, 17.4)
  fonte(8)
  tinta(COR.linha)
  doc.text('Fiscalização em campo, ao vivo', MX + 16, 22.2)
  fonte(11, 'bold')
  tinta(COR.branco)
  doc.text('Relatório de fiscalização', L - MX, 15.5, { align: 'right' })
  fonte(8)
  tinta(COR.linha)
  doc.text(`Gerado em ${dataHora(gerado)}`, L - MX, 21, { align: 'right' })
  preencher(COR.tag)
  doc.rect(0, 30, L, 1.4, 'F')

  // ── título ──
  let y = 44
  fonte(16, 'bold')
  tinta(COR.ink)
  doc.text(`Últimas ${d.semanas.length} semanas`, MX, y)
  fonte(9)
  tinta(COR.ink2)
  y += 6
  doc.text([d.empresa, origemTexto(d)].filter(Boolean).join('  ·  '), MX, y)
  if (d.emCurso >= 0) {
    y += 4.5
    tinta(COR.ink3)
    doc.text(`A semana de ${d.semanas[d.emCurso]} ainda está em curso.`, MX, y)
  }

  // ── indicadores: 4 cartões com fio amarelo no topo ──
  y += 7
  const gap = 4
  const cw = (larg - gap * 3) / 4
  indicadores(d).forEach((k, i) => {
    const x = MX + i * (cw + gap)
    preencher(COR.branco)
    tracar(COR.linha)
    doc.setLineWidth(0.3)
    doc.roundedRect(x, y, cw, 24, 1.5, 1.5, 'FD')
    preencher(COR.tag)
    doc.rect(x, y, cw, 1.6, 'F')
    fonte(7.5)
    tinta(COR.ink2)
    doc.text(doc.splitTextToSize(k.rotulo, cw - 8)[0], x + 4, y + 7.5)
    fonte(17, 'bold')
    tinta(COR.ink)
    doc.text(k.valor, x + 4, y + 16.5)
    fonte(7)
    tinta(COR.ink3)
    doc.text(k.nota, x + 4, y + 21)
  })
  y += 32

  // ── moldura de seção ──
  const secao = (titulo: string, sub: string, altura: number) => {
    preencher(COR.branco)
    tracar(COR.linha)
    doc.setLineWidth(0.3)
    doc.roundedRect(MX, y, larg, altura, 1.5, 1.5, 'FD')
    fonte(11, 'bold')
    tinta(COR.ink)
    doc.text(titulo, MX + 5, y + 8)
    fonte(8)
    tinta(COR.ink3)
    doc.text(sub, MX + 5, y + 13)
    const topo = y + 17
    y += altura + 6
    return topo
  }

  // ── gráfico de barras: vistorias por semana ──
  {
    const topo = secao('Vistorias concluídas por semana', 'Barra amarela: a semana com mais vistorias. Tracejada: semana em curso.', 74)
    const gx = MX + 14
    const gw = larg - 22
    const gh = 42
    const base = topo + gh
    const max = Math.max(...d.vistorias, 1)
    const passo = Math.max(10, Math.ceil(max / 4 / 10) * 10)
    const teto = Math.ceil((max * 1.1) / passo) * passo
    fonte(7)
    for (let v = 0; v <= teto; v += passo) {
      const yy = base - (v / teto) * gh
      tracar(COR.linhaSuave)
      doc.setLineWidth(0.2)
      doc.line(gx, yy, gx + gw, yy)
      tinta(COR.ink3)
      doc.text(String(v), gx - 2, yy + 1, { align: 'right' })
    }
    const slot = gw / d.vistorias.length
    const bw = Math.min(14, slot * 0.62)
    const maior = d.vistorias.indexOf(max)
    d.vistorias.forEach((v, k) => {
      const h = (v / teto) * gh
      const x = gx + slot * k + (slot - bw) / 2
      if (k === d.emCurso) {
        preencher(COR.fundo)
        tracar(COR.ink3)
        doc.setLineWidth(0.3)
        doc.setLineDashPattern([1, 1], 0)
        doc.rect(x, base - h, bw, h, 'FD')
        doc.setLineDashPattern([], 0)
      } else {
        preencher(k === maior ? COR.tag : COR.ink)
        doc.rect(x, base - h, bw, h, 'F')
      }
      fonte(7, 'bold')
      tinta(COR.ink)
      doc.text(String(v), x + bw / 2, base - h - 1.5, { align: 'center' })
      fonte(7)
      tinta(COR.ink2)
      doc.text(d.semanas[k], x + bw / 2, base + 4.5, { align: 'center' })
    })
    tracar(COR.ink)
    doc.setLineWidth(0.4)
    doc.line(gx, base, gx + gw, base)
  }

  // ── gráfico de linha: série 2 (percentual) ──
  {
    const topo = secao(d.serie2.titulo, d.serie2.descricao, 66)
    const gx = MX + 14
    const gw = larg - 26
    const gh = 34
    const base = topo + gh
    // semana em curso sem nenhuma vistoria: não tem percentual (não é queda para 0%)
    const vazia = (k: number) => k === d.emCurso && !d.vistorias[k]
    const validos = d.serie2.valores.filter((_, k) => !vazia(k))
    const menor = Math.min(...(validos.length ? validos : [100]))
    const min = Math.max(0, Math.min(75, Math.floor((menor - 5) / 10) * 10))
    const yv = (v: number) => base - ((v - min) / (100 - min)) * gh
    const xk = (k: number) => gx + (gw / Math.max(1, d.serie2.valores.length - 1)) * k
    fonte(7)
    for (let v = min; v <= 100; v += min >= 50 ? 10 : 25) {
      tracar(COR.linhaSuave)
      doc.setLineWidth(0.2)
      doc.line(gx, yv(v), gx + gw, yv(v))
      tinta(COR.ink3)
      doc.text(`${v}%`, gx - 2, yv(v) + 1, { align: 'right' })
    }
    tracar(COR.ink)
    doc.setLineWidth(0.7)
    for (let k = 1; k < d.serie2.valores.length; k++) {
      if (vazia(k) || vazia(k - 1)) continue
      // até a semana em curso: tracejado (o número ainda vai mudar)
      if (k === d.emCurso) doc.setLineDashPattern([1.2, 1], 0)
      doc.line(xk(k - 1), yv(d.serie2.valores[k - 1]), xk(k), yv(d.serie2.valores[k]))
      doc.setLineDashPattern([], 0)
    }
    d.serie2.valores.forEach((v, k) => {
      if (vazia(k)) {
        fonte(7)
        tinta(COR.ink3)
        doc.text('sem vistorias', xk(k), base - 2, { align: 'center' })
      } else {
        preencher(k === d.emCurso ? COR.branco : COR.tag)
        tracar(COR.ink)
        doc.setLineWidth(0.4)
        doc.circle(xk(k), yv(v), 1.3, 'FD')
        fonte(6.5, 'bold')
        tinta(COR.ink)
        doc.text(`${v}%`, xk(k), yv(v) - 2.6, { align: 'center' })
      }
      fonte(7)
      tinta(COR.ink2)
      doc.text(d.semanas[k], xk(k), base + 5, { align: 'center' })
    })
  }

  // ── não conformidades por grupo: barras horizontais amarelas ──
  if (d.naoConformidades.length) {
    const altura = 22 + d.naoConformidades.length * 8
    if (y + altura > 280) {
      doc.addPage()
      y = 20
    }
    const total = soma(d.naoConformidades.map((g) => g.total))
    let yy = secao('Não conformidades por grupo', `${total} apontamentos no período.`, altura) + 1
    const maior = Math.max(...d.naoConformidades.map((g) => g.total), 1)
    const rot = 62
    const trilho = larg - rot - 30
    for (const g of d.naoConformidades) {
      fonte(8.5)
      tinta(COR.ink)
      doc.text(doc.splitTextToSize(g.grupo, rot - 4)[0], MX + 5, yy + 3.2)
      preencher(COR.fundo)
      doc.roundedRect(MX + rot, yy, trilho, 4.6, 1, 1, 'F')
      preencher(COR.tag)
      doc.roundedRect(MX + rot, yy, Math.max(1.5, (g.total / maior) * trilho), 4.6, 1, 1, 'F')
      fonte(8.5, 'bold')
      doc.text(`${g.total}`, MX + rot + trilho + 4, yy + 3.4)
      fonte(7.5)
      tinta(COR.ink3)
      doc.text(`${Math.round((g.total / Math.max(1, total)) * 100)}%`, MX + larg - 5, yy + 3.4, { align: 'right' })
      yy += 8
    }
  }

  // ── tabela com os números exatos ──
  if (y > 230) {
    doc.addPage()
    y = 20
  }
  fonte(11, 'bold')
  tinta(COR.ink)
  doc.text('Os mesmos números, em tabela', MX, y + 2)
  autoTable(doc, {
    startY: y + 5,
    margin: { left: MX, right: MX },
    head: [['Semana de', 'Vistorias', d.serie2.unidade[0].toUpperCase() + d.serie2.unidade.slice(1)]],
    body: d.semanas.map((s, k) => [`${s}${k === d.emCurso ? ' (em curso)' : ''}`, String(d.vistorias[k]), k === d.emCurso && !d.vistorias[k] ? '—' : `${d.serie2.valores[k]}%`]),
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, textColor: cor(COR.ink), cellPadding: { top: 2.2, bottom: 2.2, left: 4, right: 4 }, lineColor: cor(COR.linhaSuave), lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: cor(COR.ink), textColor: cor(COR.tag), fontStyle: 'bold', lineWidth: 0 },
    alternateRowStyles: { fillColor: cor(COR.fundo) },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    // títulos das colunas de número alinhados com os números
    didParseCell: (c) => {
      if (c.section === 'head' && c.column.index > 0) c.cell.styles.halign = 'right'
    },
  })

  // ── rodapé em todas as páginas ──
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    tracar(COR.linha)
    doc.setLineWidth(0.3)
    doc.line(MX, 286, L - MX, 286)
    preencher(COR.tag)
    doc.rect(MX, 285.4, 10, 1.2, 'F')
    fonte(7.5)
    tinta(COR.ink3)
    doc.text(`Fiscalize ON  ·  ${origemTexto(d)}  ·  gerado em ${dataHora(gerado)}`, MX, 291)
    doc.text(`Página ${p} de ${paginas}`, L - MX, 291, { align: 'right' })
  }

  baixar(doc.output('blob'), nomeArquivo('pdf'))
}

// ───────────────────────── Excel ─────────────────────────

export async function exportarExcel(d: DadosRelatorio) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const gerado = hoje()
  const cab = (value: string) => ({ value, fontWeight: 'bold' as const, textColor: COR.tag, backgroundColor: COR.ink })
  const titulo = (value: string, span: number) => [
    { value, fontWeight: 'bold' as const, fontSize: 16, textColor: COR.tag, backgroundColor: COR.ink, columnSpan: span, height: 30, alignVertical: 'center' as const },
    ...Array(span - 1).fill(null),
  ]
  const faixa = (span: number) => [{ value: '', backgroundColor: COR.tag, columnSpan: span, height: 4 }, ...Array(span - 1).fill(null)]
  const nota = (value: string, span: number) => [{ value, textColor: COR.ink3, fontStyle: 'italic' as const, columnSpan: span }, ...Array(span - 1).fill(null)]
  const zebra = (k: number) => (k % 2 ? { backgroundColor: COR.fundo } : {})

  const resumo = [
    titulo('Fiscalize ON — Relatório de fiscalização', 3),
    faixa(3),
    [{ value: 'Empresa', fontWeight: 'bold' as const, textColor: COR.ink2 }, { value: d.empresa ?? '—', columnSpan: 2 }, null],
    [{ value: 'Origem dos dados', fontWeight: 'bold' as const, textColor: COR.ink2 }, { value: origemTexto(d), columnSpan: 2 }, null],
    [{ value: 'Gerado em', fontWeight: 'bold' as const, textColor: COR.ink2 }, { value: dataHora(gerado), columnSpan: 2 }, null],
    [null, null, null],
    [cab('Indicador'), cab('Valor'), cab('Observação')],
    ...indicadores(d).map((k, i) => [
      { value: k.rotulo, ...zebra(i) },
      { value: k.valor, fontWeight: 'bold' as const, align: 'right' as const, ...zebra(i) },
      { value: k.nota, textColor: COR.ink3, ...zebra(i) },
    ]),
  ]

  const semanas = [
    titulo('Vistorias por semana', 3),
    faixa(3),
    [cab('Semana de'), cab('Vistorias'), cab(d.serie2.unidade[0].toUpperCase() + d.serie2.unidade.slice(1))],
    ...d.semanas.map((s, k) => [
      { value: `${s}${k === d.emCurso ? ' (em curso)' : ''}`, ...zebra(k) },
      { value: d.vistorias[k], type: Number, ...zebra(k) },
      k === d.emCurso && !d.vistorias[k] ? { value: '—', align: 'right' as const, ...zebra(k) } : { value: d.serie2.valores[k] / 100, type: Number, format: '0%', ...zebra(k) },
    ]),
    [
      { value: 'Total', fontWeight: 'bold' as const, topBorderStyle: 'medium', topBorderColor: COR.ink },
      { value: soma(d.vistorias), type: Number, fontWeight: 'bold' as const, topBorderStyle: 'medium', topBorderColor: COR.ink },
      { value: '', topBorderStyle: 'medium', topBorderColor: COR.ink },
    ],
    [null, null, null],
    nota(`${d.serie2.titulo}: ${d.serie2.descricao}`, 3),
  ]

  const totalNc = soma(d.naoConformidades.map((g) => g.total))
  const nc = [
    titulo('Não conformidades por grupo', 3),
    faixa(3),
    [cab('Grupo'), cab('Apontamentos'), cab('Participação')],
    ...d.naoConformidades.map((g, k) => [
      { value: g.grupo, ...zebra(k) },
      { value: g.total, type: Number, ...zebra(k) },
      { value: totalNc ? g.total / totalNc : 0, type: Number, format: '0%', ...zebra(k) },
    ]),
    [
      { value: 'Total', fontWeight: 'bold' as const, topBorderStyle: 'medium', topBorderColor: COR.ink },
      { value: totalNc, type: Number, fontWeight: 'bold' as const, topBorderStyle: 'medium', topBorderColor: COR.ink },
      { value: '', topBorderStyle: 'medium', topBorderColor: COR.ink },
    ],
  ]

  const blob = await writeExcelFile([
    { sheet: 'Resumo', data: resumo, columns: [{ width: 30 }, { width: 22 }, { width: 34 }] },
    { sheet: 'Semanas', data: semanas, columns: [{ width: 22 }, { width: 14 }, { width: 18 }] },
    { sheet: 'Não conformidades', data: nc, columns: [{ width: 34 }, { width: 16 }, { width: 16 }] },
  ]).toBlob()
  baixar(blob, nomeArquivo('xlsx'))
}
