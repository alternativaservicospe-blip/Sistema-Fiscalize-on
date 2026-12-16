import { ArrowRight, ArrowUpRight, ChevronDown, Menu, Play, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Marca } from '../components/Shell'
import { BIBLIOTECA } from '../data/biblioteca'
import { AREAS } from '../data/segmentos'
import { useStore } from '../data/store'
import { FOLHAS, TIPOS, type Folha, type NomeFolha } from './siteConteudo'

// A Home do Fiscalize ON: a página de apresentação, fora do sistema e separada da tela de entrada.
// Tudo o que ela afirma existe no produto; as telas mostradas são capturas reais, com dados de demonstração.

const SiteMaquete = lazy(() => import('./SiteMaquete'))

// três círculos, três imagens em cada um
const CIRCULOS = [
  ['industria', 'mercado', 'clinica'],
  ['lanchonete', 'resort', 'empresa'],
  ['escola', 'condominio', 'comercio'],
]

type ItemMenu = { rotulo: string; href?: string; folha?: NomeFolha }
const MENUS: { rotulo: string; itens: ItemMenu[] }[] = [
  {
    rotulo: 'Produto',
    itens: [
      { rotulo: 'Campo', href: '#campo' },
      { rotulo: 'Gestão', href: '#gestao' },
      { rotulo: 'Checklists', href: '#checklists' },
      { rotulo: 'Ocorrências', href: '#ocorrencias' },
    ],
  },
  {
    rotulo: 'Como funciona',
    itens: [
      { rotulo: 'Do check-in ao relatório', href: '#como' },
      { rotulo: 'Maquete ao vivo', folha: 'maquete' },
      { rotulo: 'Segmentos', href: '#segmentos' },
    ],
  },
  {
    rotulo: 'Por dentro',
    itens: [
      { rotulo: 'Evidências', folha: 'evidencias' },
      { rotulo: 'Auditoria', folha: 'auditoria' },
      { rotulo: 'Todos os recursos', folha: 'recursos' },
    ],
  },
]

