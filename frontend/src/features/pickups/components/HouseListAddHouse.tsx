import { useNavigate } from 'react-router-dom'
import { APP_PATHS } from '@/config/routes'

export function HouseListAddHouse(): React.ReactElement {
  const navigate = useNavigate()
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => {
          void navigate(APP_PATHS.createHouse)
        }}
        className="rounded-full bg-card-green px-5 py-2.5 text-xs font-bold tracking-wide text-white shadow-sm focus-visible:ring-2 focus-visible:ring-action"
      >
        + Tambah Rumah
      </button>
    </div>
  )
}
