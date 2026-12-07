import { z } from 'zod'
import { http, request } from '@/shared/api/http'
import { cachedGet, invalidateCache } from '@/shared/api/requestCache'

export const adminHouseSchema = z.object({
  id: z.string().min(1),
  ownerName: z.string(),
  areaId: z.string().nullable(),
  rt: z.string(),
  gang: z.string(),
  addressNote: z.string().nullable(),
  defaultFee: z.number().int(),
  pickupDay: z.number().int().default(6),
  nextDueDate: z.string().nullable(),
  intervalDays: z.number().int(),
  isActive: z.boolean(),
  deletedAt: z.string().nullable(),
  collector: z
    .object({
      id: z.string().min(1),
      fullName: z.string(),
      email: z.string(),
    })
    .nullable(),
  area: z
    .object({
      id: z.string().min(1),
      name: z.string(),
      collectors: z.array(
        z.object({
          collector: z.object({
            id: z.string().min(1),
            fullName: z.string(),
            email: z.string(),
          }),
        }),
      ),
    })
    .nullable(),
})

export const collectorSchema = z.object({
  id: z.string().min(1),
  fullName: z.string(),
  email: z.string(),
})

export const importPreviewSchema = z.object({
  fileName: z.string(),
  sheetName: z.string(),
  summary: z.object({
    totalRows: z.number().int(),
    validRows: z.number().int(),
    errorRows: z.number().int(),
  }),
  rows: z.array(
    z.object({
      row: z.number().int(),
      ownerName: z.string().nullable(),
      rt: z.string().nullable(),
      gang: z.string().nullable(),
      addressNote: z.string().nullable(),
      nextDueDate: z.string().nullable(),
      intervalDays: z.number().int().nullable(),
      defaultFee: z.number().int().nullable(),
      valid: z.boolean(),
      errors: z.array(z.string()),
    }),
  ),
})

export const importConfirmSchema = z.object({
  importedHouses: z.number().int(),
  failedRows: z.number().int(),
})

// Area schemas
export const areaSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  routeNotes: z.string().nullable(),
  isActive: z.boolean(),
  collectors: z.array(
    z.object({
      collector: z.object({
        id: z.string().min(1),
        fullName: z.string(),
        email: z.string(),
      }),
    }),
  ),
  houses: z.array(
    z.object({
      id: z.string().min(1),
      ownerName: z.string(),
      routeOrder: z.number().int().nullable(),
    }),
  ),
})

export const areaRouteSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  routeNotes: z.string().nullable(),
  houses: z.array(
    z.object({
      id: z.string().min(1),
      ownerName: z.string(),
      rt: z.string(),
      gang: z.string(),
      routeOrder: z.number().int().nullable(),
    }),
  ),
})

export const areaAssignmentHistorySchema = z.object({
  id: z.string().min(1),
  areaId: z.string().min(1),
  collectorId: z.string().min(1),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  changedBy: z.string().min(1),
  createdAt: z.string(),
  collector: z.object({
    id: z.string().min(1),
    fullName: z.string(),
  }),
  changedByUser: z.object({
    id: z.string().min(1),
    fullName: z.string(),
  }),
})

export const createAreaSchema = z.object({
  name: z.string().min(1).max(50),
})

export const updateAreaSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  routeNotes: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
})

export const assignCollectorSchema = z.object({
  collectorId: z.string().min(1),
})

export const saveRouteSchema = z.object({
  orderedHouseIds: z.array(z.string().min(1)),
  routeNotes: z.string().nullable().optional(),
})

export const scheduleAdjustmentSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(['all', 'area']),
  areaId: z.string().nullable(),
  originalDate: z.string(),
  newDate: z.string(),
  reasonCategory: z.enum(['cuaca', 'libur', 'lainnya']),
  reasonText: z.string(),
  createdBy: z.string().min(1),
  createdAt: z.string(),
  cancelledAt: z.string().nullable(),
  area: z
    .object({
      id: z.string().min(1),
      name: z.string(),
    })
    .nullable(),
  creator: z.object({
    id: z.string().min(1),
    fullName: z.string(),
  }),
})

export type AdminHouse = z.infer<typeof adminHouseSchema>
export type AdminCollector = z.infer<typeof collectorSchema>
export type ImportPreview = z.infer<typeof importPreviewSchema>
export type ImportPreviewRow = ImportPreview['rows'][number]
export type Area = z.infer<typeof areaSchema>
export type AreaRoute = z.infer<typeof areaRouteSchema>
export type AreaAssignmentHistory = z.infer<typeof areaAssignmentHistorySchema>
export type ScheduleAdjustment = z.infer<typeof scheduleAdjustmentSchema>

