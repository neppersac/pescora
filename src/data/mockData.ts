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
  colony: 'Z-7 Itaipu' | 'Z-8 Jurujuba' | 'Z-7'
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
  entregaNfcVerificada?: boolean
  venda?: { compradorNome: string; valorTotal: number }
  producerRating?: ProducerRating
}

const todayAt = (hours: number, minutes: number) => {
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

const demoDeliveredAt = '2026-12-13T12:15:00.000Z'

export const initialLots: Lot[] = [
  {
    id: 'NIT-2026-001',
    species: 'Mexilhão Perna perna (limpo e resfriado)',
    weight: 45,
    producer: 'Mestre Antônio Carlos (Maricultura Jurujuba)',
    colony: 'Z-8 Jurujuba',
    locationName: 'Jurujuba, Niterói',
    latitude: -22.9317,
    longitude: -43.1169,
    waterStatus: 'Temp. 23,4 °C • Salinidade 34,2 PSU (Faixa adequada)',
    conservation: 'Limpo e resfriado em caixa térmica',
    temperature: '2°C',
    price: 24,
    marketPrice: 28,
    landedAt: todayAt(7, 25),
    reserved: false,
    modalidadeTransporte: 'PROPRIO',
    condicaoTransporte: 'Veículo próprio com caixa térmica e gelo',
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
    species: 'Corvina fresca inteira',
    weight: 30,
    producer: 'Pescador Sebastião Ferreira (Colônia Z-8)',
    colony: 'Z-7 Itaipu',
    locationName: 'Praia de Itaipu, Niterói',
    latitude: -22.9711,
    longitude: -43.0464,
    waterStatus: 'Temp. 22,8 °C • Turbidez baixa',
    conservation: 'Gelo em escamas após a captura',
    temperature: '1,5°C',
    price: 22.5,
    marketPrice: 27,
    landedAt: todayAt(6, 50),
    reserved: false,
    modalidadeTransporte: 'PROPRIO',
    condicaoTransporte: 'Entrega direta em utilitário isotérmico em Niterói',
    custoFreteIncluso: true,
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
    species: 'Ostra nativa fresca (dúzia/kg)',
    weight: 25,
    producer: 'Marisqueira Dona Maria Lúcia (Colônia Z-7)',
    colony: 'Z-7',
    locationName: 'Jurujuba, Niterói',
    latitude: -22.9317,
    longitude: -43.1169,
    waterStatus: 'Temp. 23,1 °C • Oxigênio dissolvido normal',
    conservation: 'Resfriada em caixa isotérmica',
    temperature: '3°C',
    price: 32,
    marketPrice: 37,
    landedAt: todayAt(8, 10),
    reserved: false,
    modalidadeTransporte: 'TERCEIROS',
    condicaoTransporte: 'Sem transporte próprio • Envio via frete refrigerado parceiro ou retirada no píer',
    custoFreteIncluso: false,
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
    species: 'Camarão sete-barbas limpo',
    weight: 18,
    producer: 'Pescador Jorge Luiz',
    colony: 'Z-8 Jurujuba',
    locationName: "Ponta d'Areia, Niterói",
    latitude: -22.8805,
    longitude: -43.1286,
    waterStatus: 'Temp. 24,0 °C • Monitoramento ativo',
    conservation: 'Limpo e resfriado em gelo',
    temperature: '2°C',
    price: 38,
    marketPrice: 44,
    landedAt: todayAt(8, 35),
    reserved: false,
    modalidadeTransporte: 'TERCEIROS',
    condicaoTransporte: 'Sem transporte próprio • Transporte compartilhado da cooperativa',
    custoFreteIncluso: false,
    hash: 'sha256:917fc5a0de234b8763ba45d10f9c2e68a5d07341bc8e962f2a64d019e3875bcb',
    tagUid: null,
    tagSignature: null,
    tagPassportUri: null,
    status: 'COLETADO',
    timestampOrigem: todayAt(8, 35),
    timestampEntrega: null,
    confirmadoPor: null,
  },
  {
    id: 'NIT-2026-101',
    species: 'Mexilhão Perna perna',
    weight: 20,
    producer: 'Mestre Antônio Carlos (Maricultura Jurujuba)',
    colony: 'Z-8 Jurujuba',
    locationName: 'Jurujuba, Niterói',
    latitude: -22.9317,
    longitude: -43.1169,
    waterStatus: 'Temp. 23,4 °C • Salinidade 34,2 PSU (Faixa adequada)',
    conservation: 'Caixa térmica com gelo',
    temperature: '2°C',
    price: 24,
    marketPrice: 28,
    landedAt: '2026-12-13T04:30:00.000Z',
    reserved: false,
    modalidadeTransporte: 'PROPRIO',
    condicaoTransporte: 'Caixa térmica com gelo',
    custoFreteIncluso: true,
    hash: 'sha256:93ac7c11c22cfe719283ba74d4560fc80a1b0d7e5f4c3a2918b7d6e5f4c3a291',
    tagUid: '04A32B1C884F80',
    tagSignature: 'iNM1Byp-quozvz-J',
    tagPassportUri: 'https://neppersac.github.io/pescora/#/lote/NIT-2026-101?id=NIT-2026-101&u=04A32B1C884F80&sig=iNM1Byp-quozvz-J',
    status: 'ENTREGUE',
    timestampOrigem: '2026-12-13T04:30:00.000Z',
    timestampEntrega: demoDeliveredAt,
    confirmadoPor: 'Bistrô Orla São Francisco (Niterói)',
    deliveryCoordinates: { latitude: -22.9042, longitude: -43.1056 },
    entregaNfcVerificada: true,
    venda: { compradorNome: 'Bistrô Orla São Francisco (Niterói)', valorTotal: 480 },
  },
  {
    id: 'NIT-2026-102',
    species: 'Ostra nativa fresca',
    scientificName: 'Crassostrea spp.',
    weight: 15,
    producer: 'Marisqueira Dona Maria Lúcia (Colônia Z-7)',
    colony: 'Z-7',
    locationName: 'Jurujuba, Niterói',
    latitude: -22.9317,
    longitude: -43.1169,
    waterStatus: 'Temp. 23,1 °C • Oxigênio dissolvido normal',
    conservation: 'Frete refrigerado parceiro',
    temperature: '3°C',
    price: 32,
    marketPrice: 37,
    landedAt: '2026-12-13T05:10:00.000Z',
    reserved: false,
    modalidadeTransporte: 'TERCEIROS',
    condicaoTransporte: 'Frete refrigerado parceiro',
    custoFreteIncluso: false,
    hash: 'sha256:71b46a9d2c0f83e5147d6a8b39e2f501c64a09b72d35e81f4a6c02d917be5380',
    tagUid: '04B7192D4E1081',
    tagSignature: '1JF1pc02A5t5KFaz',
    tagPassportUri: 'https://neppersac.github.io/pescora/#/lote/NIT-2026-102?id=NIT-2026-102&u=04B7192D4E1081&sig=1JF1pc02A5t5KFaz',
    status: 'ENTREGUE',
    timestampOrigem: '2026-12-13T05:10:00.000Z',
    timestampEntrega: demoDeliveredAt,
    confirmadoPor: 'Peixaria Mar Azul Icaraí (Niterói)',
    deliveryCoordinates: { latitude: -22.9068, longitude: -43.1094 },
    entregaNfcVerificada: true,
    venda: { compradorNome: 'Peixaria Mar Azul Icaraí (Niterói)', valorTotal: 480 },
  },
  {
    id: 'NIT-2026-103',
    species: 'Corvina fresca inteira',
    weight: 12,
    producer: 'Pescador Sebastião Ferreira (Colônia Z-8)',
    colony: 'Z-7 Itaipu',
    locationName: 'Praia de Itaipu, Niterói',
    latitude: -22.9711,
    longitude: -43.0464,
    waterStatus: 'Temp. 22,8 °C • Turbidez baixa',
    conservation: 'Utilitário isotérmico',
    temperature: '1,5°C',
    price: 22.5,
    marketPrice: 27,
    landedAt: '2026-12-13T06:00:00.000Z',
    reserved: false,
    modalidadeTransporte: 'PROPRIO',
    condicaoTransporte: 'Utilitário isotérmico',
    custoFreteIncluso: true,
    hash: 'sha256:36ca9f20d18e74a56b3c09f127e8a4610d5c92b73e4f18a60b2d5f9713c8e426',
    tagUid: '04C94E3A729B84',
    tagSignature: 'LugJ_4CGJWyCEv2H',
    tagPassportUri: 'https://neppersac.github.io/pescora/#/lote/NIT-2026-103?id=NIT-2026-103&u=04C94E3A729B84&sig=LugJ_4CGJWyCEv2H',
    status: 'ENTREGUE',
    timestampOrigem: '2026-12-13T06:00:00.000Z',
    timestampEntrega: demoDeliveredAt,
    confirmadoPor: 'Restaurante Deck Oceânico (Niterói)',
    deliveryCoordinates: { latitude: -22.9003, longitude: -43.1051 },
    entregaNfcVerificada: true,
    venda: { compradorNome: 'Restaurante Deck Oceânico (Niterói)', valorTotal: 270 },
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
