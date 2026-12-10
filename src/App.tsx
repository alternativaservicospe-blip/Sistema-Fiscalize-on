import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Shell } from './components/Shell'
import { Agenda } from './pages/Agenda'
import { Auditoria } from './pages/Auditoria'
import { CampoChecklists, CampoHistorico, CampoPendencias } from './campo/Abas'
import { FiscalShell } from './campo/FiscalShell'
import { Campo } from './pages/Campo'
import { Checklists } from './pages/Checklists'
import { EditarChecklist } from './pages/EditarChecklist'
import { Biblioteca } from './pages/Biblioteca'
import { EscolherPerfil } from './pages/EscolherPerfil'
import { cadastroPendente } from './data/base'
import { useStore } from './data/store'
import { Fiscais } from './pages/Fiscais'
import { Home } from './pages/Home'
import { Locais } from './pages/Locais'
import { MinhaEmpresa } from './pages/MinhaEmpresa'
import { Ocorrencias } from './pages/Ocorrencias'
import { Ordens } from './pages/Ordens'
import { MeuNegocio } from './pages/MeuNegocio'
import { RelatorioPublico } from './pages/RelatorioPublico'
import { Painel } from './pages/Painel'
import { QrEntrada } from './pages/QrEntrada'
import { Relatorios } from './pages/Relatorios'
import { Site } from './pages/Site'
import { Vistorias } from './pages/Vistorias'

/**
 * Começo da gestão: enquanto o responsável não terminou o cadastro da empresa
 * (segmentos, fiscais, estabelecimentos), ele cai no cadastro antes do Início.
 */
function Inicio() {
  const { perfil } = useStore()
  const responsavel = perfil?.papel === 'central' || perfil?.papel === 'gerente'
  return responsavel && cadastroPendente() ? <Navigate to="/empresa" replace /> : <Home />
}

/** Este aparelho já entrou no sistema alguma vez: quem volta vai direto para a entrada, sem passar pela Home. */
const CHAVE_CONHECE = 'fiscalize:conhece'
const jaEntrou = () => {
  try {
    return localStorage.getItem(CHAVE_CONHECE) === '1'
  } catch {
    return false
  }
}

export function App() {
  const { perfil } = useStore()
  const { pathname } = useLocation()
  useEffect(() => {
    if (!perfil) return
    try {
      localStorage.setItem(CHAVE_CONHECE, '1')
    } catch {
      /* sem armazenamento: a Home aparece de novo na próxima visita */
    }
  }, [perfil])
  // relatório compartilhado com o cliente: abre sem login, só com o link
  if (pathname.startsWith('/r/'))
    return (
      <Routes>
        <Route path="/r/:token" element={<RelatorioPublico />} />
      </Routes>
    )
  // a Home (apresentação) é um lugar próprio, separado da tela de entrada: sempre em /home,
  // e em / para quem chega pela primeira vez
  if (pathname === '/home' || (!perfil && pathname === '/' && !jaEntrou())) return <Site />
  // sem perfil escolhido, qualquer outro endereço (/entrar, um QR Code) abre a entrada
  if (!perfil) return <EscolherPerfil />
  const ehFiscal = perfil.papel === 'fiscal'
  const campo: [string, React.ReactNode][] = [
    ['/campo', <Campo />],
    ['/campo/historico', <CampoHistorico />],
    ['/campo/pendencias', <CampoPendencias />],
    ['/campo/checklists', <CampoChecklists />],
    ['/q/:localId', <QrEntrada />],
  ]

  // o fiscal tem a tela dele, de celular; a gestão vê essa mesma tela numa moldura, dentro do painel
  if (ehFiscal) {
    return (
      <FiscalShell>
        <Routes>
          {campo.map(([path, el]) => (
            <Route key={path} path={path} element={el} />
          ))}
          <Route path="*" element={<Navigate to="/campo" replace />} />
        </Routes>
      </FiscalShell>
    )
  }
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/ao-vivo" element={<Painel />} />
        <Route path="/empresa" element={<MinhaEmpresa />} />
        <Route path="/checklists" element={<Checklists />} />
        <Route path="/checklists/biblioteca" element={<Biblioteca />} />
        <Route path="/checklists/novo" element={<EditarChecklist />} />
        <Route path="/checklists/:id" element={<EditarChecklist />} />
        <Route path="/vistorias" element={<Vistorias />} />
        <Route path="/ordens" element={<Ordens />} />
        <Route path="/negocio" element={<MeuNegocio />} />
        <Route path="/agenda" element={<Agenda />} />
        <Route path="/fiscais" element={<Fiscais />} />
        <Route path="/locais" element={<Locais />} />
        <Route path="/ocorrencias" element={<Ocorrencias />} />
        <Route path="/relatorios" element={<Relatorios />} />
        <Route path="/auditoria" element={<Auditoria />} />
        {campo.map(([path, el]) => (
          <Route key={path} path={path} element={<FiscalShell previa>{el}</FiscalShell>} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  )
}