const reduz = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Site() {
  const { perfil } = useStore()
  const destino = perfil ? (perfil.papel === 'fiscal' ? '/campo' : '/') : '/entrar'
  const rotulo = perfil ? 'Abrir o sistema' : 'Entrar'
  const [folha, setFolha] = useState<NomeFolha | null>(null)

  // cada bloco entra quando chega à tela; sem JavaScript ou com movimento reduzido, tudo já está visível
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = raiz.current
    if (!el || !('IntersectionObserver' in window) || reduz()) return
    el.classList.add('animada')
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas)
          if (e.isIntersecting) {
            e.target.classList.add('visto')
            io.unobserve(e.target)
          }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    )
    el.querySelectorAll('[data-rev]').forEach((x) => io.observe(x))
    return () => io.disconnect()
  }, [])

  return (
    <div className="st" ref={raiz}>
      <Topo destino={destino} rotulo={rotulo} abrir={setFolha} />

      <main>
        <section className="st-heroi" aria-labelledby="st-titulo">
          <VideoCapa />
          <div className="st-heroi-txt">
            <p className="st-olho">Check-in e vistoria em campo</p>
            <h1 id="st-titulo">Fiscalize qualquer operação.</h1>
            <p>O fiscal faz o check-in no local e responde o checklist. A gestão acompanha cada vistoria enquanto ela acontece.</p>
          </div>
        </section>

        <section className="st-grade" aria-label="O produto">
          <article className="st-cartao seis" id="campo" data-rev>
            <div className="st-fundo">
              <img src="/img/home-campo.jpg" alt="Um dedo toca em Conforme no checklist aberto no celular" />
            </div>
            <div className="st-copia">
              <Nome parte="Campo" />
              <h2>A vistoria inteira no celular.</h2>
              <div className="st-acoes">
                <button type="button" className="st-btn" onClick={() => setFolha('campo')}>
                  Saiba mais
                </button>
                <Link to={perfil ? '/campo' : '/entrar?porta=fiscal'} className="st-btn tag">
                  {perfil ? 'Abrir o campo' : 'Entrar como fiscal'}
                </Link>
              </div>
              <p className="st-linha">No navegador, sem instalar nada.</p>
            </div>
          </article>

          <article className="st-cartao seis" id="gestao" data-rev>
            <div className="st-copia">
              <Nome parte="Gestão" />
              <h2>O dia inteiro, ao vivo.</h2>
              <div className="st-acoes">
                <button type="button" className="st-btn" onClick={() => setFolha('gestao')}>
                  Saiba mais
                </button>
                <Link to={perfil ? destino : '/entrar?porta=gestao'} className="st-btn tag">
                  {perfil ? 'Abrir o sistema' : 'Entrar na gestão'}
                </Link>
              </div>
              <p className="st-linha">No computador, no tablet e no celular.</p>
            </div>
            <div className="st-aparelhos">
              <div className="st-tablet">
                <img src="/img/home-tela-aovivo.jpg" alt="Tela Ao vivo: a maquete 3D de um local, com a fiscal dentro dela e as áreas do checklist" />
              </div>
              <div className="st-fone">
                <img src="/img/tela-campo.jpg" alt="Tela do fiscal no celular: botão para continuar a vistoria e a lista de locais" />
              </div>
            </div>
          </article>

          <article className="st-cartao quatro" id="checklists" data-rev>
            <div className="st-copia">
              <Nome parte="Checklists" />
              <h2>{BIBLIOTECA.length} modelos prontos.</h2>
              <div className="st-acoes">
                <button type="button" className="st-btn" onClick={() => setFolha('checklists')}>
                  Saiba mais
                </button>
              </div>
              <p className="st-linha">Ou monte o seu do zero.</p>
            </div>
            <div className="st-tablet cortado">
              <img src="/img/home-tela-biblioteca.jpg" alt="Biblioteca de modelos de checklist, com a busca e os primeiros modelos da lista" />
            </div>
          </article>

          <article className="st-cartao oito foto" id="ocorrencias" data-rev>
            <div className="st-fundo">
              <img src="/img/home-ocorrencia.jpg" alt="De capacete amarelo, uma pessoa fotografa caixas que bloqueiam uma saída de emergência" />
            </div>
            <div className="st-copia">
              <Nome parte="Ocorrências" />
              <div className="st-pe-cartao">
                <h2>Cada não conformidade vira uma ocorrência com prazo.</h2>
                <button type="button" className="st-btn" onClick={() => setFolha('ocorrencias')}>
                  Saiba mais
                </button>
              </div>
            </div>
          </article>
        </section>

        <section className="st-secao" id="como" aria-labelledby="st-como">
          <header className="st-cab" data-rev>
            <p className="st-olho">Como funciona</p>
            <h2 id="st-como">Do check-in ao relatório.</h2>
          </header>
          <div className="st-dupla">
            <CartaoFoto
              img="/img/home-checkin.jpg"
              alt="Um celular lê o QR Code de uma placa amarela na entrada de um local"
              titulo="Começa no portão"
              texto="O fiscal lê o QR Code do local. A hora e a distância até o endereço ficam registradas."
              icone={<ArrowRight size={24} aria-hidden="true" />}
              aoAbrir={() => setFolha('passos')}
            />
            <CartaoFoto
              img="/img/home-maquete.jpg"
              alt="Maquete 3D de uma lanchonete com as áreas do checklist marcadas no chão"
              titulo="Ande pela maquete"
              texto="Cada local tem uma maquete em 3D. Abra e veja o checklist avançar, área por área."
              icone={<Play size={22} fill="currentColor" aria-hidden="true" />}
              aoAbrir={() => setFolha('maquete')}
            />
          </div>
        </section>

        <section className="st-secao" id="segmentos" aria-labelledby="st-seg">
          <div className="st-segmentos" data-rev>
            <h2 id="st-seg">
              Da indústria
              <br />à lanchonete.
            </h2>
            <div className="st-segmentos-pe">
              <Circulos />
              <p>
                O catálogo tem {AREAS.length} áreas e {TIPOS} tipos de estabelecimento, e cada um começa com o checklist sugerido para ele. Se o seu não estiver lá, você cria.
              </p>
              <div className="st-acoes">
                <button type="button" className="st-btn" onClick={() => setFolha('segmentos')}>
                  Ver todos
                </button>
                <Link to={destino} className="st-btn tag">
                  {rotulo}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="st-secao st-dentro" aria-labelledby="st-dentro">
          <div className="st-dentro-intro" data-rev>
            <p className="st-olho">Por dentro</p>
            <h2 id="st-dentro">Um registro em que dá para confiar.</h2>
            <p>O que o sistema faz para a vistoria de hoje continuar valendo como prova daqui a meses.</p>
            <button type="button" className="st-btn" onClick={() => setFolha('recursos')}>
              Todos os recursos
            </button>
          </div>
          <Materia img="/img/home-evidencia.jpg" tema="Evidências" titulo="Uma foto que ninguém troca depois" texto="Cada arquivo é guardado com uma impressão digital própria." aoAbrir={() => setFolha('evidencias')} />
          <Materia img="/img/home-registro.jpg" tema="Auditoria" titulo="Quem fez, quando e o quê" texto="Toda alteração fica registrada, e a gestão pode consultar." aoAbrir={() => setFolha('auditoria')} />
        </section>
      </main>

      <Rodape destino={destino} rotulo={rotulo} abrir={setFolha} />
      <Janela nome={folha} fechar={() => setFolha(null)} />
    </div>
  )
}

