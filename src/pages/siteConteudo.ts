import { BIBLIOTECA } from '../data/biblioteca'
import { AREAS } from '../data/segmentos'

// O conteúdo das janelas da Home (o que abre em "Saiba mais"). Só entra aqui o que já existe no produto.

export const TIPOS = AREAS.reduce((n, a) => n + a.segmentos.length, 0)

export interface Folha {
  titulo: string
  texto: string
  img?: string
  numerada?: boolean
  itens: { titulo: string; texto: string }[]
}

type ComTexto = 'campo' | 'gestao' | 'checklists' | 'ocorrencias' | 'passos' | 'evidencias' | 'auditoria' | 'recursos'
export type NomeFolha = ComTexto | 'segmentos' | 'maquete'

export const FOLHAS: Record<ComTexto, Folha> = {
  campo: {
    titulo: 'O que o fiscal faz no celular',
    texto: 'A tela de campo mostra os locais do fiscal, o que falta fazer e a vistoria aberta. Funciona no navegador do celular.',
    itens: [
      { titulo: 'Check-in conferido', texto: 'O fiscal lê o QR Code do local. O GPS confere a distância até o endereço e o raio permitido.' },
      { titulo: 'Checklist do segmento', texto: 'Vale a versão que estava em uso na hora do check-in, mesmo que o modelo mude depois.' },
      { titulo: 'Evidências e assinatura', texto: 'Foto, PDF ou vídeo como evidência, e assinatura quando o modelo pede.' },
      { titulo: 'Rascunho no aparelho', texto: 'As respostas ficam guardadas no celular enquanto a vistoria está aberta.' },
    ],
  },
  gestao: {
    titulo: 'O que a gestão acompanha',
    texto: 'A gestão vê os mesmos dados que o fiscal registra, sem pedir relatório a ninguém.',
    itens: [
      { titulo: 'O dia de relance', texto: 'O que atrasou, quem está em campo e o que espera aprovação.' },
      { titulo: 'Aprovar ou devolver', texto: 'Cada vistoria é aprovada ou volta para o fiscal, sempre com o motivo registrado.' },
      { titulo: 'Ordens de serviço', texto: 'Uma ordem gera uma ou várias vistorias, com prazo e prioridade.' },
      { titulo: 'Relatórios', texto: 'Em PDF, em Excel ou por um link que o cliente abre sem login, válido de 1 a 90 dias.' },
    ],
  },
  checklists: {
    titulo: 'Comece de um modelo e ajuste',
    texto: `A biblioteca tem ${BIBLIOTECA.length} modelos: um geral, modelos por segmento e outros que servem a qualquer empresa.`,
    itens: [
      { titulo: 'Construtor', texto: 'Grupos, itens, 16 tipos de campo, foto exigida, gravidade e critérios de aprovação.' },
      { titulo: 'Versões', texto: 'Cada versão salva fica guardada. Mudar um checklist não mexe nas vistorias já feitas.' },
      { titulo: 'Por local', texto: 'O supervisor escolhe qual checklist vale em cada local da equipe dele.' },
    ],
  },
  ocorrencias: {
    titulo: 'Da não conformidade à solução',
    texto: 'O item reprovado na vistoria abre uma ocorrência com prazo, que a gestão acompanha até alguém resolver.',
    itens: [
      { titulo: 'Etapas claras', texto: 'Aberta, em análise, em correção e resolvida.' },
      { titulo: 'Motivo obrigatório', texto: 'Reabrir ou cancelar uma ocorrência exige explicação.' },
      { titulo: 'Repetições', texto: 'O histórico mostra quando o mesmo problema volta a aparecer no mesmo local.' },
    ],
  },
  passos: {
    titulo: 'Do check-in ao relatório',
    texto: 'O mesmo registro serve ao fiscal, à gestão e ao cliente. Ninguém redigita nada.',
    img: '/img/home-checkin.jpg',
    numerada: true,
    itens: [
      { titulo: 'Check-in no local', texto: 'O sistema registra a hora, a distância até o endereço e a precisão do GPS, e avisa quando o check-in sai do raio permitido.' },
      { titulo: 'Checklist', texto: 'Conforme, não conforme ou não se aplica, nota de 0 a 10 e campos de formulário. A não conformidade pede observação e, se o modelo exigir, foto.' },
      { titulo: 'Acompanhamento ao vivo', texto: 'A gestão vê o fiscal na maquete do local, e as áreas mudam de cor conforme o checklist avança.' },
      { titulo: 'Aprovação e relatório', texto: 'A gestão aprova ou devolve com o motivo, e o relatório sai em PDF, Excel ou por link para o cliente.' },
    ],
  },
  evidencias: {
    titulo: 'Uma foto que ninguém troca depois',
    texto: 'Ao ser enviado, cada arquivo recebe uma impressão digital calculada a partir do próprio conteúdo, o hash. Se um ponto da imagem mudar, a impressão muda.',
    img: '/img/home-evidencia.jpg',
    itens: [
      { titulo: 'Conferida na chegada', texto: 'O servidor confere o arquivo e o guarda pelo próprio hash.' },
      { titulo: 'Retirar não apaga', texto: 'Uma evidência retirada fica marcada como retirada, e o registro continua no histórico.' },
    ],
  },
  auditoria: {
    titulo: 'Quem fez, quando e o quê',
    texto: 'Toda alteração aceita pelo servidor fica registrada e pode ser consultada pela gestão.',
    img: '/img/home-registro.jpg',
    itens: [
      { titulo: 'Checklists versionados', texto: 'Cada vistoria guarda a versão do checklist que valia quando o fiscal fez o check-in.' },
      { titulo: 'Motivo por escrito', texto: 'Devolver uma vistoria ou reabrir uma ocorrência pede uma explicação, que fica no registro.' },
    ],
  },
  recursos: {
    titulo: 'Todos os recursos',
    texto: 'O que já está no Fiscalize ON.',
    itens: [
      { titulo: 'Ocorrências com ciclo próprio', texto: 'Com prazo, etapas e histórico de repetições no mesmo local.' },
      { titulo: 'Evidência conferida', texto: 'Cada arquivo é guardado pelo próprio hash.' },
      { titulo: 'Construtor de checklists', texto: '16 tipos de campo, foto exigida, gravidade e critérios de aprovação.' },
      { titulo: 'Auditoria', texto: 'Toda alteração aceita pelo servidor fica registrada.' },
      { titulo: 'Relatório por link', texto: 'O cliente abre sem login. O link vale de 1 a 90 dias e pode ser revogado a qualquer momento.' },
      { titulo: 'Para o autônomo', texto: 'Clientes, serviços e financeiro, para transformar a vistoria em cobrança.' },
    ],
  },
}
