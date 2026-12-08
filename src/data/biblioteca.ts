// Biblioteca de modelos de checklist: pontos de partida prontos. Quem monta o checklist
// escolhe um modelo, ajusta no construtor e salva como seu (vira versão 1 dele). Nada aqui
// muda checklists já salvos nem vistorias já feitas.
//
// Item começando com "!" é crítico: exige foto quando não conforme e gera ocorrência de gravidade alta.

import type { BlocoEditavel, ItemEditavel } from './base'
import type { CriteriosModelo } from './types'

export type TipoModelo = 'geral' | 'segmento' | 'transversal'
export const ROTULO_TIPO_MODELO: Record<TipoModelo, string> = {
  geral: 'Modelo-base',
  segmento: 'Por segmento',
  transversal: 'Para qualquer empresa',
}

export interface ModeloBiblioteca {
  id: string
  nome: string
  tipo: TipoModelo
  categoria: string
  descricao: string
  /** áreas do catálogo de segmentos que o modelo atende (vazio = todas) */
  areas: string[]
  grupos: [string, string[]][]
}

const IDENT_EMPRESA = [
  'Razão social', 'Nome fantasia', 'CNPJ', 'Inscrição estadual', 'Inscrição municipal', 'Endereço completo', 'Telefone', 'E-mail',
  'Responsável pelo estabelecimento', 'Quantidade de funcionários', 'Segmento econômico', 'Atividade principal', 'Horário de funcionamento',
]

