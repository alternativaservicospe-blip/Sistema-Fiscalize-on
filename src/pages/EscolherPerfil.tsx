import { ArrowLeft, Building2, ClipboardCheck, KeyRound, LayoutDashboard, LogIn, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Marca } from '../components/Shell'
import { auth, sessao, CENTRAL, empresa, EMPRESA, EMPRESA_EXISTE, ONLINE, ORIGEM, pessoas, type Conta, type Pessoa } from '../data/base'
import { AREAS } from '../data/segmentos'
import { useStore } from '../data/store'

type Porta = 'gestao' | 'fiscal' | 'cadastro'

const ROTULO: Record<Pessoa['papel'], string> = {
  central: 'Administrador',
  gerente: 'Gerente',
  supervisor: 'Supervisor',
  fiscal: 'Fiscal',
}
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
const comApi = () => ORIGEM === 'sistema-integrado'

/**
 * Tela inicial: entrada da gestão (administrador, gestor, supervisor) ou do fiscal, com e-mail e senha.
 * O responsável que ainda não tem conta cadastra a empresa aqui. Os usuários copiados do sistema integrado
 * entram pela opção "usuário de teste" (sem senha), enquanto não existe o banco do Fiscalize ON.
 */
export function EscolherPerfil() {
  const { entrar } = useStore()
  // a Home leva direto à porta certa: /entrar?porta=fiscal ou /entrar?porta=gestao
  const [params] = useSearchParams()
  const [porta, setPorta] = useState<Porta | null>(() => {
    const pedida = params.get('porta')
    return pedida === 'fiscal' || pedida === 'gestao' ? pedida : null
  })

  return (
    <div className="login-tela">
      <aside className="login-marca">
        <Ilhas />
        <Link to="/home" className="login-logo" style={{ textDecoration: 'none' }} aria-label="Fiscalize ON, conhecer o produto">
          <Marca size={44} />
          <span>
            Fiscalize
            <br />
            ON
          </span>
        </Link>
        <p className="login-frase">Fiscalize qualquer operação, ao vivo.</p>
        <p className="login-apoio">Da indústria à lanchonete: o fiscal faz o check-in no local, responde o checklist e a gestão acompanha cada vistoria em tempo real.</p>
        <ul className="login-segmentos" aria-label="Segmentos atendidos">
          {AREAS.map((a) => (
            <li key={a.id}>{a.nome}</li>
          ))}
        </ul>
        <p className="login-rodape">Ambiente local de teste · os dados ficam neste computador</p>
      </aside>

      <main className="login-corpo">
        {porta === null ? (
          <Portas escolher={setPorta} />
        ) : porta === 'cadastro' ? (
          <Cadastro voltar={() => setPorta(null)} entrar={entrar} />
        ) : (
          <Formulario porta={porta} voltar={() => setPorta(null)} entrar={entrar} />
        )}
      </main>
    </div>
  )
}

/**
 * O vídeo das ilhas passando: cada ilha é um tipo de operação (lanchonete, indústria, resort, condomínio, mercado...).
 * O arquivo já fecha em loop sem corte. Com movimento reduzido, fica só a foto.
 */
function Ilhas() {
  const ref = useRef<HTMLVideoElement>(null)
  const parado = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (!parado) ref.current?.play().catch(() => {})
  }, [parado])
  if (parado) return null
  return <video ref={ref} className="login-video" src="/video/ilhas.mp4" muted loop autoPlay playsInline preload="auto" aria-hidden="true" />
}

