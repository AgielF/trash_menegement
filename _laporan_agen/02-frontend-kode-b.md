# 02 — Frontend Kode (verbatim) — bagian b

   161	export function fetchCashHandovers(): Promise<CashHandover[]> {
   162	  return request({ method: 'GET', url: '/cash-handovers' }, cashHandoverSchema.array())
   163	}
   164	
   165	export function createCashHandover(data: {
   166	  collectorId: string
   167	  amount: number
   168	  handedOverAt: string
   169	  note?: string
   170	}): Promise<CashHandover> {
   171	  return request({ method: 'POST', url: '/cash-handovers', data }, cashHandoverSchema)
   172	}
   173	
   174	export function voidCashHandover(id: string, reason: string): Promise<CashHandover> {
   175	  return request(
   176	    { method: 'PATCH', url: `/cash-handovers/${id}/void`, data: { reason } },
   177	    cashHandoverSchema,
   178	  )
   179	}
   180	
   181	export function fetchCollectorBalances(): Promise<CollectorBalance[]> {
   182	  return request(
   183	    { method: 'GET', url: '/reports/collector-balances' },
   184	    collectorBalanceSchema.array(),
   185	  )
   186	}
   187	
   188	export function fetchCashReport(startDate: string, endDate: string): Promise<CashReport> {
   189	  return request(
   190	    { method: 'GET', url: '/reports/cash', params: { startDate, endDate } },
   191	    cashReportSchema,
   192	  )
   193	}
