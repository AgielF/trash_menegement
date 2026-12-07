import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SubmissionRow } from '@/shared/db/db'
import { runUploadWorker } from './service'

const mocks = vi.hoisted(() => ({
  currentUserId: 'user-b',
  pickupsGet: vi.fn(),
  request: vi.fn(),
  submissionsWhere: vi.fn(),
}))

vi.mock('@/features/auth/store', () => ({
  useAuthStore: {
    getState: () => ({
      user: { id: mocks.currentUserId },
    }),
  },
}))

vi.mock('@/shared/api/http', () => ({
  ApiError: class extends Error {},
  http: { request: vi.fn() },
  request: mocks.request,
}))

vi.mock('@/shared/components/ui/toast-constants', () => ({ showGlobalToast: vi.fn() }))

vi.mock('@/shared/db/db', () => ({
  db: {
    pickups: { get: mocks.pickupsGet },
    submissions: { where: mocks.submissionsWhere },
  },
}))

function submission(userId: string): SubmissionRow {
  return {
    id: `submission-${userId}`,
    userId,
    recordId: 'record-1',
    status: 'menunggu_unggah',
    attemptNo: 1,
    declaredBags: 1,
    clientCapturedAt: '2026-12-07T00:00:00.000Z',
    photoSha256: 'sha256',
    photoBuffer: new ArrayBuffer(1),
  }
}

describe('runUploadWorker per-user isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.currentUserId = 'user-b'
  })

  it('does not read or upload a pending submission owned by another user', async () => {
    const otherUserSubmission = submission('user-a')
    mocks.submissionsWhere.mockReturnValue({
      equals: (value: unknown) => ({
        filter: (predicate: (row: SubmissionRow) => boolean) => ({
          toArray: () =>
            Promise.resolve(
              [otherUserSubmission].filter((row) => row.status === value).filter(predicate),
            ),
        }),
      }),
    })

    await runUploadWorker()

    expect(mocks.request).not.toHaveBeenCalled()
    expect(mocks.pickupsGet).not.toHaveBeenCalled()
  })
})
