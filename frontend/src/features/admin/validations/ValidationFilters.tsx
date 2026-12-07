import { Button } from '@/shared/components/ui/Button'
import { TextField } from '@/shared/components/ui/TextField'
import type { AdminCollector, Area } from '../api'

export function ValidationFilters({
  searchInput,
  collectorInput,
  areaInput,
  collectors,
  areas,
  busy,
  onSearchInputChange,
  onCollectorInputChange,
  onAreaInputChange,
  onApply,
}: {
  searchInput: string
  collectorInput: string
  areaInput: string
  collectors: readonly AdminCollector[]
  areas: readonly Area[]
  busy: boolean
  onSearchInputChange: (value: string) => void
  onCollectorInputChange: (value: string) => void
  onAreaInputChange: (value: string) => void
  onApply: () => void
}): React.ReactElement {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <TextField
        name="search"
        label="Cari Nama Rumah/Petugas"
        value={searchInput}
        onChange={onSearchInputChange}
        showLabel
      />
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="px-4 text-xs font-semibold text-neutral-700">Filter Petugas</span>
          <select
            value={collectorInput}
            onChange={(e) => {
              onCollectorInputChange(e.target.value)
            }}
            className="h-11 rounded-full border border-neutral-200 bg-white px-5 text-sm text-neutral-800"
          >
            <option value="">Semua petugas</option>
            {collectors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="px-4 text-xs font-semibold text-neutral-700">Filter RT</span>
          <select
            value={areaInput}
            onChange={(e) => {
              onAreaInputChange(e.target.value)
            }}
            className="h-11 rounded-full border border-neutral-200 bg-white px-5 text-sm text-neutral-800"
          >
            <option value="">Semua RT</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-3">
        <Button label="Terapkan" variant="pill-green" onClick={onApply} disabled={busy} />
      </div>
    </section>
  )
}
