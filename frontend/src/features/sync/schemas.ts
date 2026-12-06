import { z } from 'zod'

/**
 * Skema runtime kontrak /sync/pull — persis docs/recon-backend.md.
 * Tanggal bisnis tiba sebagai ISO string; dipakai apa adanya di Dexie.
 */

export const syncHouseSchema = z.object({
  id: z.string().min(1),
  ownerName: z.string().min(1),
  rt: z.string(),
  gang: z.string(),
  addressNote: z.string().nullable(),
  collectorId: z.string().nullable().optional(),
  defaultFee: z.number().int().min(0),
  nextDueDate: z.string().nullable(),
  intervalDays: z.number().int().min(1),
  isActive: z.boolean(),
  deletedAt: z.string().nullable(),
  updatedAt: z.string().min(1),
})

export const syncSkipSchema = z.object({
  id: z.string().min(1),
  recordId: z.string().min(1),
  skipDate: z.string(),
  reason: z.string(),
  /** 'petugas' | 'admin_adjustment'; ikut disimpan ke Dexie SkipRow. */
  source: z.string().optional(),
  adjustmentId: z.string().nullable().optional(),
  createdAt: z.string().optional(),
})

export const syncSubmissionSchema = z.object({
  id: z.string().min(1),
  attemptNo: z.number().int().min(1),
  declaredBags: z.number().int().min(0),
  status: z.enum(['menunggu_foto', 'menunggu_validasi', 'diterima', 'ditolak']),
  rejectReason: z.string().nullable(),
  photoSha256: z.string().nullable().optional(),
  clientCapturedAt: z.string().nullable().optional(),
})

export const syncPickupSchema = z.object({
  id: z.string().min(1),
  houseId: z.string().min(1),
  collectorId: z.string().nullable().optional(),
  dueDate: z.string(),
  pickupStatus: z.enum(['belum_diambil', 'sudah_diambil']),
  pickedAt: z.string().nullable(),
  bagsCount: z.number().int().min(0).nullable(),
  feeAmount: z.number().int().min(0),
  paymentStatus: z.enum(['belum_bayar', 'sebagian', 'lunas']),
  validationStatus: z.string().nullable().optional(),
  currentSubmissionId: z.string().nullable().optional(),
  currentSubmission: syncSubmissionSchema.nullable().optional(),
  house: z
    .object({
      id: z.string().min(1),
      ownerName: z.string().min(1),
      rt: z.string(),
      gang: z.string(),
      addressNote: z.string().nullable(),
    })
    .optional(),
  skips: z.array(syncSkipSchema),
  createdAt: z.string().optional(),
  updatedAt: z.string().min(1),
})

export const syncSettingSchema = z.object({ key: z.string(), value: z.string() })

export const pullResponseSchema = z.object({
  since: z.string().nullable(),
  serverTime: z.string(),
  houses: z.array(syncHouseSchema),
  pickups: z.array(syncPickupSchema),
  settings: z.array(syncSettingSchema),
})

export const pushResponseSchema = z.object({
  syncedAt: z.string(),
  houseSynced: z.number().int().nonnegative(),
  houseConflicts: z.array(z.string()),
  pickupSynced: z.number().int().nonnegative(),
  pickupConflicts: z.array(z.string()),
  paymentSynced: z.number().int().nonnegative(),
  paymentConflicts: z.array(z.string()),
})

export const submissionPhotoResponseSchema = z.object({
  id: z.string().min(1),
  status: z.literal('menunggu_validasi'),
})

export type SyncHouse = z.infer<typeof syncHouseSchema>
export type SyncPickup = z.infer<typeof syncPickupSchema>
export type PullResponse = z.infer<typeof pullResponseSchema>
export type PushResponse = z.infer<typeof pushResponseSchema>
