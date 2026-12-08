import { History, House, LayoutDashboard, ListChecks, LogOut, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Marca } from '../components/Shell'
import { iniciais, vaiACampo } from '../data/base'
import { useStore } from '../data/store'
import { ocorrenciaPendente } from '../data/types'
import { pendenciasDoFiscal, useFiscal, useHistorico } from './comum'

const ABAS = [
  { to: '/campo', rotulo: 'Início', Icone: House },
  { to: '/campo/historico', rotulo: 'Histórico', Icone: History },
  { to: '/campo/pendencias', rotulo: 'Pendências', Icone: TriangleAlert },
  { to: '/campo/checklists', rotulo: 'Checklists', Icone: ListChecks },
]

/**
 * A tela do fiscal: uma coluna de celular, escura, com as abas embaixo.
 * `previa`: a gestão vê a mesma tela dentro de uma moldura, para acompanhar o que o fiscal vê.
 */
export function FiscalShell({ children, previa = false }: { children: ReactNode; previa?: boolean }) {
  const { sair, erro, limparErro, perfil, entrar } = useStore()
  const navegar = useNavigate()
  // o autônomo que também fiscaliza volta para a gestão sem sair da conta
  const gestaoTambem = !previa && perfil && vaiACampo(perfil.id)
  const fiscal = useFiscal()
  const { lista } = useHistorico(fiscal.id)
  const abertas = pendenciasDoFiscal(fiscal.id, lista).filter(ocorrenciaPendente).length
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  // durante a vistoria e na leitura do QR a tela é só a tarefa: sem abas
  const emTarefa = (pathname === '/campo' && params.has('v')) || pathname.startsWith('/q/')

  const app = (
    <div className={`fx${previa ? ' fx-previa' : ''}`}>
      {!emTarefa && (
        <header className="fx-topo">
          <span className="fx-marca">
            <Marca size={26} />
            Fiscalize ON
          </span>
          <span className="fx-quem">
            <span className="fx-avatar" aria-hidden="true">
              {iniciais(fiscal.nome)}
            </span>
            {gestaoTambem && (
              <button
                type="button"
                className="fx-icone"
                aria-label="Voltar para a gestão"
                title="Voltar para a gestão"
                onClick={() => {
                  navegar('/')
                  entrar(perfil.id, 'gestao')
                }}
              >
                <LayoutDashboard size={18} aria-hidden="true" />
              </button>
            )}
            {!previa && (
              <button type="button" className="fx-icone" onClick={sair} aria-label="Sair" title="Sair">
                <LogOut size={18} aria-hidden="true" />
              </button>
            )}
          </span>
        </header>
      )}

      <main className="fx-corpo">{children}</main>

      {erro && previa === false && (
        <div className="fx-erro" role="alert">
          <p>Não foi possível gravar: {erro}</p>
          <button type="button" className="fx-btn sm" onClick={limparErro}>
            Fechar
          </button>
        </div>
      )}

      {!emTarefa && (
        <nav className="fx-abas" aria-label="Telas do fiscal">
          {ABAS.map(({ to, rotulo, Icone }) => (
            <NavLink key={to} to={to} end>
              <span className="fx-aba-icone">
                <Icone size={21} strokeWidth={2.1} aria-hidden="true" />
                {to === '/campo/pendencias' && abertas > 0 && <span className="fx-conta">{abertas}</span>}
              </span>
              {rotulo}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )

  if (!previa) return app
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Modo campo</h1>
          <p className="sub">A tela que o fiscal vê no celular, como {fiscal.nome}. O que for feito aqui aparece no painel.</p>
        </div>
      </div>
      {app}
    </>
  )
}