```

-----

## frontend/src/config/routes.ts
path=frontend/src/config/routes.ts | baris=252 | fungsi=routes | commit_terakhir=945e807 feat(seed): verifikasi sukses UI multi-collector dan penambahan rumah tanpa petugas

```typescript
     1	import { createElement, type ReactElement } from 'react'
     2	import clipboardIcon from '@/assets/images/cicon-clibboard.png'
     3	import houseIcon from '@/assets/images/icon-rumah-footerbar.png'
     4	import moneyIcon from '@/assets/images/icon-money-footerbar.png'
     5	import peopleIcon from '@/assets/images/icon-profile-footerbar.png'
     6	import {
     7	  Building2,
     8	  CalendarClock,
     9	  CircleDollarSign,
    10	  LayoutDashboard,
    11	  MapPin,
    12	  Settings,
    13	  type LucideIcon,
    14	} from 'lucide-react'
    15	import { useAuthStore } from '@/features/auth/store'
    16	import { AdminDashboardPage } from '@/features/admin/AdminDashboardPage'
    17	import { AdminHousesPage } from '@/features/admin/AdminHousesPage'
    18	import { AdminPendingPage } from '@/features/admin/AdminPendingPage'
    19	import { AdminSettingsPage } from '@/features/admin/AdminSettingsPage'
    20	import { AdminFinancePage } from '@/features/admin/AdminFinancePage'
    21	import { ImportPage } from '@/features/admin/ImportPage'
    22	import { AdminAreasPage } from '@/features/admin/AdminAreasPage'
    23	import { AdminAreaRoutePage } from '@/features/admin/AdminAreaRoutePage'
    24	import { AdminSchedulesPage } from '@/features/admin/AdminSchedulesPage'
    25	import { LoginPage } from '@/features/auth/LoginPage'
    26	import { RegisterPage } from '@/features/auth/RegisterPage'
    27	import { KasbonDetailPage } from '@/features/payment/KasbonDetailPage'
    28	import { KasbonPage } from '@/features/payment/KasbonPage'
    29	import { UangPage } from '@/features/payment/UangPage'
    30	import { BerandaPage } from '@/features/pickups/BerandaPage'
    31	import { HouseListPage } from '@/features/pickups/HouseListPage'
    32	import { CreateHousePage } from '@/features/houses/CreateHousePage'
    33	import { Navigate, useParams } from 'react-router-dom'
    34	
    35	export type AppRole = 'admin' | 'collector'
    36	
    37	export const APP_PATHS = {
    38	  home: '/',
    39	  login: '/login',
    40	  register: '/register',
    41	  profile: '/profile',
    42	  houses: '/rumah',
    43	  createHouse: '/houses/create',
    44	  editHouse: (houseId: string): string => `/houses/edit/${houseId}`,
    45	  editHousePattern: '/houses/edit/:houseId',
    46	  kasbon: '/kasbon',
    47	  kasbonDetail: (houseId: string): string => `/kasbon/${houseId}`,
    48	  kasbonDetailPattern: '/kasbon/:houseId',
    49	  uang: '/uang',
    50	  admin: '/admin',
    51	  adminHouses: '/admin/houses',
    52	  adminPending: '/admin/pending',
    53	  adminSettings: '/admin/settings',
    54	  adminFinance: '/admin/finance',
    55	  adminImport: '/admin/import',
    56	  adminAreas: '/admin/areas',
    57	  adminAreaRoute: (areaId: string): string => `/admin/areas/${areaId}/route`,
    58	  adminAreaRoutePattern: '/admin/areas/:areaId/route',
    59	  adminSchedules: '/admin/schedules',
    60	} as const
    61	
    62	export interface AppRoute {
    63	  path: string
    64	  element: ReactElement
    65	  requiredRole?: AppRole
    66	  parentPath?: string | Partial<Record<AppRole, string>>
    67	  showInNav: boolean
    68	  public?: boolean
    69	  navLabel?: string
    70	  navIcon?: LucideIcon | string
    71	  navRoles?: readonly AppRole[]
    72	  navOrder?: number
    73	}
    74	
    75	function HomeRoute(): ReactElement {
    76	  const user = useAuthStore((state) => state.user)
    77	  return createElement(user?.roles.includes('admin') === true ? AdminDashboardPage : BerandaPage)
    78	}
    79	
    80	function KasbonDetailRoute(): ReactElement {
    81	  const { houseId } = useParams()
    82	  return createElement(KasbonDetailPage, { houseId: houseId ?? '', ownerName: null })
    83	}
    84	
    85	function EditHouseRoute(): ReactElement {
    86	  const { houseId } = useParams()
    87	  return createElement(CreateHousePage, { houseId: houseId ?? '' })
    88	}
    89	
    90	/** Single source for route rendering, role protection, back hierarchy and nav. */
    91	export const APP_ROUTES: readonly AppRoute[] = [
    92	  { path: APP_PATHS.login, element: createElement(LoginPage), showInNav: false, public: true },
    93	  {
    94	    path: APP_PATHS.register,
    95	    element: createElement(RegisterPage),
    96	    showInNav: false,
    97	    public: true,
    98	  },
    99	  {
   100	    path: APP_PATHS.home,
   101	    element: createElement(HomeRoute),
   102	    showInNav: false,
   103	  },
   104	  {
   105	    path: APP_PATHS.houses,
   106	    element: createElement(HouseListPage),
   107	    parentPath: APP_PATHS.home,
   108	    showInNav: true,
   109	    navLabel: 'Rumah',
   110	    navIcon: houseIcon,
   111	    navRoles: ['collector'],
   112	    navOrder: 3,
   113	  },
   114	  {
   115	    path: APP_PATHS.createHouse,
   116	    element: createElement(CreateHousePage),
   117	    parentPath: { admin: APP_PATHS.adminHouses, collector: APP_PATHS.houses },
   118	    showInNav: false,
   119	  },
   120	  {
   121	    path: APP_PATHS.editHousePattern,
   122	    element: createElement(EditHouseRoute),
   123	    requiredRole: 'admin',
   124	    parentPath: APP_PATHS.adminHouses,
   125	    showInNav: false,
   126	  },
   127	  {
   128	    path: APP_PATHS.profile,
   129	    element: createElement(BerandaPage),
   130	    showInNav: true,
   131	    navLabel: 'Profil',
   132	    navIcon: peopleIcon,
   133	    navRoles: ['collector'],
   134	    navOrder: 2,
   135	  },
   136	  {
   137	    path: APP_PATHS.kasbon,
   138	    element: createElement(KasbonPage),
   139	    showInNav: true,
   140	    navLabel: 'Kasbon',
   141	    navIcon: clipboardIcon,
   142	    navRoles: ['collector'],
   143	    navOrder: 1,
   144	  },
   145	  {
   146	    path: APP_PATHS.kasbonDetailPattern,
   147	    element: createElement(KasbonDetailRoute),
   148	    parentPath: APP_PATHS.houses,
   149	    showInNav: false,
   150	  },
   151	  {
   152	    path: APP_PATHS.uang,
   153	    element: createElement(UangPage),
   154	    parentPath: APP_PATHS.home,
   155	    showInNav: true,
   156	    navLabel: 'Uang',
   157	    navIcon: moneyIcon,
   158	    navRoles: ['collector'],
   159	    navOrder: 4,
   160	  },
   161	  {
   162	    path: APP_PATHS.admin,
   163	    element: createElement(AdminDashboardPage),
   164	    requiredRole: 'admin',
   165	    showInNav: true,
   166	    navLabel: 'Dashboard',
   167	    navIcon: LayoutDashboard,
   168	    navRoles: ['admin'],
   169	    navOrder: 1,
   170	  },
   171	  {
   172	    path: APP_PATHS.adminHouses,
   173	    element: createElement(AdminHousesPage),
   174	    requiredRole: 'admin',
   175	    parentPath: APP_PATHS.admin,
   176	    showInNav: true,
   177	    navLabel: 'Rumah',
   178	    navIcon: Building2,
   179	    navRoles: ['admin'],
   180	    navOrder: 2,
   181	  },
   182	  {
   183	    path: APP_PATHS.adminPending,
   184	    element: createElement(AdminPendingPage),
   185	    requiredRole: 'admin',
   186	    parentPath: APP_PATHS.adminSettings,
   187	    showInNav: false,
   188	  },
   189	  {
   190	    path: APP_PATHS.adminSettings,
   191	    element: createElement(AdminSettingsPage),
   192	    requiredRole: 'admin',
   193	    parentPath: APP_PATHS.admin,
   194	    showInNav: true,
   195	    navLabel: 'Setting',
   196	    navIcon: Settings,
   197	    navRoles: ['admin'],
   198	    navOrder: 3,
   199	  },
   200	  {
   201	    path: APP_PATHS.adminFinance,
   202	    element: createElement(AdminFinancePage),
   203	    requiredRole: 'admin',
   204	    parentPath: APP_PATHS.admin,
   205	    showInNav: true,
   206	    navLabel: 'Keuangan',
   207	    navIcon: CircleDollarSign,
   208	    navRoles: ['admin'],
   209	    navOrder: 4,
   210	  },
   211	  {
   212	    path: APP_PATHS.adminImport,
   213	    element: createElement(ImportPage),
   214	    requiredRole: 'admin',
   215	    parentPath: APP_PATHS.adminSettings,
   216	    showInNav: false,
   217	  },
   218	  {
   219	    path: APP_PATHS.adminAreas,
   220	    element: createElement(AdminAreasPage),
   221	    requiredRole: 'admin',
   222	    parentPath: APP_PATHS.admin,
   223	    showInNav: true,
   224	    navLabel: 'Wilayah & Rute',
   225	    navIcon: MapPin,
   226	    navRoles: ['admin'],
   227	    navOrder: 5,
   228	  },
   229	  {
   230	    path: APP_PATHS.adminAreaRoutePattern,
   231	    element: createElement(AdminAreaRoutePage),
   232	    requiredRole: 'admin',
   233	    parentPath: APP_PATHS.adminAreas,
   234	    showInNav: false,
   235	  },
   236	  {
   237	    path: APP_PATHS.adminSchedules,
   238	    element: createElement(AdminSchedulesPage),
   239	    requiredRole: 'admin',
   240	    parentPath: APP_PATHS.admin,
   241	    showInNav: true,
   242	    navLabel: 'Penundaan Jadwal',
   243	    navIcon: CalendarClock,
   244	    navRoles: ['admin'],
   245	    navOrder: 6,
   246	  },
   247	  {
   248	    path: '*',
   249	    element: createElement(Navigate, { to: APP_PATHS.home, replace: true }),
   250	    showInNav: false,
   251	  },
   252	]