function Portas({ escolher }: { escolher: (p: Porta) => void }) {
  return (
    <div className="login-caixa">
      <h1>Entrar</h1>
      <p className="sub">Como você vai usar o Fiscalize ON?</p>
      <div className="login-portas">
        <button type="button" className="login-porta" onClick={() => escolher('gestao')}>
          <span className="login-icone" aria-hidden="true">
            <LayoutDashboard size={22} />
          </span>
          <span>
            <strong>Gestão</strong>
            <small>Gestor, gerente, autônomo ou supervisor</small>
            <span className="login-desc">Acompanha todos os fiscais, monta os checklists e aprova as vistorias.</span>
          </span>
        </button>
        <button type="button" className="login-porta" onClick={() => escolher('fiscal')}>
          <span className="login-icone" aria-hidden="true">
            <ClipboardCheck size={22} />
          </span>
          <span>
            <strong>Fiscal</strong>
            <small>Equipe de campo</small>
            <span className="login-desc">Faz o check-in no local, responde o checklist e registra as evidências.</span>
          </span>
        </button>
      </div>
      {comApi() && !EMPRESA && !EMPRESA_EXISTE && (
        <button type="button" className="login-novo" onClick={() => escolher('cadastro')}>
          <Building2 size={18} aria-hidden="true" />
          <span>
            <strong>Primeira vez aqui? Cadastre a sua empresa ou comece como autônomo</strong>
            <small>Crie a sua conta, os estabelecimentos, os checklists e os acessos dos fiscais.</small>
          </span>
        </button>
      )}
    </div>
  )
}

function Cabeca({ voltar, selo, titulo, sub }: { voltar: () => void; selo: string; titulo: string; sub: ReactNode }) {
  return (
    <>
      <button type="button" className="btn sm login-voltar" onClick={voltar}>
        <ArrowLeft size={14} aria-hidden="true" />
        Voltar
      </button>
      <p className="login-selo">{selo}</p>
      <h1>{titulo}</h1>
      <p className="sub">{sub}</p>
    </>
  )
}

// ───────── entrada com e-mail (ou usuário de teste) ─────────

function Formulario({ porta, voltar, entrar }: { porta: 'gestao' | 'fiscal'; voltar: () => void; entrar: (id: string, modo?: 'gestao' | 'campo') => void }) {
  const [modo, setModo] = useState<'email' | 'teste'>(comApi() ? 'email' : 'teste')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  // primeiro acesso: a conta entrou com a senha provisória e precisa criar a própria
  const [primeiro, setPrimeiro] = useState<Conta | null>(null)

  const confere = (c: Conta) => {
    const ehFiscal = c.papel === 'fiscal'
    // o autônomo que vai a campo entra pelas duas portas
    if (porta === 'fiscal' && !ehFiscal && !c.fiscaliza) return 'Esta conta é da gestão. Volte e use a entrada Gestão.'
    if (porta === 'gestao' && ehFiscal) return 'Esta conta é de fiscal. Volte e use a entrada Fiscal.'
    return null
  }

  const enviarEmail = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const c = await auth.entrar(email, senha)
      const errado = confere(c)
      if (errado) {
        sessao.limpar()
        setErro(errado)
      } else if (c.primeiroAcesso) setPrimeiro(c)
      else entrar(c.pessoaId, porta === 'fiscal' && c.fiscaliza ? 'campo' : 'gestao')
    } catch (x) {
      setErro(msg(x))
    } finally {
      setEnviando(false)
    }
  }

  if (primeiro) return <PrimeiroAcesso conta={primeiro} senhaProvisoria={senha} voltar={() => setPrimeiro(null)} entrar={entrar} />

  return (
    <div className="login-caixa">
      <Cabeca
        voltar={voltar}
        selo={porta === 'gestao' ? 'Gestão' : 'Fiscal'}
        titulo={porta === 'gestao' ? 'Entrar na gestão' : 'Entrar como fiscal'}
        sub={
          porta === 'gestao'
            ? 'Gestor, gerente, autônomo e supervisor acompanham os fiscais e montam os checklists.'
            : 'Use o e-mail e a senha que o responsável da sua empresa cadastrou. Autônomo que também fiscaliza entra aqui com a própria conta.'
        }
      />

      {comApi() && !ONLINE && (
        <div className="seg login-modo" role="tablist" aria-label="Forma de entrar">
          <button type="button" role="tab" aria-selected={modo === 'email'} onClick={() => setModo('email')}>
            E-mail e senha
          </button>
          <button type="button" role="tab" aria-selected={modo === 'teste'} onClick={() => setModo('teste')}>
            Usuário de teste
          </button>
        </div>
      )}

      {modo === 'email' ? (
        <form className="login-form" onSubmit={enviarEmail}>
          <label className="field">
            E-mail
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
          </label>
          <label className="field">
            Senha
            <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
          </label>
          {erro && (
            <p className="login-erro" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="btn primary big" disabled={enviando}>
            <LogIn size={17} aria-hidden="true" />
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
          {porta === 'fiscal' && <p className="note">Primeiro acesso? Entre com a senha provisória que você recebeu: em seguida você cria a sua.</p>}
        </form>
      ) : (
        <Teste porta={porta} entrar={entrar} />
      )}
    </div>
  )
}

/** Usuários copiados do sistema integrado: entram sem senha enquanto não há banco próprio. */
function Teste({ porta, entrar }: { porta: 'gestao' | 'fiscal'; entrar: (id: string) => void }) {
  const opcoes: Pessoa[] =
    porta === 'gestao'
      ? [CENTRAL, ...pessoas.filter((p) => p.papel === 'central'), ...pessoas.filter((p) => p.papel === 'gerente'), ...pessoas.filter((p) => p.papel === 'supervisor')]
      : pessoas.filter((p) => p.papel === 'fiscal')
  const [usuario, setUsuario] = useState(opcoes[0]?.id ?? '')
  const grupo = (papel: Pessoa['papel'], rotulo: string) =>
    opcoes.some((p) => p.papel === papel && p.id !== CENTRAL.id) && (
      <optgroup label={rotulo}>
        {opcoes
          .filter((p) => p.papel === papel && p.id !== CENTRAL.id)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
      </optgroup>
    )

  return (
    <form
      className="login-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (usuario)
          auth
            .teste(usuario)
            .then(() => entrar(usuario))
            .catch((x) => window.alert(msg(x)))
      }}
    >
      <label className="field">
        Usuário
        <select value={usuario} onChange={(e) => setUsuario(e.target.value)}>
          {porta === 'gestao' ? (
            <>
              <optgroup label="Administração">
                <option value={CENTRAL.id}>Administrador (todas as equipes)</option>
                {opcoes
                  .filter((p) => p.papel === 'central' && p.id !== CENTRAL.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
              </optgroup>
              {grupo('gerente', 'Gerentes')}
              {grupo('supervisor', 'Supervisores')}
            </>
          ) : (
            opcoes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))
          )}
        </select>
      </label>
      <button type="submit" className="btn primary big" disabled={!usuario}>
        <LogIn size={17} aria-hidden="true" />
        Entrar
      </button>
      {usuario && <p className="note">Entrando como {ROTULO[(opcoes.find((p) => p.id === usuario) ?? CENTRAL).papel].toLowerCase()}, sem senha (ambiente de teste).</p>}
    </form>
  )
}

