import { ArrowDown, ArrowRight, Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Marca } from '../components/Shell'
import { BIBLIOTECA } from '../data/biblioteca'
import { AREAS } from '../data/segmentos'
import { useStore } from '../data/store'

// A Home do Fiscalize ON: a página de apresentação, fora do sistema e separada da tela de entrada.
// Tudo o que ela afirma existe no produto; as telas mostradas são capturas reais, com dados de demonstração.

const PASSOS = [
  {
    titulo: 'Check-in no local',
    texto: 'O fiscal lê o QR Code do local. O sistema registra a hora, a distância até o endereço e a precisão do GPS, e avisa quando o check-in sai do raio permitido.',
  },
  {
    titulo: 'Checklist na mão',
    texto: 'Item por item: conforme, não conforme ou não se aplica, nota de 0 a 10 e campos de formulário. A não conformidade pede observação e, se o modelo exigir, foto.',
  },
  {
    titulo: 'A gestão vê ao vivo',
    texto: 'Cada local tem uma maquete em 3D. O fiscal aparece dentro dela e as áreas mudam de cor conforme o checklist avança, sem recarregar a página.',
  },
  {
    titulo: 'Aprovação e relatório',
    texto: 'A gestão aprova ou devolve com o motivo. Cada não conformidade vira uma ocorrência com prazo, e o relatório sai em PDF, Excel ou por link para o cliente.',
  },
]

const SEGMENTOS = [
  { nome: 'Indústria', img: 'industria' },
  { nome: 'Lanchonete', img: 'lanchonete' },
  { nome: 'Supermercado', img: 'mercado' },
  { nome: 'Hotel e resort', img: 'resort' },
  { nome: 'Condomínio', img: 'condominio' },
  { nome: 'Escola', img: 'escola' },
  { nome: 'Clínica', img: 'clinica' },
  { nome: 'Empresarial', img: 'empresa' },
  { nome: 'Comércio', img: 'comercio' },
]

const DO_FISCAL = [
  'Check-in por QR Code, conferido pelo GPS e pelo raio do local',
  'Checklist do segmento, na versão que valia na hora do check-in',
  'Foto, PDF ou vídeo como evidência, e assinatura quando o modelo pede',
  'Rascunho guardado no aparelho enquanto a vistoria está aberta',
]

const DA_GESTAO = [
  'O dia de relance: o que atrasou, quem está em campo, o que espera aprovação',
  'Aprovar ou devolver cada vistoria, sempre com o motivo registrado',
  'Ordens de serviço que geram uma ou várias vistorias, com prazo e prioridade',
  'Agenda, fiscais, locais e relatórios das últimas semanas',
]

const RECURSOS = [
  { titulo: 'Ocorrências com ciclo próprio', texto: 'Aberta, em análise, em correção, resolvida. Reabrir ou cancelar exige motivo, e o histórico mostra as repetições no mesmo local.' },
  { titulo: 'Evidência que não muda', texto: 'Cada arquivo é conferido e guardado pelo próprio hash. Retirar uma evidência só a marca: o registro continua no histórico.' },
  { titulo: 'Construtor de checklists', texto: 'Grupos, itens, 16 tipos de campo, foto exigida, gravidade e critérios de aprovação. Cada versão salva fica guardada.' },
  { titulo: 'Auditoria', texto: 'Quem fez, quando e o quê. Toda alteração aceita pelo servidor fica registrada e pode ser consultada pela gestão.' },
  { titulo: 'Relatório por link seguro', texto: 'O cliente abre o relatório sem login, por um link com validade de 1 a 90 dias, que pode ser revogado a qualquer momento.' },
  { titulo: 'Para o autônomo', texto: 'Quem fiscaliza por conta própria também controla clientes, serviços e o financeiro, e transforma a vistoria em cobrança.' },
]