```

-----

## frontend/src/shared/components/ui/Button.tsx
path=frontend/src/shared/components/ui/Button.tsx | baris=44 | fungsi=ui | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	interface ButtonProps {
     2	  label: string
     3	  onClick?: () => void
     4	  type?: 'button' | 'submit'
     5	  variant?: 'primary' | 'pill-green' | 'destructive'
     6	  disabled?: boolean
     7	  loading?: boolean
     8	  className?: string
     9	}
    10	
    11	/**
    12	 * Tombol aksi. `variant="primary"`: pita teal penuh (login/register, referensi).
    13	 * `variant="pill-green"`: pil hijau kecil (contoh "MULAI AMBIL SAMPAH", referensi Beranda).
    14	 * `variant="destructive"`: pil merah aksi destruktif (contoh Tolak user / Hapus rumah).
    15	 */
    16	export function Button({
    17	  label,
    18	  onClick,
    19	  type = 'button',
    20	  variant = 'primary',
    21	  disabled = false,
    22	  loading = false,
    23	  className = '',
    24	}: ButtonProps): React.ReactElement {
    25	  const isPill = variant === 'pill-green'
    26	  const isDestructive = variant === 'destructive'
    27	
    28	  const variantClass = isDestructive
    29	    ? 'rounded-full bg-red-500 px-6 py-2.5 text-center text-xs font-bold tracking-widest text-white uppercase shadow-sm transition hover:bg-red-600 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60'
    30	    : isPill
    31	      ? 'rounded-full bg-card-green px-6 py-2.5 text-center text-xs font-bold tracking-widest text-white uppercase shadow-sm transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-brand/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60'
    32	      : 'w-full rounded-lg bg-action py-3.5 text-center text-lg font-semibold text-neutral-900 shadow-sm transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-action/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60'
    33	
    34	  return (
    35	    <button
    36	      type={type}
    37	      onClick={onClick}
    38	      disabled={disabled || loading}
    39	      className={`${variantClass} ${className}`}
    40	    >
    41	      {loading ? 'Memproses…' : label}
    42	    </button>
    43	  )
    44	}
```

-----

## frontend/src/shared/components/ui/CurvedHeader.tsx
path=frontend/src/shared/components/ui/CurvedHeader.tsx | baris=21 | fungsi=ui | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	import type { ReactNode } from 'react'
     2	import type { AppRole } from '@/config/routes'
     3	import { BackButton } from './BackButton'
     4	
     5	/** Header hijau melengkung bawah — komponen UI shared (arak konsisten referensi Figma). */
     6	export function CurvedHeader({
     7	  children,
     8	  backRole,
     9	}: {
    10	  children: ReactNode
    11	  backRole?: AppRole
    12	}): React.ReactElement {
    13	  return (
    14	    <header className="relative z-0 rounded-b-[2.5rem] bg-brand px-5 pt-4 pb-10 text-white">
    15	      <div className="mb-2 empty:hidden">
    16	        <BackButton role={backRole} />
    17	      </div>
    18	      {children}
    19	    </header>
    20	  )
    21	}
```

-----

## frontend/src/shared/components/ui/TextField.tsx
path=frontend/src/shared/components/ui/TextField.tsx | baris=65 | fungsi=ui | commit_terakhir=3cbfd06 feat: initial frontend PWA (auth, beranda, daftar rumah, sync offline, kasbon/uang, admin)

```typescript
     1	interface TextFieldProps {
     2	  label: string
     3	  value: string
     4	  onChange: (value: string) => void
     5	  type?: 'text' | 'email' | 'password' | 'search'
     6	  placeholder?: string
     7	  name: string
     8	  required?: boolean
     9	  disabled?: boolean
    10	  /** Pertanyaan aksesibilitas: label terlihat di layar bisa memenuhi referensi. */
    11	  showLabel?: boolean
    12	  error?: string | null
    13	  autoComplete?: string
    14	  inputMode?: 'text' | 'numeric' | 'email'
    15	}
    16	
    17	/** Input pil putih penuh sesuai referensi login/registrasi. */
    18	export function TextField({
    19	  label,
    20	  value,
    21	  onChange,
    22	  type = 'text',
    23	  placeholder,
    24	  name,
    25	  required = false,
    26	  disabled = false,
    27	  showLabel = false,
    28	  error = null,
    29	  autoComplete,
    30	  inputMode,
    31	}: TextFieldProps): React.ReactElement {
    32	  return (
    33	    <div className="w-full">
    34	      {showLabel ? (
    35	        <label htmlFor={name} className="mb-1 block px-5 text-xs font-medium text-neutral-700">
    36	          {label}
    37	        </label>
    38	      ) : null}
    39	      <input
    40	        id={name}
    41	        name={name}
    42	        type={type}
    43	        value={value}
    44	        disabled={disabled}
    45	        placeholder={placeholder ?? label}
    46	        autoComplete={autoComplete}
    47	        inputMode={inputMode}
    48	        required={required}
    49	        onChange={(e) => {
    50	          onChange(e.target.value)
    51	        }}
    52	        aria-invalid={error !== null}
    53	        aria-describedby={error !== null ? `${name}-error` : undefined}
    54	        className={`h-10 w-full rounded-full border border-neutral-200 bg-white px-5 text-sm text-neutral-800 shadow-sm outline-none placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-action disabled:opacity-60 ${
    55	          error !== null ? 'border-status-kasbon' : ''
    56	        }`}
    57	      />
    58	      {error !== null ? (
    59	        <p id={`${name}-error`} role="alert" className="mt-1 px-5 text-xs text-status-kasbon">
    60	          {error}
    61	        </p>
    62	      ) : null}
    63	    </div>
    64	  )
    65	}
```

-----

## frontend/src/shared/components/ui/FormField.tsx
path=frontend/src/shared/components/ui/FormField.tsx | baris=77 | fungsi=ui | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	import type { ReactElement } from 'react'
     2	
     3	export interface FormFieldProps {
     4	  label: string
     5	  name: string
     6	  value: string | number
     7	  onChange: (value: string) => void
     8	  type?: string
     9	  placeholder?: string
    10	  required?: boolean
    11	  disabled?: boolean
    12	  error?: string | null
    13	  min?: string | number
    14	  max?: string | number
    15	  step?: string | number
    16	  autoComplete?: string
    17	  inputMode?: 'text' | 'numeric' | 'decimal' | 'email' | 'search' | 'tel' | 'url'
    18	  className?: string
    19	  inputClassName?: string
    20	}
    21	
    22	/**
    23	 * Standard FormField component combining Label, Input, and Error message.
    24	 */
    25	export function FormField({
    26	  label,
    27	  name,
    28	  value,
    29	  onChange,
    30	  type = 'text',
    31	  placeholder,
    32	  required = false,
    33	  disabled = false,
    34	  error = null,
    35	  min,
    36	  max,
    37	  step,
    38	  autoComplete,
    39	  inputMode,
    40	  className = '',
    41	  inputClassName = '',
    42	}: FormFieldProps): ReactElement {
    43	  return (
    44	    <div className={`flex flex-col gap-1.5 ${className}`}>
    45	      <label htmlFor={name} className="px-4 text-xs font-semibold text-neutral-700">
    46	        {label}
    47	      </label>
    48	      <input
    49	        id={name}
    50	        name={name}
    51	        type={type}
    52	        value={value}
    53	        disabled={disabled}
    54	        required={required}
    55	        placeholder={placeholder}
    56	        min={min}
    57	        max={max}
    58	        step={step}
    59	        autoComplete={autoComplete}
    60	        inputMode={inputMode}
    61	        onChange={(event) => {
    62	          onChange(event.target.value)
    63	        }}
    64	        aria-invalid={error !== null}
    65	        aria-describedby={error !== null ? `${name}-error` : undefined}
    66	        className={`h-11 w-full rounded-full border bg-white px-5 text-sm text-neutral-800 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-action disabled:cursor-not-allowed disabled:opacity-60 ${
    67	          error !== null ? 'border-status-kasbon' : 'border-neutral-200'
    68	        } ${inputClassName}`}
    69	      />
    70	      {error !== null ? (
    71	        <p id={`${name}-error`} role="alert" className="px-4 text-xs text-status-kasbon">
    72	          {error}
    73	        </p>
    74	      ) : null}
    75	    </div>
    76	  )
    77	}
```

