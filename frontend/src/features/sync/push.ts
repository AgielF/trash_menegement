import { ApiError, http } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import type { OutboxItem } from '@/shared/db/db'
import { showGlobalToast } from '@/shared/components/ui/toast-constants'
import { useAuthStore } from '@/features/auth/store'
import { setSync } from './sync-state'

/** Error karena ID tidak ditemukan di server (stale ID, mis. setelah re-seed DB). */
function isStaleIdError(error: ApiError): boolean {
  return error.status === 404 || error.status === 422
}

/** Keluarkan satu item outbox; return true bila perlu berhenti (jaringan/gagal-tetap). */
export async function flushOne(item: OutboxItem): Promise<boolean> {
  if (item.status === 'failed') {
    // Item gagal lama tidak boleh nyangkut: keluarkan dari outbox.
    await db.outbox.delete(item.clientRef)
    return false
  }
  try {
    await db.outbox.update(item.clientRef, { status: 'sending' })
    await http.request({ method: item.method, url: item.url, data: item.body })
    await db.outbox.delete(item.clientRef)
    return false // lanjut ke item berikutnya
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status !== null) {
      // ID basi (data rumah/pengambilan sudah tidak ada, mis. DB di-reset):
      // tidak akan pernah bisa disinkronkan → keluarkan dari outbox + beri tahu.
      if (isStaleIdError(error)) {
        await db.outbox.delete(item.clientRef)
        setSync({ lastError: `Gagal Sinkronisasi: ${error.message}` })
        showGlobalToast(`Gagal sinkronisasi: ${error.message}`, 'error')
        return false
      }
      // Galat bisnis/konflik lain (mis. 403/400): JANGAN biarkan nyangkut;
      // keluarkan dari outbox + tampilkan error; runPull tidak menimpa diam-diam.
      await db.outbox.delete(item.clientRef)
      setSync({ lastError: `Gagal Sinkronisasi: ${error.message}` })
      showGlobalToast(`Gagal sinkronisasi: ${error.message}`, 'error')
      return false
    }
    // Jaringan bermasalah: berhenti di item ini, coba lagi nanti.
    return true
  }
}

export async function pushOnce(): Promise<void> {
  setSync({ syncing: true, lastError: null })
  try {
    const userId = useAuthStore.getState().user?.id
    if (userId === undefined) return
    // Bersihkan antrean 'failed' lama (mis. konflik sebelumnya) supaya tidak nyangkut.
    const userItems = await db.outbox.where('userId').equals(userId).toArray()
    const failedKeys = userItems
      .filter((item) => item.status === 'failed')
      .map((item) => item.clientRef)
    await db.outbox.bulkDelete(failedKeys)
    const items = userItems
      .filter((item) => item.status !== 'failed' && item.url !== '/sync/push')
      .sort((left, right) => left.createdAt - right.createdAt)
    for (const item of items) {
      const shouldStop = await flushOne(item)
      if (shouldStop) break
    }
    const failed = await db.outbox.where('status').equals('failed').count()
    setSync({ failedCount: failed })
  } finally {
    setSync({ syncing: false })
  }
}