export const BIBLIOTECA: ModeloBiblioteca[] = [
  {
    id: 'BIB-GERAL',
    nome: 'Fiscalização empresarial geral',
    tipo: 'geral',
    categoria: 'Fiscalização geral',
    descricao: 'Modelo-base para praticamente todos os segmentos: documentação, estrutura, higiene, segurança, equipamentos, estoque, equipe e descarte.',
    areas: [],
    grupos: [
      ['Documentação e regularidade', [
        'A empresa possui CNPJ ativo?', 'A empresa possui alvará de funcionamento, quando exigido?', 'As licenças aplicáveis estão válidas?',
        'A documentação cadastral está atualizada?', 'A empresa possui autorização dos órgãos competentes, quando necessária?', 'Os documentos obrigatórios estão disponíveis?',
        'Os registros operacionais estão organizados?', 'As certificações obrigatórias estão válidas, quando aplicáveis?',
      ]],
      ['Estrutura física', [
        'O piso apresenta boas condições?', 'As paredes estão conservadas?', 'O teto apresenta boas condições?', 'A iluminação é adequada?', 'A ventilação é suficiente?',
        '!As instalações elétricas estão conservadas?', 'As instalações hidráulicas estão funcionando?', 'Os ambientes estão organizados?', '!Os corredores estão desobstruídos?',
        'As áreas de circulação estão sinalizadas?', 'Os banheiros estão em condições adequadas?', 'Existe acessibilidade compatível com as exigências aplicáveis?',
      ]],
      ['Higiene e limpeza', [
        'O estabelecimento apresenta boas condições de limpeza?', 'Existe rotina de higienização?', 'Os produtos de limpeza estão identificados?',
        'Os materiais de limpeza estão armazenados corretamente?', 'Os banheiros recebem higienização periódica?', 'As áreas de trabalho estão organizadas?',
        'Existem registros de limpeza, quando necessários?', '!O estabelecimento está livre de sinais de infestação de pragas?',
      ]],
      ['Segurança', [
        '!Existem equipamentos de combate a incêndio adequados?', '!Os extintores estão acessíveis e dentro das condições de inspeção?', '!As saídas de emergência estão desobstruídas?',
        'Existe sinalização de emergência?', 'Os equipamentos de segurança estão disponíveis?', 'Os funcionários possuem orientação de segurança?', '!Os EPIs necessários estão disponíveis?',
        'Os equipamentos apresentam condições seguras de utilização?', 'Existe controle de manutenção?', 'Os riscos operacionais estão identificados?',
      ]],
      ['Equipamentos e manutenção', [
        'Os equipamentos estão funcionando?', 'Existe manutenção preventiva?', 'As manutenções realizadas estão registradas?', 'Os equipamentos apresentam conservação adequada?',
        'Os equipamentos possuem identificação?', 'Os equipamentos estão livres de danos?', 'Existe controle de inspeções periódicas?', 'Os equipamentos estão sendo utilizados corretamente?',
      ]],
      ['Armazenamento e estoque', [
        'Os produtos estão organizados?', 'Existe identificação dos materiais?', 'Os produtos estão armazenados adequadamente?', 'Existe controle de entrada e saída?',
        '!Não há produtos vencidos ou deteriorados?', 'Existe separação de materiais incompatíveis?', 'Os ambientes de armazenamento estão limpos?', 'Existe controle de temperatura quando necessário?',
      ]],
      ['Funcionários e operação', [
        'Os funcionários estão devidamente identificados?', 'Os funcionários possuem capacitação necessária?', 'Os uniformes estão adequados à atividade?', '!Os EPIs são utilizados corretamente?',
        'Existem procedimentos operacionais?', 'Os funcionários conhecem os procedimentos?', 'Existe controle de jornada e documentação trabalhista aplicável?', 'Existe registro de treinamentos obrigatórios?',
      ]],
      ['Meio ambiente e descarte', [
        'Os resíduos são separados adequadamente?', 'Existe local apropriado para armazenamento?', 'O descarte é realizado corretamente?', '!Existe controle de resíduos perigosos?',
        'Existem registros de destinação quando exigidos?', 'O estabelecimento possui licenças ambientais aplicáveis?', '!Não há sinais de vazamentos ou contaminação?', 'Existe controle de efluentes quando necessário?',
      ]],
    ],
  },

  // ───────── por segmento ─────────
  {
    id: 'BIB-RESTAURANTES',
    nome: 'Restaurantes, bares e lanchonetes',
    tipo: 'segmento',
    categoria: 'Vigilância sanitária',
    descricao: 'Higiene e estrutura, manipulação de alimentos e documentação de boas práticas.',
    areas: ['alimentacao'],
    grupos: [
      ['Higiene e estrutura', [
        'O piso está limpo e conservado?', 'As paredes estão em boas condições?', 'O teto está conservado?', 'A cozinha está organizada?', 'Os banheiros estão limpos?',
        'As pias estão adequadas?', 'Existe estrutura adequada para lavagem das mãos?', '!Existe controle de pragas?', 'Os equipamentos estão higienizados?',
        '!As áreas de manipulação estão protegidas contra contaminação?',
      ]],
      ['Manipulação de alimentos', [
        'Os funcionários utilizam uniformes adequados?', 'Os manipuladores mantêm higiene pessoal?', '!Os alimentos crus estão separados dos preparados?', 'Os alimentos estão protegidos?',
        '!Existe controle de validade?', '!Existe controle de temperatura?', 'Os alimentos estão armazenados corretamente?', 'Existe identificação dos produtos?',
        'Os utensílios estão higienizados?', '!Existe controle de contaminação cruzada?',
      ]],
      ['Documentação', [
        'Existe manual de boas práticas?', 'Existem procedimentos operacionais padronizados aplicáveis?', 'Existem registros de higienização?', 'Existe registro de temperatura?',
        'Existe comprovante de controle de pragas?', 'A licença sanitária aplicável está válida?',
      ]],
    ],
  },
  {
    id: 'BIB-SUPERMERCADOS',
    nome: 'Supermercados e mercearias',
    tipo: 'segmento',
    categoria: 'Vigilância sanitária',
    descricao: 'Estoque, refrigeração e área comercial.',
    areas: ['comercio'],
    grupos: [
      ['Estoque', [
        'Os produtos estão organizados?', '!Os produtos vencidos foram retirados?', 'Os produtos estão devidamente identificados?', 'Existe controle de validade?',
        'Existe controle de entrada e saída?', 'Os depósitos estão organizados?', 'Os produtos estão protegidos?', '!Os produtos químicos estão separados dos alimentos?',
      ]],
      ['Refrigeração', [
        '!Os refrigeradores estão funcionando?', '!Existe controle de temperatura?', 'Os alimentos estão acondicionados adequadamente?', 'Existe manutenção dos equipamentos?',
        'Os produtos refrigerados apresentam condições adequadas?',
      ]],
      ['Área comercial', [
        'Os corredores estão desobstruídos?', 'Os preços estão identificados?', 'Os produtos estão expostos adequadamente?', 'Os equipamentos estão limpos?',
        'Os carrinhos e cestos estão conservados?', '!Existe controle de pragas?', 'As áreas de descarte estão organizadas?',
      ]],
    ],
  },
  {
    id: 'BIB-HOSPITAIS',
    nome: 'Hospitais e clínicas',
    tipo: 'segmento',
    categoria: 'Vigilância sanitária',
    descricao: 'Estrutura, segurança e assistência, resíduos de serviços de saúde e documentação.',
    areas: ['saude'],
    grupos: [
      ['Estrutura', [
        'As salas estão conservadas?', 'Os ambientes estão higienizados?', 'Os equipamentos estão funcionando?', 'Existe identificação das áreas restritas?',
        'A acessibilidade está adequada?', 'Os ambientes possuem condições de ventilação?', 'Existe estrutura adequada para atendimento?',
      ]],
      ['Segurança e assistência', [
        '!Os equipamentos de emergência estão disponíveis?', '!Os medicamentos estão armazenados corretamente?', '!Os materiais possuem controle de validade?',
        'Os materiais esterilizados estão identificados?', 'Existe protocolo de higienização?', '!Existe controle de esterilização?', '!Os resíduos de serviços de saúde são separados?',
        'Existe plano de gerenciamento de resíduos quando exigido?',
      ]],
      ['Documentação', [
        'As licenças aplicáveis estão válidas?', 'Existem registros de manutenção?', 'Existem protocolos assistenciais?', 'Existem registros de limpeza?',
        'Os profissionais possuem habilitação e registros exigidos para suas atividades?',
      ]],
    ],
  },
  {
    id: 'BIB-INDUSTRIA',
    nome: 'Indústrias e fábricas',
    tipo: 'segmento',
    categoria: 'Segurança e produção',
    descricao: 'Segurança operacional, produção e meio ambiente.',
    areas: ['industria'],
    grupos: [
      ['Segurança operacional', [
        '!As máquinas possuem proteções necessárias?', 'Os equipamentos estão conservados?', '!Os trabalhadores utilizam EPIs?', 'As áreas de circulação estão sinalizadas?',
        '!Os equipamentos de emergência estão disponíveis?', 'Os riscos operacionais estão identificados?', 'Os procedimentos de segurança estão disponíveis?', 'Existe controle de manutenção?',
      ]],
      ['Produção', [
        'Existe controle de qualidade?', 'As matérias-primas estão identificadas?', 'Os produtos acabados estão identificados?', 'Existe controle de produção?',
        'Os materiais estão armazenados corretamente?', 'Existe controle de perdas?', 'Os equipamentos estão funcionando adequadamente?',
      ]],
      ['Meio ambiente', [
        'Os resíduos estão separados?', 'Os produtos químicos estão identificados?', '!As substâncias perigosas estão armazenadas adequadamente?', 'Existe controle de emissões quando aplicável?',
        'Existe controle de efluentes quando aplicável?', 'As licenças ambientais estão válidas?',
      ]],
    ],
  },
  {
    id: 'BIB-CONSTRUCAO',
    nome: 'Construção civil',
    tipo: 'segmento',
    categoria: 'Segurança do trabalho',
    descricao: 'Canteiro de obras: EPIs, andaimes, quedas, máquinas, áreas de risco e resíduos.',
    areas: ['construcao'],
    grupos: [
      ['Canteiro de obras', [
        '!Os trabalhadores utilizam EPIs?', '!Os andaimes apresentam condições seguras?', 'As escadas estão conservadas?', '!As instalações elétricas provisórias estão protegidas?',
        'As áreas de circulação estão sinalizadas?', 'Os materiais estão armazenados corretamente?', '!Existem proteções contra quedas?', 'As máquinas estão inspecionadas?',
        '!As áreas de risco estão isoladas?', 'Existe documentação de segurança?', 'Existe controle de treinamentos?', 'Os equipamentos apresentam condições adequadas?',
        'Os resíduos da obra são destinados corretamente?', 'Existe controle de acesso ao canteiro?', 'Existe organização do ambiente de trabalho?',
      ]],
    ],
  },
  {
    id: 'BIB-LOGISTICA',
    nome: 'Transportadoras e logística',
    tipo: 'segmento',
    categoria: 'Operação e transporte',
    descricao: 'Veículos, motoristas, cargas, armazéns e entregas.',
    areas: ['transporte'],
    grupos: [
      ['Veículos e cargas', [
        'Os veículos possuem documentação aplicável?', 'Os veículos estão conservados?', 'Existe manutenção preventiva?', 'Os motoristas possuem habilitação adequada?',
        'As cargas estão acondicionadas corretamente?', 'Existe controle de cargas?', '!Os produtos perigosos estão identificados quando aplicável?', 'Os armazéns estão organizados?',
        'Os equipamentos de movimentação estão conservados?', 'As áreas de carga e descarga estão sinalizadas?', 'Existe controle de temperatura para cargas específicas?',
        'Existe registro de acidentes?', 'Existe controle de entregas?', 'Os equipamentos de proteção estão disponíveis?',
      ]],
    ],
  },
  {
    id: 'BIB-ESCRITORIOS',
    nome: 'Escritórios e empresas de serviços',
    tipo: 'segmento',
    categoria: 'Inspeção operacional',
    descricao: 'Ambiente, instalações, ergonomia, emergência e organização documental.',
    areas: ['servicos', 'financeiro'],
    grupos: [
      ['Ambiente e instalações', [
        'O ambiente está organizado?', '!As instalações elétricas estão conservadas?', 'Os equipamentos estão funcionando?', 'As cadeiras e mesas são adequadas?',
        'A iluminação está adequada?', 'A ventilação está adequada?', '!As saídas de emergência estão desobstruídas?', '!Os extintores estão disponíveis?',
        'Os banheiros estão conservados?', 'Existe orientação sobre ergonomia?', 'Existe organização documental?', 'Existe política de segurança da informação quando aplicável?',
        'Existe controle de manutenção?', 'Existe procedimento de emergência?',
      ]],
    ],
  },
  {
    id: 'BIB-OFICINAS',
    nome: 'Oficinas mecânicas',
    tipo: 'segmento',
    categoria: 'Segurança e meio ambiente',
    descricao: 'Ferramentas, elevadores automotivos, óleos, químicos e descarte de resíduos e pneus.',
    areas: ['automotivo'],
    grupos: [
      ['Oficina', [
        'As ferramentas estão organizadas?', '!Os elevadores automotivos estão inspecionados?', 'Os equipamentos de proteção estão disponíveis?', 'Os óleos estão armazenados adequadamente?',
        'Os produtos químicos estão identificados?', '!Os resíduos contaminados recebem destinação adequada?', 'O piso está livre de acúmulo perigoso de óleo?',
        '!As instalações elétricas estão conservadas?', '!Os equipamentos de incêndio estão disponíveis?', 'A área de trabalho está organizada?',
        'Existe manutenção preventiva dos equipamentos?', 'Existe armazenamento adequado de peças?', 'Existe controle de descarte de pneus?', 'Existe identificação dos produtos utilizados?',
      ]],
    ],
  },
  {
    id: 'BIB-ESCOLAS',
    nome: 'Escolas e instituições de ensino',
    tipo: 'segmento',
    categoria: 'Inspeção operacional',
    descricao: 'Salas, banheiros, cozinha e refeitório, segurança, acessibilidade e recreação.',
    areas: ['educacao'],
    grupos: [
      ['Instituição', [
        'As salas de aula estão conservadas?', 'Os banheiros estão em boas condições?', 'A cozinha está organizada quando existente?', 'O refeitório está higienizado quando existente?',
        '!Os extintores estão disponíveis?', 'A sinalização está adequada?', '!As saídas de emergência estão desobstruídas?', '!As instalações elétricas estão protegidas?',
        'Os móveis estão conservados?', 'Existe acessibilidade?', 'Existe controle de limpeza?', 'A documentação da instituição está regular?',
        'Os ambientes de recreação estão conservados?', 'Os equipamentos de segurança estão disponíveis?',
      ]],
    ],
  },
  {
    id: 'BIB-HOTEIS',
    nome: 'Hotéis e pousadas',
    tipo: 'segmento',
    categoria: 'Inspeção operacional',
    descricao: 'Quartos, enxoval, banheiros, áreas comuns, cozinha, piscinas e manutenção.',
    areas: ['hotelaria'],
    grupos: [
      ['Hospedagem', [
        'Os quartos estão higienizados?', 'As roupas de cama estão limpas?', 'As roupas de banho estão conservadas?', 'Os banheiros estão higienizados?',
        'Os ambientes comuns estão organizados?', 'A cozinha está em condições adequadas quando existente?', 'Existe controle de manutenção?', '!Os equipamentos de incêndio estão disponíveis?',
        '!As instalações elétricas estão conservadas?', 'Existe acessibilidade?', '!As piscinas possuem controles de segurança e qualidade aplicáveis?', 'Existe controle de limpeza?',
        'A documentação está atualizada?', 'Os equipamentos estão funcionando?',
      ]],
    ],
  },
  {
    id: 'BIB-FARMACIAS',
    nome: 'Farmácias e drogarias',
    tipo: 'segmento',
    categoria: 'Vigilância sanitária',
    descricao: 'Armazenamento de medicamentos, validade, temperatura, controlados e descarte.',
    areas: ['saude'],
    grupos: [
      ['Medicamentos', [
        '!Os medicamentos estão armazenados adequadamente?', '!Existe controle de validade?', 'Os medicamentos estão identificados?', '!Existe controle de temperatura quando exigido?',
        'Os refrigeradores estão funcionando?', 'Os produtos vencidos estão segregados?', '!Existe controle de produtos sujeitos a requisitos especiais?',
        'Existe documentação sanitária aplicável?', 'Os ambientes estão limpos?', 'Os profissionais possuem habilitação exigida?',
        'Existe controle de receitas e registros quando aplicável?', 'Existe procedimento para descarte de medicamentos?',
      ]],
    ],
  },
  {
    id: 'BIB-POSTOS',
    nome: 'Postos de combustíveis',
    tipo: 'segmento',
    categoria: 'Segurança e meio ambiente',
    descricao: 'Bombas, tanques, vazamentos, emergência, resíduos e controle ambiental.',
    areas: ['automotivo'],
    grupos: [
      ['Posto', [
        'As bombas estão conservadas?', 'Existe documentação e autorização aplicável?', '!Os tanques possuem controles de integridade?', '!Existem procedimentos para prevenção de vazamentos?',
        '!Os equipamentos de emergência estão disponíveis?', 'Existe sinalização de segurança?', 'Os funcionários possuem treinamento necessário?', 'Existe controle de resíduos contaminados?',
        'Existe armazenamento adequado de produtos?', 'Os equipamentos de proteção estão disponíveis?', 'Existe controle ambiental aplicável?', 'Existe registro de manutenção?',
      ]],
    ],
  },
  {
    id: 'BIB-BELEZA',
    nome: 'Salões de beleza e estética',
    tipo: 'segmento',
    categoria: 'Vigilância sanitária',
    descricao: 'Higienização e esterilização, validade dos produtos, proteção e descarte.',
    areas: ['beleza'],
    grupos: [
      ['Salão', [
        'Os ambientes estão higienizados?', '!Os instrumentos são higienizados e esterilizados conforme aplicável?', '!Os produtos estão dentro da validade?', 'Existe armazenamento adequado?',
        'Os profissionais utilizam materiais de proteção?', 'Os equipamentos estão conservados?', 'Existe controle de limpeza?', 'Os materiais descartáveis são utilizados corretamente?',
        'Existe documentação sanitária aplicável?', 'Os resíduos são descartados corretamente?', 'Existe identificação dos produtos utilizados?',
        'Os ambientes possuem condições adequadas de ventilação?',
      ]],
    ],
  },
  {
    id: 'BIB-ACADEMIAS',
    nome: 'Academias e centros esportivos',
    tipo: 'segmento',
    categoria: 'Inspeção operacional',
    descricao: 'Equipamentos, manutenção, higiene, vestiários, acessibilidade e emergências.',
    areas: ['esporte'],
    grupos: [
      ['Academia', [
        'Os equipamentos estão conservados?', 'Existe manutenção preventiva?', 'Os equipamentos estão higienizados?', 'Os ambientes estão organizados?', 'Os pisos estão conservados?',
        'Existe ventilação adequada?', '!Os equipamentos de emergência estão disponíveis?', 'Os banheiros estão higienizados?', 'Os vestiários estão conservados?', 'Existe acessibilidade?',
        'Existe documentação aplicável?', '!Existe procedimento para atendimento de emergências?',
      ]],
    ],
  },
  {
    id: 'BIB-FAZENDAS',
    nome: 'Fazendas e granjas',
    tipo: 'segmento',
    categoria: 'Sanitária e ambiental',
    descricao: 'Instalações, ração, água, manejo, defensivos, EPIs, resíduos e biossegurança.',
    areas: ['agropecuaria'],
    grupos: [
      ['Propriedade', [
        'As instalações estão conservadas?', 'Existe controle de armazenamento de alimentos para animais?', 'Existe controle de água?', 'Os animais possuem condições adequadas de manejo?',
        '!Existe controle sanitário?', 'Os produtos utilizados estão identificados?', '!Existe armazenamento adequado de defensivos?', '!Os trabalhadores possuem EPIs?',
        'Existe controle de resíduos?', 'Existe documentação sanitária e ambiental aplicável?', 'Existe controle de equipamentos?', '!Existe procedimento de biossegurança?',
      ]],
    ],
  },
  {
    id: 'BIB-LIMPEZA',
    nome: 'Empresas de limpeza',
    tipo: 'segmento',
    categoria: 'Segurança do trabalho',
    descricao: 'EPIs, produtos químicos, equipamentos, procedimentos e descarte.',
    areas: ['servicos'],
    grupos: [
      ['Operação de limpeza', [
        '!Os funcionários possuem EPIs?', '!Os produtos químicos estão identificados?', 'Existe armazenamento adequado?', 'Os equipamentos estão conservados?', 'Existe controle de materiais?',
        'Os procedimentos de limpeza estão definidos?', 'Os funcionários possuem capacitação?', 'Existe controle de diluição de produtos quando aplicável?',
        'Os resíduos são descartados corretamente?', 'Existe controle de manutenção dos equipamentos?',
      ]],
    ],
  },
  {
    id: 'BIB-CONDOMINIOS',
    nome: 'Condomínios',
    tipo: 'segmento',
    categoria: 'Manutenção e segurança',
    descricao: 'Áreas comuns, elevadores, incêndio, piscinas, lazer, hidráulica, resíduos e acesso.',
    areas: ['condominios'],
    grupos: [
      ['Condomínio', [
        'As áreas comuns estão conservadas?', '!Os elevadores possuem manutenção e inspeção aplicáveis?', '!As instalações elétricas estão conservadas?',
        '!Os equipamentos de incêndio estão disponíveis?', '!As saídas de emergência estão desobstruídas?', 'As piscinas possuem controles aplicáveis?',
        'As áreas de lazer estão conservadas?', 'Os sistemas hidráulicos estão funcionando?', 'Existe controle de manutenção predial?', 'Os resíduos estão armazenados adequadamente?',
        'Existe controle de acesso?', 'A documentação técnica está disponível?',
      ]],
    ],
  },
  {
    id: 'BIB-TECNOLOGIA',
    nome: 'Empresas de tecnologia',
    tipo: 'segmento',
    categoria: 'Segurança da informação',
    descricao: 'Instalações, ergonomia, acesso físico e lógico, backup, incidentes e dados pessoais.',
    areas: ['servicos'],
    grupos: [
      ['Tecnologia', [
        '!As instalações elétricas estão conservadas?', 'Os equipamentos de trabalho estão funcionando?', 'O ambiente possui condições ergonômicas?', 'Existe controle de acesso físico?',
        '!Existe controle de acesso aos sistemas?', 'Existe política de segurança da informação?', '!Existem procedimentos de backup?', 'Existe controle de manutenção?',
        'Existe documentação de processos?', 'Existe procedimento de resposta a incidentes?', 'Os equipamentos estão inventariados?',
        'Existe política de proteção de dados pessoais quando aplicável?',
      ]],
    ],
  },

  // ───────── para qualquer empresa ─────────
  {
    id: 'BIB-SEG-TRABALHO',
    nome: 'Segurança do trabalho',
    tipo: 'transversal',
    categoria: 'Segurança do trabalho',
    descricao: 'Riscos, EPIs, máquinas, sinalização, treinamentos, quedas, elétrica, ergonomia e emergências.',
    areas: [],
    grupos: [
      ['Segurança do trabalho', [
        'Os riscos estão identificados?', '!Os EPIs são usados corretamente?', '!As máquinas estão em condições seguras?', 'A sinalização de segurança está adequada?',
        'Os treinamentos obrigatórios estão em dia?', '!Existe proteção contra quedas onde necessário?', '!As instalações elétricas estão seguras?', 'As condições de ergonomia estão adequadas?',
        '!Existem procedimentos e equipamentos para emergências?', 'A documentação de segurança está disponível?',
      ]],
    ],
  },
  {
    id: 'BIB-SEG-PATRIMONIAL',
    nome: 'Segurança patrimonial',
    tipo: 'transversal',
    categoria: 'Segurança patrimonial',
    descricao: 'Acesso, câmeras, alarmes, visitantes, fechaduras, áreas restritas, chaves e perímetro.',
    areas: [],
    grupos: [
      ['Segurança patrimonial', [
        'Existe controle de acesso?', 'As câmeras estão funcionando?', 'Os alarmes estão funcionando?', 'Existe controle de visitantes?', 'As fechaduras estão em boas condições?',
        '!As áreas restritas estão protegidas?', 'Existe controle de chaves?', 'Existe registro de ocorrências?', 'A segurança perimetral está adequada?',
      ]],
    ],
  },
  {
    id: 'BIB-AMBIENTAL',
    nome: 'Ambiental',
    tipo: 'transversal',
    categoria: 'Meio ambiente',
    descricao: 'Resíduos, produtos químicos, vazamentos, emissões, efluentes e licenciamento.',
    areas: ['meio_ambiente'],
    grupos: [
      ['Ambiental', [
        'Os resíduos são separados corretamente?', '!Os produtos químicos estão armazenados adequadamente?', '!Existe controle de vazamentos?', 'Existe controle de emissões quando aplicável?',
        'Existe controle de efluentes quando aplicável?', 'A destinação dos resíduos é adequada e registrada?', 'O licenciamento ambiental está válido?', 'A documentação ambiental está disponível?',
      ]],
    ],
  },
  {
    id: 'BIB-MANUTENCAO-PREDIAL',
    nome: 'Manutenção predial',
    tipo: 'transversal',
    categoria: 'Manutenção',
    descricao: 'Elétrica, hidráulica, telhados, paredes, pisos, elevadores, climatização, iluminação, geradores e emergência.',
    areas: [],
    grupos: [
      ['Manutenção predial', [
        '!As instalações elétricas estão conservadas?', 'As instalações hidráulicas estão funcionando?', 'Os telhados estão sem infiltrações ou danos?', 'As paredes estão conservadas?',
        'Os pisos estão conservados?', '!Os elevadores possuem manutenção em dia?', 'Os sistemas de climatização estão funcionando e com manutenção?', 'A iluminação está funcionando?',
        'Os geradores estão em condições de uso?', '!Os equipamentos de emergência estão disponíveis e inspecionados?',
      ]],
    ],
  },
  {
    id: 'BIB-DOCUMENTACAO',
    nome: 'Documentação empresarial',
    tipo: 'transversal',
    categoria: 'Documentação',
    descricao: 'CNPJ, licenças, alvarás, certificados, contratos, registros, autorizações e prazos.',
    areas: [],
    grupos: [
      ['Documentação empresarial', [
        'O CNPJ está ativo?', 'As licenças estão válidas?', 'Os alvarás estão válidos?', 'Os certificados estão válidos?', 'Os contratos estão vigentes e organizados?',
        'Os registros operacionais estão em dia?', 'A documentação dos funcionários está regular?', 'A documentação técnica está disponível?', 'As autorizações necessárias estão válidas?',
        'Existe controle dos prazos de validade?',
      ]],
    ],
  },
  {
    id: 'BIB-QUALIDADE',
    nome: 'Qualidade operacional',
    tipo: 'transversal',
    categoria: 'Auditoria interna',
    descricao: 'Processos, controle de qualidade, falhas, indicadores, treinamentos, clientes, ações corretivas e fornecedores.',
    areas: [],
    grupos: [
      ['Qualidade operacional', [
        'Os processos estão padronizados?', 'Existe controle de qualidade?', 'As falhas são registradas?', 'Existem indicadores acompanhados?', 'Os procedimentos internos estão documentados?',
        'Os treinamentos estão em dia?', 'A satisfação dos clientes é acompanhada?', 'As ações corretivas são registradas e concluídas?', 'Existe controle de fornecedores?',
      ]],
    ],
  },
]

