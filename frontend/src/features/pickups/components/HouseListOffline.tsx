export function HouseListOffline({ pendingSync }: { pendingSync: boolean }): React.ReactElement {
  return (
    <p
      role="status"
      className="mx-auto w-fit rounded-full bg-white px-4 py-1 text-xs font-medium text-neutral-700 shadow-sm"
    >
      {pendingSync
        ? 'Offline — perubahan tersimpan lokal, menunggu sinkron'
        : 'Mode offline — menampilkan data lokal tersimpan'}
    </p>
  )
}
