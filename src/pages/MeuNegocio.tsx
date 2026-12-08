import { Check, Plus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ehAutonomo, locais, negocioApi, ORIGEM, reais, type Cliente, type Lancamento, type ResumoNegocio, type Servico } from '../data/base'
import { localPorId, useStore } from '../data/store'

type Aba = 'painel' | 'clientes' | 'servicos' | 'financeiro'
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'painel', rotulo: 'Painel' },
  { id: 'clientes', rotulo: 'Clientes' },
  { id: 'servicos', rotulo: 'Serviços' },
  { id: 'financeiro', rotulo: 'Financeiro' },
]
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
const hojeIso = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10)
const dataBr = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—')

/**
 * O ambiente do autônomo: clientes, serviços com preço, receitas, despesas e pagamentos.
 * Independente da operação de empresa: só o dono da conta de autônomo vê e mexe.
 */
export function MeuNegocio() {
  const { perfil } = useStore()
  const [params, setParams] = useSearchParams()
  const aba = (params.get('aba') as Aba) || 'painel'
  if (!ehAutonomo(perfil) || ORIGEM !== 'sistema-integrado') return <Navigate to="/" replace />

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Meu negócio</h1>
          <p className="sub">Clientes, serviços e dinheiro do seu trabalho como autônomo. Só você vê esta área.</p>
        </div>
      </div>
      <div className="filters">
        <div className="seg" role="tablist" aria-label="Áreas do negócio">
          {ABAS.map((a) => (
            <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} onClick={() => setParams(a.id === 'painel' ? {} : { aba: a.id })}>
              {a.rotulo}
            </button>
          ))}
        </div>
      </div>
      {aba === 'painel' && <Painel />}
      {aba === 'clientes' && <Clientes />}
      {aba === 'servicos' && <Servicos />}
      {aba === 'financeiro' && <Financeiro />}
    </>
  )
}

// ───────── painel ─────────

