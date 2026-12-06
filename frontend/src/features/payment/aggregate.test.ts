import { expect, test } from 'vitest'
import type { PickupRow } from '@/shared/db/db'
import { mergeOutstanding, summarizeKasbon } from './aggregate'
import type { OutstandingRow } from './schemas'

function pickup(validationStatus: string | null): PickupRow {
  return {
    id: `record-${validationStatus ?? 'null'}`,
    houseId: 'house-1',
    collectorId: 'collector-1',
    dueDate: '2026-12-06T00:00:00.000Z',
    pickupStatus: 'sudah_diambil',
    pickedAt: '2026-12-06T01:00:00.000Z',
    bagsCount: 2,
    feeAmount: 10_000,
    paymentStatus: 'belum_bayar',
    validationStatus,
    house: {
      id: 'house-1',
      ownerName: 'Warga Satu',
      rt: '01',
      gang: 'A',
      addressNote: null,
    },
    skips: [],
    updatedAt: '2026-12-06T01:00:00.000Z',
  }
}

function outstanding(
  id: string,
  validationStatus: OutstandingRow['validationStatus'],
): OutstandingRow {
  return {
    id,
    houseId: 'house-1',
    collectorId: 'collector-1',
    dueDate: '2026-12-06T00:00:00.000Z',
    pickedAt: '2026-12-06T01:00:00.000Z',
    bagsCount: 2,
    feeAmount: 10_000,
    paid: 0,
    sisa: 10_000,
    paymentStatus: 'belum_bayar',
    validationStatus,
  }
}

test('Kasbon summary only includes accepted or legacy pickup records', () => {
  const result = summarizeKasbon(
    [
      pickup('diterima'),
      pickup('legacy'),
      pickup('menunggu_foto'),
      pickup('menunggu_validasi'),
      pickup('ditolak'),
      pickup(null),
    ],
    [],
  )

  expect(result).toHaveLength(1)
  expect(result[0]).toMatchObject({ sisaEstimate: 20_000, recordCount: 2 })
})

test('remote and local outstanding merge drops pending or rejected validation statuses', () => {
  const result = mergeOutstanding(
    [outstanding('remote-ok', 'diterima'), outstanding('remote-pending', 'menunggu_validasi')],
    [outstanding('local-ok', 'legacy'), outstanding('local-rejected', 'ditolak')],
  )

  expect(result.map((row) => row.id)).toEqual(['remote-ok', 'local-ok'])
})
