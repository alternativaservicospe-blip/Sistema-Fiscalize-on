// Catálogo de segmentos: as áreas de atuação e os tipos de estabelecimento de cada uma.
// O segmento continua sendo um texto (o nome), então a empresa pode criar os seus além destes.
// Cada área aponta para a maquete/capa mais próxima (os 10 segmentos visuais antigos) e cada
// segmento para o modelo da biblioteca que serve de ponto de partida.

export interface AreaSegmento {
  id: string
  nome: string
  /** segmento visual (maquete 3D e capa) que representa a área */
  visual: string
  /** modelo da biblioteca sugerido para a área */
  modelo: string
  segmentos: string[]
  /** segmentos desta área com outro modelo sugerido */
  modelos?: Record<string, string>
}

export const AREAS: AreaSegmento[] = [
  {
    id: 'comercio',
    nome: 'Comércio',
    visual: 'Comércio',
    modelo: 'BIB-GERAL',
    segmentos: [
      'Lojas de roupas', 'Lojas de calçados', 'Supermercados', 'Mercados', 'Mercearias', 'Minimercados', 'Atacarejos', 'Shopping centers',
      'Lojas de departamentos', 'Papelarias', 'Livrarias', 'Lojas de brinquedos', 'Lojas de eletrônicos', 'Lojas de informática', 'Lojas de móveis',
      'Lojas de materiais de construção', 'Lojas de ferramentas', 'Lojas de produtos agrícolas', 'Lojas de cosméticos', 'Distribuidoras comerciais',
      'Centros de distribuição', 'Depósitos comerciais',
    ],
    modelos: {
      Supermercados: 'BIB-SUPERMERCADOS', Mercados: 'BIB-SUPERMERCADOS', Mercearias: 'BIB-SUPERMERCADOS', Minimercados: 'BIB-SUPERMERCADOS',
      Atacarejos: 'BIB-SUPERMERCADOS', 'Distribuidoras comerciais': 'BIB-LOGISTICA', 'Centros de distribuição': 'BIB-LOGISTICA', 'Depósitos comerciais': 'BIB-LOGISTICA',
    },
  },
  {
    id: 'alimentacao',
    nome: 'Alimentação e gastronomia',
    visual: 'Lanchonete e restaurante',
    modelo: 'BIB-RESTAURANTES',
    segmentos: [
      'Restaurantes', 'Bares', 'Lanchonetes', 'Pizzarias', 'Hamburguerias', 'Padarias', 'Confeitarias', 'Açougues', 'Peixarias', 'Frigoríficos',
      'Cozinhas industriais', 'Serviços de buffet', 'Food trucks', 'Cafeterias', 'Sorveterias', 'Docerias', 'Fábricas de alimentos',
      'Distribuidoras de alimentos', 'Empresas de refeições coletivas', 'Serviços de delivery',
    ],
    modelos: { Frigoríficos: 'BIB-INDUSTRIA', 'Fábricas de alimentos': 'BIB-INDUSTRIA', 'Distribuidoras de alimentos': 'BIB-LOGISTICA' },
  },
  {
    id: 'saude',
    nome: 'Saúde',
    visual: 'Clínica',
    modelo: 'BIB-HOSPITAIS',
    segmentos: [
      'Hospitais', 'Clínicas médicas', 'Consultórios médicos', 'Clínicas odontológicas', 'Consultórios odontológicos', 'Laboratórios de análises clínicas',
      'Laboratórios de imagem', 'Clínicas veterinárias', 'Farmácias', 'Drogarias', 'Clínicas de fisioterapia', 'Clínicas de psicologia', 'Clínicas de estética',
      'Centros de diagnóstico', 'Unidades de pronto atendimento', 'Postos de saúde', 'Serviços de enfermagem', 'Centros de reabilitação', 'Serviços de diálise',
    ],
    modelos: { Farmácias: 'BIB-FARMACIAS', Drogarias: 'BIB-FARMACIAS', 'Clínicas de estética': 'BIB-BELEZA' },
  },
  {
    id: 'industria',
    nome: 'Indústria',
    visual: 'Indústria',
    modelo: 'BIB-INDUSTRIA',
    segmentos: [
      'Indústrias alimentícias', 'Indústrias têxteis', 'Metalúrgicas', 'Siderúrgicas', 'Indústrias químicas', 'Indústrias farmacêuticas',
      'Indústrias automobilísticas', 'Fábricas de móveis', 'Indústrias de plástico', 'Indústrias de papel', 'Indústrias de embalagens',
      'Fábricas de produtos de limpeza', 'Indústrias de bebidas', 'Indústrias de cosméticos', 'Indústrias de equipamentos',
      'Fábricas de materiais de construção', 'Indústrias de reciclagem',
    ],
  },
  {
    id: 'construcao',
    nome: 'Construção civil',
    visual: 'Indústria',
    modelo: 'BIB-CONSTRUCAO',
    segmentos: [
      'Construtoras', 'Incorporadoras', 'Empreiteiras', 'Obras residenciais', 'Obras comerciais', 'Obras industriais', 'Empresas de engenharia',
      'Empresas de arquitetura', 'Empresas de instalações elétricas', 'Empresas de instalações hidráulicas', 'Empresas de pintura',
      'Empresas de manutenção predial', 'Empresas de terraplanagem', 'Empresas de montagem estrutural',
    ],
    modelos: { 'Empresas de engenharia': 'BIB-ESCRITORIOS', 'Empresas de arquitetura': 'BIB-ESCRITORIOS', 'Empresas de manutenção predial': 'BIB-MANUTENCAO-PREDIAL' },
  },
  {
    id: 'transporte',
    nome: 'Transporte e logística',
    visual: 'Indústria',
    modelo: 'BIB-LOGISTICA',
    segmentos: [
      'Transportadoras', 'Empresas de logística', 'Empresas de transporte de passageiros', 'Empresas de transporte escolar', 'Empresas de transporte executivo',
      'Transportadoras de produtos químicos', 'Transportadoras de alimentos', 'Empresas de entregas', 'Centros de distribuição', 'Armazéns logísticos',
      'Operadores logísticos', 'Empresas de armazenamento frigorificado', 'Empresas de mudanças', 'Empresas de transporte rodoviário',
    ],
  },
  {
    id: 'servicos',
    nome: 'Prestação de serviços',
    visual: 'Empresarial',
    modelo: 'BIB-ESCRITORIOS',
    segmentos: [
      'Escritórios administrativos', 'Escritórios de contabilidade', 'Escritórios de advocacia', 'Empresas de consultoria', 'Empresas de tecnologia',
      'Empresas de desenvolvimento de software', 'Empresas de suporte técnico', 'Empresas de segurança privada', 'Empresas de limpeza', 'Empresas de manutenção',
      'Empresas de terceirização', 'Call centers', 'Agências de publicidade', 'Agências de marketing', 'Imobiliárias', 'Administradoras de imóveis',
      'Empresas de recrutamento', 'Empresas de serviços financeiros',
    ],
    modelos: {
      'Empresas de tecnologia': 'BIB-TECNOLOGIA', 'Empresas de desenvolvimento de software': 'BIB-TECNOLOGIA', 'Empresas de suporte técnico': 'BIB-TECNOLOGIA',
      'Empresas de segurança privada': 'BIB-SEG-PATRIMONIAL', 'Empresas de limpeza': 'BIB-LIMPEZA', 'Empresas de manutenção': 'BIB-MANUTENCAO-PREDIAL',
    },
  },
  {
    id: 'educacao',
    nome: 'Educação',
    visual: 'Escola',
    modelo: 'BIB-ESCOLAS',
    segmentos: [
      'Escolas particulares', 'Escolas públicas', 'Creches', 'Berçários', 'Universidades', 'Faculdades', 'Cursos profissionalizantes', 'Escolas técnicas',
      'Escolas de idiomas', 'Cursos preparatórios', 'Centros de treinamento', 'Instituições de ensino infantil', 'Instituições de ensino fundamental',
      'Instituições de ensino médio',
    ],
  },
  {
    id: 'hotelaria',
    nome: 'Hotelaria e hospedagem',
    visual: 'Hotel e resort',
    modelo: 'BIB-HOTEIS',
    segmentos: ['Hotéis', 'Pousadas', 'Resorts', 'Motéis', 'Hostels', 'Apart-hotéis', 'Hospedagens por temporada', 'Casas de eventos', 'Centros de convenções'],
    modelos: { 'Casas de eventos': 'BIB-GERAL', 'Centros de convenções': 'BIB-GERAL' },
  },
  {
    id: 'beleza',
    nome: 'Beleza e estética',
    visual: 'Comércio',
    modelo: 'BIB-BELEZA',
    segmentos: [
      'Salões de beleza', 'Barbearias', 'Clínicas de estética', 'Spas', 'Centros de depilação', 'Clínicas de bronzeamento', 'Centros de manicure',
      'Centros de pedicure', 'Estúdios de tatuagem', 'Estúdios de piercing', 'Clínicas de tratamentos estéticos',
    ],
  },
  {
    id: 'automotivo',
    nome: 'Automotivo',
    visual: 'Comércio',
    modelo: 'BIB-OFICINAS',
    segmentos: [
      'Oficinas mecânicas', 'Oficinas elétricas', 'Oficinas de funilaria', 'Oficinas de pintura', 'Concessionárias', 'Revendedoras de veículos', 'Autopeças',
      'Lava-jatos', 'Centros automotivos', 'Borracharias', 'Empresas de alinhamento e balanceamento', 'Postos de combustíveis', 'Centros de inspeção veicular',
    ],
    modelos: { 'Postos de combustíveis': 'BIB-POSTOS', Concessionárias: 'BIB-GERAL', 'Revendedoras de veículos': 'BIB-GERAL', Autopeças: 'BIB-GERAL' },
  },
  {
    id: 'agropecuaria',
    nome: 'Agropecuária',
    visual: 'Outro',
    modelo: 'BIB-FAZENDAS',
    segmentos: [
      'Fazendas', 'Granjas', 'Aviculturas', 'Suinoculturas', 'Pecuárias', 'Cooperativas agrícolas', 'Agroindústrias', 'Produtores rurais', 'Armazéns de grãos',
      'Empresas de fertilizantes', 'Empresas de defensivos agrícolas', 'Centros de distribuição agropecuária',
    ],
    modelos: {
      Agroindústrias: 'BIB-INDUSTRIA', 'Empresas de fertilizantes': 'BIB-INDUSTRIA', 'Empresas de defensivos agrícolas': 'BIB-INDUSTRIA',
      'Armazéns de grãos': 'BIB-LOGISTICA', 'Centros de distribuição agropecuária': 'BIB-LOGISTICA',
    },
  },
  {
    id: 'financeiro',
    nome: 'Financeiro',
    visual: 'Empresarial',
    modelo: 'BIB-ESCRITORIOS',
    segmentos: [
      'Bancos', 'Cooperativas de crédito', 'Financeiras', 'Correspondentes bancários', 'Empresas de pagamentos', 'Administradoras de consórcios',
      'Empresas de crédito', 'Instituições de investimento',
    ],
  },
  {
    id: 'esporte',
    nome: 'Esporte e entretenimento',
    visual: 'Outro',
    modelo: 'BIB-ACADEMIAS',
    segmentos: [
      'Academias', 'Clubes esportivos', 'Centros esportivos', 'Escolinhas de futebol', 'Piscinas', 'Parques aquáticos', 'Cinemas', 'Teatros', 'Casas de eventos',
      'Casas de shows', 'Parques de diversão', 'Centros de lazer', 'Boliches',
    ],
    modelos: { Cinemas: 'BIB-GERAL', Teatros: 'BIB-GERAL', 'Casas de eventos': 'BIB-GERAL', 'Casas de shows': 'BIB-GERAL' },
  },
  {
    id: 'meio_ambiente',
    nome: 'Meio ambiente',
    visual: 'Indústria',
    modelo: 'BIB-AMBIENTAL',
    segmentos: [
      'Empresas de reciclagem', 'Empresas de coleta de resíduos', 'Empresas de tratamento de resíduos', 'Empresas de tratamento de água',
      'Empresas de tratamento de efluentes', 'Aterros sanitários', 'Centrais de triagem', 'Empresas de gestão ambiental', 'Empresas de coleta de resíduos perigosos',
    ],
  },
  {
    id: 'condominios',
    nome: 'Condomínios e patrimônio',
    visual: 'Condomínio',
    modelo: 'BIB-CONDOMINIOS',
    segmentos: [
      'Condomínios residenciais', 'Condomínios comerciais', 'Condomínios empresariais', 'Condomínios industriais', 'Administradoras de condomínios',
      'Edifícios comerciais', 'Edifícios residenciais', 'Centros empresariais',
    ],
  },
]