-----

## frontend/src/shared/components/ui/SelectField.tsx
path=frontend/src/shared/components/ui/SelectField.tsx | baris=60 | fungsi=ui | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	import type { ReactElement, ReactNode } from 'react'
     2	
     3	export interface SelectFieldProps {
     4	  label: string
     5	  name: string
     6	  value: string
     7	  onChange: (value: string) => void
     8	  children: ReactNode
     9	  required?: boolean
    10	  disabled?: boolean
    11	  error?: string | null
    12	  className?: string
    13	  selectClassName?: string
    14	}
    15	
    16	/**
    17	 * Standard SelectField component combining Label, Select dropdown, and Error message.
    18	 */
    19	export function SelectField({
    20	  label,
    21	  name,
    22	  value,
    23	  onChange,
    24	  children,
    25	  required = false,
    26	  disabled = false,
    27	  error = null,
    28	  className = '',
    29	  selectClassName = '',
    30	}: SelectFieldProps): ReactElement {
    31	  return (
    32	    <div className={`flex flex-col gap-1.5 ${className}`}>
    33	      <label htmlFor={name} className="px-4 text-xs font-semibold text-neutral-700">
    34	        {label}
    35	      </label>
    36	      <select
    37	        id={name}
    38	        name={name}
    39	        value={value}
    40	        required={required}
    41	        disabled={disabled}
    42	        onChange={(event) => {
    43	          onChange(event.target.value)
    44	        }}
    45	        aria-invalid={error !== null}
    46	        aria-describedby={error !== null ? `${name}-error` : undefined}
    47	        className={`h-11 w-full rounded-full border bg-white px-5 text-sm text-neutral-800 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-action disabled:cursor-not-allowed disabled:opacity-60 ${
    48	          error !== null ? 'border-status-kasbon' : 'border-neutral-200'
    49	        } ${selectClassName}`}
    50	      >
    51	        {children}
    52	      </select>
    53	      {error !== null ? (
    54	        <p id={`${name}-error`} role="alert" className="px-4 text-xs text-status-kasbon">
    55	          {error}
    56	        </p>
    57	      ) : null}
    58	    </div>
    59	  )
    60	}
```

-----

## frontend/src/shared/components/ui/toast-constants.ts
path=frontend/src/shared/components/ui/toast-constants.ts | baris=73 | fungsi=ui | commit_terakhir=ee6a6ba refactor(ui): ekspor showGlobalToast agar bisa dipakai di luar komponen

```typescript
     1	import { useContext, createContext, type Dispatch, type SetStateAction } from 'react'
     2	
     3	export interface ToastMessage {
     4	  id: number
     5	  message: string
     6	  type: 'success' | 'error' | 'info' | 'warning'
     7	}
     8	
     9	export interface ToastContextType {
    10	  showToast: (message: string, type?: ToastMessage['type']) => void
    11	}
    12	
    13	export const ToastContext = createContext<ToastContextType | null>(null)
    14	
    15	export const TYPE_CLASSES: Record<ToastMessage['type'], string> = {
    16	  success: 'bg-status-lunas text-white',
    17	  error: 'bg-status-kasbon text-white',
    18	  info: 'bg-brand text-white',
    19	  warning: 'bg-status-sebagian text-white',
    20	}
    21	
    22	export const TYPE_ICONS: Record<ToastMessage['type'], string> = {
    23	  success: '✅',
    24	  error: '❌',
    25	  info: 'ℹ️',
    26	  warning: '⚠️',
    27	}
    28	
    29	let toastId = 0
    30	let globalSetToasts: Dispatch<SetStateAction<ToastMessage[]>> | null = null
    31	
    32	export function registerGlobalToastSetter(
    33	  setter: Dispatch<SetStateAction<ToastMessage[]>> | null,
    34	): void {
    35	  globalSetToasts = setter
    36	}
    37	
    38	export function createToastMessage(
    39	  message: string,
    40	  type: ToastMessage['type'] = 'info',
    41	): ToastMessage {
    42	  return { id: ++toastId, message, type }
    43	}
    44	
    45	export function showGlobalToast(message: string, type: ToastMessage['type'] = 'info'): void {
    46	  const setter = globalSetToasts
    47	  if (setter === null) return
    48	
    49	  const toastMessage = createToastMessage(message, type)
    50	  setter((prev: ToastMessage[]) => [...prev, toastMessage])
    51	  setTimeout(() => {
    52	    const currentSetter = globalSetToasts
    53	    if (currentSetter !== null) {
    54	      currentSetter((prev: ToastMessage[]) =>
    55	        prev.filter((toastItem) => toastItem.id !== toastMessage.id),
    56	      )
    57	    }
    58	  }, 4000)
    59	}
    60	
    61	export function useToast(): ToastContextType {
    62	  const ctx = useContext(ToastContext)
    63	  if (ctx !== null) return ctx
    64	  // Fallback: use global setter if context not available
    65	  return {
    66	    showToast: showGlobalToast,
    67	  }
    68	}
    69	
    70	/** Programmatic toast (beyond hooks). */
    71	export function toast(message: string, type: ToastMessage['type'] = 'info'): void {
    72	  showGlobalToast(message, type)
    73	}
