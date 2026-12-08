import { Plus, QrCode } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { NovoLocal } from '../components/NovoLocal'
import { Punch } from '../components/Punch'
import { QrLocal } from '../components/QrLocal'
import { Situacao } from '../components/Situacao'
import { HOJE, locais, MESES } from '../data/base'
import { useStore } from '../data/store'
import type { Local } from '../data/types'

type Filtro = 'todos' | 'vencidos' | 'em_dia'

export function Locais() {
  const { vistorias } = useStore()
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [busca, setBusca] = useState('')
  const [qrDe, setQrDe] = useState<Local | null>(null)
  // muda quando um local é cadastrado, para a lista (lida de base.ts) ser refeita
  const [cadastrados, setCadastrados] = useState(0)
  const dlgQr = useRef<HTMLDialogElement>(null)
  const dlgNovo = useRef<HTMLDialogElement>(null)

  const abrirQr = (l: Local) => {
    setQrDe(l)
    dlgQr.current?.showModal()
  }

  const linhas = useMemo(
    () =>
      locais
        .map((l) => ({
          l,
          v: vistorias.find((x) => x.localId === l.id),
          vencidos: l.meses.filter((m) => m === 'vencida').length,
          feitos: l.meses.filter((m) => m === 'feita').length,
        }))
        .filter(({ l, vencidos }) => {
          if (filtro === 'vencidos' && vencidos === 0) return false
          if (filtro === 'em_dia' && vencidos > 0) return false
          const q = busca.trim().toLowerCase()
          return !q || `${l.nome} ${l.bairro} ${l.id}`.toLowerCase().includes(q)
        }),
    // `cadastrados` refaz a lista depois de um cadastro
    [vistorias, filtro, busca, cadastrados],
  )

  const comVencido = locais.filter((l) => l.meses.includes('vencida')).length

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Locais</h1>
          <p className="sub">
            Cada local com a sua etiqueta: um furo por mês vistoriado, célula vermelha quando o mês venceu sem vistoria. O QR Code de cada local abre o checklist dele no celular.
          </p>
        </div>
        <button type="button" className="btn primary" onClick={() => dlgNovo.current?.showModal()}>
          <Plus size={16} aria-hidden="true" />
          Novo estabelecimento
        </button>
      </div>

      <NovoLocal
        ref={dlgNovo}
        aoCriar={(l) => {
          setCadastrados((n) => n + 1)
          setBusca('')
          setFiltro('todos')
          abrirQr(l)
        }}
      />
      <QrLocal ref={dlgQr} local={qrDe} />

      <div className="filters">
        <div className="seg" role="tablist" aria-label="Filtro de locais">
          <button type="button" role="tab" aria-selected={filtro === 'todos'} onClick={() => setFiltro('todos')}>
            Todos<span className="n">{locais.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={filtro === 'vencidos'} onClick={() => setFiltro('vencidos')}>
            Com mês vencido<span className="n">{comVencido}</span>
          </button>
          <button type="button" role="tab" aria-selected={filtro === 'em_dia'} onClick={() => setFiltro('em_dia')}>
            Em dia<span className="n">{locais.length - comVencido}</span>
          </button>
        </div>
        <span className="grow" />
        <label>
          <span className="sr-only">Buscar local</span>
          <input className="select" type="search" placeholder="Nome, bairro ou código" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
      </div>

      <div className="sheet table-wrap">
        {linhas.length === 0 ? (
          <div className="empty">
            <strong>Nenhum local encontrado</strong>
            Confira a grafia ou limpe a busca para ver todos os locais.
          </div>
        ) : (
          <table className="data stack">
            <thead>
              <tr>
                <th>Local</th>
                <th>Endereço</th>
                <th>Raio de check-in</th>
                <th>Vistoria de hoje</th>
                <th>Vistoriados no ano</th>
                <th>Etiqueta do ano</th>
                <th>
                  <span className="sr-only">QR Code</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ l, v, feitos }) => (
                <tr key={l.id}>
                  <td className="c-local">
                    <span className="strong">{l.nome}</span>
                    <span className="code">{l.id}</span>
                  </td>
                  <td className="hide-sm">
                    {l.endereco}
                    <span className="code sans">{l.bairro}</span>
                  </td>
                  <td className="mono c-a" data-l="raio">
                    {l.raioM} m
                  </td>
                  <td className="c-b c-span2">
                    {v ? (
                      <span className="inline">
                        <Situacao v={v} notas={false} />
                        <span className="mono">{v.checkout ?? v.checkin?.hora ?? v.previsto}</span>
                      </span>
                    ) : (
                      <span className="note">Sem vistoria hoje</span>
                    )}
                  </td>
                  <td className="mono hide-sm">{feitos + (l.meses[HOJE.mesAtual] !== 'feita' && (v?.situacao === 'concluida' || v?.situacao === 'andamento') ? 1 : 0)} de {HOJE.mesAtual + 1}
                    <span className="sr-only"> meses até {MESES[HOJE.mesAtual]}</span>
                  </td>
                  <td className="c-punch">
                    <Punch meses={l.meses} hoje={v?.situacao} />
                  </td>
                  <td className="c-abrir">
                    <button type="button" className="btn sm" onClick={() => abrirQr(l)} aria-label={`QR Code de ${l.nome}`}>
                      <QrCode size={14} aria-hidden="true" />
                      QR
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
