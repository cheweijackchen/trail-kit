import clsx from 'clsx'

const MAX_WIDTH = 20
const MAX_HEIGHT = 16

interface Props {
  /** Width / height. */
  aspect: number;
  label: string;
  /** The photo's own shape, not a fixed one. */
  dashed?: boolean;
  /** Drawn in place of an outline, for what has no shape. */
  icon?: React.ReactNode;
}

/** A small outline of the shape over its name. */
export function RatioShape({ aspect, label, dashed, icon }: Props) {
  const width = Math.min(MAX_WIDTH, MAX_HEIGHT * aspect)

  return (
    <span className="flex flex-col items-center gap-1 text-[11px] font-semibold">
      <span
        aria-hidden
        className="flex h-4.5 items-center"
      >
        {icon ?? (
          <span
            className={clsx('rounded-xs border-2 border-current', dashed ? 'border-dashed' : 'border-solid')}
            style={{
              width,
              height: width / aspect,
            }}
          />
        )}
      </span>
      {label}
    </span>
  )
}