```

-----

## frontend/src/shared/components/ui/Dialog.tsx
path=frontend/src/shared/components/ui/Dialog.tsx | baris=54 | fungsi=ui | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	import type { ReactElement, ReactNode } from 'react'
     2	
     3	export interface DialogProps {
     4	  title: string
     5	  subtitle?: string
     6	  error?: string | null
     7	  onClose: () => void
     8	  children: ReactNode
     9	  className?: string
    10	}
    11	
    12	/**
    13	 * Komponen modal standar (dengan overlay background gelap dan animasi).
    14	 * Mengikuti pedoman aksesibilitas WAI-ARIA modal dialog.
    15	 */
    16	export function Dialog({
    17	  title,
    18	  subtitle,
    19	  error = null,
    20	  onClose,
    21	  children,
    22	  className = '',
    23	}: DialogProps): ReactElement {
    24	  return (
    25	    <div
    26	      role="dialog"
    27	      aria-modal="true"
    28	      aria-label={title}
    29	      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 animate-dialog-fade sm:items-center"
    30	    >
    31	      {/* Latar klik-tutup: button penuh agar patuh a11y (bisa difokus & Enter). */}
    32	      <button
    33	        type="button"
    34	        aria-label="Tutup dialog"
    35	        className="absolute inset-0 h-full w-full cursor-default border-none bg-transparent"
    36	        onClick={onClose}
    37	      />
    38	      <div
    39	        className={`relative z-10 w-full max-w-lg rounded-3xl bg-white p-5 shadow-xl animate-dialog-slide ${className}`}
    40	      >
    41	        <h2 className="text-base font-bold text-neutral-900">{title}</h2>
    42	        {subtitle !== undefined && subtitle !== '' ? (
    43	          <p className="mt-0.5 text-xs text-neutral-600">{subtitle}</p>
    44	        ) : null}
    45	        {error !== null && error !== '' ? (
    46	          <p role="alert" className="mt-2 text-xs text-status-kasbon">
    47	            {error}
    48	          </p>
    49	        ) : null}
    50	        <div className="mt-4">{children}</div>
    51	      </div>
    52	    </div>
    53	  )
    54	}
```

-----

## frontend/src/shared/api/http.ts
path=frontend/src/shared/api/http.ts | baris=84 | fungsi=http | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import axios, { type AxiosRequestConfig } from 'axios'
     2	import type { z } from 'zod'
     3	import { env } from '@/config/env'
     4	
     5	export class ApiError extends Error {
     6	  readonly status: number | null
     7	  readonly code: string | null
     8	  constructor(message: string, status: number | null, code: string | null) {
     9	    super(message)
    10	    this.name = 'ApiError'
    11	    this.status = status
    12	    this.code = code
    13	  }
    14	}
    15	
    16	interface HttpHooks {
    17	  getToken: () => string | null
    18	  onUnauthorized: () => void
    19	  /** Request auth (login/register) tidak memicu onUnauthorized. */
    20	  isAuthRequest: (url: string) => boolean
    21	}
    22	
    23	let hooks: HttpHooks = {
    24	  getToken: () => null,
    25	  onUnauthorized: () => undefined,
    26	  isAuthRequest: () => false,
    27	}
    28	
    29	/** Dipanggil sekali di app/ untuk menyambungkan store auth tanpa impor melingkar. */
    30	export function configureHttp(next: HttpHooks): void {
    31	  hooks = next
    32	}
    33	
    34	export const http = axios.create({ baseURL: env.VITE_API_URL, timeout: 15_000 })
    35	
    36	http.interceptors.request.use((config) => {
    37	  const token = hooks.getToken()
    38	  if (token) config.headers.set('Authorization', `Bearer ${token}`)
    39	  return config
    40	})
    41	
    42	http.interceptors.response.use(undefined, (error: unknown) => {
    43	  if (!axios.isAxiosError(error)) {
    44	    return Promise.reject(
    45	      error instanceof Error ? error : new Error('Permintaan gagal.', { cause: error }),
    46	    )
    47	  }
    48	  const status = error.response?.status ?? null
    49	  if (status === 401 && !hooks.isAuthRequest(error.config?.url ?? '')) hooks.onUnauthorized()
    50	  const data: unknown = error.response?.data
    51	  const hasBackendMessage =
    52	    typeof data === 'object' &&
    53	    data !== null &&
    54	    'message' in data &&
    55	    typeof data.message === 'string'
    56	  const backendMessage = hasBackendMessage ? String(data.message) : null
    57	  const fallbackMessage =
    58	    status === null
    59	      ? 'Tidak dapat terhubung ke server. Harap periksa koneksi internet.'
    60	      : status === 401
    61	        ? 'Sesi login telah berakhir. Harap login ulang.'
    62	        : status === 403
    63	          ? 'Anda tidak memiliki izin untuk mengakses ini.'
    64	          : status === 404
    65	            ? 'Data tidak ditemukan.'
    66	            : status === 429
    67	              ? 'Terlalu banyak permintaan. Coba lagi beberapa saat.'
    68	              : status >= 500
    69	                ? 'Terjadi kesalahan pada server. Coba lagi nanti.'
    70	                : 'Terjadi kesalahan saat mengirim permintaan.'
    71	  const message = backendMessage ?? fallbackMessage
    72	  return Promise.reject(new ApiError(message, status, error.code ?? null))
    73	})
    74	
    75	/** Respons divalidasi skema bila skema diberikan; tanpa skema mengembalikan data mentah. */
    76	export async function request<S extends z.ZodType>(
    77	  config: AxiosRequestConfig,
    78	  schema: S,
    79	): Promise<z.infer<S>>
    80	export async function request(config: AxiosRequestConfig): Promise<unknown>
    81	export async function request(config: AxiosRequestConfig, schema?: z.ZodType): Promise<unknown> {
    82	  const response = await http.request<unknown>(config)
    83	  return schema === undefined ? response.data : schema.parse(response.data)
    84	}
