import type { ReactElement } from 'react'
import type { Area } from '@/features/admin/api'
import type { HouseFormValues } from '../useCreateHouse'
import { FormField } from '@/shared/components/ui/FormField'
import { SelectField } from '@/shared/components/ui/SelectField'
import { WEEKDAY_LABELS } from '@/shared/lib/date'

export interface HouseFormFieldsProps {
  form: HouseFormValues
  update: (key: keyof HouseFormValues, value: string) => void
  areas: readonly Area[]
  loading: boolean
}

export function HouseFormFields({
  form,
  update,
  areas,
  loading,
}: HouseFormFieldsProps): ReactElement {
  return (
    <>
      {loading ? (
        <p className="text-center text-sm text-neutral-500" aria-busy="true">
          Memuat data rumah…
        </p>
      ) : null}
      <FormField
        label="Nama pemilik"
        name="ownerName"
        value={form.ownerName}
        required
        onChange={(value) => {
          update('ownerName', value)
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        {areas.length > 0 ? (
          <SelectField
            label="RT"
            name="rt"
            value={form.areaId}
            required
            onChange={(value) => {
              update('areaId', value)
              const area = areas.find((item) => item.id === value)
              if (area !== undefined) {
                update('rt', area.name)
              }
            }}
          >
            <option value="">Pilih RT</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </SelectField>
        ) : (
          <FormField
            label="RT"
            name="rt"
            value={form.rt}
            required
            onChange={(value) => {
              update('rt', value)
            }}
          />
        )}
        <FormField
          label="Gang"
          name="gang"
          value={form.gang}
          required
          onChange={(value) => {
            update('gang', value)
          }}
        />
      </div>
      <FormField
        label="Catatan alamat (opsional)"
        name="addressNote"
        value={form.addressNote}
        onChange={(value) => {
          update('addressNote', value)
        }}
      />
      <SelectField
        label="Hari Pengambilan"
        name="pickupDay"
        value={form.pickupDay}
        required
        onChange={(value) => {
          update('pickupDay', value)
        }}
      >
        {WEEKDAY_LABELS.map((dayLabel, index) => (
          <option key={index} value={String(index)}>
            {dayLabel}
          </option>
        ))}
      </SelectField>
      <FormField
        label="Interval (hari)"
        name="intervalDays"
        type="number"
        min="1"
        value={form.intervalDays}
        required
        onChange={(value) => {
          update('intervalDays', value)
        }}
      />
      <FormField
        label="Jatuh tempo berikutnya"
        name="nextDueDate"
        type="date"
        value={form.nextDueDate}
        required
        onChange={(value) => {
          update('nextDueDate', value)
        }}
      />
    </>
  )
}