export async function fetchAdminHouses(): Promise<readonly AdminHouse[]> {
  return cachedGet({ method: 'GET', url: '/admin/houses' }, adminHouseSchema.array())
}

export async function fetchAdminCollectors(): Promise<readonly AdminCollector[]> {
  return cachedGet({ method: 'GET', url: '/admin/collectors' }, collectorSchema.array())
}

export async function uploadImportPreview(file: File): Promise<ImportPreview> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await http.post<unknown>('/import/preview', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return importPreviewSchema.parse(response.data)
}

export async function confirmHouseImport(
  preview: ImportPreview,
): Promise<z.infer<typeof importConfirmSchema>> {
  const houses = preview.rows
    .filter(
      (
        row,
      ): row is ImportPreviewRow & {
        ownerName: string
        rt: string
        gang: string
        nextDueDate: string
      } =>
        row.valid &&
        row.ownerName !== null &&
        row.rt !== null &&
        row.gang !== null &&
        row.nextDueDate !== null,
    )
    .map((row) => ({
      ownerName: row.ownerName,
      rt: row.rt,
      gang: row.gang,
      addressNote: row.addressNote ?? undefined,
      nextDueDate: row.nextDueDate,
      intervalDays: row.intervalDays ?? 7,
      defaultFee: row.defaultFee ?? 5000,
    }))
  const response = await request(
    {
      method: 'POST',
      url: '/import/confirm',
      data: {
        houses,
        importType: 'houses',
        fileName: preview.fileName,
        fileType: preview.fileName.split('.').pop() ?? 'excel',
      },
    },
    importConfirmSchema,
  )
  return response
}

// Area API functions
export async function fetchAreas(): Promise<readonly Area[]> {
  return cachedGet({ method: 'GET', url: '/admin/areas' }, areaSchema.array())
}

export async function createArea(name: string): Promise<Area> {
  const response = await request(
    { method: 'POST', url: '/admin/areas', data: { name } },
    areaSchema,
  )
  return response
}

export async function updateArea(
  id: string,
  data: z.infer<typeof updateAreaSchema>,
): Promise<Area> {
  const response = await request({ method: 'PATCH', url: `/admin/areas/${id}`, data }, areaSchema)
  return response
}

export async function deleteArea(id: string): Promise<void> {
  await request({ method: 'DELETE', url: `/admin/areas/${id}` })
}

export async function removeCollectorFromArea(areaId: string, collectorId: string): Promise<Area> {
  return request(
    { method: 'DELETE', url: `/admin/areas/${areaId}/collectors/${collectorId}` },
    areaSchema,
  )
}

export async function assignCollector(areaId: string, collectorId: string): Promise<Area> {
  const response = await request(
    { method: 'POST', url: `/admin/areas/${areaId}/assign-collector`, data: { collectorId } },
    areaSchema,
  )
  return response
}

export async function fetchAreaRoute(areaId: string): Promise<AreaRoute> {
  return cachedGet({ method: 'GET', url: `/admin/areas/${areaId}/route` }, areaRouteSchema)
}

export async function saveRoute(
  areaId: string,
  data: z.infer<typeof saveRouteSchema>,
): Promise<{ success: boolean }> {
  const response = await request(
    { method: 'POST', url: `/admin/areas/${areaId}/route`, data },
    z.object({ success: z.boolean() }),
  )
  return response
}

export async function fetchAreaAssignmentHistory(
  areaId: string,
): Promise<readonly AreaAssignmentHistory[]> {
  return cachedGet(
    { method: 'GET', url: `/admin/areas/${areaId}/history` },
    areaAssignmentHistorySchema.array(),
  )
}

export async function fetchScheduleAdjustments(): Promise<readonly ScheduleAdjustment[]> {
  return cachedGet({ method: 'GET', url: '/admin/schedules' }, scheduleAdjustmentSchema.array())
}

export async function createScheduleAdjustment(data: {
  scope: 'all' | 'area'
  areaId?: string
  originalDate: string
  newDate: string
  reasonCategory: 'cuaca' | 'libur' | 'lainnya'
  reasonText: string
}): Promise<ScheduleAdjustment> {
  return request({ method: 'POST', url: '/admin/schedules', data }, scheduleAdjustmentSchema).then(
    (adjustment) => {
      invalidateCache('/admin/schedules')
      invalidateCache('/pickups/my-schedule')
      return adjustment
    },
  )
}

