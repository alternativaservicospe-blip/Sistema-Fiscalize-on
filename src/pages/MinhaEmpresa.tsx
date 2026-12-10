import { ArrowLeft, ArrowRight, Building2, Check, KeyRound, ListChecks, MapPin, Pencil, Plus, QrCode, RefreshCw, Send, Trash2, UserRound, Users } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { capaDoLocal, capaDoSegmento } from '../campo/comum'
import { QrLocal } from '../components/QrLocal'
import { SemApi } from '../components/SemApi'
import { SeletorSegmentos } from '../components/SeletorSegmentos'
import { modeloDaBiblioteca } from '../data/biblioteca'
import { modeloSugerido } from '../data/segmentos'
import { api, empresa as apiEmpresa, locais, ONLINE, ORIGEM, SEGMENTOS, supervisao, type Conta, type Empresa, type Envio, type ModeloChecklist } from '../data/base'
import { fiscalPorId, useStore } from '../data/store'
import type { Local } from '../data/types'

const PASSOS = [
  { n: 1, titulo: 'Empresa', Icone: Building2 },
  { n: 2, titulo: 'Equipe', Icone: Users },
  { n: 3, titulo: 'Estabelecimentos', Icone: MapPin },
  { n: 4, titulo: 'Checklists', Icone: ListChecks },
] as const
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** Senha provisória fácil de ditar: sem letras que se confundem (l, 1, O, 0). */
function gerarSenha() {
  const letras = 'abcdefghjkmnpqrstuvwxyz'
  const numeros = '23456789'
  const r = new Uint32Array(8)
  crypto.getRandomValues(r)
  return [...r].map((x, i) => (i < 5 ? letras : numeros)[x % (i < 5 ? letras.length : numeros.length)]).join('')
}

/**
 * Cadastro da empresa pelo responsável, antes da operação começar: a empresa e os segmentos,
 * o acesso dos fiscais (e-mail e senha provisória) e os estabelecimentos, cada um já com QR Code.
 */
