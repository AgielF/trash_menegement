import { expect, type Page } from '@playwright/test'
import { z } from 'zod'

export function requiredEnv(name: string): string {
  const value = process.env[name]
  if (value === undefined || value.trim() === '') throw new Error(`Env wajib: ${name}`)
  return value
}

export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/#/login')
  await page.getByPlaceholder('Enter your Email').fill(email)
  await page.getByPlaceholder('Enter Password').fill(password)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible({
    timeout: 20_000,
  })
}

export async function logout(page: Page): Promise<void> {
  await page.goto('/#')
  const logoutButton = page.getByRole('button', { name: 'Keluar', exact: true })
  await expect(logoutButton).toBeVisible()
  await logoutButton.click()
  await expect(logoutButton).not.toBeVisible()
}

export async function expectLoginRequired(page: Page, path: string): Promise<void> {
  await page.goto(`/#${path}`)
  await expect(page).toHaveURL(/#\/login/)
  await expect(page.getByPlaceholder('Enter your Email')).toBeVisible()
}

const apiURL = process.env.VITE_API_URL ?? 'http://localhost:3000'
const csrfResponseSchema = z.object({ csrfToken: z.string().min(1) })

async function apiMutation(
  page: Page,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  data?: Record<string, unknown>,
) {
  const csrfResponse = await page.request.get(`${apiURL}/auth/csrf`)
  if (!csrfResponse.ok()) throw new Error(`CSRF setup gagal: ${csrfResponse.status().toString()}`)
  const { csrfToken } = csrfResponseSchema.parse(await csrfResponse.json())
  return page.request.fetch(`${apiURL}${path}`, {
    method,
    headers: { 'X-CSRF-Token': csrfToken },
    ...(data === undefined ? {} : { data }),
  })
}

export async function readLocalStorage(page: Page, key: string): Promise<string | null> {
  return page.evaluate((storageKey) => {
    const storage = Reflect.get(globalThis, 'localStorage') as {
      getItem(name: string): string | null
    }
    return storage.getItem(storageKey)
  }, key)
}

export async function readDocumentCookie(page: Page): Promise<string> {
  return page.evaluate(() => {
    const documentRef = Reflect.get(globalThis, 'document') as { cookie: string }
    return documentRef.cookie
  })
}

/** Rumah test terjadwal hari ini + collector test; hanya database test. */
export async function createScheduledHouse(page: Page, ownerName: string): Promise<void> {
  const collectorEmail = requiredEnv('E2E_COLLECTOR_EMAIL')
  const collectorResponse = await page.request.get(`${apiURL}/admin/collectors`)
  if (!collectorResponse.ok())
    throw new Error(`Daftar petugas gagal: ${collectorResponse.status().toString()}`)
  const collectors = z
    .array(z.object({ id: z.string(), email: z.string(), fullName: z.string() }))
    .parse(await collectorResponse.json())
  const collector = collectors.find((item) => item.email === collectorEmail)
  if (collector === undefined) throw new Error('Petugas E2E seed tidak ditemukan.')

  // `getNextDateForWeekdayWib` + query startDay: nextDueDate hari ini WIB + pickupDay hari ini.
  const todayWib = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const dayOfWeek = new Date(Date.now() + 7 * 60 * 60 * 1000).getUTCDay()
  const createdResponse = await apiMutation(page, 'POST', '/houses', {
    ownerName,
    rt: '01',
    gang: 'Gang E2E',
    pickupDay: dayOfWeek,
    intervalDays: 7,
    nextDueDate: todayWib,
  })
  if (!createdResponse.ok()) {
    throw new Error(`Buat rumah test gagal: ${createdResponse.status().toString()}`)
  }
  const created = z.object({ id: z.string() }).parse(await createdResponse.json())

  const assignedResponse = await apiMutation(
    page,
    'PATCH',
    `/admin/houses/${created.id}/reassign`,
    {
      newCollectorId: collector.id,
    },
  )
  if (!assignedResponse.ok()) {
    throw new Error(`Assign petugas test gagal: ${assignedResponse.status().toString()}`)
  }
}

export async function createPickupPng(page: Page): Promise<Buffer> {
  return page.screenshot({ animations: 'disabled' })
}

export async function submitPickup(page: Page, ownerName: string, bags = 2): Promise<void> {
  await page.goto('/#')
  const startDay = page.getByRole('button', { name: 'Mulai Ambil Sampah', exact: true })
  await expect(startDay).toBeEnabled({ timeout: 20_000 })
  await startDay.click()
  await expect(page).toHaveURL(/#\/rumah/)

  const house = page.locator('article').filter({ hasText: ownerName })
  await expect(house).toBeVisible({ timeout: 20_000 })
  const photo = house.getByLabel('Pilih foto karung', { exact: true })
  await photo.setInputFiles({
    name: 'pickup-test.png',
    mimeType: 'image/png',
    buffer: await createPickupPng(page),
  })
  await expect(
    house.getByRole('img', { name: 'Pratinjau foto karung yang sudah diproses' }),
  ).toBeVisible()
  await house.getByLabel('Jumlah karung', { exact: true }).fill(String(bags))
  await house.getByRole('button', { name: 'Simpan Pengambilan', exact: true }).click()
  await expect(house).toContainText('Menunggu Validasi Admin', { timeout: 30_000 })
  await sync(page)
}

export async function sync(page: Page): Promise<void> {
  await page.goto('/#')
  const button = page.getByRole('button', { name: /Sinkronkan|Menyinkronkan/ })
  await expect(button).toBeEnabled({ timeout: 20_000 })
  const pullDone = page.waitForResponse(
    (response) => response.url().includes('/sync/pull') && response.request().method() === 'GET',
    { timeout: 45_000 },
  )
  await button.click()
  const pullResponse = await pullDone
  expect(pullResponse.status()).toBe(200)
  await expect(button).toHaveAccessibleName('Sinkronkan', { timeout: 45_000 })
  await expect(button).toBeEnabled({ timeout: 45_000 })
}

export async function findValidation(page: Page, ownerName: string) {
  await page.goto('/#/admin/validations')
  const search = page.getByLabel('Cari Nama Rumah/Petugas', { exact: true })
  await expect(search).toBeVisible()
  await search.fill(ownerName)
  await page.getByRole('button', { name: 'Terapkan', exact: true }).click()
  const card = page.locator('article').filter({ hasText: ownerName })
  await expect(card).toBeVisible({ timeout: 30_000 })
  return card
}