/** O fiscal entrou com a senha provisória: cria a dele antes de seguir. */
function PrimeiroAcesso({ conta, senhaProvisoria, voltar, entrar }: { conta: Conta; senhaProvisoria: string; voltar: () => void; entrar: (id: string) => void }) {
  const [nova, setNova] = useState('')
  const [confirma, setConfirma] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (nova !== confirma) return setErro('As duas senhas não são iguais.')
    setErro(null)
    setEnviando(true)
    try {
      const c = await auth.trocarSenha(conta.email, senhaProvisoria, nova)
      entrar(c.pessoaId)
    } catch (x) {
      setErro(msg(x))
      setEnviando(false)
    }
  }

  return (
    <form className="login-caixa" onSubmit={enviar}>
      <Cabeca voltar={voltar} selo="Primeiro acesso" titulo={`Olá, ${conta.nome.split(' ')[0]}`} sub="Crie a sua senha. A senha provisória que você recebeu deixa de valer." />
      <label className="field">
        Nova senha
        <input type="password" value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" minLength={6} required autoFocus />
      </label>
      <label className="field">
        Repita a nova senha
        <input type="password" value={confirma} onChange={(e) => setConfirma(e.target.value)} autoComplete="new-password" minLength={6} required />
      </label>
      {erro && (
        <p className="login-erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="btn primary big" disabled={enviando}>
        <KeyRound size={17} aria-hidden="true" />
        {enviando ? 'Salvando…' : 'Salvar senha e entrar'}
      </button>
    </form>
  )
}

// ───────── cadastro da empresa pelo responsável ─────────

const TIPOS = [
  { id: 'empresa', titulo: 'Empresa', Icone: Building2, desc: 'Você é o gestor. Cadastra gerentes e fiscais e acompanha a operação.' },
  { id: 'autonomo', titulo: 'Autônomo', Icone: UserRound, desc: 'Você é a empresa, com o seu CPF ou CNPJ. Pode ir a campo e ter fiscais.' },
] as const

function Cadastro({ voltar, entrar }: { voltar: () => void; entrar: (id: string) => void }) {
  const [tipo, setTipo] = useState<'empresa' | 'autonomo'>('empresa')
  const [d, setD] = useState({ empresa: '', documento: '', nome: '', email: '', senha: '', confirma: '' })
  const [fiscaliza, setFiscaliza] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const autonomo = tipo === 'autonomo'
  const campo = (k: keyof typeof d) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value })) })

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (d.senha !== d.confirma) return setErro('As duas senhas não são iguais.')
    setErro(null)
    setEnviando(true)
    try {
      const c = await empresa.criarConta({ tipo, empresa: d.empresa, documento: d.documento, nome: d.nome, email: d.email, senha: d.senha, fiscaliza: autonomo && fiscaliza })
      entrar(c.pessoaId)
    } catch (x) {
      setErro(msg(x))
      setEnviando(false)
    }
  }

  return (
    <form className="login-caixa" onSubmit={enviar}>
      <Cabeca
        voltar={voltar}
        selo="Nova conta"
        titulo="Como você trabalha?"
        sub={
          autonomo
            ? 'Você é a empresa. Depois escolhe os segmentos, cadastra os estabelecimentos, monta os checklists e, se quiser, cria o acesso de outros fiscais.'
            : 'Você será o gestor da empresa. Depois escolhe os segmentos, cadastra os estabelecimentos, monta os checklists e cria o acesso dos gerentes e fiscais.'
        }
      />
      <div className="login-tipos" role="radiogroup" aria-label="Tipo de conta">
        {TIPOS.map(({ id, titulo, Icone, desc }) => (
          <button key={id} type="button" role="radio" aria-checked={tipo === id} className="login-tipo" onClick={() => setTipo(id)}>
            <Icone size={20} aria-hidden="true" />
            <strong>{titulo}</strong>
            <small>{desc}</small>
          </button>
        ))}
      </div>
      <div className="two">
        <label className="field">
          {autonomo ? 'Nome do seu negócio (opcional)' : 'Nome da empresa'}
          <input {...campo('empresa')} required={!autonomo} placeholder={autonomo ? 'Vazio: vale o seu nome' : 'Ex.: Grupo Norte Serviços'} />
        </label>
        <label className="field">
          {autonomo ? 'CPF ou CNPJ (opcional)' : 'CNPJ (opcional)'}
          <input {...campo('documento')} inputMode="numeric" placeholder={autonomo ? '000.000.000-00' : '00.000.000/0000-00'} />
        </label>
      </div>
      <label className="field">
        Seu nome
        <input {...campo('nome')} required autoComplete="name" />
      </label>
      <label className="field">
        Seu e-mail
        <input type="email" {...campo('email')} required autoComplete="email" />
      </label>
      <div className="two">
        <label className="field">
          Senha
          <input type="password" {...campo('senha')} minLength={6} required autoComplete="new-password" />
        </label>
        <label className="field">
          Repita a senha
          <input type="password" {...campo('confirma')} minLength={6} required autoComplete="new-password" />
        </label>
      </div>
      {autonomo && (
        <label className="login-check">
          <input type="checkbox" checked={fiscaliza} onChange={(e) => setFiscaliza(e.target.checked)} />
          <span>
            <strong>Eu também vou a campo</strong>
            <small>Você entra como fiscal no celular com esta mesma conta, além de gerir. Dá para mudar depois em Minha empresa.</small>
          </span>
        </label>
      )}
      {erro && (
        <p className="login-erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="btn primary big" disabled={enviando}>
        {autonomo ? <UserRound size={17} aria-hidden="true" /> : <Building2 size={17} aria-hidden="true" />}
        {enviando ? 'Criando…' : 'Criar conta e continuar'}
      </button>
      <p className="note">Ambiente local: os dados ficam só neste computador até existir o banco do Fiscalize ON.</p>
    </form>
  )
}