// ───────── partes ─────────

/** "Fiscalize Campo", "Fiscalize Gestão": o nome do produto e o da parte, em pesos diferentes. */
function Nome({ parte }: { parte: string }) {
  return (
    <p className="st-nome">
      <b>Fiscalize</b> {parte}
    </p>
  )
}

/** O vídeo da abertura. Com movimento reduzido, fica só a foto. */
function VideoCapa() {
  const ref = useRef<HTMLVideoElement>(null)
  const [parado] = useState(reduz)
  useEffect(() => {
    if (!parado) ref.current?.play().catch(() => {})
  }, [parado])
  return (
    <div className="st-heroi-fundo" aria-hidden="true">
      {parado ? <img src="/img/home-capa.jpg" alt="" /> : <video ref={ref} src="/video/home.mp4" poster="/img/home-capa.jpg" muted loop autoPlay playsInline preload="auto" />}
    </div>
  )
}

function CartaoFoto({ img, alt, titulo, texto, icone, aoAbrir }: { img: string; alt: string; titulo: string; texto: string; icone: ReactNode; aoAbrir: () => void }) {
  return (
    <button type="button" className="st-foto" onClick={aoAbrir} data-rev>
      <span className="st-foto-img">
        <img src={img} alt={alt} loading="lazy" />
        <span className="st-foto-icone">{icone}</span>
      </span>
      <strong>{titulo}</strong>
      <span className="st-foto-txt">{texto}</span>
    </button>
  )
}

function Materia({ img, tema, titulo, texto, aoAbrir }: { img: string; tema: string; titulo: string; texto: string; aoAbrir: () => void }) {
  return (
    <button type="button" className="st-materia" onClick={aoAbrir} data-rev>
      <span className="st-materia-img">
        <img src={img} alt="" loading="lazy" />
      </span>
      <span className="st-materia-tema">{tema}</span>
      <strong>{titulo}</strong>
      <span className="st-materia-txt">{texto}</span>
    </button>
  )
}