export function Site() {
  const { perfil } = useStore()
  const destino = perfil ? (perfil.papel === 'fiscal' ? '/campo' : '/') : '/entrar'
  const rotulo = perfil ? 'Abrir o sistema' : 'Entrar'
  const tipos = AREAS.reduce((n, a) => n + a.segmentos.length, 0)

  // a barra ganha fundo quando a página rola
  const [rolou, setRolou] = useState(false)
  useEffect(() => {
    const ouvir = () => setRolou(window.scrollY > 24)
    ouvir()
    window.addEventListener('scroll', ouvir, { passive: true })
    return () => window.removeEventListener('scroll', ouvir)
  }, [])

  // cada bloco entra quando chega à tela; sem JavaScript ou com movimento reduzido, tudo já está visível
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = raiz.current
    if (!el || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.classList.add('animada')
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas)
          if (e.isIntersecting) {
            e.target.classList.add('visto')
            io.unobserve(e.target)
          }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
    )
    el.querySelectorAll('[data-rev]').forEach((x) => io.observe(x))
    return () => io.disconnect()
  }, [])

  return (
    <div className="st" ref={raiz}>
      <header className={`st-topo${rolou ? ' rolou' : ''}`}>
        <Link to="/home" className="st-marca" aria-label="Fiscalize ON">
          <Marca size={30} />
          <span>Fiscalize ON</span>
        </Link>
        <nav aria-label="Seções">
          <a href="#como">Como funciona</a>
          <a href="#quem">Para quem</a>
          <a href="#lados">Campo e gestão</a>
          <a href="#recursos">Recursos</a>
        </nav>
        <Link to={destino} className="st-btn tag">
          {rotulo}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>

      <main>
        <section className="st-heroi" aria-labelledby="st-titulo">
          <img className="st-heroi-img" src="/img/inicio.jpg" alt="" />
          <div className="st-heroi-txt">
            <p className="st-olho">Check-in e vistoria em campo</p>
            <h1 id="st-titulo">A vistoria feita, com hora, lugar e prova.</h1>
            <p className="st-lide">
              O fiscal faz o check-in no local, responde o checklist e registra as evidências. A gestão acompanha cada vistoria enquanto ela acontece, da indústria à lanchonete.
            </p>
            <div className="st-acoes">
              <Link to={destino} className="st-btn tag grande">
                {rotulo}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <a href="#como" className="st-btn grande">
                Ver como funciona
                <ArrowDown size={18} aria-hidden="true" />
              </a>
            </div>
          </div>
          <dl className="st-prova" aria-label="Exemplo da prova de um check-in">
            <div className="st-prova-rotulo">
              <dt>A prova de um check-in</dt>
              <dd>exemplo</dd>
            </div>
            <div>
              <dt>Hora</dt>
              <dd className="mono">09:04</dd>
            </div>
            <div>
              <dt>Distância do local</dt>
              <dd className="mono">15 m</dd>
            </div>
            <div>
              <dt>Precisão do GPS</dt>
              <dd className="mono">6 m</dd>
            </div>
          </dl>
        </section>

        <section className="st-secao" id="como" aria-labelledby="st-como">
          <div className="st-cab" data-rev>
            <h2 id="st-como">Do portão do local ao relatório, em quatro passos.</h2>
            <p>O mesmo registro serve ao fiscal, à gestão e ao cliente. Ninguém redigita nada.</p>
          </div>
          <ol className="st-passos" data-rev>
            {PASSOS.map((p, k) => (
              <li key={p.titulo}>
                <span className="st-furo" aria-hidden="true">
                  <i />
                </span>
                <span className="st-num mono">0{k + 1}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
          <figure className="st-janela" data-rev>
            <div className="st-janela-barra" aria-hidden="true">
              <i />
              <i />
              <i />
              <span className="mono">fiscalize on · ao vivo</span>
            </div>
            <img src="/img/tela-aovivo.jpg" alt="Tela Ao vivo: a lista de locais do dia, a maquete 3D de um local com a fiscal dentro e as áreas do checklist" loading="lazy" width={1800} height={1125} />
            <figcaption>A tela Ao vivo, com dados de demonstração: a maquete do local, a fiscal dentro dela e o checklist área por área.</figcaption>
          </figure>
        </section>

        <section className="st-secao" id="quem" aria-labelledby="st-quem">
          <div className="st-cab" data-rev>
            <h2 id="st-quem">Uma lanchonete e uma indústria não se fiscalizam do mesmo jeito.</h2>
            <p>
              Por isso o segmento vem primeiro. O catálogo tem {AREAS.length} áreas e {tipos} tipos de estabelecimento, e a biblioteca traz {BIBLIOTECA.length} modelos de checklist prontos para adaptar. Se o seu
              não estiver lá, você cria.
            </p>
          </div>
          <ul className="st-galeria" data-rev>
            {SEGMENTOS.map((s) => (
              <li key={s.img}>
                <img src={`/img/seg-${s.img}.jpg`} alt="" loading="lazy" />
                <span>{s.nome}</span>
              </li>
            ))}
          </ul>
          <ul className="st-areas" aria-label="Áreas do catálogo" data-rev>
            {AREAS.map((a) => (
              <li key={a.id}>{a.nome}</li>
            ))}
          </ul>
        </section>

        <section className="st-secao" id="lados" aria-labelledby="st-lados">
          <div className="st-cab" data-rev>
            <h2 id="st-lados">Duas telas para o mesmo trabalho.</h2>
            <p>O fiscal usa o celular, em pé, no local. A gestão acompanha da mesa. As duas mostram os mesmos dados.</p>
          </div>

          <div className="st-lado" data-rev>
            <figure className="st-fone">
              <img src="/img/tela-campo.jpg" alt="Tela do fiscal no celular: saudação, botão para continuar a vistoria e a lista de locais" loading="lazy" width={780} height={1688} />
            </figure>
            <div>
              <p className="st-olho">Em campo</p>
              <h3>O que o fiscal faz cabe em uma mão.</h3>
              <ul className="st-lista">
                {DO_FISCAL.map((t) => (
                  <li key={t}>
                    <Check size={16} strokeWidth={3} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="st-lado inverso" data-rev>
            <figure className="st-janela">
              <div className="st-janela-barra" aria-hidden="true">
                <i />
                <i />
                <i />
                <span className="mono">fiscalize on · vistorias</span>
              </div>
              <img src="/img/tela-vistorias.jpg" alt="Tela Vistorias: a lista do dia com fiscal, horário previsto, check-in, distância e situação" loading="lazy" width={1800} height={1125} />
            </figure>
            <div>
              <p className="st-olho">Na gestão</p>
              <h3>A central enxerga o dia inteiro.</h3>
              <ul className="st-lista">
                {DA_GESTAO.map((t) => (
                  <li key={t}>
                    <Check size={16} strokeWidth={3} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="st-secao" id="recursos" aria-labelledby="st-rec">
          <div className="st-cab" data-rev>
            <h2 id="st-rec">O que sustenta a prova.</h2>
            <p>Uma vistoria só vale se der para confiar no registro. Estas são as partes do sistema que cuidam disso.</p>
          </div>
          <ul className="st-recursos" data-rev>
            {RECURSOS.map((r) => (
              <li key={r.titulo}>
                <h3>{r.titulo}</h3>
                <p>{r.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="st-final" aria-labelledby="st-fim" data-rev>
          <h2 id="st-fim">A próxima vistoria já pode sair com prova.</h2>
          <p>Entre como gestão ou como fiscal. Na primeira vez, você cadastra a empresa ou começa como autônomo.</p>
          <Link to={destino} className="st-btn tinta grande">
            {rotulo}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="st-pe">
        <span className="st-marca">
          <Marca size={24} />
          <span>Fiscalize ON</span>
        </span>
        <p>As telas desta página são capturas do sistema com dados de demonstração.</p>
        <Link to={destino}>{rotulo}</Link>
      </footer>
    </div>
  )
}
