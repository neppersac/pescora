export type ProducerRating = {
  stars: number
  ratedAt: string
  ratedBy: string
}

export type Lot = {
  id: string
  species: string
  scientificName?: string
  weight: number
  producer: string
  colony: 'Z-7 Itaipu' | 'Z-8 Jurujuba'
  locationName: string
  latitude: number
  longitude: number
  waterStatus: string
  conservation: string
  temperature: string
  price: number
  marketPrice: number
  landedAt: string
  reserved: boolean
  modalidadeTransporte: 'PROPRIO' | 'TERCEIROS'
  condicaoTransporte?: string
  custoFreteIncluso?: boolean
  hash: string
  tagUid: string | null
  tagSignature: string | null
  tagPassportUri: string | null
  status: 'COLETADO' | 'EM_TRANSITO' | 'ENTREGUE'
  timestampOrigem: string
  timestampEntrega: string | null
  confirmadoPor: string | null
  deliveryCoordinates?: { latitude: number; longitude: number } | null
  producerRating?: ProducerRating
}

const now = new Date()
const todayAt = (hours: number, minutes: number) => {
  const date = new Date(now)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

export const initialLots: Lot[] = [
  {
    id: 'NIT-2026-001',
    species: 'Mexilhão-marrom',
    scientificName: 'Perna perna',
    weight: 45,
    producer: 'Associação Livre de Maricultores de Jurujuba (ALMAJ)',
    colony: 'Z-8 Jurujuba',
    locationName: 'Enseada de Jurujuba',
    latitude: -22.9317,
    longitude: -43.1169,
    waterStatus: 'Própria / Monitoramento OK',
    conservation: 'Caixa isotérmica com gelo em escamas',
    temperature: '2°C',
    price: 18,
    marketPrice: 11,
    landedAt: todayAt(7, 25),
    reserved: false,
    modalidadeTransporte: 'PROPRIO',
    condicaoTransporte: 'Caixa térmica com gelo',
    custoFreteIncluso: true,
    hash: 'sha256:4d8c29aa7f31b2e0c65d71f809a3ce42d95e6a10bc784f239d12e8a6350bc471',
    tagUid: null,
    tagSignature: null,
    tagPassportUri: null,
    status: 'COLETADO',
    timestampOrigem: todayAt(7, 25),
    timestampEntrega: null,
    confirmadoPor: null,
  },
  {
    id: 'NIT-2026-002',
    species: 'Robalo-flecha',
    weight: 22,
    producer: 'Pescador Artesanal Carlos Henrique',
    colony: 'Z-7 Itaipu',
    locationName: 'Praia de Itaipu / RESEX Marinha',
    latitude: -22.9711,
    longitude: -43.0464,
    waterStatus: 'Excelente / Mar Aberto',
    conservation: 'Gelo triturado imediato pós-captura',
    temperature: '1,5°C',
    price: 48,
    marketPrice: 40,
    landedAt: todayAt(6, 50),
    reserved: false,
    modalidadeTransporte: 'TERCEIROS',
    condicaoTransporte: 'Frete refrigerado parceiro',
    custoFreteIncluso: false,
    hash: 'sha256:8f3a5db72c04e1963b1a6f9d507e2c48a610bd35e8c9274f02da6b1c59e3f780',
    tagUid: null,
    tagSignature: null,
    tagPassportUri: null,
    status: 'COLETADO',
    timestampOrigem: todayAt(6, 50),
    timestampEntrega: null,
    confirmadoPor: null,
  },
  {
    id: 'NIT-2026-003',
    species: 'Camarão-rosa',
    weight: 30,
    producer: 'Cooperativa Ponta d’Areia',
    colony: 'Z-8 Jurujuba',
    locationName: 'Baía de Guanabara - Setor Norte',
    latitude: -22.8805,
    longitude: -43.1286,
    waterStatus: 'Monitoramento Regular',
    conservation: 'Resfriamento controlado',
    temperature: '1°C',
    price: 42,
    marketPrice: 35,
    landedAt: todayAt(8, 10),
    reserved: false,
    modalidadeTransporte: 'TERCEIROS',
    condicaoTransporte: 'Transporte da colônia/cooperativa',
    custoFreteIncluso: true,
    hash: 'sha256:2ac86e5b034df917b712ce60a8d49f31c7502e98be4a16d39f5c087b2e63a941',
    tagUid: null,
    tagSignature: null,
    tagPassportUri: null,
    status: 'COLETADO',
    timestampOrigem: todayAt(8, 10),
    timestampEntrega: null,
    confirmadoPor: null,
  },
  {
    id: 'NIT-2026-004',
    species: 'Corvina fresca',
    weight: 60,
    producer: 'Rancho dos Pescadores de Itaipu',
    colony: 'Z-7 Itaipu',
    locationName: 'Canto de Itaipu',
    latitude: -22.974,
    longitude: -43.048,
    waterStatus: 'Excelente',
    conservation: 'Caixa térmica higienizada',
    temperature: '2°C',
    price: 22,
    marketPrice: 18,
    landedAt: todayAt(7, 5),
    reserved: false,
    modalidadeTransporte: 'PROPRIO',
    condicaoTransporte: 'Entrega direta em Niterói',
    custoFreteIncluso: false,
    hash: 'sha256:917fc5a0de234b8763ba45d10f9c2e68a5d07341bc8e962f2a64d019e3875bcb',
    tagUid: null,
    tagSignature: null,
    tagPassportUri: null,
    status: 'COLETADO',
    timestampOrigem: todayAt(7, 5),
    timestampEntrega: null,
    confirmadoPor: null,
  },
]

export const surveyData = {
  sampleSize: 6,
  willingness: [
    { label: 'Até 5% a mais', value: 66.7 },
    { label: '6% a 10%+', value: 33.3 },
  ],
  factors: [
    { label: 'Frescor', value: 100 },
    { label: 'Preço', value: 83.3 },
    { label: 'Qualidade', value: 83.3 },
  ],
  originInfluence: 83.3,
  reportedProblems: 66.7,
  waterKnowledgeGap: 83.3,
  poorConservation: 33.3,
}

export const environmentalData = {
  waterTemperature: '23,5°C',
  salinity: '34 PSU',
  sanitaryStatus: 'Aprovado para consumo / Sem contaminantes',
  note: 'Indicadores ilustrativos para demonstração; não substituem análises ou laudos oficiais do INEA/MAPA.',
}