```

-----

## frontend/src/shared/api/requestCache.ts
path=frontend/src/shared/api/requestCache.ts | baris=117 | fungsi=request-cache | commit_terakhir=77925a4 fix(frontend): resolve remaining eslint errors (react-refresh + no-unnecessary-condition)

```typescript
     1	import type { AxiosRequestConfig } from 'axios'
     2	import type { z } from 'zod'
     3	import { ApiError, request } from './http'
     4	
     5	/**
     6	 * Lapisan cache GET anti-throttle (bug 429 Too Many Requests):
     7	 * backend membatasi 10 req/menit per IP, sedangkan halaman bisa di-mount
     8	 * berulang (pindah tab, StrictMode dev). Kebijakan:
     9	 * - Nilai segar (fetchedAt < TTL) dipakai tanpa jaringan.
    10	 * - Permintaan paralel ke URL+params sama berbagi satu promise (dedupe).
    11	 * - Respons 429 memasang COOLDOWN: selama itu semua GET dilayani data basi
    12	 *   bila ada; bila tidak ada, gagal cepat (429) tanpa menabrak server lagi.
    13	 * - invalidateCache dipanggil setelah mutasi (mis. start-day) agar daftar
    14	 *   rumah memuat data baru.
    15	 * Tidak ada dependensi baru (bukan React Query) — state modul + fungsi murni.
    16	 */
    17	
    18	const CACHE_TTL_MS = 15_000
    19	const RATE_LIMIT_COOLDOWN_MS = 45_000
    20	
    21	interface CacheEntry {
    22	  value: unknown
    23	  fetchedAt: number
    24	}
    25	
    26	const entries = new Map<string, CacheEntry>()
    27	const inFlight = new Map<string, Promise<unknown>>()
    28	let cooldownUntil = 0
    29	
    30	/** Buku kecil murni: entri masih segar bila usianya < TTL. */
    31	export function isFresh(entry: CacheEntry, now: number, ttl = CACHE_TTL_MS): boolean {
    32	  return now - entry.fetchedAt < ttl
    33	}
    34	
    35	/** Buku kecil murni: apakah sedang masa dingin pasca-429. */
    36	export function isCoolingDown(now: number, until = cooldownUntil): boolean {
    37	  return now < until
    38	}
    39	
    40	/** Setelah 429, tahan permintaan GET baru selama COOLDOWN. */
    41	export function markRateLimited(now: number, cooldown = RATE_LIMIT_COOLDOWN_MS): number {
    42	  cooldownUntil = now + cooldown
    43	  return cooldownUntil
    44	}
    45	
    46	function cacheKey(url: string, params: unknown): string {
    47	  return url === '' ? '' : `${url}?${JSON.stringify(params ?? null)}`
    48	}
    49	
    50	/** Hapus cache bila URL diawali prefix (dipakai setelah mutasi, mis. start-day). */
    51	export function invalidateCache(urlPrefix: string): void {
    52	  for (const key of entries.keys()) {
    53	    if (key.startsWith(urlPrefix)) entries.delete(key)
    54	  }
    55	}
    56	
    57	/** Reset penuh — hanya untuk test. */
    58	export function resetRequestCache(): void {
    59	  entries.clear()
    60	  inFlight.clear()
    61	  cooldownUntil = 0
    62	}
    63	
    64	interface CachedGetOptions {
    65	  /** Injeksi jam agar bisa dites deterministik. */
    66	  now?: () => number
    67	}
    68	
    69	/** GET lewat cache: sama kontrak dengan request() = zod-divalidasi. */
    70	export async function cachedGet<S extends z.ZodType>(
    71	  config: AxiosRequestConfig & { url: string },
    72	  schema: S,
    73	  options: CachedGetOptions = {},
    74	): Promise<z.infer<S>> {
    75	  const now = options.now ?? (() => Date.now())
    76	  const key = cacheKey(config.url, config.params)
    77	
    78	  if (key === '') {
    79	    return request({ ...config, method: 'GET' }, schema)
    80	  }
    81	
    82	  // Masa dingin pasca-429: layani data basi bila ada, bila tidak gagal cepat.
    83	  if (isCoolingDown(now())) {
    84	    const stale = entries.get(key)
    85	    if (stale !== undefined) return stale.value as z.infer<S>
    86	    throw new ApiError(
    87	      'Server membatasi terlalu banyak permintaan. Coba lagi beberapa saat.',
    88	      429,
    89	      'RATE_COOLDOWN',
    90	    )
    91	  }
    92	
    93	  const cached = entries.get(key)
    94	  if (cached !== undefined && isFresh(cached, now())) {
    95	    return cached.value as z.infer<S>
    96	  }
    97	
    98	  const flight = inFlight.get(key)
    99	  if (flight !== undefined) {
   100	    return flight as Promise<z.infer<S>>
   101	  }
   102	
   103	  const fresh = request({ ...config, method: 'GET' }, schema).then(
   104	    (value) => {
   105	      inFlight.delete(key)
   106	      entries.set(key, { value, fetchedAt: now() })
   107	      return value
   108	    },
   109	    (error: unknown) => {
   110	      inFlight.delete(key)
   111	      if (error instanceof ApiError && error.status === 429) markRateLimited(now())
   112	      throw error
   113	    },
   114	  )
   115	  inFlight.set(key, fresh)
   116	  return fresh
   117	}