export async function cancelScheduleAdjustment(id: string): Promise<{ success: boolean }> {
  const result = await request(
    { method: 'POST', url: `/admin/schedules/${id}/cancel` },
    z.object({ success: z.boolean() }),
  )
  invalidateCache('/admin/schedules')
  invalidateCache('/pickups/my-schedule')
  return result
}

// ---- Transparansi pengambilan: validasi admin ----
export const pickupSubmissionSchema = z.object({
  id: z.string(),
  recordId: z.string(),
  attemptNo: z.number().int(),
  declaredBags: z.number().int(),
  ratePerBag: z.number().int(),
  submittedBy: z.string(),
  clientCapturedAt: z.string().nullable(),
  photoKey: z.string().nullable(),
  photoMime: z.string().nullable(),
  photoSha256: z.string().nullable(),
  photoUploadedAt: z.string().nullable(),
  status: z.string(),
  decidedBy: z.string().nullable(),
  decidedAt: z.string().nullable(),
  rejectReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  record: z
    .object({
      id: z.string(),
      houseId: z.string(),
      collectorId: z.string(),
      dueDate: z.string(),
      pickupStatus: z.string(),
      bagsCount: z.number().int().nullable(),
      feeAmount: z.number().int(),
      paymentStatus: z.string(),
      validationStatus: z.string().nullable(),
      house: z
        .object({
          id: z.string(),
          ownerName: z.string(),
          rt: z.string(),
          gang: z.string(),
          areaId: z.string().nullable(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
})

export const validationsResponseSchema = z.object({
  data: z.array(pickupSubmissionSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  hasMore: z.boolean(),
})

export const validationsSummarySchema = z.object({
  menungguValidasi: z.number().int(),
  perCollector: z.array(z.object({ collectorId: z.string(), count: z.number().int() })),
  oldestPendingAt: z.string().nullable(),
  oldestPendingAgeMs: z.number().nullable(),
})

export type PickupSubmission = z.infer<typeof pickupSubmissionSchema>
export type ValidationsResponse = z.infer<typeof validationsResponseSchema>
export type ValidationsSummary = z.infer<typeof validationsSummarySchema>

export interface ValidationsParams {
  status?: string
  collectorId?: string
  areaId?: string
  startDate?: string
  endDate?: string
  page?: number
  pageSize?: number
  /** Cari nama rumah/petugas — teruskan sebagai query param ke backend. */
  search?: string
  q?: string
}

/** GET /admin/validations (filter + paginasi). cachedGet TTL 30s. */
export async function fetchValidations(
  params: ValidationsParams = {},
): Promise<ValidationsResponse> {
  // Buang parameter yang undefined/null/kosong supaya tidak kirim `search=`/`collectorId=`.
  const raw = {
    status: params.status,
    collectorId: params.collectorId,
    areaId: params.areaId,
    startDate: params.startDate,
    endDate: params.endDate,
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    q: params.q,
  }
  const query = Object.fromEntries(
    (Object.entries(raw) as [string, unknown][]).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  )
  return cachedGet(
    { method: 'GET', url: '/admin/validations', params: query },
    validationsResponseSchema,
    { ttl: 30_000 },
  )
}

/** GET /admin/validations/summary. */
export async function fetchValidationsSummary(): Promise<ValidationsSummary> {
  return cachedGet({ method: 'GET', url: '/admin/validations/summary' }, validationsSummarySchema, {
    ttl: 30_000,
  })
}

/** POST /admin/validations/:id/accept. */
export async function acceptValidation(id: string): Promise<PickupSubmission> {
  const result = await request(
    { method: 'POST', url: `/admin/validations/${id}/accept` },
    pickupSubmissionSchema,
  )
  invalidateCache('/admin/validations')
  return result
}

/** POST /admin/validations/:id/reject. */
export async function rejectValidation(id: string, reason: string): Promise<PickupSubmission> {
  const result = await request(
    { method: 'POST', url: `/admin/validations/${id}/reject`, data: { reason } },
    pickupSubmissionSchema,
  )
  invalidateCache('/admin/validations')
  return result
}

/** Foto submission (axios blob; auth memakai HttpOnly cookie; GET tidak butuh CSRF). */
export async function fetchSubmissionPhotoBlob(id: string): Promise<string> {
  const response = await http.get<Blob>(`/pickups/submissions/${id}/photo`, {
    responseType: 'blob',
  })
  return URL.createObjectURL(response.data)
}
