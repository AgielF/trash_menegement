import { create } from 'zustand'
import { z } from 'zod'
import { clearCsrfToken, http } from '@/shared/api/http'
import { getItem, removeItem, removeLegacyAuthToken, setItem } from '@/shared/lib/storage'
import type { SessionUser } from './schemas'
import { sessionUserSchema } from './schemas'

/** Sesi lokal hanya cache non-secret + flag; JWT hanya ada di HttpOnly cookie server. */
interface AuthState {
  user: SessionUser | null
  isAuthenticated: boolean
  isReady: boolean
  hydrate: () => void
  setSession: (user: SessionUser) => void
  logout: (options?: { force?: boolean }) => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isReady: false,
  hydrate: () => {
    removeLegacyAuthToken()
    const user = getItem('user', sessionUserSchema)
    const isAuthenticated = getItem('isAuthenticated', z.boolean()) ?? false
    set({ user, isAuthenticated, isReady: true })
  },
  setSession: (user) => {
    clearCsrfToken()
    setItem('user', user)
    setItem('isAuthenticated', true)
    set({ user, isAuthenticated: true })
  },
  logout: async () => {
    try {
      await http.request({ method: 'POST', url: '/auth/logout' })
    } catch {
      // Logout lokal tetap dibersihkan; server clearCookie dicoba sebelum state dihapus.
    } finally {
      clearCsrfToken()
      removeItem('user')
      removeItem('isAuthenticated')
      set({ user: null, isAuthenticated: false })
    }
  },
}))
