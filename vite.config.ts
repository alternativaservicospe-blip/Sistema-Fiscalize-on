import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { apiSimulada } from './scripts/api-simulada.mjs'

export default defineConfig({
  // apiSimulada: /api/v1 com os dados puxados do sistema integrado (só no npm run dev)
  plugins: [react(), apiSimulada()],
  // 5173 costuma estar ocupada por outros projetos nesta máquina
  server: { port: 5180, host: '127.0.0.1' },
})
