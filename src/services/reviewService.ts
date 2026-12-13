export interface AvaliacaoLote {
  id: string
  loteId: string
  produtorId: string
  produtorNome: string
  coloniaOuArea: string
  especie: string
  compradorNome: string
  notaGeral: number
  notaFrescor: number
  notaPontualidade: number
  tagsRapidas: string[]
  comentario?: string
  dataAvaliacao: string
  entregaNfcVerificada: boolean
}

export interface ResumoReputacao {
  produtorId: string
  mediaGeral: number
  totalAvaliacoes: number
  mediaFrescor: number
  mediaPontualidade: number
  mediaPorEspecie: Record<string, { media: number; total: number }>
  avaliacoesRecentes: AvaliacaoLote[]
}

export class DuplicateLoteReviewError extends Error {
  constructor(loteId: string) {
    super(`O lote ${loteId} já possui uma avaliação.`)
    this.name = 'DuplicateLoteReviewError'
  }
}

const STORAGE_KEY = 'equipe-santa-cruz-lote-reviews-v1'
const LEGACY_STORAGE_KEY = 'mare-arariboia-lote-reviews-v1'
const listeners = new Set<() => void>()
let reviewCache: AvaliacaoLote[] | undefined

const DEMO_REVIEWS: AvaliacaoLote[] = [
  demoReview('demo-jur-001', 'DEMO-JUR-2026-001', 'Associação Livre de Maricultores de Jurujuba (ALMAJ)', 'Mexilhão-marrom', 'Restaurante de demonstração · Icaraí', 5, 5, 4, ['Pescado muito fresco', 'Peso exato'], 'Demonstração de avaliação histórica em Jurujuba.', '2026-10-18T12:00:00.000Z'),
  demoReview('demo-jur-002', 'DEMO-JUR-2026-002', 'Associação Livre de Maricultores de Jurujuba (ALMAJ)', 'Mexilhão-marrom', 'Peixaria de demonstração · São Francisco', 5, 5, 5, ['Temperatura ideal na entrega', 'Passaporte NFC íntegro'], 'Demonstração de avaliação histórica em Jurujuba.', '2026-11-02T15:30:00.000Z'),
  demoReview('demo-jur-003', 'DEMO-JUR-2026-003', 'Associação Livre de Maricultores de Jurujuba (ALMAJ)', 'Mexilhão-marrom', 'Cozinha de demonstração · Jurujuba', 4, 4, 4, ['Pescado muito fresco'], 'Demonstração de avaliação histórica em Jurujuba.', '2026-11-20T13:15:00.000Z'),
  demoReview('demo-ita-001', 'DEMO-ITA-2026-001', 'Pescador Artesanal Carlos Henrique', 'Robalo-flecha', 'Restaurante de demonstração · Icaraí', 5, 5, 5, ['Pescado muito fresco', 'Entrega pontual'], 'Demonstração de avaliação histórica em Itaipu.', '2026-10-22T12:00:00.000Z'),
  demoReview('demo-ita-002', 'DEMO-ITA-2026-002', 'Pescador Artesanal Carlos Henrique', 'Robalo-flecha', 'Peixaria de demonstração · São Francisco', 4, 4, 5, ['Temperatura ideal na entrega'], 'Demonstração de avaliação histórica em Itaipu.', '2026-11-11T14:00:00.000Z'),
  demoReview('demo-ita-003', 'DEMO-ITA-2026-003', 'Pescador Artesanal Carlos Henrique', 'Corvina fresca', 'Restaurante de demonstração · São Francisco', 5, 5, 4, ['Peso exato', 'Entrega pontual'], 'Demonstração de avaliação histórica em Itaipu.', '2026-11-25T18:00:00.000Z'),
  demoReview('demo-ponta-001', 'DEMO-PDA-2026-001', 'Cooperativa Ponta d’Areia', 'Camarão-rosa', 'Cozinha de demonstração · Icaraí', 5, 5, 4, ['Pescado muito fresco', 'Peso exato'], 'Demonstração de avaliação histórica na Ponta d’Areia.', '2026-10-29T12:00:00.000Z'),
  demoReview('demo-ponta-002', 'DEMO-PDA-2026-002', 'Cooperativa Ponta d’Areia', 'Camarão-rosa', 'Peixaria de demonstração · Jurujuba', 4, 4, 4, ['Temperatura ideal na entrega'], 'Demonstração de avaliação histórica na Ponta d’Areia.', '2026-11-19T13:00:00.000Z'),
  demoReview('demo-rancho-001', 'DEMO-RAN-2026-001', 'Rancho dos Pescadores de Itaipu', 'Corvina fresca', 'Restaurante de demonstração · São Francisco', 5, 5, 5, ['Entrega pontual', 'Peso exato'], 'Demonstração de avaliação histórica em Itaipu.', '2026-11-06T16:00:00.000Z'),
  demoReview('demo-rancho-002', 'DEMO-RAN-2026-002', 'Rancho dos Pescadores de Itaipu', 'Corvina fresca', 'Cozinha de demonstração · Icaraí', 4, 4, 5, ['Pescado muito fresco'], 'Demonstração de avaliação histórica em Itaipu.', '2026-11-28T19:00:00.000Z'),
  {
    id: 'seed-sale-001',
    loteId: 'NIT-2026-101',
    produtorId: getProducerId('Mestre Antônio Carlos (Maricultura Jurujuba)'),
    produtorNome: 'Mestre Antônio Carlos (Maricultura Jurujuba)',
    coloniaOuArea: 'Jurujuba · Niterói',
    especie: 'Mexilhão Perna perna (limpo e resfriado)',
    compradorNome: 'Bistrô Orla São Francisco (Niterói)',
    notaGeral: 5,
    notaFrescor: 5,
    notaPontualidade: 5,
    tagsRapidas: ['Pescado muito fresco', 'Temperatura ideal na entrega', 'Passaporte NFC íntegro'],
    comentario: 'Chegou no horário combinado com temperatura conferida e passaporte digital validado no NFC.',
    dataAvaliacao: '2026-12-13T13:00:00.000Z',
    entregaNfcVerificada: true,
  },
  {
    id: 'seed-sale-002',
    loteId: 'NIT-2026-102',
    produtorId: getProducerId('Marisqueira Dona Maria Lúcia (Colônia Z-7)'),
    produtorNome: 'Marisqueira Dona Maria Lúcia (Colônia Z-7)',
    coloniaOuArea: 'Jurujuba · Niterói',
    especie: 'Ostra nativa fresca (dúzia/kg)',
    compradorNome: 'Peixaria Mar Azul Icaraí (Niterói)',
    notaGeral: 4.8,
    notaFrescor: 5,
    notaPontualidade: 5,
    tagsRapidas: ['Origem rastreada', 'Peso exato', 'Passaporte NFC íntegro'],
    comentario: 'Excelente qualidade das ostras e rastreabilidade clara mesmo utilizando frete parceiro.',
    dataAvaliacao: '2026-12-13T13:15:00.000Z',
    entregaNfcVerificada: true,
  },
]