```

-----

## frontend/src/shared/lib/date.ts
path=frontend/src/shared/lib/date.ts | baris=122 | fungsi=date | commit_terakhir=3104fce feat(date): tambah formatWibTime untuk jam WIB

```typescript
     1	/**
     2	 * Util tanggal bisnis terpusat (WIB / Asia-Jakarta, UTC+7).
     3	 *
     4	 * SEMUA tanggal bisnis (jatuh tempo, skip, "hari ini", rentang mingguan, bulanan)
     5	 * wajib lewat modul ini — sesuai aturan bisnis playbook. Backend menyimpan tanggal
     6	 * bisnis sebagai `Date` pukul 00:00 UTC dari hari WIB terkait (lihat docs/recon-backend.md),
     7	 * jadi konvensi di sini dibuat identik agar perbandingan konsisten.
     8	 */
     9	
    10	const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
    11	const DAY_MS = 24 * 60 * 60 * 1000
    12	
    13	/**
    14	 * "Sekarang" dalam zona bisnis. Satu-satunya titik yang boleh memanggil new Date()
    15	 * untuk logika bisnis — semua pemakaian lain harus mulai dari sini.
    16	 */
    17	export function nowWib(): Date {
    18	  return new Date()
    19	}
    20	
    21	/** Tanggal-nol (pukul 00:00 UTC) hari WIB saat ini. */
    22	export function getTodayWib(): Date {
    23	  return wibStartOfUtcDay(new Date())
    24	}
    25	
    26	/**
    27	 * Label tanggal "Sabtu, 17 Okt 2026" menurut kalender WIB (dipakai header Beranda).
    28	 */
    29	const WEEKDAY_LABELS: readonly string[] = [
    30	  'Minggu',
    31	  'Senin',
    32	  'Selasa',
    33	  'Rabu',
    34	  'Kamis',
    35	  'Jumat',
    36	  'Sabtu',
    37	]
    38	const MONTH_LABELS: readonly string[] = [
    39	  'Jan',
    40	  'Feb',
    41	  'Mar',
    42	  'Apr',
    43	  'Mei',
    44	  'Jun',
    45	  'Jul',
    46	  'Agu',
    47	  'Sep',
    48	  'Okt',
    49	  'Nov',
    50	  'Des',
    51	]
    52	
    53	export function formatWibDateLabel(now: Date): string {
    54	  const shifted = new Date(now.getTime() + WIB_OFFSET_MS)
    55	  const weekday = WEEKDAY_LABELS[shifted.getUTCDay()] ?? ''
    56	  const day = shifted.getUTCDate()
    57	  const month = MONTH_LABELS[shifted.getUTCMonth()] ?? ''
    58	  return `${weekday}, ${String(day)} ${month} ${String(shifted.getUTCFullYear())}`
    59	}
    60	
    61	/** Format waktu sebagai jam-menit WIB, misalnya "14:30 WIB". */
    62	export function formatWibTime(date: Date): string {
    63	  const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
    64	  const hours = String(shifted.getUTCHours()).padStart(2, '0')
    65	  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0')
    66	  return `${hours}:${minutes} WIB`
    67	}
    68	
    69	/**
    70	 * Pukul 00:00 UTC dari hari WIB yang memuat tanggal/rentang waktu `date`.
    71	 *
    72	 * Konvensi identik dengan backend (docs/recon-backend.md): tanggal bisnis
    73	 * disimpan sebagai pukul 00:00 UTC dari hari WIB terkait — bukan tengah malam WIB.
    74	 */
    75	export function wibStartOfUtcDay(date: Date): Date {
    76	  const shifted = date.getTime() + WIB_OFFSET_MS
    77	  return new Date(Math.floor(shifted / DAY_MS) * DAY_MS)
    78	}
    79	
    80	/** Format tanggal bisnis sebagai "YYYY-MM-DD" menurut kalender WIB. */
    81	export function toWibDateString(date: Date): string {
    82	  const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
    83	  const year = String(shifted.getUTCFullYear()).padStart(4, '0')
    84	  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0')
    85	  const day = String(shifted.getUTCDate()).padStart(2, '0')
    86	  return `${year}-${month}-${day}`
    87	}
    88	
    89	/** Sebutkan jumlah hari (bisa negatif) tanpa memengaruhi pukul 00:00 UTC. */
    90	export function addDaysWib(date: Date, days: number): Date {
    91	  return new Date(date.getTime() + days * DAY_MS)
    92	}
    93	
    94	/** Apakah dua tanggal jatuh pada hari WIB yang sama? */
    95	export function isSameWibDate(a: Date, b: Date): boolean {
    96	  return toWibDateString(a) === toWibDateString(b)
    97	}
    98	
    99	export interface DateRange {
   100	  /** batas bawah inklusif (00:00 UTC hari WIB pertama) */
   101	  start: Date
   102	  /** batas atas eksklusif (00:00 UTC hari WIB setelah hari terakhir) */
   103	  end: Date
   104	}
   105	
   106	/** Rentang minggu berjalan menurut kalender WIB: Senin (inklusif) sampai Minggu. */
   107	export function getWibWeekRange(date: Date): DateRange {
   108	  const dayStart = wibStartOfUtcDay(date)
   109	  // Backend memakai (getUTCDay()+6)%7 setelah geser WIB — identik dengan index Senin=0.
   110	  const shifted = new Date(dayStart.getTime() + WIB_OFFSET_MS)
   111	  const weekdayIndex = (shifted.getUTCDay() + 6) % 7
   112	  const start = addDaysWib(dayStart, -weekdayIndex)
   113	  return { start, end: addDaysWib(start, 7) }
   114	}
   115	
   116	/** Rentang bulan kalender WIB: hari pertama sampai pertama bulan berikutnya. */
   117	export function getWibMonthRange(date: Date): DateRange {
   118	  const shifted = new Date(wibStartOfUtcDay(date).getTime() + WIB_OFFSET_MS)
   119	  const start = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1))
   120	  const end = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 1))
   121	  return { start, end }
   122	}
```

-----

## frontend/src/features/payment/format.ts
path=frontend/src/features/payment/format.ts | baris=13 | fungsi=money | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	/** Format an ISO date using the WIB calendar. */
     2	export function formatWibDateTimeLabel(iso: string): string {
     3	  return formatWibDayLabel(new Date(iso))
     4	}
     5	
     6	export function formatWibDayLabel(date: Date): string {
     7	  return date.toLocaleDateString('id-ID', {
     8	    day: 'numeric',
     9	    month: 'short',
    10	    year: 'numeric',
    11	    timeZone: 'Asia/Jakarta',
    12	  })
    13	}
```

-----

## frontend/src/features/payment/clamp.ts
path=frontend/src/features/payment/clamp.ts | baris=20 | fungsi=clamp | commit_terakhir=3cbfd06 feat: initial frontend PWA (auth, beranda, daftar rumah, sync offline, kasbon/uang, admin)

```typescript
     1	/**
     2	 * Util uang murni (bisa dites): clamp jumlah bayar ke sisa tagihan.
     3	 * Aturan bisnis: jumlah bayar TIDAK BOLEH melebihi sisa; server tetap penentu,
     4	 * clamp klien hanya untuk UI/offline dan estimasi.
     5	 */
     6	
     7	export function clampToSisa(amount: number, sisa: number): number {
     8	  if (amount < 1) return sisa >= 1 ? 1 : 0
     9	  return Math.min(amount, sisa)
    10	}
    11	
    12	/** Apakah jumlah bayar melebihi sisa (memicu clamp server/notifikasi UI)? */
    13	export function exceedsSisa(amount: number, sisa: number): boolean {
    14	  return amount > sisa
    15	}
    16	
    17	/** Format rupiah "Rp. 12.000" ala referensi Figma. */
    18	export function formatRupiah(amount: number): string {
    19	  return `Rp. ${amount.toLocaleString('id-ID')}`
    20	}
```

-----

## frontend/src/features/auth/store.ts
path=frontend/src/features/auth/store.ts | baris=43 | fungsi=auth | commit_terakhir=58a4ee9 refactor(core): complete architectural overhaul (routing, data access, atomic design, UI primitives)

```typescript
     1	import { create } from 'zustand'
     2	import { z } from 'zod'
     3	import { getItem, removeItem, setItem } from '@/shared/lib/storage'
     4	import type { SessionUser } from './schemas'
     5	import { sessionUserSchema } from './schemas'
     6	
     7	/**
     8	 * Sesi tersimpan di localStorage terpusat (D1: risiko diterima sementara,
     9	 * playbook bagian 5). Baca selalu lewat skema karena storage = data dari luar.
    10	 */
    11	const tokenSchema = z.string().min(1)
    12	
    13	interface AuthState {
    14	  token: string | null
    15	  user: SessionUser | null
    16	  isReady: boolean
    17	  hydrate: () => void
    18	  setSession: (token: string, user: SessionUser) => void
    19	  logout: (options?: { force?: boolean }) => void
    20	}
    21	
    22	export const useAuthStore = create<AuthState>((set) => ({
    23	  token: null,
    24	  user: null,
    25	  isReady: false,
    26	  hydrate: () => {
    27	    const token = getItem('authToken', tokenSchema)
    28	    const user = getItem('user', sessionUserSchema)
    29	    set({ token, user, isReady: true })
    30	  },
    31	  setSession: (token, user) => {
    32	    setItem('authToken', token)
    33	    setItem('user', user)
    34	    set({ token, user })
    35	  },
    36	  logout: () => {
    37	    // NOTE(Iris 4): aturan "jangan logout saat outbox berisi" diaktifkan
    38	    // bersama features/sync — cek antrean dipindah ke syncStore.
    39	    removeItem('authToken')
    40	    removeItem('user')
    41	    set({ token: null, user: null })
    42	  },
    43	}))
```

