import clsx from 'clsx'

interface Props {
  className?: string;
  /** Fills the 9:16 screen. */
  children: React.ReactNode;
}

/** A side key sticks out of the right edge; its place and length follow the height of the phone. */
const KEY_CLASS = 'absolute -right-[3px] box-border w-[2px] rounded-r-xs bg-(--mantine-color-dark-4) dark:bg-(--mantine-color-dark-3) lg:-right-[4px] lg:w-[3px]'

/** The outline of a phone with its power and volume keys; the caller picks the width. */
export function PhoneFrame({ className, children }: Props) {
  return (
    <div className={clsx('relative box-border rounded-[1.75rem] border border-solid border-(--mantine-color-dark-3) bg-(--mantine-color-dark-8) p-1.5 shadow-xl lg:rounded-[2.5rem] lg:p-2', className)}>
      <span
        aria-hidden
        className={clsx(KEY_CLASS, 'top-[21%] h-[9%]')}
      />
      <span
        aria-hidden
        className={clsx(KEY_CLASS, 'top-[34%] h-[17%]')}
      />
      <div className="relative aspect-9/16 overflow-hidden rounded-[1.375rem] bg-(--mantine-color-dark-9) lg:rounded-[2rem]">
        {children}
      </div>
    </div>
  )
}