export const modeloDaBiblioteca = (id: string | null) => BIBLIOTECA.find((m) => m.id === id) ?? null
export const perguntasDoModelo = (m: ModeloBiblioteca) => m.grupos.reduce((n, [, itens]) => n + itens.length, 0) + (m.id === 'BIB-GERAL' ? IDENT_EMPRESA.length : 0) + 4

/** Orientações que todo modelo da biblioteca leva para o fiscal. */
const ORIENTACOES =
  'Número da fiscalização, fiscal, data e horários de início e fim são registrados sozinhos pelo check-in e pela conclusão. ' +
  'Marque NA quando o item não se aplicar a este local e explique na observação. Itens críticos pedem foto quando não conformes.'

/** O modelo da biblioteca no formato do construtor: identificação, os grupos e os blocos finais. */
export function paraConstrutor(m: ModeloBiblioteca): {
  nome: string
  descricao: string
  categoria: string
  orientacoes: string
  criterios: CriteriosModelo
  grupos: BlocoEditavel[]
} {
  const item = (txt: string): ItemEditavel => (txt.startsWith('!') ? { label: txt.slice(1), exigeFotoNC: true, gravidadeNC: 'alta' } : { label: txt })
  const identificacao: BlocoEditavel = {
    titulo: 'Identificação da fiscalização',
    tipo: 'campos',
    itens: [
      { label: 'Tipo de fiscalização', campo: 'selecao_unica', obrigatorio: true, opcoes: ['Fiscalização legal', 'Auditoria interna', 'Inspeção operacional'] },
      { label: 'Motivo da fiscalização', campo: 'texto_curto' },
      { label: 'Setor inspecionado', campo: 'texto_curto' },
      { label: 'Responsável que acompanhou a inspeção', campo: 'texto_curto' },
    ],
  }
  const empresa: BlocoEditavel = {
    titulo: 'Identificação da empresa',
    tipo: 'campos',
    itens: IDENT_EMPRESA.map((label) => ({
      label,
      campo: label === 'Endereço completo' ? 'endereco' : label === 'Quantidade de funcionários' ? 'numero' : 'texto_curto',
    })),
  }
  return {
    nome: m.nome,
    descricao: m.descricao,
    categoria: m.categoria,
    orientacoes: ORIENTACOES,
    criterios: { notaMinima: null, reprovarComNcAlta: true, exigirAssinatura: false },
    grupos: [
      identificacao,
      ...(m.id === 'BIB-GERAL' ? [empresa] : []),
      ...m.grupos.map(([titulo, itens]): BlocoEditavel => ({ titulo, tipo: 'conforme', itens: itens.map(item) })),
    ],
  }
}
