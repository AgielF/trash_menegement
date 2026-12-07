import { expect, test } from '@playwright/test'
import {
  createScheduledHouse,
  findValidation,
  login,
  logout,
  requiredEnv,
  submitPickup,
  sync,
} from './helpers'

const admin = {
  email: requiredEnv('E2E_ADMIN_EMAIL'),
  password: requiredEnv('E2E_ADMIN_PASSWORD'),
}
const collector = {
  email: requiredEnv('E2E_COLLECTOR_EMAIL'),
  password: requiredEnv('E2E_COLLECTOR_PASSWORD'),
}

const BAGS = 2
const FEE_PER_SACK = 5000

function formatRupiah(amount: number): string {
  return `Rp. ${amount.toLocaleString('id-ID')}`
}

test('Alur Terima: Petugas foto + tagihan menunggu; Admin Terima; Petugas Diterima + Kasbon', async ({
  page,
}) => {
  const ownerName = `E2E Terima ${Date.now().toString(36)}`

  await login(page, admin.email, admin.password)
  await createScheduledHouse(page, ownerName)
  await logout(page)

  await login(page, collector.email, collector.password)
  await submitPickup(page, ownerName, BAGS)

  await page.goto('/#/kasbon')
  await expect(page.locator('button').filter({ hasText: ownerName })).toHaveCount(0)
  await logout(page)

  await login(page, admin.email, admin.password)
  const validation = await findValidation(page, ownerName)
  await expect(validation.getByRole('img', { name: 'Foto pengambilan' })).toBeVisible()
  await expect(validation).toContainText(`${String(BAGS)} karung`)
  await expect(validation).not.toContainText('Tanpa foto')
  await validation.getByRole('button', { name: 'Terima', exact: true }).click()
  await expect(validation).toHaveCount(0, { timeout: 30_000 })
  await logout(page)

  await login(page, collector.email, collector.password)
  await sync(page)
  await page.goto('/#/rumah')
  const house = page.locator('article').filter({ hasText: ownerName })
  await expect(house).toBeVisible()
  await expect(house).toContainText('Sudah diambil · Belum bayar')
  await expect(house).not.toContainText('Menunggu Validasi Admin')

  await page.goto('/#/kasbon')
  const kasbon = page.locator('button').filter({ hasText: ownerName })
  await expect(kasbon).toBeVisible({ timeout: 30_000 })
  await expect(kasbon).toContainText(formatRupiah(BAGS * FEE_PER_SACK))
})

test('Alur Tolak: Admin menolak + alasan; status/alasan tercatat; tagihan tetap 0', async ({
  page,
}) => {
  const ownerName = `E2E Tolak ${Date.now().toString(36)}`
  const rejectReason = `Foto karung buram ${Date.now().toString(36)}`

  await login(page, admin.email, admin.password)
  await createScheduledHouse(page, ownerName)
  await logout(page)

  await login(page, collector.email, collector.password)
  await submitPickup(page, ownerName, BAGS)
  await logout(page)

  await login(page, admin.email, admin.password)
  const validation = await findValidation(page, ownerName)
  await expect(validation.getByRole('img', { name: 'Foto pengambilan' })).toBeVisible()
  await validation.getByRole('button', { name: 'Tolak', exact: true }).click()

  await page.getByLabel('Alasan pembatalan', { exact: true }).fill(rejectReason)
  await page.getByRole('button', { name: 'Konfirmasi void', exact: true }).click()
  await expect(validation).toHaveCount(0, { timeout: 30_000 })
  await logout(page)

  await login(page, collector.email, collector.password)
  await sync(page)
  await page.goto('/#/rumah')
  const house = page.locator('article').filter({ hasText: ownerName })
  await expect(house).toBeVisible()
  await expect(house).toContainText(`Ditolak: ${rejectReason}`)
  await expect(house).not.toContainText('Sudah diambil · Belum bayar')

  await page.goto('/#/kasbon')
  await expect(page.locator('button').filter({ hasText: ownerName })).toHaveCount(0)
})
