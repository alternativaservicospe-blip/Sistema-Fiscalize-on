import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/azeret-mono/wght.css'
import './styles/app.css'
import './styles/campo.css'
import './styles/gestao.css'
import './styles/home.css'
import './styles/site.css'
import { carregarBase, vigiarApi } from './data/base'

// A fonte começa a baixar já, junto com os dados, para o texto não aparecer primeiro na fonte do sistema.
void document.fonts?.load('700 1em "Archivo Variable"').catch(() => {})

// Os dados vêm antes do app: a maquete e as telas são montadas já com eles.
// O App é importado só depois, para que a cidade 3D seja gerada a partir dos locais carregados.
await carregarBase()
vigiarApi()
const [{ App }, { StoreProvider }] = await Promise.all([import('./App'), import('./data/store')])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
)