export function getProducerId(produtorNome: string): string {
  const slug = produtorNome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  if (!slug) throw new Error('O nome do produtor é necessário para gerar o identificador.')
  return `prod-${slug}`
}

export function getAllLoteReviews(): AvaliacaoLote[] {
  if (reviewCache) return reviewCache
  reviewCache = readReviews()
  return reviewCache
}

export function subscribeToLoteReviews(listener: () => void): () => void {
  listeners.add(listener)
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    reviewCache = parseReviews(event.newValue) ?? [...DEMO_REVIEWS]
    notifyListeners()
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', handleStorage)
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined') window.removeEventListener('storage', handleStorage)
  }
}

export function submitLoteReview(avaliacao: AvaliacaoLote): AvaliacaoLote {
  validateReview(avaliacao)
  const reviews = getAllLoteReviews()
  if (reviews.some((review) => review.loteId === avaliacao.loteId)) {
    throw new DuplicateLoteReviewError(avaliacao.loteId)
  }
  const savedReview: AvaliacaoLote = {
    ...avaliacao,
    tagsRapidas: [...avaliacao.tagsRapidas],
    comentario: avaliacao.comentario?.trim() || undefined,
  }
  const updatedReviews = [...reviews, savedReview]
  persistReviews(updatedReviews)
  reviewCache = updatedReviews
  notifyListeners()
  return savedReview
}

export function getProducerReputation(produtorId: string, reviews = getAllLoteReviews()): ResumoReputacao {
  const producerReviews = reviews
    .filter((review) => review.produtorId === produtorId)
    .sort((left, right) => Date.parse(right.dataAvaliacao) - Date.parse(left.dataAvaliacao))
  const mediaPorEspecie: ResumoReputacao['mediaPorEspecie'] = {}
  for (const review of producerReviews) {
    const species = mediaPorEspecie[review.especie] ?? { media: 0, total: 0 }
    species.media = (species.media * species.total + review.notaGeral) / (species.total + 1)
    species.total += 1
    mediaPorEspecie[review.especie] = species
  }
  for (const species of Object.values(mediaPorEspecie)) species.media = roundOneDecimal(species.media)

  return {
    produtorId,
    mediaGeral: average(producerReviews.map((review) => review.notaGeral)),
    totalAvaliacoes: producerReviews.length,
    mediaFrescor: average(producerReviews.map((review) => review.notaFrescor)),
    mediaPontualidade: average(producerReviews.map((review) => review.notaPontualidade)),
    mediaPorEspecie,
    avaliacoesRecentes: producerReviews.slice(0, 8),
  }
}