export function MinhaEmpresa() {
  const { perfil, sair } = useStore()
  const ir = useNavigate()
  const [params, setParams] = useSearchParams()
  const [dados, setDados] = useState<{ empresa: Empresa | null; contas: Conta[] } | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    apiEmpresa
      .obter()
      .then(setDados)
      .catch((e) => setErro(msg(e)))
  }, [])

  if (!perfil || (perfil.papel !== 'central' && perfil.papel !== 'gerente')) return <Navigate to="/" replace />
  if (ORIGEM !== 'sistema-integrado') return <SemApi titulo="O cadastro da empresa precisa da API" />
  if (erro) return <p className="note bad">{erro}</p>
  if (!dados) return <p className="note">Carregando…</p>

  if (!dados.empresa && ONLINE)
    return (
      <div className="sheet empty">
        <strong>A empresa vem do sistema integrado</strong>
        No Fiscalize ON online, a equipe e os estabelecimentos são os do sistema integrado. Para incluir ou mudar alguém ou algum local, use o sistema integrado: a mudança aparece aqui na próxima atualização da cópia.
      </div>
    )
  if (!dados.empresa)
    return (
      <div className="emp-vazio sheet">
        <img src="/img/entrada.jpg" alt="" />
        <div>
          <h1>Nenhuma empresa cadastrada</h1>
          <p className="sub">
            O cadastro é feito pelo responsável, na tela de entrada: "Primeira vez aqui? Cadastre a sua empresa". Você está usando um usuário de teste copiado do sistema integrado.
          </p>
          <button type="button" className="btn primary" onClick={sair}>
            Sair e cadastrar a empresa
          </button>
        </div>
      </div>
    )

  const passo = Math.min(4, Math.max(1, Number(params.get('passo')) || 1))
  const irPara = (n: number) => setParams(n === 1 ? {} : { passo: String(n) })
  const responsavel = dados.contas.find((c) => c.pessoaId === dados.empresa!.responsavelId)
  const autonomo = dados.empresa.tipo === 'autonomo'
  // a equipe cadastrada aqui: fiscais e gerentes (o dono fica de fora; o autônomo que vai a campo entra como fiscal)
  const equipe = dados.contas.filter((c) => c.pessoaId !== dados.empresa!.responsavelId && (c.papel === 'fiscal' || c.papel === 'gerente'))
  const fiscaisDaEmpresa = [...(responsavel?.fiscaliza ? [{ ...responsavel, nome: `${responsavel.nome} (você)` }] : []), ...equipe.filter((c) => c.papel === 'fiscal')]

  const concluir = async () => {
    try {
      await apiEmpresa.salvar({ concluida: true })
      ir('/')
    } catch (e) {
      setErro(msg(e))
    }
  }

  return (
    <>
      <div className="emp-topo">
        <div>
          <p className="emp-selo">
            {dados.empresa.concluida ? (autonomo ? 'Meu negócio · autônomo' : 'Minha empresa') : autonomo ? 'Antes de começar · autônomo' : 'Antes de começar'}
          </p>
          <h1>{dados.empresa.nome}</h1>
          <p className="sub">
            {dados.empresa.concluida
              ? 'Ajuste os segmentos, a equipe, os estabelecimentos e os checklists a qualquer momento.'
              : autonomo
                ? 'Quatro passos e você começa: os segmentos que atende, se vai a campo e quem mais fiscaliza com você, os estabelecimentos e o checklist de cada segmento.'
                : 'Quatro passos e a operação começa: os segmentos que você atende, os seus gerentes e fiscais, onde eles vão fiscalizar e o checklist de cada segmento.'}
          </p>
        </div>
        <ol className="emp-passos" aria-label="Passos do cadastro">
          {PASSOS.map(({ n, titulo, Icone }) => (
            <li key={n}>
              <button type="button" aria-current={passo === n ? 'step' : undefined} className={passo > n ? 'feito' : undefined} onClick={() => irPara(n)}>
                <span className="emp-passo-num">{passo > n ? <Check size={15} strokeWidth={3} /> : <Icone size={15} />}</span>
                <span>
                  <small>Passo {n}</small>
                  {titulo}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {passo === 1 && <PassoEmpresa empresa={dados.empresa} responsavel={responsavel} aoSalvar={(r) => (setDados(r), irPara(2))} />}
      {passo === 2 && (
        <PassoEquipe
          contas={equipe}
          autonomo={autonomo}
          responsavel={responsavel}
          aoMudar={(contas) => setDados({ ...dados, contas: [...dados.contas.filter((c) => !equipe.includes(c)), ...contas] })}
          voltar={() => irPara(1)}
          seguir={() => irPara(3)}
        />
      )}
      {passo === 3 && <PassoLocais empresa={dados.empresa} fiscais={fiscaisDaEmpresa} voltar={() => irPara(2)} seguir={() => irPara(4)} />}
      {passo === 4 && <PassoChecklists empresa={dados.empresa} voltar={() => irPara(3)} concluir={concluir} jaConcluida={dados.empresa.concluida} />}
    </>
  )
}

// ───────── 1. empresa e segmentos ─────────

function PassoEmpresa({ empresa, responsavel, aoSalvar }: { empresa: Empresa; responsavel?: Conta; aoSalvar: (r: { empresa: Empresa; contas: Conta[] }) => void }) {
  const [tipo, setTipo] = useState<'empresa' | 'autonomo'>(empresa.tipo ?? 'empresa')
  const [fiscaliza, setFiscaliza] = useState(!!responsavel?.fiscaliza)
  const autonomo = tipo === 'autonomo'
  const [nome, setNome] = useState(empresa.nome)
  const [cnpj, setCnpj] = useState(empresa.cnpj ?? '')
  const [segs, setSegs] = useState<string[]>(empresa.segmentos)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      const r = await apiEmpresa.salvar({ nome, cnpj, tipo, fiscaliza: autonomo && fiscaliza, segmentos: segs })
      aoSalvar(r)
    } catch (x) {
      setErro(msg(x))
      setSalvando(false)
    }
  }

  return (
    <form className="emp-passo" onSubmit={salvar}>
      <section className="sheet ck-sec">
        <div className="sheet-head sem-borda">
          <h2>{autonomo ? 'Você, como empresa' : 'Dados da empresa'}</h2>
          <div className="seg" role="radiogroup" aria-label="Tipo de conta">
            <button type="button" role="radio" aria-checked={!autonomo} aria-pressed={!autonomo} onClick={() => setTipo('empresa')}>
              <Building2 size={14} aria-hidden="true" /> Empresa
            </button>
            <button type="button" role="radio" aria-checked={autonomo} aria-pressed={autonomo} onClick={() => setTipo('autonomo')}>
              <UserRound size={14} aria-hidden="true" /> Autônomo
            </button>
          </div>
        </div>
        <div className="two">
          <label className="field">
            {autonomo ? 'Nome do seu negócio' : 'Nome da empresa'}
            <input value={nome} onChange={(e) => setNome(e.target.value)} required />
          </label>
          <label className="field">
            {autonomo ? 'CPF ou CNPJ (opcional)' : 'CNPJ (opcional)'}
            <input value={cnpj} onChange={(e) => setCnpj(e.target.value)} inputMode="numeric" placeholder={autonomo ? '000.000.000-00' : '00.000.000/0000-00'} />
          </label>
        </div>
        {autonomo && (
          <label className="emp-check">
            <input type="checkbox" checked={fiscaliza} onChange={(e) => setFiscaliza(e.target.checked)} />
            <span>
              <strong>Eu também vou a campo</strong>
              <small>Você aparece como fiscal: recebe estabelecimentos, faz check-in e responde o checklist pelo celular com esta mesma conta.</small>
            </span>
          </label>
        )}
        {responsavel && (
          <p className="note">
            {autonomo ? 'Autônomo' : 'Gestor'}: {responsavel.nome} · {responsavel.email}
          </p>
        )}
      </section>

      <section className="emp-segmentos-bloco">
        <div className="emp-titulo">
          <h2>{autonomo ? 'O que você fiscaliza?' : 'O que a sua empresa fiscaliza?'}</h2>
          <p className="sub">Escolha um ou mais tipos de estabelecimento, de qualquer área. Cada um tem o seu checklist (com um modelo pronto sugerido) e a sua maquete no painel ao vivo.</p>
        </div>
        <SeletorSegmentos valor={segs} mudar={setSegs} />
      </section>

      {erro && (
        <p className="note bad" role="alert">
          {erro}
        </p>
      )}
      <div className="emp-rodape">
        <span className="note">{segs.length === 0 ? 'Escolha pelo menos um segmento.' : `${segs.length} ${segs.length === 1 ? 'segmento escolhido' : 'segmentos escolhidos'}`}</span>
        <button type="submit" className="btn primary" disabled={salvando || !nome.trim() || segs.length === 0}>
          {salvando ? 'Salvando…' : 'Continuar'}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  )
}

