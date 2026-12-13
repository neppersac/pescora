import type { Lot } from '../data/mockData'

declare const process: { env: { EXPO_PUBLIC_TRACE_SECRET?: string } } | undefined
declare const __TRACE_SECRET__: string | undefined

const DEMO_ONLY_SECRET = 'mare-arariboia-local-demo-key-do-not-use-in-production'
const PASSPORT_BASE_URL = 'https://marearariboia.app/passaporte'
const AUTHENTIC_MESSAGE = 'HMAC compatível — demonstração local da Cadeia de Custódia Verificada'
const CLONE_MESSAGE = 'Alerta de Clonagem: Assinatura criptográfica incompatível com o chip físico'
const REPLAY_MESSAGE = 'Alerta de Reuso: Este Passaporte Digital já teve entrega confirmada anteriormente'

export type NfcPassportInput = {
  tagUid: string
  loteId: string
  especie: string
  zona: string
  timestampOrigem: string
  statusAmbiental: string
}

export type NfcPassportParams = {
  id: string
  u: string
  t: string
  a: string
  sig: string
}

export type PassportVerification =
  | { status: 'AUTHENTIC'; message: string; signature: string; physicalTagUid: string; demoOnly: true }
  | { status: 'CLONE_DETECTED'; message: string; signature?: string; physicalTagUid: string | null; demoOnly: true }
  | { status: 'ALREADY_DELIVERED'; message: string; signature: string; physicalTagUid: string; deliveredAt: string | null; demoOnly: true }

export const PASSPORT_DEMO_NOTICE = 'Demonstração local: a chave HMAC está no aplicativo público e não oferece proteção contra falsificação em produção.'

export function createPassportInput(lot: Lot, tagUid: string): NfcPassportInput {
  return {
    tagUid: normalizeUid(tagUid),
    loteId: lot.id,
    especie: lot.species,
    zona: lot.colony,
    timestampOrigem: lot.timestampOrigem,
    statusAmbiental: getEnvironmentalCode(lot.waterStatus),
  }
}

export function createCanonicalPassportPayload(input: NfcPassportInput): string {
  const fields = [
    input.tagUid.toUpperCase(),
    input.loteId,
    input.especie,
    input.zona,
    input.timestampOrigem,
    input.statusAmbiental,
  ]
  if (fields.some((field) => !field || field.includes('|') || /[\u0000-\u001f]/.test(field))) {
    throw new Error('Os dados do Passaporte Digital contêm campos ausentes ou inválidos.')
  }
  return fields.map((field) => field.trim().normalize('NFC')).join('|')
}

export async function signNfcPassport(input: NfcPassportInput): Promise<string> {
  const canonicalPayload = createCanonicalPassportPayload(input)
  const signature = await hmacSha256(getTraceSecret(), canonicalPayload)
  return encodeBase64Url(signature.subarray(0, 12))
}

export function createSignedPassportUri(params: NfcPassportParams): string {
  const query = [
    `id=${encodeURIComponent(params.id)}`,
    `u=${encodeURIComponent(normalizeUid(params.u))}`,
    `t=${encodeURIComponent(params.t)}`,
    `a=${encodeURIComponent(params.a)}`,
    `sig=${encodeURIComponent(params.sig)}`,
  ].join('&')
  return `${PASSPORT_BASE_URL}?${query}`
}

export function parseSignedPassportUri(uri: string): NfcPassportParams | null {
  const prefix = `${PASSPORT_BASE_URL}?`
  if (!uri.startsWith(prefix)) return null
  const values = new Map<string, string>()
  for (const pair of uri.slice(prefix.length).split('&')) {
    const separator = pair.indexOf('=')
    if (separator <= 0) continue
    try {
      values.set(decodeURIComponent(pair.slice(0, separator)), decodeURIComponent(pair.slice(separator + 1)))
    } catch {
      return null
    }
  }
  const params = {
    id: values.get('id') ?? '',
    u: values.get('u') ?? '',
    t: values.get('t') ?? '',
    a: values.get('a') ?? '',
    sig: values.get('sig') ?? '',
  }
  return params.id && params.u && params.t && params.a && /^[A-Za-z0-9_-]{16}$/.test(params.sig)
    ? params
    : null
}

export async function verifyNfcPassport(
  physicalTagUid: string | null,
  params: NfcPassportParams | null,
  lot: Lot | undefined,
): Promise<PassportVerification> {
  if (!physicalTagUid || !params || !lot) {
    return cloneDetected(physicalTagUid)
  }

  const normalizedPhysicalUid = normalizeUid(physicalTagUid)
  const normalizedUriUid = normalizeUid(params.u)
  if (
    normalizedPhysicalUid !== normalizedUriUid
    || params.id !== lot.id
    || params.t !== lot.timestampOrigem
    || params.a !== getEnvironmentalCode(lot.waterStatus)
    || !lot.tagUid
    || normalizeUid(lot.tagUid) !== normalizedPhysicalUid
    || lot.tagSignature !== params.sig
    || lot.tagPassportUri !== createSignedPassportUri(params)
  ) {
    return cloneDetected(physicalTagUid, params.sig)
  }

  const expectedSignature = await signNfcPassport(createPassportInput(lot, normalizedPhysicalUid))
  if (!constantTimeEqual(expectedSignature, params.sig)) {
    return cloneDetected(physicalTagUid, params.sig)
  }

  if (lot.status === 'ENTREGUE') {
    return {
      status: 'ALREADY_DELIVERED',
      message: REPLAY_MESSAGE,
      signature: params.sig,
      physicalTagUid: normalizedPhysicalUid,
      deliveredAt: lot.timestampEntrega,
      demoOnly: true,
    }
  }

  if (lot.status !== 'EM_TRANSITO') {
    return cloneDetected(physicalTagUid, params.sig)
  }

  return {
    status: 'AUTHENTIC',
    message: AUTHENTIC_MESSAGE,
    signature: params.sig,
    physicalTagUid: normalizedPhysicalUid,
    demoOnly: true,
  }
}