function Painel() {
  const [r, setR] = useState<ResumoNegocio | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    negocioApi
      .resumo()
      .then(setR)
      .catch((e) => setErro(msg(e)))
  }, [])
  if (erro) return <p className="note bad">{erro}</p>
  if (!r) return <p className="note">Carregando…</p>
  const saldo = r.receitasMes - r.despesasMes
  const cartoes: { rotulo: string; valor: string; nota?: string; tom?: string }[] = [
    { rotulo: 'Receitas do mês', valor: reais(r.receitasMes), nota: 'recebidas' },
    { rotulo: 'Despesas do mês', valor: reais(r.despesasMes), nota: 'pagas' },
    { rotulo: 'Saldo do mês', valor: reais(saldo), tom: saldo < 0 ? 'ruim' : 'ok' },
    { rotulo: 'A receber', valor: reais(r.aReceber), nota: r.aReceberVencido ? `${reais(r.aReceberVencido)} vencido` : 'nada vencido', tom: r.aReceberVencido ? 'ruim' : undefined },
    { rotulo: 'A pagar', valor: reais(r.aPagar) },
    { rotulo: 'Serviços realizados', valor: String(r.servicosRealizados), nota: `${r.servicosPendentes} pendentes` },
    { rotulo: 'Clientes', valor: String(r.clientes) },
    { rotulo: 'Relatórios enviados', valor: String(r.relatoriosEmitidos), nota: 'por link' },
  ]
  return (
    <div className="ng-painel">
      <ul className="ng-cartoes">
        {cartoes.map((c) => (
          <li key={c.rotulo} className={`sheet ${c.tom ?? ''}`}>
            <span>{c.rotulo}</span>
            <strong>{c.valor}</strong>
            {c.nota && <small>{c.nota}</small>}
          </li>
        ))}
      </ul>
      <section className="sheet ck-sec">
        <h2>Próximos atendimentos</h2>
        {r.proximos.length === 0 ? (
          <p className="note">Nada agendado. Agende em Ordens de serviço ou em Nova vistoria.</p>
        ) : (
          <ul className="oc-anteriores">
            {r.proximos.map((v) => (
              <li key={v.id}>
                <span className="mono">{v.previstoEm ? new Date(v.previstoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</span>
                <Link to={`/vistorias?v=${encodeURIComponent(v.id)}`}>{localPorId(v.localId).nome}</Link>
                <span className="pill neutra">{v.situacao === 'atrasada' ? 'Atrasada' : 'Agendada'}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="note">Para cobrar um atendimento feito, abra a vistoria e use "Cobrar". Para mandar o relatório ao cliente, "Compartilhar com o cliente".</p>
      </section>
    </div>
  )
}

// ───────── clientes ─────────

const CLIENTE_VAZIO = { nome: '', documento: '', telefone: '', email: '', endereco: '', observacoes: '' }

function Clientes() {
  const [lista, setLista] = useState<Cliente[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [editando, setEditando] = useState<Cliente | 'novo' | null>(null)
  const recarregar = () =>
    negocioApi
      .clientes()
      .then(setLista)
      .catch((e) => setErro(msg(e)))
  useEffect(() => {
    recarregar()
  }, [])

  return (
    <div className={`split${editando ? ' open' : ''}`}>
      <div className="sheet">
        <div className="sheet-head">
          <h2>Clientes</h2>
          <button type="button" className="btn sm primary" onClick={() => setEditando('novo')}>
            <Plus size={14} aria-hidden="true" /> Novo cliente
          </button>
        </div>
        {erro && <p className="note bad">{erro}</p>}
        {lista?.length === 0 && (
          <div className="empty">
            <strong>Nenhum cliente ainda</strong>
            Cadastre quem contrata o seu serviço e ligue os estabelecimentos de cada um.
          </div>
        )}
        {!!lista?.length && (
          <table className="aud-tabela os-tabela">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Contato</th>
                <th>Estabelecimentos</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id} className={!c.ativo ? 'ng-inativo' : undefined} onClick={() => setEditando(c)}>
                  <td>
                    {c.nome}
                    <small>{c.documento ?? (c.ativo ? '' : 'inativo')}</small>
                  </td>
                  <td>
                    {c.telefone ?? '—'}
                    <small>{c.email}</small>
                  </td>
                  <td>{c.locais.length ? c.locais.map((l) => l.nome).join(', ') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {editando && <FichaCliente c={editando === 'novo' ? null : editando} fechar={() => setEditando(null)} salvo={() => (setEditando(null), recarregar())} />}
    </div>
  )
}

function FichaCliente({ c, fechar, salvo }: { c: Cliente | null; fechar: () => void; salvo: () => void }) {
  const [d, setD] = useState(() => (c ? { ...CLIENTE_VAZIO, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? ''])) } : CLIENTE_VAZIO) as typeof CLIENTE_VAZIO)
  const [ligar, setLigar] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const campo = (k: keyof typeof CLIENTE_VAZIO) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })) })

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    try {
      if (c) await negocioApi.salvarCliente(c.id, d)
      else await negocioApi.novoCliente(d)
      salvo()
    } catch (x) {
      setErro(msg(x))
    }
  }
  const acao = async (f: () => Promise<unknown>) => {
    try {
      await f()
      salvo()
    } catch (x) {
      setErro(msg(x))
    }
  }

  return (
    <aside className="sheet drawer" aria-label={c ? c.nome : 'Novo cliente'}>
      <div className="drawer-head">
        <div className="row">
          <h2>{c ? c.nome : 'Novo cliente'}</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
      </div>
      <form className="vst-motivo" onSubmit={salvar}>
        <label className="field">
          Nome ou razão social
          <input {...campo('nome')} required maxLength={120} />
        </label>
        <div className="two">
          <label className="field">
            CPF ou CNPJ
            <input {...campo('documento')} maxLength={30} inputMode="numeric" />
          </label>
          <label className="field">
            Telefone
            <input {...campo('telefone')} maxLength={30} inputMode="tel" />
          </label>
        </div>
        <label className="field">
          E-mail
          <input type="email" {...campo('email')} maxLength={120} />
        </label>
        <label className="field">
          Endereço
          <input {...campo('endereco')} maxLength={200} />
        </label>
        <label className="field">
          Observações
          <textarea {...campo('observacoes')} rows={2} maxLength={1000} />
        </label>
        {erro && <p className="note bad">{erro}</p>}
        <div className="drawer-actions">
          <button type="submit" className="btn primary">
            Salvar
          </button>
          {c && (
            <button type="button" className="btn" onClick={() => acao(() => negocioApi.salvarCliente(c.id, { ativo: !c.ativo }))}>
              {c.ativo ? 'Desativar' : 'Reativar'}
            </button>
          )}
        </div>
      </form>
      {c && (
        <section>
          <h3>Estabelecimentos deste cliente</h3>
          {c.locais.length > 0 && (
            <ul className="oc-anteriores">
              {c.locais.map((l) => (
                <li key={l.id}>
                  <span>{l.nome}</span>
                  <span />
                  <button type="button" className="btn sm" onClick={() => acao(() => negocioApi.ligarLocal(c.id, l.id, true))}>
                    Soltar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="oc-comentar">
            <select value={ligar} onChange={(e) => setLigar(e.target.value)} aria-label="Estabelecimento para ligar">
              <option value="">Ligar um estabelecimento</option>
              {locais
                .filter((l) => !c.locais.some((x) => x.id === l.id))
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
            </select>
            <button type="button" className="btn sm" disabled={!ligar} onClick={() => acao(() => negocioApi.ligarLocal(c.id, ligar))}>
              Ligar
            </button>
          </div>
        </section>
      )}
    </aside>
  )
}

// ───────── serviços ─────────

function Servicos() {
  const [lista, setLista] = useState<Servico[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [d, setD] = useState({ nome: '', descricao: '', preco: '', duracaoMin: '60' })
  const recarregar = () =>
    negocioApi
      .servicos()
      .then(setLista)
      .catch((e) => setErro(msg(e)))
  useEffect(() => {
    recarregar()
  }, [])
  const criar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    try {
      await negocioApi.novoServico({ ...d, duracaoMin: Number(d.duracaoMin) })
      setD({ nome: '', descricao: '', preco: '', duracaoMin: '60' })
      recarregar()
    } catch (x) {
      setErro(msg(x))
    }
  }
  const alternar = async (s: Servico) => {
    await negocioApi.salvarServico(s.id, { ativo: !s.ativo }).catch((x) => setErro(msg(x)))
    recarregar()
  }

  return (
    <div className="emp-duas">
      <form className="sheet ck-sec" onSubmit={criar}>
        <h2>Novo serviço</h2>
        <label className="field">
          Nome
          <input value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} required maxLength={120} placeholder="Ex.: Vistoria de entrega de imóvel" />
        </label>
        <div className="two">
          <label className="field">
            Preço (R$)
            <input value={d.preco} onChange={(e) => setD({ ...d, preco: e.target.value })} required inputMode="decimal" placeholder="350,00" />
          </label>
          <label className="field">
            Duração (min)
            <input type="number" min={0} max={1440} value={d.duracaoMin} onChange={(e) => setD({ ...d, duracaoMin: e.target.value })} />
          </label>
        </div>
        <label className="field">
          Descrição (opcional)
          <input value={d.descricao} onChange={(e) => setD({ ...d, descricao: e.target.value })} maxLength={500} />
        </label>
        {erro && <p className="note bad">{erro}</p>}
        <button type="submit" className="btn primary">
          <Plus size={15} aria-hidden="true" /> Cadastrar serviço
        </button>
      </form>
      <section className="sheet ck-sec">
        <h2>Seus serviços</h2>
        {lista?.length === 0 && <p className="note">Nenhum serviço ainda. O preço daqui é sugerido ao cobrar uma vistoria.</p>}
        <ul className="emp-lista">
          {lista?.map((s) => (
            <li key={s.id} className={!s.ativo ? 'ng-inativo' : undefined}>
              <span className="emp-lista-info">
                <strong>{s.nome}</strong>
                <small>
                  {reais(s.preco)} · {s.duracaoMin} min{s.descricao ? ` · ${s.descricao}` : ''}
                </small>
              </span>
              <button type="button" className="btn sm" onClick={() => alternar(s)}>
                {s.ativo ? 'Desativar' : 'Reativar'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

// ───────── financeiro ─────────

type FiltroFin = 'pendentes' | 'pagos' | 'cancelados' | 'todos'

function Financeiro() {
  const [lista, setLista] = useState<Lancamento[] | null>(null)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<FiltroFin>('pendentes')
  const [novo, setNovo] = useState(false)
  const recarregar = () =>
    negocioApi
      .lancamentos()
      .then(setLista)
      .catch((e) => setErro(msg(e)))
  useEffect(() => {
    recarregar()
    negocioApi
      .clientes()
      .then(setClientes)
      .catch(() => {})
  }, [])
  const nomeCliente = (id: string | null) => clientes.find((c) => c.id === id)?.nome ?? null
  const visiveis = (lista ?? []).filter((l) =>
    filtro === 'todos' ? true : filtro === 'pendentes' ? l.status === 'pendente' : filtro === 'pagos' ? l.status === 'pago' : l.status === 'cancelado',
  )

  const pagar = async (l: Lancamento) => {
    const forma = window.prompt(`Como foi ${l.tipo === 'receita' ? 'recebido' : 'pago'}? (Pix, dinheiro, cartão, boleto)`, 'Pix')
    if (forma === null) return
    await negocioApi.pagar(l.id, forma).catch((x) => setErro(msg(x)))
    recarregar()
  }
  const cancelar = async (l: Lancamento) => {
    const motivo = window.prompt('Motivo do cancelamento (fica no histórico):')
    if (!motivo) return
    await negocioApi.cancelar(l.id, motivo).catch((x) => setErro(msg(x)))
    recarregar()
  }

  return (
    <div className={`split${novo ? ' open' : ''}`}>
      <div className="sheet">
        <div className="sheet-head">
          <div className="seg" role="tablist" aria-label="Situação">
            {(['pendentes', 'pagos', 'cancelados', 'todos'] as FiltroFin[]).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filtro === f} onClick={() => setFiltro(f)}>
                {f[0].toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <button type="button" className="btn sm primary" onClick={() => setNovo(true)}>
            <Plus size={14} aria-hidden="true" /> Lançar
          </button>
        </div>
        {erro && <p className="note bad">{erro}</p>}
        {lista && visiveis.length === 0 && <div className="empty">Nada por aqui.</div>}
        {visiveis.length > 0 && (
          <table className="aud-tabela">
            <thead>
              <tr>
                <th>Vencimento</th>
                <th>Descrição</th>
                <th>Valor</th>
                <th>Situação</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => {
                const vencido = l.status === 'pendente' && l.vencimento < hojeIso()
                return (
                  <tr key={l.id}>
                    <td className={`mono${vencido ? ' oc-vencida' : ''}`}>{dataBr(l.vencimento)}</td>
                    <td>
                      {l.descricao}
                      <small>
                        {[l.categoria, nomeCliente(l.clienteId), l.vistoriaId ? 'cobrança de vistoria' : null].filter(Boolean).join(' · ')}
                        {l.motivoCancelamento ? ` · cancelado: ${l.motivoCancelamento}` : ''}
                      </small>
                    </td>
                    <td className={`mono ng-valor ${l.tipo}`}>
                      {l.tipo === 'despesa' ? '−' : '+'} {reais(l.valor)}
                    </td>
                    <td>
                      {l.status === 'pago' ? `Pago ${dataBr(l.pagoEm)}` : l.status === 'cancelado' ? 'Cancelado' : vencido ? 'Vencido' : 'Pendente'}
                      {l.formaPagamento && <small>{l.formaPagamento}</small>}
                    </td>
                    <td>
                      {l.status === 'pendente' && (
                        <span className="ng-acoes">
                          <button type="button" className="btn sm" onClick={() => pagar(l)}>
                            <Check size={13} aria-hidden="true" /> {l.tipo === 'receita' ? 'Recebi' : 'Paguei'}
                          </button>
                          <button type="button" className="icon-btn" onClick={() => cancelar(l)} aria-label="Cancelar lançamento" title="Cancelar">
                            <X size={14} />
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {novo && <NovoLancamento clientes={clientes} fechar={() => setNovo(false)} salvo={() => (setNovo(false), recarregar())} />}
    </div>
  )
}

function NovoLancamento({ clientes, fechar, salvo }: { clientes: Cliente[]; fechar: () => void; salvo: () => void }) {
  const [d, setD] = useState({ tipo: 'receita' as 'receita' | 'despesa', descricao: '', valor: '', categoria: '', clienteId: '', vencimento: hojeIso(), pago: false, formaPagamento: 'Pix' })
  const [erro, setErro] = useState<string | null>(null)
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    try {
      await negocioApi.lancar({ ...d, clienteId: d.clienteId || undefined })
      salvo()
    } catch (x) {
      setErro(msg(x))
    }
  }
  return (
    <aside className="sheet drawer" aria-label="Novo lançamento">
      <div className="drawer-head">
        <div className="row">
          <h2>Novo lançamento</h2>
          <button type="button" className="icon-btn" onClick={fechar} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
      </div>
      <form className="vst-motivo" onSubmit={enviar}>
        <div className="seg" role="radiogroup" aria-label="Tipo">
          {(['receita', 'despesa'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={d.tipo === t} aria-pressed={d.tipo === t} onClick={() => setD({ ...d, tipo: t })}>
              {t === 'receita' ? 'Receita' : 'Despesa'}
            </button>
          ))}
        </div>
        <label className="field">
          Descrição
          <input value={d.descricao} onChange={(e) => setD({ ...d, descricao: e.target.value })} required maxLength={200} placeholder={d.tipo === 'receita' ? 'Ex.: Vistoria apto 302' : 'Ex.: Combustível'} />
        </label>
        <div className="two">
          <label className="field">
            Valor (R$)
            <input value={d.valor} onChange={(e) => setD({ ...d, valor: e.target.value })} required inputMode="decimal" placeholder="0,00" />
          </label>
          <label className="field">
            Vencimento
            <input type="date" value={d.vencimento} onChange={(e) => setD({ ...d, vencimento: e.target.value })} required />
          </label>
        </div>
        <div className="two">
          <label className="field">
            Categoria (opcional)
            <input value={d.categoria} onChange={(e) => setD({ ...d, categoria: e.target.value })} maxLength={60} />
          </label>
          <label className="field">
            Cliente (opcional)
            <select value={d.clienteId} onChange={(e) => setD({ ...d, clienteId: e.target.value })}>
              <option value="">—</option>
              {clientes
                .filter((c) => c.ativo)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label className="ed-check">
          <input type="checkbox" checked={d.pago} onChange={(e) => setD({ ...d, pago: e.target.checked })} />
          Já {d.tipo === 'receita' ? 'recebido' : 'pago'}
        </label>
        {d.pago && (
          <label className="field">
            Forma
            <input value={d.formaPagamento} onChange={(e) => setD({ ...d, formaPagamento: e.target.value })} maxLength={40} />
          </label>
        )}
        {erro && <p className="note bad">{erro}</p>}
        <button type="submit" className="btn primary">
          Lançar
        </button>
      </form>
    </aside>
  )
}
