import type { Lot } from '../data/mockData'

export const NTAG213_APPROXIMATE_CAPACITY = 137
const LOT_URL_BASE = 'https://marearariboia.app/lote/'

export type CompactLotPayload = {
  id: string
  esp: string
  loc: string
  ts: number
  amb: string
}

export type NfcReadResult = {
  uid: string | null
  payload: CompactLotPayload | null
  url: string | null
  simulated: boolean
}

export type NfcWriteResult = {
  uid: string
  payload: CompactLotPayload
  url: string
  simulated: boolean
}

export type NfcAvailability = {
  available: boolean
  message: string
}

type NdefRecordLike = {
  recordType: string
  data: DataView | null
}

type NdefReadingEventLike = Event & {
  serialNumber?: string
  message: { records: NdefRecordLike[] }
}

type NdefReaderLike = {
  scan(options?: { signal?: AbortSignal }): Promise<void>
  write(
    message: { records: Array<{ recordType: 'url' | 'text'; data: string }> },
    options?: { signal?: AbortSignal },
  ): Promise<void>
  addEventListener(type: 'reading' | 'readingerror', listener: (event: Event) => void, options?: AddEventListenerOptions): void
  removeEventListener(type: 'reading' | 'readingerror', listener: (event: Event) => void): void
}

declare global {
  interface Window {
    NDEFReader?: new () => NdefReaderLike
  }
}

export class NfcServiceError extends Error {
  constructor(message: string, readonly code: 'UNAVAILABLE' | 'UID_UNAVAILABLE' | 'NO_PAYLOAD' | 'TOO_LARGE' | 'CANCELLED' | 'TAG_ERROR') {
    super(message)
    this.name = 'NfcServiceError'
  }
}

export function getNfcAvailability(): NfcAvailability {
  if (typeof window === 'undefined' || !window.isSecureContext) {
    return {
      available: false,
      message: 'NFC pelo navegador exige conexão HTTPS ou localhost. Use a simulação para testar.',
    }
  }
  if (!window.NDEFReader) {
    return {
      available: false,
      message: 'Web NFC não está disponível neste navegador. Use Chrome no Android ou a simulação.',
    }
  }
  return { available: true, message: 'Web NFC disponível. A leitura exige permissão e NFC ativo no aparelho.' }
}

export function createCompactLotPayload(lot: Lot): CompactLotPayload {
  return {
    id: lot.id,
    esp: speciesCode(lot.species),
    loc: lot.colony === 'Z-7 Itaipu' ? 'Z7' : 'Z8',
    ts: Math.floor(new Date(lot.timestampOrigem).getTime() / 1000),
    amb: /excelente|própria|monitoramento ok/i.test(lot.waterStatus) ? 'OK' : 'REV',
  }
}

export function getLotNdefMessage(lot: Lot) {
  const url = `${LOT_URL_BASE}${encodeURIComponent(lot.id)}`
  const payload = createCompactLotPayload(lot)
  const json = JSON.stringify(payload)
  const urlPayloadBytes = new TextEncoder().encode(url).length + 1
  const textPayloadBytes = new TextEncoder().encode(json).length + 3
  const estimatedBytes = urlPayloadBytes + textPayloadBytes + 8
  if (estimatedBytes > NTAG213_APPROXIMATE_CAPACITY) {
    throw new NfcServiceError(
      `O conteúdo estimado tem ${estimatedBytes} bytes e pode exceder os ~${NTAG213_APPROXIMATE_CAPACITY} bytes do NTAG213.`,
      'TOO_LARGE',
    )
  }
  return {
    url,
    payload,
    records: [
      { recordType: 'url' as const, data: url },
      { recordType: 'text' as const, data: json },
    ],
  }
}

export async function writeLotToNfc(lot: Lot, signal?: AbortSignal): Promise<NfcWriteResult> {
  const readerConstructor = getReaderConstructor()
  const message = getLotNdefMessage(lot)
  const tag = await scanForOneTag(readerConstructor, signal)
  if (!tag.uid) {
    throw new NfcServiceError(
      'A etiqueta foi detectada, mas o navegador não disponibilizou o UID físico. Não é possível vinculá-la com segurança.',
      'UID_UNAVAILABLE',
    )
  }
  try {
    await new readerConstructor().write({ records: message.records }, { signal })
  } catch (error) {
    throw translateNfcError(error, 'gravação')
  }
  return { uid: normalizeUid(tag.uid), payload: message.payload, url: message.url, simulated: false }
}

export async function readLotFromNfc(signal?: AbortSignal): Promise<NfcReadResult> {
  const tag = await scanForOneTag(getReaderConstructor(), signal)
  const payloadRecord = tag.records.find((record) => record.recordType === 'text')
  const urlRecord = tag.records.find((record) => record.recordType === 'url' || record.recordType === 'absolute-url')
  const payload = payloadRecord ? parseCompactPayload(decodeRecord(payloadRecord)) : null
  const url = urlRecord ? decodeUrlRecord(urlRecord) : null
  return { uid: tag.uid ? normalizeUid(tag.uid) : null, payload, url, simulated: false }
}

export function simulateLotWrite(lot: Lot): NfcWriteResult {
  const message = getLotNdefMessage(lot)
  const randomPart = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
    : Math.random().toString(16).slice(2, 10).toUpperCase()
  return {
    uid: `SIM-${randomPart}`,
    payload: message.payload,
    url: message.url,
    simulated: true,
  }
}

export function simulateLotRead(lot: Lot): NfcReadResult {
  const message = getLotNdefMessage(lot)
  const uid = lot.tagUid?.startsWith('SIM-') ? lot.tagUid : `SIM-SEM-VINCULO-${lot.id}`
  return { uid, payload: message.payload, url: message.url, simulated: true }
}