export function normalizeUid(uid: string): string {
  return uid.replace(/[\s:-]/g, '').toUpperCase()
}

export function getEnvironmentalCode(waterStatus: string): string {
  return /excelente|própria|monitoramento ok/i.test(waterStatus) ? 'OK' : 'REV'
}

function cloneDetected(physicalTagUid: string | null, signature?: string): PassportVerification {
  return {
    status: 'CLONE_DETECTED',
    message: CLONE_MESSAGE,
    signature,
    physicalTagUid: physicalTagUid ? normalizeUid(physicalTagUid) : null,
    demoOnly: true,
  }
}

function getTraceSecret(): string {
  const viteSecret = typeof __TRACE_SECRET__ === 'undefined' ? '' : __TRACE_SECRET__
  const expoSecret = typeof process === 'undefined' ? '' : process.env.EXPO_PUBLIC_TRACE_SECRET ?? ''
  return viteSecret.trim() || expoSecret.trim() || DEMO_ONLY_SECRET
}

async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const keyBytes = utf8Bytes(secret)
  const messageBytes = utf8Bytes(message)
  const cryptoApi = globalThis.crypto
  if (cryptoApi?.subtle) {
    const key = await cryptoApi.subtle.importKey('raw', toArrayBuffer(keyBytes), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    return new Uint8Array(await cryptoApi.subtle.sign('HMAC', key, toArrayBuffer(messageBytes)))
  }
  return hmacSha256Fallback(keyBytes, messageBytes)
}

function hmacSha256Fallback(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64
  const normalizedKey = key.length > blockSize ? sha256(key) : key
  const innerPad = new Uint8Array(blockSize)
  const outerPad = new Uint8Array(blockSize)
  for (let index = 0; index < blockSize; index += 1) {
    const value = normalizedKey[index] ?? 0
    innerPad[index] = value ^ 0x36
    outerPad[index] = value ^ 0x5c
  }
  return sha256(concatBytes(outerPad, sha256(concatBytes(innerPad, message))))
}

function sha256(message: Uint8Array): Uint8Array {
  const constants = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ])
  const initialHash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const bitLength = message.length * 8
  const paddedLength = Math.ceil((message.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLength)
  padded.set(message)
  padded[message.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false)
  view.setUint32(paddedLength - 4, bitLength >>> 0, false)

  for (let chunkOffset = 0; chunkOffset < paddedLength; chunkOffset += 64) {
    const words = new Uint32Array(64)
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(chunkOffset + index * 4, false)
    }
    for (let index = 16; index < 64; index += 1) {
      const previous15 = words[index - 15]
      const previous2 = words[index - 2]
      const sigma0 = rotateRight(previous15, 7) ^ rotateRight(previous15, 18) ^ (previous15 >>> 3)
      const sigma1 = rotateRight(previous2, 17) ^ rotateRight(previous2, 19) ^ (previous2 >>> 10)
      words[index] = (words[index - 16] + sigma0 + words[index - 7] + sigma1) >>> 0
    }

    let a = initialHash[0]
    let b = initialHash[1]
    let c = initialHash[2]
    let d = initialHash[3]
    let e = initialHash[4]
    let f = initialHash[5]
    let g = initialHash[6]
    let h = initialHash[7]

    for (let index = 0; index < 64; index += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25)
      const choice = (e & f) ^ (~e & g)
      const temp1 = (h + sum1 + choice + constants[index] + words[index]) >>> 0
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22)
      const majority = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (sum0 + majority) >>> 0
      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }

    initialHash[0] = (initialHash[0] + a) >>> 0
    initialHash[1] = (initialHash[1] + b) >>> 0
    initialHash[2] = (initialHash[2] + c) >>> 0
    initialHash[3] = (initialHash[3] + d) >>> 0
    initialHash[4] = (initialHash[4] + e) >>> 0
    initialHash[5] = (initialHash[5] + f) >>> 0
    initialHash[6] = (initialHash[6] + g) >>> 0
    initialHash[7] = (initialHash[7] + h) >>> 0
  }

  const digest = new Uint8Array(32)
  const digestView = new DataView(digest.buffer)
  initialHash.forEach((value, index) => digestView.setUint32(index * 4, value, false))
  return digest
}

function rotateRight(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits))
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

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(arrays.reduce((length, array) => length + array.length, 0))
  let offset = 0
  for (const array of arrays) {
    result.set(array, offset)
    offset += array.length
  }
  return result
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.length)
  new Uint8Array(buffer).set(bytes)
  return buffer
}

function encodeBase64Url(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  let encoded = ''
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index]
    const second = bytes[index + 1]
    const third = bytes[index + 2]
    encoded += alphabet[first >>> 2]
    encoded += alphabet[((first & 0x03) << 4) | ((second ?? 0) >>> 4)]
    if (second !== undefined) encoded += alphabet[((second & 0x0f) << 2) | ((third ?? 0) >>> 6)]
    if (third !== undefined) encoded += alphabet[third & 0x3f]
  }
  return encoded
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}
