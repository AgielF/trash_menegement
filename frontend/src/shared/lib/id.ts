import { randomUUID } from './uuid'

/**
 * Pembuat ID di klien. Semua ID entitas offline dibuat di perangkat (playbook
 * aturan bisnis 5: ID klien = kunci idempotensi di /sync/push).
 */
export function newId(): string {
  return randomUUID()
}