/** Os segmentos antigos (antes do catálogo) continuam valendo: cada um cai numa área. */
const ANTIGOS: Record<string, { area: string; modelo: string }> = {
  Indústria: { area: 'industria', modelo: 'BIB-INDUSTRIA' },
  Empresarial: { area: 'servicos', modelo: 'BIB-ESCRITORIOS' },
  Empresa: { area: 'servicos', modelo: 'BIB-ESCRITORIOS' },
  Comércio: { area: 'comercio', modelo: 'BIB-GERAL' },
  Supermercado: { area: 'comercio', modelo: 'BIB-SUPERMERCADOS' },
  'Lanchonete e restaurante': { area: 'alimentacao', modelo: 'BIB-RESTAURANTES' },
  'Hotel e resort': { area: 'hotelaria', modelo: 'BIB-HOTEIS' },
  Condomínio: { area: 'condominios', modelo: 'BIB-CONDOMINIOS' },
  Escola: { area: 'educacao', modelo: 'BIB-ESCOLAS' },
  Clínica: { area: 'saude', modelo: 'BIB-HOSPITAIS' },
}
/** Os 10 segmentos visuais (maquetes e capas). */
const VISUAIS = ['Indústria', 'Empresarial', 'Comércio', 'Supermercado', 'Lanchonete e restaurante', 'Hotel e resort', 'Condomínio', 'Escola', 'Clínica', 'Outro']
const SUPERMERCADO = new Set(['Supermercados', 'Mercados', 'Mercearias', 'Minimercados', 'Atacarejos'])

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Área de um segmento (a primeira onde ele aparece); null para os criados pela empresa. */
export function areaDoSegmento(seg: string): AreaSegmento | null {
  const antigo = ANTIGOS[seg]
  if (antigo) return AREAS.find((a) => a.id === antigo.area) ?? null
  const n = normal(seg)
  return AREAS.find((a) => a.segmentos.some((s) => normal(s) === n)) ?? null
}

/** Segmento visual (maquete 3D e capa) para qualquer segmento. */
export function visualDoSegmento(seg: string | null | undefined): string {
  if (!seg) return 'Outro'
  if (VISUAIS.includes(seg)) return seg
  if (seg === 'Empresa') return 'Empresarial'
  if (SUPERMERCADO.has(seg)) return 'Supermercado'
  return areaDoSegmento(seg)?.visual ?? 'Outro'
}

/** Modelo da biblioteca sugerido para o segmento (o geral quando não há um específico). */
export function modeloSugerido(seg: string): string {
  if (ANTIGOS[seg]) return ANTIGOS[seg].modelo
  const a = areaDoSegmento(seg)
  if (!a) return 'BIB-GERAL'
  const n = normal(seg)
  const chave = Object.keys(a.modelos ?? {}).find((k) => normal(k) === n)
  return chave ? a.modelos![chave] : a.modelo
}

/** Busca sem acento e sem maiúsculas. */
export const combina = (texto: string, busca: string) => !busca.trim() || normal(texto).includes(normal(busca))
