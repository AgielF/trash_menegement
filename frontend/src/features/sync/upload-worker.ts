import { request } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import type { PickupRow, SubmissionRow } from '@/shared/db/db'
import { useAuthStore } from '@/features/auth/store'
import { pushResponseSchema, submissionPhotoResponseSchema } from './schemas'
import { setSync } from './sync-state'

const PHOTO_UPLOAD_INTERVAL_MS = 7_500

let lastPhotoAttemptAt = 0

export async function uploadPendingSubmissions(): Promise<void> {
  const userId = useAuthStore.getState().user?.id
  if (userId === undefined) return

  const pending = await db.submissions
    .where('status')
    .equals('menunggu_unggah')
    .filter((submission) => submission.userId === userId)
    .toArray()
  pending.sort((left, right) => (left.createdAt ?? 0) - (right.createdAt ?? 0))

  for (const submission of pending) {
    try {
      let current: SubmissionRow = submission
      if (current.metadataSynced !== true) {
        const pickup = await db.pickups.get(current.recordId)
        if (pickup === undefined) throw new Error('Data pengambilan lokal tidak ditemukan.')
        if (current.photoSha256 === null || current.clientCapturedAt === null) {
          throw new Error('Metadata foto tidak lengkap untuk diunggah.')
        }
        const metadataOutbox = await db.outbox
          .where('userId')
          .equals(userId)
          .filter((item) => item.clientRef === current.id)
          .first()
        const metadataBody = metadataOutbox?.body ?? buildSubmissionMetadata(pickup, current)
        const response = await request(
          {
            method: 'POST',
            url: '/sync/push',
            data: metadataBody,
          },
          pushResponseSchema,
        )
        if (response.pickupConflicts.includes(pickup.id)) {
          throw new Error('Metadata pengambilan mengalami konflik sinkronisasi.')
        }
        await db.transaction('rw', db.submissions, db.outbox, async () => {
          await db.submissions.update(current.id, { metadataSynced: true })
          if (metadataOutbox !== undefined) await db.outbox.delete(metadataOutbox.clientRef)
        })
        current = { ...current, metadataSynced: true }
      }

      if (current.photoBuffer === undefined) {
        throw new Error('Foto lokal tidak tersedia untuk diunggah.')
      }
      const waitMs = PHOTO_UPLOAD_INTERVAL_MS - (Date.now() - lastPhotoAttemptAt)
      if (lastPhotoAttemptAt > 0 && waitMs > 0) await delay(waitMs)

      const formData = new FormData()
      const photoMime = current.mime ?? 'image/jpeg'
      formData.append(
        'file',
        new Blob([current.photoBuffer], { type: photoMime }),
        `${current.id}.jpg`,
      )
      lastPhotoAttemptAt = Date.now()
      const photoResponse = await request(
        {
          method: 'POST',
          url: `/pickups/submissions/${encodeURIComponent(current.id)}/photo`,
          data: formData,
        },
        submissionPhotoResponseSchema,
      )
      if (photoResponse.id !== current.id) {
        throw new Error('Respons unggah foto tidak cocok dengan submission.')
      }

      const { photoBuffer: _omit, ...completedData } = current
      void _omit.valueOf()
      const completed: SubmissionRow = {
        ...completedData,
        status: 'menunggu_validasi',
        mime: photoMime,
        rejectReason: null,
      }
      await db.transaction('rw', db.submissions, db.pickups, async () => {
        await db.submissions.put(completed)
        await db.pickups.update(current.recordId, {
          validationStatus: 'menunggu_validasi',
          currentSubmission: {
            id: current.id,
            attemptNo: current.attemptNo,
            declaredBags: current.declaredBags,
            status: 'menunggu_validasi',
            rejectReason: null,
            photoSha256: current.photoSha256,
            clientCapturedAt: current.clientCapturedAt,
          },
        })
      })
    } catch {
      setSync({ lastError: 'Unggah foto tertunda; akan dicoba lagi saat sinkronisasi berikutnya.' })
      return
    }
  }
}

function buildSubmissionMetadata(
  pickup: PickupRow,
  submission: SubmissionRow,
): { pickups: Record<string, unknown>[] } {
  return {
    pickups: [
      {
        id: pickup.id,
        houseId: pickup.houseId,
        dueDate: pickup.dueDate,
        pickupStatus: pickup.pickupStatus,
        pickedAt: pickup.pickedAt,
        bagsCount: 0,
        feeAmount: 0,
        paymentStatus: pickup.paymentStatus,
        updatedAt: pickup.updatedAt,
        submission: {
          id: submission.id,
          attemptNo: submission.attemptNo,
          declaredBags: submission.declaredBags,
          clientCapturedAt: submission.clientCapturedAt,
          photoSha256: submission.photoSha256,
        },
      },
    ],
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds))
}