// ───────── 2. equipe: gerentes e fiscais, com e-mail e senha provisória ─────────

const PAPEIS_EQUIPE = {
  fiscal: { rotulo: 'Fiscal', desc: 'Entra pela porta Fiscal, no celular: check-in no local e checklist.' },
  gerente: { rotulo: 'Gerente', desc: 'Entra pela porta Gestão: acompanha o ao vivo, monta e envia checklists, cadastra estabelecimentos.' },
} as const

function PassoEquipe({
  contas,
  autonomo,
  responsavel,
  aoMudar,
  voltar,
  seguir,
}: {
  contas: Conta[]
  autonomo: boolean
  responsavel?: Conta
  aoMudar: (c: Conta[]) => void
  voltar: () => void
  seguir: () => void
}) {
  // o autônomo cadastra só fiscais; a empresa, fiscais e gerentes
  const [papel, setPapel] = useState<'fiscal' | 'gerente'>('fiscal')
  const papelValido = autonomo ? 'fiscal' : papel
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState(gerarSenha)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  // a senha provisória só aparece logo depois do cadastro, para o responsável passar ao fiscal
  const [acabou, setAcabou] = useState<{ nome: string; email: string; senha: string } | null>(null)
  const nomeRef = useRef<HTMLInputElement>(null)

  const cadastrar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      const c = await apiEmpresa.cadastrarFiscal({ nome, email, senha, papel: papelValido })
      aoMudar([...contas, c])
      setAcabou({ nome: c.nome, email: c.email, senha })
      setNome('')
      setEmail('')
      setSenha(gerarSenha())
      nomeRef.current?.focus()
    } catch (x) {
      setErro(msg(x))
    } finally {
      setSalvando(false)
    }
  }

  const remover = async (c: Conta) => {
    if (!window.confirm(`Remover o acesso de ${c.nome}? Ele não vai mais conseguir entrar.`)) return
    try {
      await apiEmpresa.removerFiscal(c.pessoaId)
      aoMudar(contas.filter((x) => x.pessoaId !== c.pessoaId))
    } catch (x) {
      setErro(msg(x))
    }
  }

  return (
    <div className="emp-passo">
      <div className="emp-duas">
        <form className="sheet ck-sec" onSubmit={cadastrar}>
          <h2>{autonomo ? 'Cadastrar outro fiscal' : 'Cadastrar na equipe'}</h2>
          {!autonomo && (
            <div className="seg" role="radiogroup" aria-label="Papel na equipe">
              {(['fiscal', 'gerente'] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={papel === p} aria-pressed={papel === p} onClick={() => setPapel(p)}>
                  {PAPEIS_EQUIPE[p].rotulo}
                </button>
              ))}
            </div>
          )}
          <p className="note">{PAPEIS_EQUIPE[papelValido].desc} Entra com este e-mail e a senha provisória; no primeiro acesso, cria a própria senha.</p>
          <label className="field">
            Nome
            <input ref={nomeRef} value={nome} onChange={(e) => setNome(e.target.value)} required autoComplete="off" />
          </label>
          <label className="field">
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
          </label>
          <label className="field">
            Senha provisória
            <span className="emp-senha">
              <input value={senha} onChange={(e) => setSenha(e.target.value)} minLength={6} required autoComplete="off" spellCheck={false} />
              <button type="button" className="btn" onClick={() => setSenha(gerarSenha())} title="Gerar outra senha">
                <RefreshCw size={15} aria-hidden="true" />
                Gerar
              </button>
            </span>
          </label>
          {erro && (
            <p className="note bad" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="btn primary" disabled={salvando}>
            <Plus size={16} aria-hidden="true" />
            {salvando ? 'Cadastrando…' : `Cadastrar ${PAPEIS_EQUIPE[papelValido].rotulo.toLowerCase()}`}
          </button>
          {acabou && (
            <div className="emp-recado" role="status">
              <KeyRound size={18} aria-hidden="true" />
              <p>
                Passe para <strong>{acabou.nome}</strong>: e-mail <span className="mono">{acabou.email}</span> e senha provisória{' '}
                <span className="mono emp-destaque">{acabou.senha}</span>. Ela não aparece de novo.
              </p>
            </div>
          )}
        </form>

        <section className="sheet ck-sec">
          <div className="sheet-head sem-borda">
            <h2>{autonomo ? 'Quem fiscaliza' : 'Sua equipe'}</h2>
            <span className="note">{contas.length + (responsavel?.fiscaliza ? 1 : 0)}</span>
          </div>
          {responsavel?.fiscaliza && (
            <ul className="emp-lista">
              <li>
                <span className="avatar" aria-hidden="true">
                  {responsavel.nome.slice(0, 1).toUpperCase()}
                </span>
                <span className="emp-lista-info">
                  <strong>{responsavel.nome} (você)</strong>
                  <small>Vai a campo com a própria conta: "Ir a campo", no topo da gestão</small>
                </span>
                <span className="pill concluida">Fiscal</span>
              </li>
            </ul>
          )}
          {contas.length === 0 && !responsavel?.fiscaliza ? (
            <div className="empty">
              <strong>{autonomo ? 'Ninguém vai a campo ainda' : 'Ninguém na equipe ainda'}</strong>
              {autonomo ? 'Marque "Eu também vou a campo" no passo 1 ou cadastre um fiscal.' : 'Cadastre pelo menos um fiscal para ele poder entrar no celular.'}
            </div>
          ) : contas.length === 0 ? null : (
            <ul className="emp-lista">
              {contas.map((c) => (
                <li key={c.pessoaId}>
                  <span className="avatar" aria-hidden="true">
                    {c.nome.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="emp-lista-info">
                    <strong>{c.nome}</strong>
                    <small>
                      {c.papel === 'gerente' ? 'Gerente' : 'Fiscal'} · {c.email}
                    </small>
                  </span>
                  <span className={`pill ${c.primeiroAcesso ? 'agendada' : 'concluida'}`}>{c.primeiroAcesso ? 'Aguardando 1º acesso' : 'Ativo'}</span>
                  <button type="button" className="icon-btn" onClick={() => remover(c)} aria-label={`Remover ${c.nome}`} title="Remover acesso">
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="emp-rodape">
        <button type="button" className="btn" onClick={voltar}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar
        </button>
        <button type="button" className="btn primary" onClick={seguir}>
          {contas.length === 0 && !responsavel?.fiscaliza ? 'Pular por enquanto' : 'Continuar'}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

// ───────── 3. estabelecimentos, já com QR Code ─────────

function PassoLocais({ empresa, fiscais, voltar, seguir }: { empresa: Empresa; fiscais: Conta[]; voltar: () => void; seguir: () => void }) {
  const segs = empresa.segmentos.length ? empresa.segmentos : SEGMENTOS
  const vazio = () => ({ nome: '', tipo: segs[0], endereco: '', bairro: '', raioM: '50', fiscalId: fiscais[0]?.pessoaId ?? '' })
  const [d, setD] = useState(vazio)
  const [meus, setMeus] = useState<Local[]>(() => locais.filter((l) => l.empresaId === empresa.id))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [qrDe, setQrDe] = useState<Local | null>(null)
  const dlgQr = useRef<HTMLDialogElement>(null)
  const campo = (k: keyof ReturnType<typeof vazio>) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })) })

  const cadastrar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      const l = await api.criarLocal({ ...d, lat: '', lng: '', modeloChecklistId: '' })
      setMeus((x) => [...x, l])
      setD({ ...vazio(), tipo: d.tipo, fiscalId: d.fiscalId })
    } catch (x) {
      setErro(msg(x))
    } finally {
      setSalvando(false)
    }
  }

  const abrirQr = (l: Local) => {
    setQrDe(l)
    requestAnimationFrame(() => dlgQr.current?.showModal())
  }

  return (
    <div className="emp-passo">
      <div className="emp-duas">
        <form className="sheet ck-sec" onSubmit={cadastrar}>
          <h2>Cadastrar estabelecimento</h2>
          <p className="note">Cada estabelecimento ganha um QR Code. Cole na entrada: é por ele que o fiscal registra a chegada e abre o checklist.</p>
          <label className="field">
            Nome
            <input {...campo('nome')} required placeholder="Ex.: Fábrica Norte, Lanchonete do Centro" />
          </label>
          <div className="two">
            <label className="field">
              Segmento
              <select {...campo('tipo')}>
                {segs.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Fiscal responsável
              <select {...campo('fiscalId')}>
                <option value="">Definir depois</option>
                {fiscais.map((f) => (
                  <option key={f.pessoaId} value={f.pessoaId}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            Endereço
            <input {...campo('endereco')} placeholder="Rua, número" />
          </label>
          <div className="two">
            <label className="field">
              Bairro
              <input {...campo('bairro')} />
            </label>
            <label className="field">
              Raio do check-in (m)
              <input {...campo('raioM')} inputMode="numeric" />
            </label>
          </div>
          {erro && (
            <p className="note bad" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="btn primary" disabled={salvando}>
            <Plus size={16} aria-hidden="true" />
            {salvando ? 'Cadastrando…' : 'Cadastrar estabelecimento'}
          </button>
        </form>

        <section className="sheet ck-sec">
          <div className="sheet-head sem-borda">
            <h2>Seus estabelecimentos</h2>
            <span className="note">{meus.length}</span>
          </div>
          {meus.length === 0 ? (
            <div className="empty">
              <strong>Nenhum estabelecimento ainda</strong>
              Cadastre o primeiro ao lado.
            </div>
          ) : (
            <ul className="emp-locais">
              {meus.map((l) => (
                <li key={l.id}>
                  <img src={capaDoLocal(l)} alt="" loading="lazy" />
                  <span className="emp-lista-info">
                    <strong>{l.nome}</strong>
                    <small>
                      {l.tipo ?? 'Outro'}
                      {l.fiscalId ? ` · ${fiscalPorId(l.fiscalId).nome}` : ' · sem fiscal'}
                    </small>
                  </span>
                  <button type="button" className="btn sm" onClick={() => abrirQr(l)}>
                    <QrCode size={14} aria-hidden="true" />
                    QR
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="emp-rodape">
        <button type="button" className="btn" onClick={voltar}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar
        </button>
        <button type="button" className="btn primary" onClick={seguir}>
          Continuar
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      <QrLocal ref={dlgQr} local={qrDe} />
    </div>
  )
}

// ───────── 4. checklists: um por segmento, montado pelo próprio responsável ─────────

function PassoChecklists({ empresa, voltar, concluir, jaConcluida }: { empresa: Empresa; voltar: () => void; concluir: () => void; jaConcluida: boolean }) {
  const [dados, setDados] = useState<{ checklists: ModeloChecklist[]; envios: Envio[] } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const segs = empresa.segmentos.length ? empresa.segmentos : ['Outro']

  useEffect(() => {
    Promise.all([supervisao.checklists(), supervisao.envios()])
      .then(([checklists, envios]) => setDados({ checklists, envios }))
      .catch((e) => setErro(msg(e)))
  }, [])

  const doSegmento = (s: string) => {
    const meus = (dados?.checklists ?? []).filter((c) => c.autorId === empresa.responsavelId && c.segmento === s)
    const enviado = (dados?.envios ?? []).filter((e) => e.supervisorId === empresa.responsavelId && e.segmento === s).at(-1)
    return { meus, enviado }
  }
  const prontos = segs.filter((s) => doSegmento(s).enviado).length

  return (
    <div className="emp-passo">
      <div className="emp-titulo">
        <h2>O checklist de cada segmento</h2>
        <p className="sub">
          Você monta o checklist do jeito da sua operação: grupos, itens, resposta C / NC / NA ou nota de 0 a 10. Depois envia, e ele passa a abrir no QR Code dos
          estabelecimentos daquele segmento.
        </p>
      </div>
      {erro && <p className="note bad">{erro}</p>}
      {!dados && !erro && <p className="note">Carregando…</p>}
      {dados && (
        <ul className="emp-cks">
          {segs.map((s) => {
            const { meus, enviado } = doSegmento(s)
            return (
              <li key={s} className="sheet">
                <img src={capaDoSegmento(s)} alt="" loading="lazy" />
                <div className="emp-ck-corpo">
                  <strong>{s}</strong>
                  {enviado ? (
                    <span className="note">
                      <Check size={13} aria-hidden="true" /> {enviado.checklistNome} (v{enviado.versao}) enviado para {enviado.locais.length}{' '}
                      {enviado.locais.length === 1 ? 'estabelecimento' : 'estabelecimentos'}
                    </span>
                  ) : meus.length ? (
                    <span className="note warn">{meus[0].nome}: montado, falta enviar</span>
                  ) : (
                    <span className="note">Ainda sem checklist próprio. Modelo pronto sugerido: {modeloDaBiblioteca(modeloSugerido(s))?.nome}.</span>
                  )}
                  <span className="emp-ck-acoes">
                    {meus.length > 0 ? (
                      <>
                        <Link to={`/checklists/${encodeURIComponent(meus[0].id)}`} className="btn sm">
                          <Pencil size={13} aria-hidden="true" />
                          Editar
                        </Link>
                        <Link to="/checklists" className="btn sm primary">
                          <Send size={13} aria-hidden="true" />
                          {enviado ? 'Enviar de novo' : 'Enviar'}
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link to={`/checklists/novo?biblioteca=${modeloSugerido(s)}&segmento=${encodeURIComponent(s)}`} className="btn sm primary">
                          Usar o modelo sugerido
                        </Link>
                        <Link to={`/checklists/novo?segmento=${encodeURIComponent(s)}`} className="btn sm">
                          <Plus size={13} aria-hidden="true" />
                          Montar do zero
                        </Link>
                      </>
                    )}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="emp-rodape">
        <button type="button" className="btn" onClick={voltar}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar
        </button>
        <span className="note">
          {prontos} de {segs.length} {segs.length === 1 ? 'segmento' : 'segmentos'} com checklist enviado
        </span>
        <button type="button" className="btn primary" onClick={concluir}>
          {jaConcluida ? 'Salvar e ir para o Ao vivo' : 'Concluir e começar a operação'}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
