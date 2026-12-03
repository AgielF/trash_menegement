# 02 — Frontend Kode (verbatim) — bagian c

    47	export const importPreviewSchema = z.object({
    48	  fileName: z.string(),
    49	  sheetName: z.string(),
    50	  summary: z.object({
    51	    totalRows: z.number().int(),
    52	    validRows: z.number().int(),
    53	    errorRows: z.number().int(),
    54	  }),
    55	  rows: z.array(
    56	    z.object({
    57	      row: z.number().int(),
    58	      ownerName: z.string().nullable(),
    59	      rt: z.string().nullable(),
    60	      gang: z.string().nullable(),
    61	      addressNote: z.string().nullable(),
    62	      nextDueDate: z.string().nullable(),
    63	      intervalDays: z.number().int().nullable(),
    64	      defaultFee: z.number().int().nullable(),
    65	      valid: z.boolean(),
    66	      errors: z.array(z.string()),
    67	    }),
    68	  ),
    69	})
    70	
    71	export const importConfirmSchema = z.object({
    72	  importedHouses: z.number().int(),
    73	  failedRows: z.number().int(),
    74	})
    75	
    76	// Area schemas
    77	export const areaSchema = z.object({
    78	  id: z.string().min(1),
    79	  name: z.string(),
    80	  routeNotes: z.string().nullable(),
    81	  isActive: z.boolean(),
    82	  collectors: z.array(
    83	    z.object({
    84	      collector: z.object({
    85	        id: z.string().min(1),
    86	        fullName: z.string(),
    87	        email: z.string(),
    88	      }),
    89	    }),
    90	  ),
    91	  houses: z.array(
    92	    z.object({
    93	      id: z.string().min(1),
    94	      ownerName: z.string(),
    95	      routeOrder: z.number().int().nullable(),
    96	    }),
    97	  ),
    98	})
    99	
   100	export const areaRouteSchema = z.object({
   101	  id: z.string().min(1),
   102	  name: z.string(),
   103	  routeNotes: z.string().nullable(),
   104	  houses: z.array(
   105	    z.object({
   106	      id: z.string().min(1),
   107	      ownerName: z.string(),
   108	      rt: z.string(),
   109	      gang: z.string(),
   110	      routeOrder: z.number().int().nullable(),
   111	    }),
   112	  ),
   113	})
   114	
   115	export const areaAssignmentHistorySchema = z.object({
   116	  id: z.string().min(1),
   117	  areaId: z.string().min(1),
   118	  collectorId: z.string().min(1),
   119	  startedAt: z.string(),
   120	  endedAt: z.string().nullable(),
   121	  changedBy: z.string().min(1),
   122	  createdAt: z.string(),
   123	  collector: z.object({
   124	    id: z.string().min(1),
   125	    fullName: z.string(),
   126	  }),
   127	  changedByUser: z.object({
   128	    id: z.string().min(1),
   129	    fullName: z.string(),
   130	  }),
   131	})
   132	
   133	export const createAreaSchema = z.object({
   134	  name: z.string().min(1).max(50),
   135	})
   136	
   137	export const updateAreaSchema = z.object({
   138	  name: z.string().min(1).max(50).optional(),
   139	  routeNotes: z.string().nullable().optional(),
   140	  isActive: z.boolean().optional(),
   141	})
   142	
   143	export const assignCollectorSchema = z.object({
   144	  collectorId: z.string().min(1),
   145	})
   146	
   147	export const saveRouteSchema = z.object({
   148	  orderedHouseIds: z.array(z.string().min(1)),
   149	  routeNotes: z.string().nullable().optional(),
   150	})
   151	
   152	export const scheduleAdjustmentSchema = z.object({
   153	  id: z.string().min(1),
   154	  scope: z.enum(['all', 'area']),
   155	  areaId: z.string().nullable(),
   156	  originalDate: z.string(),
   157	  newDate: z.string(),
   158	  reasonCategory: z.enum(['cuaca', 'libur', 'lainnya']),
   159	  reasonText: z.string(),
   160	  createdBy: z.string().min(1),
   161	  createdAt: z.string(),
   162	  cancelledAt: z.string().nullable(),
   163	  area: z
   164	    .object({
   165	      id: z.string().min(1),
   166	      name: z.string(),
   167	    })
   168	    .nullable(),
   169	  creator: z.object({
   170	    id: z.string().min(1),
   171	    fullName: z.string(),
   172	  }),
   173	})
   174	
   175	export type AdminHouse = z.infer<typeof adminHouseSchema>
   176	export type AdminCollector = z.infer<typeof collectorSchema>
   177	export type ImportPreview = z.infer<typeof importPreviewSchema>
   178	export type ImportPreviewRow = ImportPreview['rows'][number]
   179	export type Area = z.infer<typeof areaSchema>
   180	export type AreaRoute = z.infer<typeof areaRouteSchema>
   181	export type AreaAssignmentHistory = z.infer<typeof areaAssignmentHistorySchema>
   182	export type ScheduleAdjustment = z.infer<typeof scheduleAdjustmentSchema>
   183	
   184	export async function fetchAdminHouses(): Promise<readonly AdminHouse[]> {
   185	  return cachedGet({ method: 'GET', url: '/admin/houses' }, adminHouseSchema.array())
   186	}
   187	
   188	export async function fetchAdminCollectors(): Promise<readonly AdminCollector[]> {
   189	  return cachedGet({ method: 'GET', url: '/admin/collectors' }, collectorSchema.array())
   190	}
   191	
   192	export async function uploadImportPreview(file: File): Promise<ImportPreview> {
   193	  const formData = new FormData()
   194	  formData.append('file', file)
   195	  const response = await http.post<unknown>('/import/preview', formData, {
   196	    headers: { 'Content-Type': 'multipart/form-data' },
   197	  })
   198	  return importPreviewSchema.parse(response.data)
   199	}
   200	
   201	export async function confirmHouseImport(
   202	  preview: ImportPreview,
   203	): Promise<z.infer<typeof importConfirmSchema>> {
   204	  const houses = preview.rows
   205	    .filter(
   206	      (
   207	        row,
   208	      ): row is ImportPreviewRow & {
   209	        ownerName: string
   210	        rt: string
   211	        gang: string
   212	        nextDueDate: string
   213	      } =>
   214	        row.valid &&
   215	        row.ownerName !== null &&
   216	        row.rt !== null &&
   217	        row.gang !== null &&
   218	        row.nextDueDate !== null,
   219	    )
   220	    .map((row) => ({
   221	      ownerName: row.ownerName,
   222	      rt: row.rt,
   223	      gang: row.gang,
   224	      addressNote: row.addressNote ?? undefined,
   225	      nextDueDate: row.nextDueDate,
   226	      intervalDays: row.intervalDays ?? 7,
   227	      defaultFee: row.defaultFee ?? 5000,
   228	    }))
   229	  const response = await request(
   230	    {
   231	      method: 'POST',
   232	      url: '/import/confirm',
   233	      data: {
   234	        houses,
   235	        importType: 'houses',
   236	        fileName: preview.fileName,
   237	        fileType: preview.fileName.split('.').pop() ?? 'excel',
   238	      },
   239	    },
   240	    importConfirmSchema,
   241	  )
   242	  return response
   243	}
   244	
   245	// Area API functions
   246	export async function fetchAreas(): Promise<readonly Area[]> {
   247	  return cachedGet({ method: 'GET', url: '/admin/areas' }, areaSchema.array())
   248	}
   249	
   250	export async function createArea(name: string): Promise<Area> {
   251	  const response = await request(
   252	    { method: 'POST', url: '/admin/areas', data: { name } },
   253	    areaSchema,
   254	  )
   255	  return response
   256	}
   257	
   258	export async function updateArea(
   259	  id: string,
   260	  data: z.infer<typeof updateAreaSchema>,
   261	): Promise<Area> {
   262	  const response = await request({ method: 'PATCH', url: `/admin/areas/${id}`, data }, areaSchema)
   263	  return response
   264	}
   265	
   266	export async function deleteArea(id: string): Promise<void> {
   267	  await request({ method: 'DELETE', url: `/admin/areas/${id}` })
   268	}
   269	
   270	export async function removeCollectorFromArea(areaId: string, collectorId: string): Promise<Area> {
   271	  return request(
   272	    { method: 'DELETE', url: `/admin/areas/${areaId}/collectors/${collectorId}` },
   273	    areaSchema,
   274	  )
   275	}
   276	
   277	export async function assignCollector(areaId: string, collectorId: string): Promise<Area> {
   278	  const response = await request(
   279	    { method: 'POST', url: `/admin/areas/${areaId}/assign-collector`, data: { collectorId } },
   280	    areaSchema,
   281	  )
   282	  return response
   283	}
   284	
   285	export async function fetchAreaRoute(areaId: string): Promise<AreaRoute> {
   286	  return cachedGet({ method: 'GET', url: `/admin/areas/${areaId}/route` }, areaRouteSchema)
   287	}
   288	
   289	export async function saveRoute(
   290	  areaId: string,
   291	  data: z.infer<typeof saveRouteSchema>,
   292	): Promise<{ success: boolean }> {
   293	  const response = await request(
   294	    { method: 'POST', url: `/admin/areas/${areaId}/route`, data },
   295	    z.object({ success: z.boolean() }),
   296	  )
   297	  return response
   298	}
   299	
   300	export async function fetchAreaAssignmentHistory(
   301	  areaId: string,
   302	): Promise<readonly AreaAssignmentHistory[]> {
   303	  return cachedGet(
   304	    { method: 'GET', url: `/admin/areas/${areaId}/history` },
   305	    areaAssignmentHistorySchema.array(),
   306	  )
   307	}
   308	
   309	export async function fetchScheduleAdjustments(): Promise<readonly ScheduleAdjustment[]> {
   310	  return cachedGet({ method: 'GET', url: '/admin/schedules' }, scheduleAdjustmentSchema.array())
   311	}
   312	
   313	export async function createScheduleAdjustment(data: {
   314	  scope: 'all' | 'area'
   315	  areaId?: string
   316	  originalDate: string
   317	  newDate: string
   318	  reasonCategory: 'cuaca' | 'libur' | 'lainnya'
   319	  reasonText: string
   320	}): Promise<ScheduleAdjustment> {
   321	  return request({ method: 'POST', url: '/admin/schedules', data }, scheduleAdjustmentSchema)
   322	}
   323	
   324	export async function cancelScheduleAdjustment(id: string): Promise<{ success: boolean }> {
   325	  return request(
   326	    { method: 'POST', url: `/admin/schedules/${id}/cancel` },
   327	    z.object({ success: z.boolean() }),
   328	  )
   329	}
