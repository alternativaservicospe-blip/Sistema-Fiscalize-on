import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  api,
  avancarRelogio,
  checklistDoLocal,
  eventosIniciais,
  fiscalPorId,
  horaAgora,
  localPorId,
  ORIGEM,
  pessoaPorId,
  sessao,
  vaiACampo,
  vistoriasIniciais,
  precisaRecarregar,
  type Pessoa,
} from './base'
import type { Evento, ProgressoCampo, RespostaCampo, Vistoria } from './types'

// Estado da aplicação. Com a API (base.ts carregou dados do sistema integrado),
// cada ação grava no servidor e a tela usa a resposta dele; na demonstração,
// tudo fica só na memória desta aba.

interface Store {
  vistorias: Vistoria[]
  eventos: Evento[]
  /** id do evento mais recente criado nesta sessão, para animar o picote */
  ultimoEvento: string | null
  visao3d: boolean
  setVisao3d: (v: boolean) => void
  fazerCheckin: (vistoriaId: string, distanciaM: number) => Promise<void>
  concluir: (vistoriaId: string, respostas: RespostaCampo[]) => Promise<void>
  /** o celular do fiscal avisa quanto do checklist já foi respondido (o painel acompanha ao vivo) */
  informarProgresso: (vistoriaId: string, p: ProgressoCampo) => void
  criarVistoria: (v: Pick<Vistoria, 'localId' | 'fiscalId' | 'previsto' | 'tipo'>) => Promise<Vistoria | null>
  /** o fiscal confirma que recebeu a vistoria */
  aceitar: (vistoriaId: string) => Promise<void>
  /** põe na lista uma vistoria criada fora daqui (ex.: gerada por ordem de serviço) */
  incluirVistoria: (v: Vistoria) => void
  decidir: (vistoriaId: string, acao: 'aprovar' | 'devolver' | 'cancelar', motivo?: string) => Promise<boolean>
  /** quem está usando (perfil escolhido, sem senha por enquanto) */
  perfil: Pessoa | null
  /** modo 'campo': o autônomo que também fiscaliza entra no celular, como fiscal */
  entrar: (pessoaId: string, modo?: 'gestao' | 'campo') => void
  sair: () => void
  /** última falha ao falar com a API, para a tela avisar */
  erro: string | null
  limparErro: () => void
}

const Ctx = createContext<Store | null>(null)
const comApi = ORIGEM === 'sistema-integrado'

const CHAVE_PERFIL = 'fiscalize:perfil'
const CHAVE_MODO = 'fiscalize:modo'
/** O autônomo que vai a campo usa o mesmo login nos dois modos: na gestão e no celular, como fiscal. */
const comoPerfil = (id: string | null, modo: string | null): Pessoa | null => {
  const p = pessoaPorId(id)
  return p && modo === 'campo' && vaiACampo(p.id) ? { ...p, papel: 'fiscal' } : p
}
const lerPerfil = (): Pessoa | null => {
  // com a API ligada, sem sessão no servidor não há perfil: volta para a entrada
  if (ORIGEM === 'sistema-integrado' && !sessao.ativa()) return null
  try {
    return comoPerfil(localStorage.getItem(CHAVE_PERFIL), localStorage.getItem(CHAVE_MODO))
  } catch {
    return null
  }
}

