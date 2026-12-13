import type { Lot } from '../data/mockData'
import {
  createPassportInput,
  createSignedPassportUri,
  normalizeUid,
  parseSignedPassportUri,
  signNfcPassport,
  type NfcPassportParams,
} from './cryptoTraceService'

export const NTAG213_APPROXIMATE_CAPACITY = 137
export type SimulationScenario = 'AUTHENTIC' | 'CLONE' | 'REUSE'

export type NfcReadResult = {
  uid: string | null
  passportUri: string | null
  params: NfcPassportParams | null
  simulated: boolean
  scenario?: SimulationScenario
}

export type NfcWriteResult = {
  uid: string
  signature: string
  passportUri: string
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
    message: { records: Array<{ recordType: 'url'; data: string }> },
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
  constructor(message: string, readonly code: 'UNAVAILABLE' | 'UID_UNAVAILABLE' | 'NO_PASSPORT' | 'TOO_LARGE' | 'CANCELLED' | 'TAG_ERROR') {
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

export async function writeLotToNfc(lot: Lot, signal?: AbortSignal): Promise<NfcWriteResult> {
  const readerConstructor = getReaderConstructor()
  const tag = await scanForOneTag(readerConstructor, signal)
  if (!tag.uid) {
    throw new NfcServiceError(
      'A Tag NFC foi detectada, mas o navegador não disponibilizou o UID físico.',
      'UID_UNAVAILABLE',
    )
  }

  const uid = normalizeUid(tag.uid)
  const signature = await signNfcPassport(createPassportInput(lot, uid))
  const passportUri = createSignedPassportUri({
    id: lot.id,
    u: uid,
    t: lot.timestampOrigem,
    a: createPassportInput(lot, uid).statusAmbiental,
    sig: signature,
  })
  ensureNdefCapacity(passportUri)
  try {
    await new readerConstructor().write({
      records: [{ recordType: 'url', data: passportUri }],
    }, { signal })
  } catch (error) {
    throw translateNfcError(error, 'gravação')
  }
  return { uid, signature, passportUri, simulated: false }
}

export async function readLotFromNfc(signal?: AbortSignal): Promise<NfcReadResult> {
  const tag = await scanForOneTag(getReaderConstructor(), signal)
  const uriRecord = tag.records.find((record) => record.recordType === 'url' || record.recordType === 'absolute-url')
  const passportUri = uriRecord ? decodeUrlRecord(uriRecord) : null
  return {
    uid: tag.uid ? normalizeUid(tag.uid) : null,
    passportUri,
    params: passportUri ? parseSignedPassportUri(passportUri) : null,
    simulated: false,
  }
}

export async function simulateLotWrite(lot: Lot): Promise<NfcWriteResult> {
  const randomPart = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
    : Math.random().toString(16).slice(2, 10).toUpperCase()
  const uid = `SIM-${randomPart}`
  const input = createPassportInput(lot, uid)
  const signature = await signNfcPassport(input)
  const passportUri = createSignedPassportUri({
    id: lot.id,
    u: uid,
    t: lot.timestampOrigem,
    a: input.statusAmbiental,
    sig: signature,
  })
  ensureNdefCapacity(passportUri)
  return { uid, signature, passportUri, simulated: true }
}

export function simulatePassportRead(lot: Lot, scenario: SimulationScenario): NfcReadResult {
  if (!lot.tagUid || !lot.tagPassportUri) {
    throw new NfcServiceError('Grave primeiro uma Tag NFC de Rastreabilidade para este lote.', 'NO_PASSPORT')
  }
  const uid = scenario === 'CLONE'
    ? `SIM-CLONE-${normalizeUid(lot.tagUid).slice(-8)}`
    : lot.tagUid
  return {
    uid,
    passportUri: lot.tagPassportUri,
    params: parseSignedPassportUri(lot.tagPassportUri),
    simulated: true,
    scenario,
  }
}

function ensureNdefCapacity(uri: string) {
  const estimatedBytes = utf8Length(uri) + 2
  if (estimatedBytes > NTAG213_APPROXIMATE_CAPACITY) {
    throw new NfcServiceError(
      `O Passaporte Digital ocupa cerca de ${estimatedBytes} bytes, acima dos ~${NTAG213_APPROXIMATE_CAPACITY} bytes estimados para NTAG213.`,
      'TOO_LARGE',
    )
  }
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
      'Não foi possível ler a Tag NFC. Mantenha-a junto ao celular e tente novamente.',
      'TAG_ERROR',
    )))
    const onAbort = () => finish(() => reject(new NfcServiceError('Operação NFC cancelada.', 'CANCELLED')))
    reader.addEventListener('reading', onReading)
    reader.addEventListener('readingerror', onReadingError)
    signal?.addEventListener('abort', onAbort, { once: true })
    reader.scan({ signal }).catch((error: unknown) => finish(() => reject(translateNfcError(error, 'leitura'))))
  })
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
  return `${prefixes[bytes[0]] ?? ''}${decodeUtf8(bytes.subarray(1))}`
}

function utf8Length(value: string): number {
  return utf8Bytes(value).length
}

function utf8Bytes(value: string): Uint8Array {
  const encoded = encodeURIComponent(value)
  const bytes: number[] = []
  for (let index = 0; index < encoded.length; index += 1) {
    if (encoded[index] === '%') {
      bytes.push(Number.parseInt(encoded.slice(index + 1, index + 3), 16))
      index += 2
    } else {
      bytes.push(encoded.charCodeAt(index))
    }
  }
  return new Uint8Array(bytes)
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes)
  let encoded = ''
  for (const byte of bytes) encoded += `%${byte.toString(16).padStart(2, '0')}`
  return decodeURIComponent(encoded)
}

function translateNfcError(error: unknown, operation: 'leitura' | 'gravação'): NfcServiceError {
  const errorName = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase()
  if (errorName === 'AbortError') return new NfcServiceError('Operação NFC cancelada.', 'CANCELLED')
  if (errorName === 'NoSpaceError' || message.includes('no space') || message.includes('memory')) {
    return new NfcServiceError('Memória insuficiente na Tag NFC. Tente uma tag NTAG215/216.', 'TOO_LARGE')
  }
  if (message.includes('read-only') || message.includes('readonly') || message.includes('locked')) {
    return new NfcServiceError('Esta Tag NFC está bloqueada ou somente leitura.', 'TAG_ERROR')
  }
  if (errorName === 'NotAllowedError' || errorName === 'NotSupportedError') {
    return new NfcServiceError('NFC desativado, permissão negada ou navegador sem suporte. Ative o NFC e permita o acesso no navegador.', 'UNAVAILABLE')
  }
  if (errorName === 'NetworkError' || errorName === 'NotReadableError') {
    return new NfcServiceError(`A Tag NFC se afastou ou não concluiu a ${operation}. Mantenha o celular junto e tente novamente.`, 'TAG_ERROR')
  }
  return new NfcServiceError(
    error instanceof Error ? error.message : `Falha na ${operation} NFC. Verifique a tag e tente novamente.`,
    'TAG_ERROR',
  )
}