-----

## frontend/src/shared/db/db.ts
path=frontend/src/shared/db/db.ts | baris=116 | fungsi=db | commit_terakhir=2f2d39b fix(frontend): saring rumah tidak valid pada sync, kasbon, dan daftar hari ini

```typescript
     1	import Dexie, { type EntityTable } from 'dexie'
     2	
     3	/**
     4	 * Skema Dexie v1 — versi hanya boleh DITAMBAH, jangan diedit (playbook OFFLINE/PWA).
     5	 * Nama field mengikuti kontrak /sync/pull nyata (docs/recon-backend.md).
     6	 */
     7	
     8	export interface HouseRow {
     9	  id: string
    10	  ownerName: string
    11	  rt: string
    12	  gang: string
    13	  addressNote: string | null
    14	  collectorId?: string | null
    15	  defaultFee: number
    16	  /** "YYYY-MM-DD" atau null (belum berjadwal) — string ISO date, aman dibandingkan leksikal. */
    17	  nextDueDate: string | null
    18	  intervalDays: number
    19	  isActive: boolean
    20	  deletedAt: string | null
    21	  updatedAt: string
    22	  routeOrder?: number | null
    23	}
    24	
    25	export interface SkipRow {
    26	  id: string
    27	  recordId?: string
    28	  skipDate: string
    29	  reason: string
    30	  source?: string
    31	  adjustmentId?: string | null
    32	  createdAt?: string
    33	}
    34	
    35	export interface PickupRow {
    36	  id: string
    37	  houseId: string
    38	  collectorId?: string | null
    39	  dueDate: string
    40	  pickupStatus: 'belum_diambil' | 'sudah_diambil'
    41	  pickedAt: string | null
    42	  bagsCount: number | null
    43	  feeAmount: number
    44	  paymentStatus: 'belum_bayar' | 'sebagian' | 'lunas'
    45	  house: {
    46	    id: string
    47	    ownerName: string
    48	    rt: string
    49	    gang: string
    50	    addressNote: string | null
    51	    routeOrder?: number | null
    52	  }
    53	  skips: SkipRow[]
    54	  updatedAt: string
    55	}
    56	
    57	export interface PaymentRow {
    58	  id: string
    59	  recordId: string
    60	  receivedBy: string
    61	  /** rupiah bulat, > 0 */
    62	  amount: number
    63	  paidAt: string
    64	  note: string | null
    65	  voidedAt: string | null
    66	  updatedAt: string
    67	}
    68	
    69	export interface SessionRow {
    70	  collectorId: string
    71	  sessionDate: string
    72	  status: 'not_started' | 'in_progress'
    73	  startedAt: string | null
    74	  finishedAt: string | null
    75	}
    76	
    77	/** Antrian panggilan REST yang belum terkirim (offline-first). */
    78	export interface OutboxItem {
    79	  /** UUID klien; idempotensi permintaan yang bisa ulang (skip = upsert server). */
    80	  clientRef: string
    81	  method: 'POST' | 'PATCH'
    82	  url: string
    83	  body?: unknown
    84	  createdAt: number
    85	  attempts: number
    86	  status: 'pending' | 'sending' | 'failed'
    87	  lastError?: string
    88	}
    89	
    90	export interface MetaRow {
    91	  key: string
    92	  value: string
    93	}
    94	
    95	class BersihkuDB extends Dexie {
    96	  houses!: EntityTable<HouseRow, 'id'>
    97	  pickups!: EntityTable<PickupRow, 'id'>
    98	  payments!: EntityTable<PaymentRow, 'id'>
    99	  sessions!: EntityTable<SessionRow, 'sessionDate'>
   100	  outbox!: EntityTable<OutboxItem, 'clientRef'>
   101	  meta!: EntityTable<MetaRow, 'key'>
   102	
   103	  constructor() {
   104	    super('bersihku')
   105	    this.version(1).stores({
   106	      houses: 'id, collectorId, nextDueDate, isActive',
   107	      pickups: 'id, houseId, dueDate, [houseId+dueDate]',
   108	      payments: 'id, recordId, paidAt',
   109	      sessions: '[collectorId+sessionDate]',
   110	      outbox: 'clientRef, status, createdAt',
   111	      meta: 'key',
   112	    })
   113	  }
   114	}
   115	
   116	export const db = new BersihkuDB()
```

-----

## frontend/src/features/admin/api.ts
path=frontend/src/features/admin/api.ts | baris=329 | fungsi=admin-api | commit_terakhir=a2a2a84 fix(admin): improve area deletion, multi-collector sync, and mobile house actions

```typescript
     1	import { z } from 'zod'
     2	import { http, request } from '@/shared/api/http'
     3	import { cachedGet } from '@/shared/api/requestCache'
     4	
     5	export const adminHouseSchema = z.object({
     6	  id: z.string().min(1),
     7	  ownerName: z.string(),
     8	  areaId: z.string().nullable(),
     9	  rt: z.string(),
    10	  gang: z.string(),
    11	  addressNote: z.string().nullable(),
    12	  defaultFee: z.number().int(),
    13	  nextDueDate: z.string().nullable(),
    14	  intervalDays: z.number().int(),
    15	  isActive: z.boolean(),
    16	  deletedAt: z.string().nullable(),
    17	  collector: z
    18	    .object({
    19	      id: z.string().min(1),
    20	      fullName: z.string(),
    21	      email: z.string(),
    22	    })
    23	    .nullable(),
    24	  area: z
    25	    .object({
    26	      id: z.string().min(1),
    27	      name: z.string(),
    28	      collectors: z.array(
    29	        z.object({
    30	          collector: z.object({
    31	            id: z.string().min(1),
    32	            fullName: z.string(),
    33	            email: z.string(),
    34	          }),
    35	        }),
    36	      ),
    37	    })
    38	    .nullable(),
    39	})
    40	
    41	export const collectorSchema = z.object({
    42	  id: z.string().min(1),
    43	  fullName: z.string(),
    44	  email: z.string(),
    45	})
    46	
