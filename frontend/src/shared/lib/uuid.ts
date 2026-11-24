// 1. Gunakan 'interface' bukan 'type' sesuai permintaan ESLint
interface CryptoGlobal {
  randomUUID?: () => string
  getRandomValues?: (array: Uint8Array) => Uint8Array
}

export function randomUUID(): string {
  const cryptoObj = globalThis.crypto as unknown as CryptoGlobal | undefined

  // 1. Coba gunakan native randomUUID
  if (cryptoObj?.randomUUID) {
    return cryptoObj.randomUUID()
  }

  // 2. Fallback UUID v4
  const bytes = new Uint8Array(16)

  if (cryptoObj?.getRandomValues) {
    cryptoObj.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
  }

  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80

  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
