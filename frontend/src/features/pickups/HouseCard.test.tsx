import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HouseCard, type HouseCardProps } from './HouseCard'

const house: HouseCardProps['house'] = {
  id: 'rec-1',
  ownerName: 'Budi',
  rt: '01',
  gang: 'A',
  pickupStatus: 'belum_diambil',
  paymentStatus: 'belum_bayar',
  skippedToday: false,
}

function renderCard(overrides: Partial<HouseCardProps> = {}): {
  onSacksChange: ReturnType<typeof vi.fn>
  onSavePickup: ReturnType<typeof vi.fn>
} {
  const onSacksChange = vi.fn()
  const onSavePickup = vi.fn()
  render(
    <HouseCard
      house={house}
      sacksCount={0}
      onSacksChange={onSacksChange}
      onSavePickup={onSavePickup}
      onSkip={vi.fn()}
      {...overrides}
    />,
  )
  return { onSacksChange, onSavePickup }
}

test('stepper inline: tarif, total dinamis, +/- dan simpan', async () => {
  const user = userEvent.setup()
  const { onSacksChange, onSavePickup } = renderCard({ sacksCount: 3 })

  expect(screen.getByText('Tarif: Rp 5.000 / karung')).toBeInTheDocument()
  expect(screen.getByText('Total: Rp 15.000')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Tambah karung' }))
  expect(onSacksChange).toHaveBeenCalledWith('rec-1', 4)

  await user.click(screen.getByRole('button', { name: 'Kurangi karung' }))
  expect(onSacksChange).toHaveBeenCalledWith('rec-1', 2)

  await user.click(screen.getByRole('button', { name: 'Simpan Pengambilan' }))
  expect(onSavePickup).toHaveBeenCalledWith('rec-1', 3)
})

test('simpan nonaktif saat jumlah karung 0', () => {
  renderCard()
  expect(screen.getByRole('button', { name: 'Simpan Pengambilan' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Kurangi karung' })).toBeDisabled()
  expect(screen.getByText('Total: Rp 0')).toBeInTheDocument()
})

test('tidak ada modal; stepper hanya untuk Belum diambil', () => {
  renderCard({ house: { ...house, pickupStatus: 'sudah_diambil', paymentStatus: 'lunas' } })
  expect(screen.queryByRole('button', { name: 'Simpan Pengambilan' })).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('rumah yang di-skip menampilkan detail dan menyembunyikan form pengambilan', () => {
  renderCard({
    house: {
      ...house,
      skippedToday: true,
      pendingSync: true,
      skipInfo: {
        reason: 'Jalan sedang ditutup',
        createdAt: '2026-11-07T07:30:00.000Z',
      },
    },
  })

  expect(screen.getByText('Di-skip')).toBeInTheDocument()
  expect(screen.getByText('Sabtu, 7 Nov 2026 - 14:30 WIB')).toBeInTheDocument()
  expect(screen.getByText('Alasan: Jalan sedang ditutup')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Menunggu Sinkronisasi')
  expect(screen.queryByRole('button', { name: 'Simpan Pengambilan' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Tambah karung' })).not.toBeInTheDocument()
})
