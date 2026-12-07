import Dexie, { type EntityTable } from 'dexie'

/**
 * Skema Dexie v1 — versi hanya boleh DITAMBAH, jangan diedit (playbook OFFLINE/PWA).
 * Nama field mengikuti kontrak /sync/pull nyata (docs/recon-backend.md).
 */

export interface HouseRow {
  id: string
  ownerName: string
  rt: string
  gang: string
  addressNote: string | null
  collectorId?: string | null
  defaultFee: number
  /** "YYYY-MM-DD" atau null (belum berjadwal) — string ISO date, aman dibandingkan leksikal. */
  nextDueDate: string | null
  intervalDays: number
  isActive: boolean
  deletedAt: string | null
  updatedAt: string
  routeOrder?: number | null
}

export interface SkipRow {
  id: string
  recordId?: string
  skipDate: string
  reason: string
  source?: string
  adjustmentId?: string | null
  createdAt?: string
}

export interface PickupSubmissionSummary {
  id: string
  attemptNo: number
  declaredBags: number
  status: 'menunggu_foto' | 'menunggu_validasi' | 'diterima' | 'ditolak'
  rejectReason: string | null
  photoSha256?: string | null
  clientCapturedAt?: string | null
}

export interface PickupRow {
  id: string
  houseId: string
  collectorId?: string | null
  dueDate: string
  pickupStatus: 'belum_diambil' | 'sudah_diambil'
  pickedAt: string | null
  bagsCount: number | null
  feeAmount: number
  paymentStatus: 'belum_bayar' | 'sebagian' | 'lunas'
  validationStatus?: string | null
  currentSubmissionId?: string | null
  currentSubmission?: PickupSubmissionSummary | null
  house: {
    id: string
    ownerName: string
    rt: string
    gang: string
    addressNote: string | null
    routeOrder?: number | null
  }
  skips: SkipRow[]
  updatedAt: string
}

export interface PaymentRow {
  id: string
  recordId: string
  receivedBy: string
  /** rupiah bulat, > 0 */
  amount: number
  paidAt: string
  note: string | null
  voidedAt: string | null
  updatedAt: string
}

export interface SessionRow {
  collectorId: string
  sessionDate: string
  status: 'not_started' | 'in_progress'
  startedAt: string | null
  finishedAt: string | null
}

/** Submission pengambilan beserta foto lokal yang menunggu unggahan. */
export interface SubmissionRow {
  id: string
  userId: string
  recordId: string
  status: 'menunggu_unggah' | 'menunggu_foto' | 'menunggu_validasi' | 'diterima' | 'ditolak'
  attemptNo: number
  declaredBags: number
  clientCapturedAt: string | null
  photoSha256: string | null
  rejectReason?: string | null
  photoBuffer?: ArrayBuffer
  metadataSynced?: boolean
  mime?: 'image/jpeg' | 'image/png'
  width?: number
  height?: number
  createdAt?: number
}

/** Antrian panggilan REST yang belum terkirim (offline-first). */
export interface OutboxItem {
  /** UUID klien; idempotensi permintaan yang bisa ulang (skip = upsert server). */
  clientRef: string
  userId: string
  method: 'POST' | 'PATCH'
  url: string
  body?: unknown
  type: 'metadata' | 'photo'
  createdAt: number
  attempts: number
  status: 'pending' | 'sending' | 'failed'
  lastError?: string
}

export interface MetaRow {
  key: string
  value: string
}

class BersihkuDB extends Dexie {
  houses!: EntityTable<HouseRow, 'id'>
  pickups!: EntityTable<PickupRow, 'id'>
  payments!: EntityTable<PaymentRow, 'id'>
  sessions!: EntityTable<SessionRow, 'sessionDate'>
  outbox!: EntityTable<OutboxItem, 'clientRef'>
  submissions!: EntityTable<SubmissionRow, 'id'>
  meta!: EntityTable<MetaRow, 'key'>

  constructor() {
    super('bersihku')
    this.version(1).stores({
      houses: 'id, collectorId, nextDueDate, isActive',
      pickups: 'id, houseId, dueDate, [houseId+dueDate]',
      payments: 'id, recordId, paidAt',
      sessions: '[collectorId+sessionDate]',
      outbox: 'clientRef, status, createdAt',
      meta: 'key',
    })
    this.version(2).stores({
      houses: 'id, collectorId, nextDueDate, isActive',
      pickups: 'id, houseId, dueDate, [houseId+dueDate]',
      payments: 'id, recordId, paidAt',
      sessions: '[collectorId+sessionDate]',
      outbox: 'clientRef, status, createdAt',
      meta: 'key',
      submissions: 'id, recordId, status, attemptNo, photoSha256',
    })
    this.version(3).stores({
      houses: 'id, collectorId, nextDueDate, isActive',
      pickups: 'id, houseId, dueDate, [houseId+dueDate]',
      payments: 'id, recordId, paidAt',
      sessions: '[collectorId+sessionDate]',
      outbox: 'clientRef, status, createdAt, userId',
      meta: 'key',
      submissions: 'id, recordId, status, attemptNo, photoSha256',
    })
    this.version(4).stores({
      outbox: 'clientRef, status, createdAt, userId',
      submissions: 'id, recordId, status, attemptNo, photoSha256, userId',
    })
  }
}

export const db = new BersihkuDB()
