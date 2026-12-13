import type { Lot } from '../data/mockData'
import {
  createNtag215OfflinePayload,
  createSignedPassportUri,
  normalizeNtag215Uid,
  parseNtag215OfflinePayload,
  parseSignedPassportUri,
  verifyNfcPassport,
  type NfcPassportParams,
  type Ntag215OfflinePayload,
  type PassportVerification,
  type ParsedNtag215Payload,
} from './cryptoTraceService'

export const NTAG215_USER_CAPACITY = 504
export const NTAG215_NDEF_CAPACITY = 492
export type SimulationScenario = 'AUTHENTIC' | 'CLONE' | 'REUSE'

export type NfcReadResult = {
  uid: string | null
  passportUri: string | null
  params: NfcPassportParams | null
  offlinePayload: Ntag215OfflinePayload | null
  bytesRead: number
  verification?: PassportVerification
  simulated: boolean
  scenario?: SimulationScenario
}

export type NfcWriteResult = {
  uid: string
  signature: string
  passportUri: string
  offlinePayload: Ntag215OfflinePayload
  bytesWritten: number
  chipType: 'NTAG215'
  simulated: boolean
}

export type NfcAvailability = {
  available: boolean
  message: string
}

type NdefRecordLike = {
  recordType: string
  data: DataView | null
  lang?: string
  encoding?: string
}

