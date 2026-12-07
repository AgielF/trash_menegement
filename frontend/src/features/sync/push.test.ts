import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/http'
import type { OutboxItem } from '@/shared/db/db'
import { flushOne } from './push'

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  outboxDelete: vi.fn(),
  outboxUpdate: vi.fn(),
  showGlobalToast: vi.fn(),
}))

vi.mock('@/features/auth/store', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'user-1' } }) },
}))

vi.mock('@/shared/api/http', () => ({
  ApiError: class extends Error {
    readonly status: number | null
    readonly code: string | null
    constructor(message: string, status: number | null, code: string | null) {
      super(message)
      this.name = 'ApiError'
      this.status = status
      this.code = code
    }
  },
  http: { request: mocks.request },
}))

vi.mock('@/shared/components/ui/toast-constants', () => ({
  showGlobalToast: mocks.showGlobalToast,
}))

vi.mock('@/shared/db/db', () => ({
  db: {
    outbox: { delete: mocks.outboxDelete, update: mocks.outboxUpdate },
  },
}))

function outboxItem(status: OutboxItem['status'] = 'pending'): OutboxItem {
  return {
    clientRef: 'outbox-1',
    userId: 'user-1',
    method: 'POST',
    url: '/pickups/record-1/skip',
    body: { reason: 'Jalan tertutup' },
    type: 'metadata',
    createdAt: 1,
    attempts: 0,
    status,
  }
}

describe('flushOne outbox safety', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.request.mockResolvedValue({})
    mocks.outboxDelete.mockResolvedValue(undefined)
    mocks.outboxUpdate.mockResolvedValue(1)
  })

  it.each([401, 403, 429, 500, 503])(
    'keeps outbox and stops on retryable HTTP %i',
    async (status) => {
      mocks.request.mockRejectedValue(new ApiError('Gagal sementara', status, null))

      await expect(flushOne(outboxItem())).resolves.toBe(true)

      expect(mocks.outboxDelete).not.toHaveBeenCalled()
      expect(mocks.showGlobalToast).toHaveBeenCalledWith(expect.any(String), 'warning')
    },
  )

  it.each([400, 404])('removes outbox only for invalid/stale HTTP %i', async (status) => {
    mocks.request.mockRejectedValue(new ApiError('Data tidak valid', status, null))

    await expect(flushOne(outboxItem())).resolves.toBe(false)

    expect(mocks.outboxDelete).toHaveBeenCalledWith('outbox-1')
    expect(mocks.showGlobalToast).toHaveBeenCalledWith(expect.any(String), 'error')
  })

  it.each([422, 409])('keeps outbox for unlisted HTTP %i', async (status) => {
    mocks.request.mockRejectedValue(new ApiError('Konflik', status, null))

    await expect(flushOne(outboxItem())).resolves.toBe(true)
    expect(mocks.outboxDelete).not.toHaveBeenCalled()
  })

  it('keeps outbox when request fails without an HTTP response', async () => {
    mocks.request.mockRejectedValue(new Error('offline'))

    await expect(flushOne(outboxItem())).resolves.toBe(true)
    expect(mocks.outboxDelete).not.toHaveBeenCalled()
    expect(mocks.showGlobalToast).not.toHaveBeenCalled()
  })

  it('removes outbox after a successful request', async () => {
    await expect(flushOne(outboxItem())).resolves.toBe(false)
    expect(mocks.outboxDelete).toHaveBeenCalledWith('outbox-1')
  })

  it('processes a legacy failed item instead of deleting it before an attempt', async () => {
    await expect(flushOne(outboxItem('failed'))).resolves.toBe(false)

    expect(mocks.request).toHaveBeenCalledOnce()
    expect(mocks.outboxDelete).toHaveBeenCalledOnce() // only after success
    expect(mocks.outboxDelete).toHaveBeenCalledWith('outbox-1')
  })
})