/** Três círculos sobrepostos que trocam de segmento a cada 6 segundos, um depois do outro. */
function Circulos() {
  const [vez, setVez] = useState(0)
  useEffect(() => {
    if (reduz()) return
    const t = window.setInterval(() => setVez((v) => (v + 1) % 3), 6000)
    return () => window.clearInterval(t)
  }, [])
  return (
    <div className="st-circulos" aria-hidden="true">
      {CIRCULOS.map((imgs) => (
        <span key={imgs[0]}>
          {imgs.map((s, i) => (
            <img key={s} src={`/img/seg-${s}.jpg`} alt="" className={i === vez ? 'ativa' : undefined} />
          ))}
        </span>
      ))}
    </div>
  )
}

// ───────── topo, com os menus que abrem para baixo e a gaveta do celular ─────────

function Topo({ destino, rotulo, abrir }: { destino: string; rotulo: string; abrir: (f: NomeFolha) => void }) {
  const [aberto, setAberto] = useState<number | null>(null)
  const [gaveta, setGaveta] = useState(false)
  const nav = useRef<HTMLElement>(null)
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const botaoGaveta = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (aberto == null) return
    const fora = (e: PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) setAberto(null)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAberto(null)
      botoes.current[aberto]?.focus()
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  useEffect(() => {
    if (!gaveta) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setGaveta(false)
      botaoGaveta.current?.focus()
    }
    // a tela alargou com a gaveta aberta: ela deixa de existir
    const larga = window.matchMedia('(min-width: 823px)')
    const alargou = () => {
      if (larga.matches) setGaveta(false)
    }
    document.addEventListener('keydown', tecla)
    larga.addEventListener('change', alargou)
    return () => {
      document.removeEventListener('keydown', tecla)
      larga.removeEventListener('change', alargou)
    }
  }, [gaveta])

  const fechar = () => {
    setAberto(null)
    setGaveta(false)
  }
  const item = (i: ItemMenu, k: number) =>
    i.href ? (
      <a key={i.rotulo} href={i.href} onClick={fechar}>
        {i.rotulo}
      </a>
    ) : (
      <button
        key={i.rotulo}
        type="button"
        onClick={() => {
          // o foco volta para o botão do menu, e a janela o devolve para lá ao fechar
          const origem = gaveta ? botaoGaveta.current : botoes.current[k]
          origem?.focus()
          fechar()
          abrir(i.folha!)
        }}
      >
        {i.rotulo}
      </button>
    )

  return (
    <header className={`st-topo${gaveta ? ' aberta' : ''}`}>
      <div className="st-topo-dentro">
        <Link to="/home" className="st-marca" aria-label="Fiscalize ON, início">
          <Marca size={28} />
          <span>Fiscalize ON</span>
        </Link>
        <nav ref={nav} className="st-menus" aria-label="Seções">
          {MENUS.map((m, k) => (
            <div key={m.rotulo} className={aberto === k ? 'aberto' : undefined}>
              <button
                ref={(el) => {
                  botoes.current[k] = el
                }}
                type="button"
                aria-expanded={aberto === k}
                aria-controls={`st-menu-${k}`}
                onClick={() => setAberto(aberto === k ? null : k)}
              >
                {m.rotulo}
                <ChevronDown size={15} strokeWidth={2.6} aria-hidden="true" />
              </button>
              <div className="st-menu" id={`st-menu-${k}`} inert={aberto !== k}>
                {m.itens.map((i) => item(i, k))}
              </div>
            </div>
          ))}
        </nav>
        <Link to={destino} className="st-btn tag">
          {rotulo}
        </Link>
        <button
          ref={botaoGaveta}
          type="button"
          className="st-hamb"
          aria-expanded={gaveta}
          aria-controls="st-gaveta"
          aria-label={gaveta ? 'Fechar o menu' : 'Abrir o menu'}
          onClick={() => setGaveta(!gaveta)}
        >
          {gaveta ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>
      </div>
      <nav id="st-gaveta" className="st-gaveta" aria-label="Menu" inert={!gaveta}>
        {MENUS.map((m, k) => (
          <div key={m.rotulo}>
            <p>{m.rotulo}</p>
            {m.itens.map((i) => item(i, k))}
          </div>
        ))}
      </nav>
    </header>
  )
}

