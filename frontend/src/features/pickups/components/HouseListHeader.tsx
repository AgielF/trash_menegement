import { BackButton } from '@/shared/components/ui/BackButton'
import { SearchField } from '@/shared/components/ui/SearchField'

export function HouseListHeader({
  query,
  onQueryChange,
}: {
  query: string
  onQueryChange: (query: string) => void
}): React.ReactElement {
  return (
    <header className="rounded-b-3xl bg-brand px-5 pt-3 pb-4">
      <div className="flex items-center justify-between">
        <BackButton />
        <span className="text-[9px] font-bold tracking-wide text-white">BERSIHKU</span>
      </div>
      <SearchField
        value={query}
        onChange={onQueryChange}
        placeholder="CARI..."
        ariaLabel="Cari rumah"
        className="mt-2"
      />
    </header>
  )
}