type NdefReadingEventLike = Event & {
  serialNumber?: string
  maxSize?: number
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

export async function writeNtag215Batch(lot: Lot, signal?: AbortSignal): Promise<NfcWriteResult> {
  const readerConstructor = getReaderConstructor()
  const tag = await scanForOneTag(readerConstructor, signal)
  if (!tag.uid) {
    throw new NfcServiceError(
      'A Tag NFC foi detectada, mas o navegador não disponibilizou o UID físico.',
      'UID_UNAVAILABLE',
    )
  }

  let uid: string
  try {
    uid = normalizeNtag215Uid(tag.uid)
  } catch (error) {
    throw new NfcServiceError(error instanceof Error ? error.message : 'UID físico inválido.', 'UID_UNAVAILABLE')
  }
  const offlinePayload = await createNtag215OfflinePayload(lot, uid)
  const passportUri = createSignedPassportUri({ id: lot.id, u: uid, sig: offlinePayload.sig })
  const bytesWritten = estimateNdefMessageBytes(passportUri, JSON.stringify(offlinePayload))
  ensureNdefCapacity(bytesWritten, tag.maxSize)

  try {
    await new readerConstructor().write({
      records: [
        { recordType: 'url', data: passportUri },
        { recordType: 'text', data: JSON.stringify(offlinePayload) },
      ],
    }, { signal })
  } catch (error) {
    throw translateNfcError(error, 'gravação')
  }
  return {
    uid,
    signature: offlinePayload.sig,
    passportUri,
    offlinePayload,
    bytesWritten,
    chipType: 'NTAG215',
    simulated: false,
  }
}

export async function readAndVerifyNtag215(lot: Lot, signal?: AbortSignal): Promise<NfcReadResult> {
  const tag = await scanForOneTag(getReaderConstructor(), signal)
  let uid: string | null = null
  if (tag.uid) {
    try {
      uid = normalizeNtag215Uid(tag.uid)
    } catch {
      uid = tag.uid.replace(/[\s:-]/g, '').toUpperCase()
    }
  }
  const uriRecord = tag.records.find((record) => record.recordType === 'url' || record.recordType === 'absolute-url')
  const textRecord = tag.records.find((record) => record.recordType === 'text')
  const passportUri = uriRecord ? decodeUrlRecord(uriRecord) : null
  const params = passportUri ? parseSignedPassportUri(passportUri) : null
  const offlinePayload = textRecord ? parseNtag215OfflinePayload(decodeTextRecord(textRecord)) : null
  const parsedPayload: ParsedNtag215Payload = { uri: params, offline: offlinePayload }
  const bytesRead = passportUri && offlinePayload
    ? estimateNdefMessageBytes(passportUri, JSON.stringify(offlinePayload))
    : 0
  return {
    uid,
    passportUri,
    params,
    offlinePayload,
    bytesRead,
    verification: await verifyNfcPassport(uid, parsedPayload, lot),
    simulated: false,
  }
}

export async function simulateLotWrite(lot: Lot): Promise<NfcWriteResult> {
  const uid = createSimulatedUid()
  const offlinePayload = await createNtag215OfflinePayload(lot, uid)
  const passportUri = createSignedPassportUri({ id: lot.id, u: uid, sig: offlinePayload.sig })
  const bytesWritten = estimateNdefMessageBytes(passportUri, JSON.stringify(offlinePayload))
  ensureNdefCapacity(bytesWritten)
  return {
    uid,
    signature: offlinePayload.sig,
    passportUri,
    offlinePayload,
    bytesWritten,
    chipType: 'NTAG215',
    simulated: true,
  }
}

export async function simulatePassportRead(lot: Lot, scenario: SimulationScenario): Promise<NfcReadResult> {
  if (!lot.tagUid || !lot.tagPassportUri) {
    throw new NfcServiceError('Grave primeiro uma Tag NFC de Rastreabilidade para este lote.', 'NO_PASSPORT')
  }
  const uid = scenario === 'CLONE' ? createSimulatedUid(lot.tagUid) : lot.tagUid
  const passportUri = lot.tagPassportUri
  const params = parseSignedPassportUri(passportUri)
  const offlinePayload = await createNtag215OfflinePayload(lot, lot.tagUid)
  return {
    uid,
    passportUri,
    params,
    offlinePayload,
    bytesRead: estimateNdefMessageBytes(passportUri, JSON.stringify(offlinePayload)),
    simulated: true,
    scenario,
  }
}

export function estimateNdefMessageBytes(uri: string, text: string): number {
  return utf8Length(uri) + utf8Length(text) + 8
}

function ensureNdefCapacity(estimatedBytes: number, tagMaxSize?: number) {
  const availableCapacity = tagMaxSize === undefined ? NTAG215_NDEF_CAPACITY : Math.min(NTAG215_NDEF_CAPACITY, tagMaxSize)
  if (estimatedBytes > availableCapacity) {
    const capacityMessage = tagMaxSize !== undefined && tagMaxSize < NTAG215_NDEF_CAPACITY
      ? `A tag detectada informa capacidade de ${tagMaxSize} bytes; o registro precisa de ${estimatedBytes} bytes. Aproxime uma NTAG215.`
      : `O Passaporte Digital ocupa cerca de ${estimatedBytes} bytes, acima dos ${NTAG215_NDEF_CAPACITY} bytes NDEF disponíveis na NTAG215.`
    throw new NfcServiceError(capacityMessage, 'TOO_LARGE')
  }
}

function createSimulatedUid(exclude?: string): string {
  let uid = ''
  do {
    const bytes = new Uint8Array(6)
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
    else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
    uid = `04${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
  } while (exclude && uid === normalizeNtag215Uid(exclude))
  return uid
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
  maxSize?: number
  records: NdefRecordLike[]
}> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new NfcServiceError('Operação NFC cancelada.', 'CANCELLED'))
      return
    }
    const reader = new readerConstructor()
    const scanController = new AbortController()
    let settled = false
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      scanController.abort()
      reader.removeEventListener('reading', onReading)
      reader.removeEventListener('readingerror', onReadingError)
      signal?.removeEventListener('abort', onAbort)
      callback()
    }
    const onReading = (event: Event) => {
      const reading = event as NdefReadingEventLike
      finish(() => resolve({
        uid: reading.serialNumber,
        maxSize: reading.maxSize,
        records: reading.message?.records ?? [],
      }))
    }
    const onReadingError = () => finish(() => reject(new NfcServiceError(
      'Falha na leitura — verifique se a etiqueta não está sobre superfície metálica ou úmida.',
      'TAG_ERROR',
    )))
    const onAbort = () => finish(() => reject(new NfcServiceError('Operação NFC cancelada.', 'CANCELLED')))
    reader.addEventListener('reading', onReading)
    reader.addEventListener('readingerror', onReadingError)
    signal?.addEventListener('abort', onAbort, { once: true })
    reader.scan({ signal: scanController.signal }).catch((error: unknown) => finish(() => reject(translateNfcError(error, 'leitura'))))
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

function decodeTextRecord(record: NdefRecordLike): string {
  if (!record.data) return ''
  const bytes = new Uint8Array(record.data.buffer, record.data.byteOffset, record.data.byteLength)
  if (bytes[0] === 0x7b) return decodeUtf8(bytes)
  if (bytes.length < 2) return ''
  const languageLength = (bytes[0] & 0x3f) + 1
  if (languageLength >= bytes.length) return ''
  return decodeUtf8(bytes.subarray(languageLength))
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
    return new NfcServiceError('Memória insuficiente. Confirme se aproximou uma etiqueta NTAG215.', 'TOO_LARGE')
  }
  if (message.includes('read-only') || message.includes('readonly') || message.includes('locked')) {
    return new NfcServiceError('Esta Tag NFC está bloqueada ou somente leitura.', 'TAG_ERROR')
  }
  if (errorName === 'NotAllowedError' || errorName === 'NotSupportedError') {
    return new NfcServiceError('NFC desativado, permissão negada ou navegador sem suporte. Ative o NFC e permita o acesso no navegador.', 'UNAVAILABLE')
  }
  if (errorName === 'NetworkError' || errorName === 'NotReadableError') {
    return operation === 'gravação'
      ? new NfcServiceError('Etiqueta afastada antes de concluir a gravação — tente novamente mantendo o celular encostado.', 'TAG_ERROR')
      : new NfcServiceError('Falha na leitura — verifique se a etiqueta não está sobre superfície metálica ou úmida.', 'TAG_ERROR')
  }
  return new NfcServiceError(
    error instanceof Error ? error.message : `Falha na ${operation} NFC. Verifique a tag e tente novamente.`,
    'TAG_ERROR',
  )
}
