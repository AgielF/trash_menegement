import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { StatsResponse } from '@/features/pickups/schemas'
import { UangPage } from './UangPage'
import { useUang } from './useUang'

vi.mock('./useUang', () => ({ useUang: vi.fn() }))

const paymentDetails: StatsResponse['paymentDetails'] = [
  {
    id: 'payment-1',
    amount: 12_500,
    method: 'qris',
    paidAt: '2026-12-05T02:00:00.000Z',
    house: { id: 'house-1', ownerName: 'Budi Santoso' },
    receiver: { id: 'user-1', fullName: 'Petugas Ciwidey' },
  },
]

const stats: StatsResponse = {
  range: 'today',
  totalCollected: 1,
  pending: 0,
  progress: 100,
  totalBags: 2,
  totalMoney: 12_500,
  paymentDetails,
}

const useUangMock = vi.mocked(useUang)

function baseState(
  overrides: Partial<ReturnType<typeof useUang>> = {},
): ReturnType<typeof useUang> {
  return {
    range: 'today',
    changeRange: vi.fn(),
    stats,
    paymentDetails,
    offline: false,
    localMoney: null,
    history: [],
    loading: false,
    ...overrides,
  }
}

describe('UangPage income details', () => {
  beforeEach(() => {
    useUangMock.mockReset()
  })

  it('renders server payment details with method, WIB time, and receiver', () => {
    useUangMock.mockReturnValue(baseState())

    render(
      <MemoryRouter>
        <UangPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Rincian Pemasukan' })).toBeInTheDocument()
    expect(screen.getByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('QRIS · Petugas Ciwidey')).toBeInTheDocument()
    expect(screen.getByText('Sabtu, 5 Des 2026 · 09:00 WIB')).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Rincian pemasukan' })).getByText('Rp. 12.500'),
    ).toBeInTheDocument()
  })

  it('uses the Dexie history when server stats are unavailable', () => {
    useUangMock.mockReturnValue(
      baseState({
        stats: null,
        paymentDetails: [],
        offline: true,
        localMoney: 7_000,
        history: [
          {
            id: 'local-payment-1',
            amount: 7_000,
            paidAt: '2026-12-05T02:00:00.000Z',
            note: 'Pembayaran lokal',
          },
        ],
      }),
    )

    render(
      <MemoryRouter>
        <UangPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Nama rumah tidak tersedia offline')).toBeInTheDocument()
    expect(screen.getByText('Catatan: Pembayaran lokal')).toBeInTheDocument()
    expect(screen.getByText('Metode dan penerima tidak tersedia offline')).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Rincian pemasukan lokal' })).getByText('Rp. 7.000'),
    ).toBeInTheDocument()
  })
})
