'use client'

import { ActionIcon, Title } from '@mantine/core'
import { IconAdjustmentsHorizontal, IconChevronLeft, IconChevronRight, IconLayoutGrid } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef } from 'react'
import { useElementHeight } from '@/components/ActivityShareDialog/useElementHeight'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { getNeighbours, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { ActionArea } from './ActionArea'
import type { EditorLayoutProps } from './layoutProps'
import { SettingsSheet } from './SettingsSheet'
import { TemplatePager } from './TemplatePager'
import { useReturnToAdjust } from './useKeepFocus'
import { ICON_BUTTON } from '../iconButton'

interface Props extends EditorLayoutProps {
  /** The templates to step through, in the order of the wall. */
  templateIds: TrailRecapTemplateId[];
  renderNeighbour: (templateId: TrailRecapTemplateId) => ReactNode;
  onTemplateChange: (templateId: TrailRecapTemplateId) => void;
  /** To the wall, or from a finished video to its preview. */
  onBack: () => void;
}

/** Phones: covers the wall. The settings slide up from below and the picture shrinks to stay visible. */
export function PhoneLayout({
  view, templateId, templateName, live, playbar, settings, actions, onAdjust, onAdjustDone,
  templateIds, renderNeighbour, onTemplateChange, onBack,
}: Props) {
  const t = useTranslations('trail-recap.preview')
  const rootRef = useRef<HTMLElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const playbarRef = useRef<HTMLDivElement>(null)
  const containerHeight = useElementHeight(rootRef)
  const playbarHeight = useElementHeight(playbarRef)
  const keyboardInset = useKeyboardInset(rootRef)
  const { index, previous, next } = getNeighbours(templateIds, templateId)
  const adjusting = view === 'adjust'
  const browsing = view === 'preview'
  useReturnToAdjust(rootRef, view)

  useEffect(() => {
    backRef.current?.focus({ preventScroll: true })
  }, [])

  const stepButton = (target: TrailRecapTemplateId | undefined, label: string, icon: ReactNode) => (
    <ActionIcon
      variant="subtle"
      color="bright"
      size={44}
      radius="xl"
      disabled={!target}
      className={clsx('shrink-0 disabled:bg-transparent!', ICON_BUTTON, !browsing && 'invisible')}
      aria-label={label}
      onClick={() => target && onTemplateChange(target)}
    >
      {icon}
    </ActionIcon>
  )

  return (
    <section
      ref={rootRef}
      aria-label={templateName}
      className="absolute inset-0 z-10 flex flex-col overflow-hidden bg-(--mantine-color-body)"
    >
      {!adjusting && (
        <div className="flex h-13 shrink-0 items-center px-1.5">
          <ActionIcon
            ref={backRef}
            variant="subtle"
            color="bright"
            size={44}
            radius="xl"
            className={clsx('shrink-0', ICON_BUTTON, view === 'making' && 'invisible')}
            aria-label={t(view === 'done' ? 'backToPreview' : 'back')}
            onClick={onBack}
          >
            {view === 'done'
              ? (
                <IconChevronLeft
                  aria-hidden
                  size={20}
                />
              )
              : (
                <IconLayoutGrid
                  aria-hidden
                  size={20}
                />
              )}
          </ActionIcon>
          <div className="flex min-w-0 flex-1 items-center justify-center">
            {stepButton(previous, t('previous'), <IconChevronLeft size={18} />)}
            <div className="min-w-0 text-center">
              <Title
                order={2}
                className="truncate! text-base! leading-5.5!"
              >
                {templateName}
              </Title>
              {browsing && index >= 0 && (
                <span className="block text-xs leading-4 text-(--mantine-color-dimmed) tabular-nums">
                  {t('step', {
                    current: index + 1,
                    total: templateIds.length,
                  })}
                </span>
              )}
            </div>
            {stepButton(next, t('next'), <IconChevronRight size={18} />)}
          </div>
          {/* Keeps its place when hidden, so the name stays in the middle. */}
          <ActionIcon
            data-opens-adjust
            variant="subtle"
            color="bright"
            size={44}
            radius="xl"
            className={clsx('shrink-0', ICON_BUTTON, !browsing && 'invisible')}
            aria-label={t('adjust')}
            onClick={onAdjust}
          >
            <IconAdjustmentsHorizontal
              aria-hidden
              size={20}
            />
          </ActionIcon>
        </div>
      )}
      <div className={clsx('min-h-0 flex-1', adjusting ? 'pt-3' : 'pt-1')}>
        <TemplatePager
          templateId={templateId}
          previous={previous}
          next={next}
          locked={!browsing}
          live={live}
          renderNeighbour={renderNeighbour}
          onChange={onTemplateChange}
        />
      </div>
      <div
        ref={playbarRef}
        className="shrink-0 px-4"
      >
        {playbar && <div className="pt-2">{playbar}</div>}
      </div>
      {adjusting
        ? (
          <SettingsSheet
            title={templateName}
            containerHeight={containerHeight}
            playbarHeight={playbarHeight}
            keyboardInset={keyboardInset}
            onDone={onAdjustDone}
          >
            {settings}
          </SettingsSheet>
        )
        : (
          <ActionArea
            view={view}
            className="shrink-0 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {actions}
          </ActionArea>
        )}
    </section>
  )
}