export function hasLoteBeenReviewed(loteId: string, reviews = getAllLoteReviews()): boolean {
  return reviews.some((review) => review.loteId === loteId)
}

function readReviews(): AvaliacaoLote[] {
  if (typeof window === 'undefined') return [...DEMO_REVIEWS]
  let stored: string | null
  try {
    stored = window.localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    console.error('Não foi possível acessar as avaliações locais; usando a base demonstrativa em memória.', error)
    return [...DEMO_REVIEWS]
  }
  if (stored === null) {
    let legacyReviews: AvaliacaoLote[] = []
    try {
      const legacyValue = window.localStorage.getItem(LEGACY_STORAGE_KEY)
      legacyReviews = parseReviews(legacyValue) ?? []
    } catch (error) {
      console.error('Não foi possível migrar as avaliações locais anteriores.', error)
    }
    const seed = mergeDemoReviews(legacyReviews)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
    } catch (error) {
      console.error('Não foi possível persistir as avaliações demonstrativas.', error)
    }
    return seed
  }
  const parsed = parseReviews(stored)
  if (parsed) return mergeDemoReviews(parsed)
  console.error('A base local de avaliações está inválida; carregando os dados demonstrativos.')
  return [...DEMO_REVIEWS]
}

function parseReviews(value: string | null): AvaliacaoLote[] | null {
  if (value === null) return null
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return null
    return parsed.filter(isAvaliacaoLote)
  } catch (error) {
    console.error('Não foi possível interpretar as avaliações locais.', error)
    return null
  }
}

function persistReviews(reviews: AvaliacaoLote[]) {
  if (typeof window === 'undefined') throw new Error('Não há armazenamento disponível para salvar a avaliação.')
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews))
  } catch (error) {
    console.error('Falha ao persistir a avaliação do lote.', error)
    throw new Error('Não foi possível salvar a avaliação neste dispositivo.')
  }
}

function notifyListeners() {
  for (const listener of listeners) listener()
}

function mergeDemoReviews(reviews: AvaliacaoLote[]): AvaliacaoLote[] {
  const knownLotIds = new Set(reviews.map((review) => review.loteId))
  return [...reviews, ...DEMO_REVIEWS.filter((review) => !knownLotIds.has(review.loteId))]
}

function isAvaliacaoLote(value: unknown): value is AvaliacaoLote {
  if (!value || typeof value !== 'object') return false
  const review = value as Record<string, unknown>
  return ['id', 'loteId', 'produtorId', 'produtorNome', 'coloniaOuArea', 'especie', 'compradorNome', 'dataAvaliacao']
    .every((key) => typeof review[key] === 'string')
    && isRating(review.notaGeral)
    && isRating(review.notaFrescor)
    && isRating(review.notaPontualidade)
    && Array.isArray(review.tagsRapidas)
    && review.tagsRapidas.every((tag) => typeof tag === 'string')
    && (review.comentario === undefined || typeof review.comentario === 'string')
    && typeof review.entregaNfcVerificada === 'boolean'
}

function validateReview(review: AvaliacaoLote) {
  if (!isAvaliacaoLote(review)) throw new TypeError('Os dados da avaliação estão incompletos ou inválidos.')
}

function isRating(value: unknown): value is number {
  return typeof value === 'number' && value >= 1 && value <= 5 && Number.isInteger(value * 10)
}

function average(values: number[]): number {
  return values.length ? roundOneDecimal(values.reduce((sum, value) => sum + value, 0) / values.length) : 0
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10
}

function demoReview(
  id: string,
  loteId: string,
  produtorNome: string,
  especie: string,
  compradorNome: string,
  notaGeral: number,
  notaFrescor: number,
  notaPontualidade: number,
  tagsRapidas: string[],
  comentario: string,
  dataAvaliacao: string,
): AvaliacaoLote {
  return {
    id,
    loteId,
    produtorId: getProducerId(produtorNome),
    produtorNome,
    coloniaOuArea: produtorNome.includes('Jurujuba') ? 'Jurujuba · Niterói' : produtorNome.includes('Ponta') ? 'Ponta d’Areia · Niterói' : 'Itaipu · Niterói',
    especie,
    compradorNome,
    notaGeral,
    notaFrescor,
    notaPontualidade,
    tagsRapidas,
    comentario,
    dataAvaliacao,
    entregaNfcVerificada: false,
  }
}
