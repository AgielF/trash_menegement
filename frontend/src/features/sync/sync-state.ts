import { create } from 'zustand'

export interface SyncState {
  syncing: boolean
  lastError: string | null
  failedCount: number
  lastPulledAt: string | null
}

export const useSyncStore = create<SyncState>(() => ({
  syncing: false,
  lastError: null,
  failedCount: 0,
  lastPulledAt: null,
}))

export function setSync(partial: Partial<SyncState>): void {
  useSyncStore.setState(partial)
}
