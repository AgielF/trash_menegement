import { expect, test } from '@playwright/test'
import {
  expectLoginRequired,
  login,
  logout,
  readDocumentCookie,
  readLocalStorage,
  requiredEnv,
} from './helpers'

const admin = {
  email: requiredEnv('E2E_ADMIN_EMAIL'),
  password: requiredEnv('E2E_ADMIN_PASSWORD'),
}
const collector = {
  email: requiredEnv('E2E_COLLECTOR_EMAIL'),
  password: requiredEnv('E2E_COLLECTOR_PASSWORD'),
}

test('Admin: HttpOnly session aktif, reload tetap login, logout menghapus sesi', async ({
  page,
  context,
}) => {
  await login(page, admin.email, admin.password)
  await page.goto('/#/admin/validations')
  await expect(page.getByRole('heading', { name: 'Validasi Pengambilan' })).toBeVisible()

  const sessionCookie = (await context.cookies()).find((cookie) => cookie.name === 'access_token')
  expect(sessionCookie?.httpOnly).toBe(true)
  expect(await readDocumentCookie(page)).not.toContain('access_token')
  expect(await readLocalStorage(page, 'bersihku.auth.token')).toBeNull()
  expect(await readLocalStorage(page, 'bersihku.auth.isAuthenticated')).toBe('true')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Validasi Pengambilan' })).toBeVisible()

  await logout(page)
  await expectLoginRequired(page, '/admin/validations')
  expect(await readLocalStorage(page, 'bersihku.auth.isAuthenticated')).toBeNull()
})

test('Petugas: login + reload session + logout; petugas tidak bisa akses rute Admin', async ({
  page,
}) => {
  await login(page, collector.email, collector.password)
  await page.goto('/#/rumah')
  await expect(page).toHaveURL(/#\/rumah/)
  await page.reload()
  await expect(page).toHaveURL(/#\/rumah/)
  await expect(page.getByRole('searchbox', { name: 'Cari rumah', exact: true })).toBeVisible()

  await page.goto('/#') // Halaman Profil Petugas memiliki tombol Keluar.
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible()
  await page.goto('/#/admin/validations')
  await expect(page).toHaveURL(/#\/$|#\//)
  await expect(page).not.toHaveURL(/#\/admin\/validations/)

  await page.goto('/#')
  await logout(page)
  await expectLoginRequired(page, '/rumah')
})

test('kredensial salah menampilkan pesan error tanpa crash', async ({ page }) => {
  await page.goto('/#/login')
  await page.getByPlaceholder('Enter your Email').fill(collector.email)
  await page.getByPlaceholder('Enter Password').fill(`${collector.password}-salah`)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 15_000 })
  await expect(page).toHaveURL(/#\/login/)
})