```

-----

## frontend/package.json
path=frontend/package.json | baris=68 | fungsi=frontend-package | commit_terakhir=230528e chore(frontend): tambah dexie-react-hooks

```json
     1	{
     2	  "name": "bersihku-frontend",
     3	  "private": true,
     4	  "version": "0.1.0",
     5	  "type": "module",
     6	  "engines": {
     7	    "node": ">=20.19"
     8	  },
     9	  "scripts": {
    10	    "dev": "vite",
    11	    "build": "tsc -b && vite build",
    12	    "preview": "vite preview",
    13	    "typecheck": "tsc -b",
    14	    "lint": "eslint .",
    15	    "lint:fix": "eslint . --fix",
    16	    "format": "prettier --write .",
    17	    "format:check": "prettier --check .",
    18	    "test": "vitest run",
    19	    "test:watch": "vitest",
    20	    "test:e2e": "playwright test",
    21	    "audit:prod": "npm audit --omit=dev --audit-level=high",
    22	    "verify": "npm run typecheck && npm run lint && npm run format:check && npm run test && npm run build",
    23	    "prepare": "husky"
    24	  },
    25	  "dependencies": {
    26	    "axios": "1.20.0",
    27	    "dexie": "4.4.7",
    28	    "dexie-react-hooks": "4.4.0",
    29	    "lucide-react": "1.70.0",
    30	    "react": "19.3.1",
    31	    "react-dom": "19.3.1",
    32	    "react-router-dom": "7.18.5",
    33	    "zod": "4.6.7",
    34	    "zustand": "5.0.16"
    35	  },
    36	  "devDependencies": {
    37	    "@commitlint/cli": "21.2.4",
    38	    "@commitlint/config-conventional": "21.2.4",
    39	    "@eslint/js": "9.39.5",
    40	    "@playwright/test": "1.64.0",
    41	    "@tailwindcss/vite": "4.3.3",
    42	    "@testing-library/jest-dom": "7.0.1",
    43	    "@testing-library/react": "16.3.3",
    44	    "@testing-library/user-event": "14.6.8",
    45	    "@types/node": "22.20.4",
    46	    "@types/react": "19.3.0",
    47	    "@types/react-dom": "19.3.0",
    48	    "@vitejs/plugin-react": "6.1.2",
    49	    "eslint": "9.39.5",
    50	    "eslint-config-prettier": "10.1.8",
    51	    "eslint-plugin-jsx-a11y": "6.10.2",
    52	    "eslint-plugin-no-unsanitized": "4.1.5",
    53	    "eslint-plugin-react-hooks": "7.1.1",
    54	    "eslint-plugin-react-refresh": "0.5.7",
    55	    "globals": "17.13.0",
    56	    "husky": "9.1.7",
    57	    "jsdom": "30.1.3",
    58	    "lint-staged": "17.6.0",
    59	    "msw": "3.0.3",
    60	    "prettier": "3.9.10",
    61	    "tailwindcss": "4.3.3",
    62	    "typescript": "6.0.3",
    63	    "typescript-eslint": "8.72.0",
    64	    "vite": "8.3.5",
    65	    "vite-plugin-pwa": "2.0.0",
    66	    "vitest": "5.0.5"
    67	  }
    68	}
```
