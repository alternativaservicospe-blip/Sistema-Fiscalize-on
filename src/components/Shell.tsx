import {
  BarChart3,
  Building2,
  ClipboardList,
  Wallet,
  ShieldCheck,
  CalendarDays,
  ClipboardCheck,
  Ellipsis,
  House,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Plus,
  Search,
  Smartphone,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { API_LOCAL, AVISO_COPIA, ehAutonomo, HOJE, iniciais, ocorrencias, ORIGEM, rotuloPapel, SINCRONIZADO_EM, vaiACampo, type Pessoa } from '../data/base'
import { useStore } from '../data/store'
import { ocorrenciaPendente } from '../data/types'
import { NovaVistoria } from './NovaVistoria'

export function Marca({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M12.2 3.5h12.3a2 2 0 0 1 2 2v21a2 2 0 0 1-2 2H7.5a2 2 0 0 1-2-2V10.2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="12.4" cy="10.4" r="2" fill="currentColor" />
      <path
        d="M10.6 19.6l3.4 3.4 7-7.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// `sec`: no celular, estes destinos vão para o menu "Mais";
// a barra fica com o que o dia a dia de campo pede.
const itens = [
  { to: '/', rotulo: 'Início', Icone: House, sec: false },
  { to: '/ao-vivo', rotulo: 'Ao vivo', Icone: LayoutDashboard, sec: false },
  { to: '/vistorias', rotulo: 'Vistorias', Icone: ClipboardCheck, sec: false },
  { to: '/ordens', rotulo: 'Ordens de serviço', Icone: ClipboardList, sec: true },
  { to: '/agenda', rotulo: 'Agenda', Icone: CalendarDays, sec: true },
  { to: '/fiscais', rotulo: 'Fiscais', Icone: Users, sec: false },
  { to: '/locais', rotulo: 'Locais', Icone: MapPin, sec: true },
  { to: '/ocorrencias', rotulo: 'Ocorrências', Icone: TriangleAlert, sec: true },
  { to: '/relatorios', rotulo: 'Relatórios', Icone: BarChart3, sec: true },
  { to: '/checklists', rotulo: 'Checklists', Icone: ListChecks, sec: true },
  { to: '/negocio', rotulo: 'Meu negócio', Icone: Wallet, sec: false },
  { to: '/empresa', rotulo: 'Minha empresa', Icone: Building2, sec: true },
  { to: '/auditoria', rotulo: 'Auditoria', Icone: ShieldCheck, sec: true },
]

/**
 * As telas que o perfil enxerga: "Meu negócio" é só do autônomo; "Minha empresa" e "Auditoria"
 * são do responsável (administrador ou gestor), não do supervisor. O Início usa a mesma lista.
 */
export const menuDoPerfil = (perfil: Pessoa | null) =>
  itens.filter((i) =>
    i.to === '/negocio' ? ehAutonomo(perfil) : !['/empresa', '/auditoria'].includes(i.to) || perfil?.papel === 'central' || perfil?.papel === 'gerente',
  )

export function Shell({ children }: { children: ReactNode }) {
  const { erro, limparErro, perfil, sair, entrar } = useStore()
  const navegar = useNavigate()
  const ehFiscal = false // o fiscal usa a própria tela (campo/FiscalShell)
  // o fiscal usa o modo campo e vê os checklists que recebeu; a supervisão e a central veem tudo
  // "Minha empresa" é do responsável (administrador ou gestor), não do supervisor
  const itensDoPerfil = menuDoPerfil(perfil)
  const menu = ehFiscal ? itens.filter((i) => i.to === '/checklists').map((i) => ({ ...i, rotulo: 'Meus checklists', sec: false })) : itensDoPerfil
  const dialogo = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const [mais, setMais] = useState(false)
  const abertas = ocorrencias.filter(ocorrenciaPendente).length
  const emSecundaria = menu.some((i) => i.sec && i.to === pathname)

  useEffect(() => setMais(false), [pathname])

  // no celular a barra superior é curta: o campo de busca usa um rótulo menor
  const [estreito, setEstreito] = useState(() => window.matchMedia('(max-width: 880px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 880px)')
    const ouvir = () => setEstreito(mq.matches)
    mq.addEventListener('change', ouvir)
    return () => mq.removeEventListener('change', ouvir)
  }, [])

  return (
    <div className="shell" data-rota={pathname.startsWith('/campo') || pathname.startsWith('/q/') ? 'campo' : undefined}>
      <aside className="rail">
        <NavLink to="/" className="brand" aria-label="Fiscalize ON, ir para o início">
          <Marca />
          <span>
            Fiscalize
            <br />
            ON
          </span>
        </NavLink>

        <nav className="nav" aria-label="Principal">
          {menu.map(({ to, rotulo, Icone, sec }) => (
            <NavLink key={to} to={to} end={to === '/'} className={sec ? 'sec' : undefined}>
              <Icone size={20} strokeWidth={2.2} aria-hidden="true" />
              {rotulo}
              {to === '/ocorrencias' && abertas > 0 && !ehFiscal && (
                <span className="count" aria-label={`${abertas} abertas`}>
                  {abertas}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="rail-foot">
          <NavLink to="/campo" className="campo-link">
            <Smartphone size={18} strokeWidth={2.2} aria-hidden="true" />
            <span>
              <span className="campo-modo">Modo </span>campo
            </span>
          </NavLink>
          <p className="demo-note">
            {ORIGEM === 'demo'
              ? API_LOCAL
                ? 'Dados de demonstração: sem conexão com a API do sistema integrado. Tentando conectar…'
                : 'Versão online de demonstração: dados fictícios. A API do sistema integrado ainda não está publicada.'
              : AVISO_COPIA ?? `Dados do sistema integrado, cópia de ${SINCRONIZADO_EM ? new Date(SINCRONIZADO_EM).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}. Alterações feitas aqui não voltam para lá.`}
          </p>
        </div>

        <button
          type="button"
          className={`mais-btn${emSecundaria ? ' atual' : ''}`}
          aria-expanded={mais}
          aria-controls="mais-menu"
          onClick={() => setMais((m) => !m)}
        >
          <Ellipsis size={20} strokeWidth={2.2} aria-hidden="true" />
          Mais
        </button>
      </aside>

      <nav id="mais-menu" className="mais-menu" aria-label="Mais telas" hidden={!mais}>
        {menu
          .filter((i) => i.sec)
          .map(({ to, rotulo, Icone }) => (
            <NavLink key={to} to={to}>
              <Icone size={20} strokeWidth={2.2} aria-hidden="true" />
              {rotulo}
            </NavLink>
          ))}
      </nav>

      <div className="main">
        {ORIGEM === 'demo' && <p className="demo-strip">Demonstração: dados fictícios, sem ligação com a API.</p>}
        <header className="topbar">
          <label className="search">
            <span className="sr-only">Buscar</span>
            <Search size={16} aria-hidden="true" />
            <input type="search" placeholder={estreito ? 'Buscar' : 'Buscar local, fiscal ou código'} />
          </label>
          <span className="topbar-spacer" />
          <button type="button" className="btn date-btn" aria-label={`Data: ${HOJE.rotulo}`}>
            <CalendarDays size={16} aria-hidden="true" />
            {HOJE.rotulo}
          </button>
          {!ehFiscal && (
            <button type="button" className="btn primary" onClick={() => dialogo.current?.showModal()}>
              <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
              <span>Nova vistoria</span>
            </button>
          )}
          {perfil && vaiACampo(perfil.id) && (
            <button
              type="button"
              className="btn"
              title="Você também fiscaliza: abre a sua tela de fiscal"
              onClick={() => {
                navegar('/campo')
                entrar(perfil.id, 'campo')
              }}
            >
              <Smartphone size={16} aria-hidden="true" />
              <span>Ir a campo</span>
            </button>
          )}
          {perfil && (
            <div className="user">
              <span className="avatar" aria-hidden="true">
                {iniciais(perfil.nome)}
              </span>
              <div>
                {perfil.nome}
                <small>{rotuloPapel(perfil)}</small>
              </div>
              <button type="button" className="icon-btn" onClick={sair} aria-label="Trocar de perfil" title="Trocar de perfil">
                <LogOut size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </header>

        <main className="page">{children}</main>
      </div>

      <NovaVistoria ref={dialogo} />

      {erro && (
        <div className="api-erro" role="alert">
          <p>Não foi possível gravar: {erro}</p>
          <button type="button" className="btn sm" onClick={limparErro}>
            Fechar
          </button>
        </div>
      )}
    </div>
  )
}
