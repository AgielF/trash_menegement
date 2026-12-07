import { ApiError, http } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import type { OutboxItem } from '@/shared/db/db'
import { showGlobalToast } from '@/shared/components/ui/toast-constants'
import { useAuthStore } from '@/features/auth/store'
import { setSync } from './sync-state'

/** Keluarkan satu item outbox; return true bila perlu berhenti (jaringan/gagal-tetap). */
export async function flushOne(item: OutboxItem): Promise<boolean> {
  try {
    await db.outbox.update(item.clientRef, { status: 'sending' })
    await http.request({ method: item.method, url: item.url, data: item.body })
    await db.outbox.delete(item.clientRef)
    return false // lanjut ke item berikutnya
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status !== null) {
      const status = error.status

      // Auth, CSRF, rate limit, dan server error bersifat sementara:
      // pertahankan data offline; hentikan proses; coba lagi pada sinkron berikutnya.
      if (status === 401 || status === 403 || status === 429 || status >= 500) {
        const message = `Sinkronisasi tertunda (Error ${status.toString()}): ${error.message}`
        setSync({ lastError: message })
        showGlobalToast(message, 'warning')
        return true
      }

      // Hanya data cacat / ID basi (400, 404) yang boleh dibuang.
      if (status === 400 || status === 404) {
        await db.outbox.delete(item.clientRef)
        setSync({ lastError: `Gagal Sinkronisasi: ${error.message}` })
        showGlobalToast(`Gagal sinkronisasi: ${error.message}`, 'error')
        return false
      }

      // Status HTTP lain jangan menghapus data; hentikan proses agar tidak diam-diam hilang.
      const message = `Sinkronisasi tertunda (Error ${status.toString()}): ${error.message}`
      setSync({ lastError: message })
      showGlobalToast(message, 'warning')
      return true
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
    const userItems = await db.outbox.where('userId').equals(userId).toArray()
    const items = userItems
      .filter((item) => item.url !== '/sync/push')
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
