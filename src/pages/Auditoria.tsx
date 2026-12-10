import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { auditoria, ORIGEM, type RegistroAuditoria } from '../data/base'
import { SemApi } from '../components/SemApi'
import { useStore } from '../data/store'

/** O que cada permissão significa, em português, para ler o registro. */
const ACAO: Record<string, string> = {
  'empresa.gerir': 'Alterou a empresa ou a equipe',
  'equipe.gerir': 'Ajustou uma equipe',
  'modelo.gerir': 'Criou, editou ou enviou checklist',
  'local.gerir': 'Cadastrou estabelecimento',
  'vistoria.criar': 'Agendou vistoria',
  'vistoria.executar': 'Executou vistoria (check-in, andamento, conclusão)',
  'vistoria.analisar': 'Aprovou ou devolveu vistoria',
  'vistoria.cancelar': 'Cancelou vistoria',
  'evidencia.enviar': 'Anexou ou retirou evidência',
  'ocorrencia.registrar': 'Registrou ocorrência ou comentou',
  'ocorrencia.gerir': 'Mudou o status de ocorrência',
}
const PAPEL: Record<string, string> = { central: 'Administrador', gerente: 'Gerente', supervisor: 'Supervisor', fiscal: 'Fiscal' }

/** Registro de auditoria: toda escrita aceita pelo servidor, com quem, quando e onde. */
export function Auditoria() {
  const { perfil } = useStore()
  const [lista, setLista] = useState<RegistroAuditoria[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [quem, setQuem] = useState('todos')

  useEffect(() => {
    if (ORIGEM === 'sistema-integrado')
      auditoria
        .listar()
        .then(setLista)
        .catch((e) => setErro(e instanceof Error ? e.message : String(e)))
  }, [])
  const pessoas = useMemo(() => [...new Map((lista ?? []).filter((r) => r.pessoaId).map((r) => [r.pessoaId!, r.nome ?? r.pessoaId!])).entries()], [lista])

  if (perfil?.papel !== 'central' && perfil?.papel !== 'gerente') return <Navigate to="/" replace />
  const visiveis = (lista ?? []).filter((r) => quem === 'todos' || r.pessoaId === quem)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Auditoria</h1>
          <p className="sub">Toda alteração aceita pelo servidor fica registrada aqui: quem fez, quando e o quê. Não guarda senhas nem o conteúdo dos arquivos.</p>
        </div>
      </div>
      {ORIGEM !== 'sistema-integrado' && <SemApi titulo="A auditoria precisa da API" />}
      {erro && <p className="note bad">{erro}</p>}
      {lista && (
        <>
          <div className="filters">
            <label className="field inline">
              Pessoa
              <select value={quem} onChange={(e) => setQuem(e.target.value)}>
                <option value="todos">Todas</option>
                {pessoas.map(([id, nome]) => (
                  <option key={id} value={id}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
            <span className="note">{visiveis.length} registros (os 300 mais recentes)</span>
          </div>
          <div className="sheet">
            {visiveis.length === 0 ? (
              <div className="empty">
                <strong>Nenhum registro ainda</strong>
                As alterações feitas a partir de agora aparecem aqui.
              </div>
            ) : (
              <table className="aud-tabela">
                <thead>
                  <tr>
                    <th>Quando</th>
                    <th>Quem</th>
                    <th>O quê</th>
                    <th>Onde</th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((r, i) => (
                    <tr key={i}>
                      <td className="mono">{new Date(r.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })}</td>
                      <td>
                        {r.nome ?? '—'}
                        <small>{PAPEL[r.papel ?? ''] ?? r.papel}</small>
                      </td>
                      <td>{ACAO[r.acao] ?? r.acao}</td>
                      <td className="mono aud-alvo">{r.alvo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </>
  )
}