function getReaderConstructor(): NonNullable<Window['NDEFReader']> {
  const availability = getNfcAvailability()
  if (!availability.available || !window.NDEFReader) {
    throw new NfcServiceError(availability.message, 'UNAVAILABLE')
  }
  return window.NDEFReader
}

function scanForOneTag(readerConstructor: NonNullable<Window['NDEFReader']>, signal?: AbortSignal): Promise<{
  uid?: string
  records: NdefRecordLike[]
}> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new NfcServiceError('Operação NFC cancelada.', 'CANCELLED'))
      return
    }
    const reader = new readerConstructor()
    let settled = false
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      reader.removeEventListener('reading', onReading)
      reader.removeEventListener('readingerror', onReadingError)
      signal?.removeEventListener('abort', onAbort)
      callback()
    }
    const onReading = (event: Event) => {
      const reading = event as NdefReadingEventLike
      finish(() => resolve({
        uid: reading.serialNumber,
        records: reading.message?.records ?? [],
      }))
    }
    const onReadingError = () => finish(() => reject(new NfcServiceError(
      'Não foi possível ler a etiqueta. Mantenha-a junto ao celular e tente novamente.',
      'TAG_ERROR',
    )))
    const onAbort = () => finish(() => reject(new NfcServiceError('Operação NFC cancelada.', 'CANCELLED')))
    reader.addEventListener('reading', onReading)
    reader.addEventListener('readingerror', onReadingError)
    signal?.addEventListener('abort', onAbort, { once: true })
    reader.scan({ signal }).catch((error: unknown) => finish(() => reject(translateNfcError(error, 'leitura'))))
  })
}

function parseCompactPayload(value: string): CompactLotPayload | null {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== 'object') return null
    const candidate = parsed as Record<string, unknown>
    if (
      typeof candidate.id !== 'string'
      || typeof candidate.esp !== 'string'
      || typeof candidate.loc !== 'string'
      || typeof candidate.ts !== 'number'
      || typeof candidate.amb !== 'string'
    ) return null
    return {
      id: candidate.id,
      esp: candidate.esp,
      loc: candidate.loc,
      ts: candidate.ts,
      amb: candidate.amb,
    }
  } catch {
    return null
  }
}

function decodeRecord(record: NdefRecordLike): string {
  if (!record.data) return ''
  const bytes = new Uint8Array(record.data.buffer, record.data.byteOffset, record.data.byteLength)
  if (bytes.length > 1 && bytes[0] <= 0x3f && bytes.length > bytes[0] + 1) {
    return new TextDecoder().decode(bytes.subarray(1 + (bytes[0] & 0x3f)))
  }
  return new TextDecoder().decode(bytes)
}

function decodeUrlRecord(record: NdefRecordLike): string {
  if (!record.data) return ''
  const bytes = new Uint8Array(record.data.buffer, record.data.byteOffset, record.data.byteLength)
  if (!bytes.length) return ''
  const prefixes = [
    '', 'http://www.', 'https://www.', 'http://', 'https://', 'tel:', 'mailto:',
    'ftp://anonymous:anonymous@', 'ftp://ftp.', 'ftps://', 'sftp://', 'smb://',
    'nfs://', 'ftp://', 'dav://', 'news:', 'telnet://', 'imap:', 'rtsp://',
    'urn:', 'pop:', 'sip:', 'sips:', 'tftp:', 'btspp://', 'btl2cap://',
    'btgoep://', 'tcpobex://', 'irdaobex://', 'file://', 'urn:epc:id:',
    'urn:epc:tag:', 'urn:epc:pat:', 'urn:epc:raw:', 'urn:epc:', 'urn:nfc:',
  ]
  return `${prefixes[bytes[0]] ?? ''}${new TextDecoder().decode(bytes.subarray(1))}`
}

function speciesCode(species: string): string {
  const normalized = species.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const knownCodes: Record<string, string> = {
    'mexilhao-marrom': 'mex',
    'robalo-flecha': 'rob',
    'camarao-rosa': 'cam',
    'corvina fresca': 'cor',
  }
  return knownCodes[normalized] ?? (normalized.replace(/[^a-z0-9]/g, '').slice(0, 3) || 'esp')
}

function normalizeUid(uid: string): string {
  return uid.replace(/[\s:-]/g, '').toUpperCase()
}

function translateNfcError(error: unknown, operation: 'leitura' | 'gravação'): NfcServiceError {
  const errorName = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase()
  if (errorName === 'AbortError') return new NfcServiceError('Operação NFC cancelada.', 'CANCELLED')
  if (errorName === 'NoSpaceError' || message.includes('no space') || message.includes('memory')) {
    return new NfcServiceError('Memória insuficiente na etiqueta. O NTAG213 dispõe de cerca de 137 bytes; tente uma etiqueta NTAG215/216.', 'TOO_LARGE')
  }
  if (message.includes('read-only') || message.includes('readonly') || message.includes('locked')) {
    return new NfcServiceError('Esta etiqueta está bloqueada ou é somente leitura.', 'TAG_ERROR')
  }
  if (errorName === 'NotAllowedError' || errorName === 'NotSupportedError') {
    return new NfcServiceError('NFC desativado, permissão negada ou navegador sem suporte. Ative o NFC e permita o acesso no navegador.', 'UNAVAILABLE')
  }
  if (errorName === 'NetworkError' || errorName === 'NotReadableError') {
    return new NfcServiceError(`A etiqueta se afastou ou não pôde concluir a ${operation}. Mantenha o celular junto à etiqueta e tente novamente.`, 'TAG_ERROR')
  }
  return new NfcServiceError(
    error instanceof Error ? error.message : `Falha na ${operation} NFC. Verifique a etiqueta e tente novamente.`,
    'TAG_ERROR',
  )
}