const lerPreferencia = () => {
  try {
    return localStorage.getItem('fiscalize:visao') !== '2d'
  } catch {
    return true
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [vistorias, setVistorias] = useState<Vistoria[]>(vistoriasIniciais)
  const [eventos, setEventos] = useState<Evento[]>(eventosIniciais)
  const [ultimoEvento, setUltimoEvento] = useState<string | null>(null)
  const [visao3d, setVisao] = useState(lerPreferencia)
  const [erro, setErro] = useState<string | null>(null)
  const [perfil, setPerfil] = useState<Pessoa | null>(lerPerfil)
  const entrar = useCallback((id: string, modo: 'gestao' | 'campo' = 'gestao') => {
    try {
      localStorage.setItem(CHAVE_PERFIL, id)
      localStorage.setItem(CHAVE_MODO, modo)
    } catch {
      /* perfil vale só nesta aba */
    }
    // online, os dados só vêm depois do login: recarrega para montar o app com eles
    if (precisaRecarregar()) return window.location.reload()
    setPerfil(comoPerfil(id, modo))
  }, [])
  const sair = useCallback(() => {
    sessao.limpar()
    setPerfil(null)
    try {
      localStorage.removeItem(CHAVE_PERFIL)
      localStorage.removeItem(CHAVE_MODO)
    } catch {
      /* nada a limpar */
    }
  }, [])
  // o servidor recusou o token (expirou ou foi encerrado): volta para a entrada
  useEffect(() => {
    const fim = () => sair()
    window.addEventListener('fiscalize:sessao-expirada', fim)
    return () => window.removeEventListener('fiscalize:sessao-expirada', fim)
  }, [sair])
  const seq = useRef(100)
  const atual = useRef(vistorias)
  atual.current = vistorias

  const setVisao3d = useCallback((v: boolean) => {
    setVisao(v)
    try {
      localStorage.setItem('fiscalize:visao', v ? '3d' : '2d')
    } catch {
      /* preferência não persistida */
    }
  }, [])

  const registrar = useCallback((e: Omit<Evento, 'id'>) => {
    const id = `E${++seq.current}`
    setEventos((lista) => [{ ...e, id }, ...lista])
    setUltimoEvento(id)
  }, [])

  const trocar = useCallback((nova: Vistoria) => {
    setVistorias((lista) => (lista.some((v) => v.id === nova.id) ? lista.map((v) => (v.id === nova.id ? nova : v)) : [...lista, nova]))
  }, [])

  /** Executa a ação na API; se falhar, guarda a mensagem e não muda a tela. */
  const tentar = useCallback(async <T,>(acao: () => Promise<T>): Promise<T | null> => {
    try {
      return await acao()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
      return null
    }
  }, [])

  const fazerCheckin = useCallback(
    async (vistoriaId: string, distanciaM: number) => {
      const v = atual.current.find((x) => x.id === vistoriaId)
      if (!v) return
      let nova: Vistoria
      if (comApi) {
        const r = await tentar(() => api.checkin(vistoriaId, distanciaM))
        if (!r) return
        nova = r
      } else {
        avancarRelogio(4) // demonstração: o deslocamento até o local
        nova = { ...v, situacao: 'andamento', checkin: { hora: horaAgora(), distanciaM, precisaoM: 5 } }
      }
      trocar(nova)
      const fora = nova.checkin?.fora ?? distanciaM > localPorId(v.localId).raioM
      registrar({
        hora: nova.checkin?.hora ?? horaAgora(),
        fiscalId: v.fiscalId,
        localId: v.localId,
        tipo: fora ? 'fora_raio' : 'checkin',
        detalhe: `a ${distanciaM} m do ponto`,
      })
    },
    [registrar, tentar, trocar],
  )

  const concluir = useCallback(
    async (vistoriaId: string, respostas: RespostaCampo[]) => {
      const v = atual.current.find((x) => x.id === vistoriaId)
      if (!v) return
      const pendencias = respostas.filter((r) => r.resultado === 'NC').length
      let nova: Vistoria
      if (comApi) {
        const r = await tentar(() => api.concluir(vistoriaId, checklistDoLocal(v.localId), respostas))
        if (!r) return
        nova = r
      } else {
        avancarRelogio(37) // demonstração: a duração da vistoria
        nova = { ...v, situacao: 'concluida', checkout: horaAgora(), pendencias }
      }
      trocar(nova)
      registrar({
        hora: nova.checkout ?? horaAgora(),
        fiscalId: v.fiscalId,
        localId: v.localId,
        tipo: 'concluida',
        detalhe: pendencias === 0 ? 'sem pendências' : `${pendencias} ${pendencias === 1 ? 'pendência' : 'pendências'}`,
      })
    },
    [registrar, tentar, trocar],
  )

  const informarProgresso = useCallback((vistoriaId: string, p: ProgressoCampo) => {
    setVistorias((lista) => lista.map((v) => (v.id === vistoriaId && v.situacao === 'andamento' ? { ...v, progresso: p } : v)))
    if (comApi) api.progresso(vistoriaId, p).catch(() => {}) // o andamento é só informativo: se falhar, o próximo envio corrige
  }, [])

  // Com a API, a gestão relê o dia a cada poucos segundos: o que o fiscal faz no celular aparece aqui sozinho.
  const ehFiscal = perfil?.papel === 'fiscal'
  useEffect(() => {
    if (!comApi || !perfil || ehFiscal) return
    let vivo = true
    const reler = async () => {
      if (document.hidden) return
      try {
        const dia = await api.hoje()
        if (!vivo) return
        setVistorias(dia.vistorias)
        setEventos((antes) => {
          const novo = dia.eventos[0]
          if (novo && !antes.some((e) => e.id === novo.id) && antes.length > 0) setUltimoEvento(novo.id)
          return dia.eventos
        })
      } catch {
        /* sem rede por um instante: tenta de novo no próximo ciclo */
      }
    }
    const t = window.setInterval(reler, 4000)
    return () => {
      vivo = false
      window.clearInterval(t)
    }
  }, [perfil, ehFiscal])

  const criarVistoria = useCallback(
    async (nova: Pick<Vistoria, 'localId' | 'fiscalId' | 'previsto' | 'tipo'>): Promise<Vistoria | null> => {
      if (comApi) {
        const r = await tentar(() => api.criarVistoria(nova))
        if (r) trocar(r)
        return r
      }
      const criada: Vistoria = {
        ...nova,
        id: `VST-2611-${String(atual.current.length + 1).padStart(3, '0')}`,
        situacao: 'agendada',
        pendencias: 0,
      }
      setVistorias((lista) => [...lista, criada])
      return criada
    },
    [tentar, trocar],
  )

  const aceitar = useCallback(
    async (vistoriaId: string) => {
      if (comApi) {
        const r = await tentar(() => api.aceitar(vistoriaId))
        if (r) trocar(r)
        return
      }
      const v = atual.current.find((x) => x.id === vistoriaId)
      if (v) trocar({ ...v, aceitaEm: new Date().toISOString() })
    },
    [tentar, trocar],
  )

  const decidir = useCallback(
    async (vistoriaId: string, acao: 'aprovar' | 'devolver' | 'cancelar', motivo?: string) => {
      const v = atual.current.find((x) => x.id === vistoriaId)
      if (comApi) {
        const r = await tentar(() => api.decidir(vistoriaId, acao, motivo))
        if (r) trocar(r)
        return !!r
      }
      if (v) trocar({ ...v, situacao: acao === 'aprovar' ? 'aprovada' : acao === 'cancelar' ? 'cancelada' : 'reavaliacao', motivoDevolucao: acao === 'devolver' ? motivo : v.motivoDevolucao })
      return true
    },
    [tentar, trocar],
  )

  // Simulação de campo da demonstração: um fiscal faz check-in sozinho depois de alguns segundos.
  // Com dados reais não há simulação.
  useEffect(() => {
    if (comApi) return
    const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduz) return
    const t = window.setTimeout(() => {
      const alvo = atual.current.find((v) => v.id === 'VST-2611-008' && v.situacao === 'agendada')
      if (!alvo) return
      const hora = horaAgora()
      setVistorias((lista) =>
        lista.map((v) =>
          v.id === alvo.id ? { ...v, situacao: 'andamento', checkin: { hora, distanciaM: 7, precisaoM: 4 } } : v,
        ),
      )
      registrar({ hora, fiscalId: alvo.fiscalId, localId: alvo.localId, tipo: 'checkin', detalhe: 'a 7 m do ponto' })
    }, 14000)
    return () => window.clearTimeout(t)
  }, [registrar])

  const limparErro = useCallback(() => setErro(null), [])

  const valor = useMemo(
    () => ({ vistorias, eventos, ultimoEvento, visao3d, setVisao3d, fazerCheckin, concluir, informarProgresso, criarVistoria, decidir, aceitar, incluirVistoria: trocar, perfil, entrar, sair, erro, limparErro }),
    [aceitar, vistorias, eventos, ultimoEvento, visao3d, setVisao3d, fazerCheckin, concluir, informarProgresso, criarVistoria, decidir, perfil, entrar, sair, erro, limparErro],
  )
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fora do StoreProvider')
  return s
}

/** Check-in fora do raio permitido para o local. */
export const foraDoRaio = (v: Vistoria) => {
  if (!v.checkin) return false
  if (v.checkin.fora != null) return v.checkin.fora
  return v.checkin.distanciaM != null && v.checkin.distanciaM > localPorId(v.localId).raioM
}

const ativas = (v: Vistoria) => v.situacao !== 'cancelada'
const feitas = (v: Vistoria) => v.situacao === 'concluida' || v.situacao === 'aprovada' || v.situacao === 'reavaliacao'

export const resumoDoDia = (vistorias: Vistoria[]) => ({
  total: vistorias.filter(ativas).length,
  concluidas: vistorias.filter(feitas).length,
  andamento: vistorias.filter((v) => v.situacao === 'andamento').length,
  atrasadas: vistorias.filter((v) => v.situacao === 'atrasada').length,
  foraRaio: vistorias.filter(foraDoRaio).length,
  emCampo: new Set(vistorias.filter((v) => v.situacao === 'andamento').map((v) => v.fiscalId)).size,
})

export { fiscalPorId, localPorId }
