import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ApiError } from '@/shared/api/http'
import { db } from '@/shared/db/db'
import { fetchOutstanding, type AddPaymentBody } from './api'
import { getKasbonHouse, getPaymentHistory, savePayment } from './service'
import type { PaymentHistoryItem } from './service'
import type { AddPaymentResponse, OutstandingRow } from './schemas'
import { mergeOutstanding } from './aggregate'
import { PICKUP_FEE_PER_SACK } from '@/features/pickups/service'

export interface KasbonHouseInfo {
  ownerName: string
  rt: string
  gang: string
}

export function useKasbon(houseId: string): {
  rows: readonly OutstandingRow[]
  loading: boolean
  offline: boolean
  error: string | null
  house: KasbonHouseInfo | null
  history: readonly PaymentHistoryItem[]
  historyLoading: boolean
  refresh: () => Promise<void>
  recordPayment: (body: AddPaymentBody, note: string | undefined) => Promise<AddPaymentResponse>
} {
  const [rows, setRows] = useState<readonly OutstandingRow[]>([])
  const [loadedHouseId, setLoadedHouseId] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [house, setHouse] = useState<KasbonHouseInfo | null>(null)
  const [history, setHistory] = useState<readonly PaymentHistoryItem[]>([])
  const [historyHouseId, setHistoryHouseId] = useState<string | null>(null)

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const remote = await fetchOutstanding(houseId)
      setRows(remote)
      setOffline(false)
      setError(null)
    } catch (caught: unknown) {
      if (!(caught instanceof ApiError)) {
        setError('Terjadi galat tak terduga.')
      } else if (caught.status === null) {
        setOffline(true)
      } else {
        setError(caught.message)
      }
    }
    setLoadedHouseId(houseId)
  }, [houseId])

  useEffect(() => {
    const cancelled = { value: false }
    void getKasbonHouse(houseId)
      .then((result) => {
        if (!cancelled.value) setHouse(result)
      })
      .catch(() => {
        if (!cancelled.value) setHouse(null)
      })
    void getPaymentHistory(houseId)
      .then((result) => {
        if (!cancelled.value) {
          setHistory(result)
          setHistoryHouseId(houseId)
        }
      })
      .catch(() => {
        if (!cancelled.value) {
          setHistory([])
          setHistoryHouseId(houseId)
        }
      })
    void (async () => {
      try {
        const remote = await fetchOutstanding(houseId)
        if (!cancelled.value) {
          setRows(remote)
          setOffline(false)
          setError(null)
        }
      } catch (caught: unknown) {
        if (!cancelled.value) {
          if (!(caught instanceof ApiError)) {
            setError('Terjadi galat tak terduga.')
          } else if (caught.status === null) {
            setOffline(true)
          } else {
            setError(caught.message)
          }
        }
      } finally {
        if (!cancelled.value) setLoadedHouseId(houseId)
      }
    })()
    return () => {
      cancelled.value = true
    }
  }, [houseId])

  // Data lokal (Dexie) reaktif: pickup yang belum tersinkron ikut terhitung.
  const localRows = useLiveQuery(
    async (): Promise<OutstandingRow[]> => {
      const [records, payments] = await Promise.all([
        db.pickups.where('houseId').equals(houseId).toArray(),
        db.payments.toArray(),
      ])
      const paidByRecord = new Map<string, number>()
      for (const payment of payments) {
        if (payment.voidedAt === null) {
          paidByRecord.set(
            payment.recordId,
            (paidByRecord.get(payment.recordId) ?? 0) + payment.amount,
          )
        }
      }
      const out: OutstandingRow[] = []
      for (const record of records) {
        if (record.validationStatus !== 'diterima' && record.validationStatus !== 'legacy') continue
        if (record.pickupStatus !== 'sudah_diambil') continue
        // Hanya tampilkan kasbon jika jumlah karung > 0.
        if ((record.bagsCount ?? 0) <= 0) continue
        // Total tagihan = jumlah karung × tarif per karung (PICKUP_FEE_PER_SACK).
        const feeAmount = (record.bagsCount ?? 0) * PICKUP_FEE_PER_SACK
        const paid = paidByRecord.get(record.id) ?? 0
        const sisa = Math.max(0, feeAmount - paid)
        if (sisa < 1) continue
        out.push({
          id: record.id,
          houseId: record.houseId,
          collectorId: record.collectorId ?? '',
          dueDate: record.dueDate,
          pickedAt: record.pickedAt,
          bagsCount: record.bagsCount,
          feeAmount,
          paid,
          sisa,
          paymentStatus: paid >= feeAmount ? 'lunas' : paid > 0 ? 'sebagian' : 'belum_bayar',
          validationStatus: record.validationStatus,
          fromLocal: true,
        })
      }
      return out
    },
    [houseId],
    [],
  )

  // Gabungkan backend + lokal; lokal menang bila id sama.
  const mergedRows = mergeOutstanding(rows, localRows)

  return {
    rows: mergedRows,
    loading: loadedHouseId !== houseId,
    offline,
    error,
    house,
    history,
    historyLoading: historyHouseId !== houseId,
    refresh,
    recordPayment: savePayment,
  }
}
