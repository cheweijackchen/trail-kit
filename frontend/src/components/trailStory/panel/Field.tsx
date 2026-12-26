import clsx from 'clsx'

interface Props {
  label: string;
  /** Current value, shown opposite the label. */
  value?: string;
  /** A small button before the value; the row keeps its height without one when this is null. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function Field({ label, value, action, children }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div className={clsx('flex items-baseline justify-between gap-2 text-[13px] font-semibold', action !== undefined && 'min-h-6')}>
        <span>{label}</span>
        {(value !== undefined || action) && (
          <span className="flex items-baseline gap-2">
            {action}
            {value !== undefined && <span className="font-mono text-sm font-medium">{value}</span>}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}
