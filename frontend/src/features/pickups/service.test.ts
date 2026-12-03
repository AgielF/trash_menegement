import { describe, expect, it } from 'vitest'
import type { PickupRow } from '@/shared/db/db'
import { isAdminAdjustedToday, mergeTodayPickupRows } from './service'
import type { TodayPickup } from './schemas'

const today = '2026-12-02'

function pickup(overrides: Partial<TodayPickup> = {}): TodayPickup {
  return {
    id: 'record-1',
    houseId: 'house-1',
    collectorId: 'collector-1',
    dueDate: `${today}T00:00:00.000Z`,
    pickupStatus: 'belum_diambil',
    pickedAt: null,
    bagsCount: null,
    feeAmount: 0,
    paymentStatus: 'belum_bayar',
    house: {
      id: 'house-1',
      ownerName: 'Warga Satu',
      rt: '01',
      gang: 'A',
      addressNote: null,
      routeOrder: 1,
    },
    skips: [],
    createdAt: `${today}T00:00:00.000Z`,
    updatedAt: `${today}T00:00:00.000Z`,
    ...overrides,
  }
}

function adjustedPickup(): TodayPickup {
  return pickup({
    skips: [
      {
        id: 'skip-admin-1',
        recordId: 'record-1',
        skipDate: today,
        reason: 'Ditunda admin: cuaca - Hujan deras',
        source: 'admin_adjustment',
        adjustmentId: 'adjustment-1',
        createdAt: `${today}T01:00:00.000Z`,
      },
    ],
  })
}

describe('schedule adjustment local data', () => {
  it('merges adjustment skips into an existing local pickup and identifies it as postponed', () => {
    const local = pickup({
      skips: [
        {
          id: 'old-user-skip',
          recordId: 'record-1',
          skipDate: '2026-12-01',
          reason: 'Rumah kosong',
          createdAt: '2026-12-01T04:00:00.000Z',
        },
      ],
    }) as PickupRow

    const [merged] = mergeTodayPickupRows([pickup()], [local], [adjustedPickup()], today)

    expect(merged?.skips.map((skip) => skip.id)).toEqual(['old-user-skip', 'skip-admin-1'])
    if (merged === undefined) throw new Error('Expected a merged pickup record')
    expect(isAdminAdjustedToday(merged, today)).toBe(true)
  })

  it('removes a stale local admin skip when the fresh adjustment response is empty', () => {
    const local = adjustedPickup() as PickupRow

    const [merged] = mergeTodayPickupRows([pickup()], [local], [], today)

    expect(merged?.skips).toEqual([])
    expect(merged === undefined ? false : isAdminAdjustedToday(merged, today)).toBe(false)
  })
})
