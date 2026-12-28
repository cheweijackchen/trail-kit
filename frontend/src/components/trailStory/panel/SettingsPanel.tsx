'use client'

import { Button, CloseButton, UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { TRAIL_STORY_STEPS, type TrailStoryStep } from '@/store/trailStory/trailStorySlice'

interface Props {
  className?: string;
  step: TrailStoryStep;
  /** Overrides the step's own description (export progress states). */
  description?: string;
  /** While a video is being made the other steps cannot be opened. */
  locked: boolean;
  onStepChange: (step: TrailStoryStep) => void;
  /** Narrow screens: a low title bar with the description and a close button; the stepper and "Next" scroll with the content. */
  compact: boolean;
  /** How much of the panel's bottom the on-screen keyboard covers; only used when `compact`. */
  keyboardInset?: number;
  /** Only offered when `compact`. */
  onClose: () => void;
  children: React.ReactNode;
}

export function SettingsPanel({ className, step, description, locked, onStepChange, compact, keyboardInset = 0, onClose, children }: Props) {
  const t = useTranslations('trail-story')
  const scrollRef = useRef<HTMLDivElement>(null)
  const index = TRAIL_STORY_STEPS.indexOf(step)
  const nextStep = TRAIL_STORY_STEPS[index + 1]
  const position = `${index + 1}/${TRAIL_STORY_STEPS.length}`

  // Not a `key` on the scroll area: remounting it would drop the focus on "Next".
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [step])

  const covered = compact ? keyboardInset : 0
  // Brings the focused field above the keyboard inside the panel, so the browser does not move the page for it.
  useEffect(() => {
    const focused = document.activeElement
    if (covered > 0 && focused && scrollRef.current?.contains(focused)) {
      // In the middle: the results of a search come under its field.
      focused.scrollIntoView({ block: 'center' })
    }
  }, [covered])

  const nextButton = nextStep && (
    <Button
      variant="subtle"
      color="gray"
      size="sm"
      className="-mr-2 h-8! shrink-0 px-2! enabled:text-(--mantine-color-text)! max-lg:h-9!"
      disabled={locked}
      onClick={() => onStepChange(nextStep)}
    >
      {t('next')}
    </Button>
  )
  const descriptionText = description ?? t(`steps.${step}.description`)
  const stepper = (
    <div className={clsx('grid grid-cols-7 gap-1', compact && 'max-w-80 min-w-0 flex-1')}>
      {TRAIL_STORY_STEPS.map((item, i) => (
        <UnstyledButton
          key={item}
          aria-label={t('stepperItem', { step: t(`steps.${item}.name`) })}
          aria-current={item === step ? 'step' : undefined}
          disabled={locked && item !== step}
          className={clsx('flex! items-center', compact ? 'h-9' : 'h-6')}
          onClick={() => onStepChange(item)}
        >
          <span className={clsx('h-1 w-full rounded-full', i <= index ? 'bg-(--mantine-color-yellow-5)' : 'bg-(--ts-unplayed)')} />
        </UnstyledButton>
      ))}
    </div>
  )

  return (
    <section
      aria-label={t('panelLabel')}
      className={clsx('flex min-h-0 flex-col bg-(--ts-surface)', className)}
    >
      {compact
        ? (
          <div className="flex h-10 shrink-0 items-center gap-1 border-0 border-b border-solid border-(--ts-border) pr-1 pl-4">
            <div className="flex min-w-0 flex-1 items-baseline gap-2">
              <h2 className="m-0 flex shrink-0 items-baseline gap-2 text-sm font-bold">
                <span className="font-mono font-medium text-(--ts-muted)">{position}</span>
                {' '}
                {t(`steps.${step}.name`)}
              </h2>
              <div
                title={descriptionText}
                className="min-w-0 flex-1 truncate text-xs text-(--ts-muted)"
              >
                {descriptionText}
              </div>
            </div>
            <CloseButton
              size={36}
              iconSize={18}
              aria-label={t('closePanel')}
              onClick={onClose}
            />
          </div>
        )
        : (
          <div className="flex shrink-0 flex-col border-0 border-b border-solid border-(--ts-border) px-4 pt-2 pb-1">
            <div className="flex min-h-9 items-center gap-3">
              <span className="font-mono text-sm font-medium text-(--ts-muted)">{position}</span>
              <h2 className="m-0 min-w-0 flex-1 text-xl font-bold">{t(`steps.${step}.name`)}</h2>
              {nextButton}
            </div>
            <div className="text-[13px] text-(--ts-muted)">{descriptionText}</div>
            {stepper}
          </div>
        )}
      <div
        ref={scrollRef}
        data-testid="panel-scroll"
        className="min-h-0 flex-1 overflow-y-auto"
        style={covered > 0
          ? {
            paddingBottom: covered,
            scrollPaddingBottom: covered,
          }
          : undefined}
      >
        {compact && (
          <div className="flex min-h-9 items-center justify-between gap-4 px-4 pt-1">
            {stepper}
            {nextButton}
          </div>
        )}
        <div className={clsx('px-4 pb-6', compact ? 'pt-2' : 'pt-5')}>{children}</div>
      </div>
    </section>
  )
}