function Rodape({ destino, rotulo, abrir }: { destino: string; rotulo: string; abrir: (f: NomeFolha) => void }) {
  return (
    <footer className="st-rodape">
      <div className="st-rodape-dentro">
        <div className="st-rodape-marca">
          <span className="st-marca">
            <Marca size={26} />
            <span>Fiscalize ON</span>
          </span>
          <p>Check-in e vistoria em campo, para qualquer operação.</p>
        </div>
        {MENUS.map((m) => (
          <nav key={m.rotulo} aria-label={m.rotulo}>
            <h2>{m.rotulo}</h2>
            {m.itens.map((i) =>
              i.href ? (
                <a key={i.rotulo} href={i.href}>
                  {i.rotulo}
                </a>
              ) : (
                <button key={i.rotulo} type="button" onClick={() => abrir(i.folha!)}>
                  {i.rotulo}
                </button>
              ),
            )}
          </nav>
        ))}
        <div className="st-rodape-fim">
          <p>As telas desta página usam dados de demonstração. As fotos são ilustrativas.</p>
          <Link to={destino}>
            {rotulo}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  )
}

// ───────── a janela: uma só, com o conteúdo pedido ─────────

function Janela({ nome, fechar }: { nome: NomeFolha | null; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (nome && !d.open) d.showModal()
    if (!nome && d.open) d.close()
  }, [nome])

  return (
    <dialog
      ref={ref}
      className={`st-janela${nome === 'maquete' ? ' larga' : ''}`}
      aria-labelledby="st-janela-titulo"
      onClose={fechar}
      onClick={(e) => {
        if (e.target === e.currentTarget) fechar()
      }}
    >
      {nome && (
        <div className="st-janela-dentro" key={nome}>
          <button type="button" className="st-fechar" onClick={fechar} aria-label="Fechar">
            <X size={20} aria-hidden="true" />
          </button>
          {nome === 'maquete' ? (
            <Suspense fallback={<p className="st-carregando">Montando a maquete…</p>}>
              <SiteMaquete />
            </Suspense>
          ) : nome === 'segmentos' ? (
            <Segmentos />
          ) : (
            <ConteudoFolha f={FOLHAS[nome]} />
          )}
        </div>
      )}
    </dialog>
  )
}

function ConteudoFolha({ f }: { f: Folha }) {
  const Lista = f.numerada ? 'ol' : 'ul'
  return (
    <>
      {f.img && <img className="st-folha-img" src={f.img} alt="" />}
      <div className="st-folha">
        <h2 id="st-janela-titulo">{f.titulo}</h2>
        <p>{f.texto}</p>
        <Lista>
          {f.itens.map((i, k) => (
            <li key={i.titulo}>
              <h3>
                {f.numerada && <span className="mono">{k + 1}</span>}
                {i.titulo}
              </h3>
              <p>{i.texto}</p>
            </li>
          ))}
        </Lista>
      </div>
    </>
  )
}

function Segmentos() {
  return (
    <div className="st-folha">
      <h2 id="st-janela-titulo">
        {AREAS.length} áreas, {TIPOS} tipos
      </h2>
      <p>Escolha uma área para ver os estabelecimentos que já estão no catálogo.</p>
      <div className="st-areas">
        {AREAS.map((a) => (
          <details key={a.id} name="area">
            <summary>
              {a.nome}
              <span className="mono">{a.segmentos.length}</span>
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <p>{a.segmentos.join(', ')}.</p>
          </details>
        ))}
      </div>
    </div>
  )
}
