import clsx from 'clsx'

interface Props extends React.ComponentPropsWithRef<'div'> {
  selected: boolean;
  /** Draws a dashed frame while not selected. */
  dashed?: boolean;
}

/** The frame around a color swatch; its yellow outline is what marks the selection. */
export function SwatchRing({ selected, dashed = false, className, ...others }: Props) {
  return (
    <div
      {...others}
      className={clsx(
        'rounded-full border p-0.5',
        dashed && !selected ? 'border-dashed border-(--mantine-color-dimmed)' : 'border-transparent',
        selected && 'outline-2 outline-(--mantine-color-yellow-5)',
        className,
      )}
    />
  )
}
