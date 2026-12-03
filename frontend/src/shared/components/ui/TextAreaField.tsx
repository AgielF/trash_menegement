interface TextAreaFieldProps {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  maxLength?: number
  rows?: number
  required?: boolean
  disabled?: boolean
  inputRef?: React.RefObject<HTMLTextAreaElement | null>
}

export function TextAreaField({
  label,
  name,
  value,
  onChange,
  maxLength,
  rows = 4,
  required = false,
  disabled = false,
  inputRef,
}: TextAreaFieldProps): React.ReactElement {
  return (
    <div className="w-full">
      <label htmlFor={name} className="mb-1 block text-xs font-medium text-neutral-700">
        {label}
      </label>
      <textarea
        id={name}
        name={name}
        value={value}
        rows={rows}
        maxLength={maxLength}
        required={required}
        disabled={disabled}
        ref={inputRef}
        onChange={(event) => {
          onChange(event.target.value)
        }}
        className="w-full resize-y rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-action disabled:opacity-60"
      />
    </div>
  )
}
