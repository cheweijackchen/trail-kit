'use client'

import { Button, Menu } from '@mantine/core'
import { IconChevronDown, IconCurrentLocation, IconMapPin, IconWorld } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { GeoPoint } from '@/lib/shareImage/types'
import { PhotoMoveEarlierButton } from './PhotoMoveEarlierButton'
import { PlayheadMileage } from './PlayheadMileage'

const ITEM_CLASS = 'min-h-11! text-[13px]!'

interface Props {
  /** Of the photo. */
  name: string;
  point: GeoPoint;
  /** Of the photo's place, formatted. */
  mileage: string;
  disabled: boolean;
  /** There is no map to click on. */
  mapDisabled: boolean;
  /** Read when the menu opens. */
  getPlayheadMileage: () => string | null;
  /** Left out when no photo of the same place comes before it. */
  onMoveEarlier?: () => void;
  onHere: () => void;
  onMap: () => void;
  onCoordinate: () => void;
}

/** Where a placed photo is, as one field that opens the ways of moving it. */
export function PhotoPositionField({
  name,
  point,
  mileage,
  disabled,
  mapDisabled,
  getPlayheadMileage,
  onMoveEarlier,
  onHere,
  onMap,
  onCoordinate,
}: Props) {
  const t = useTranslations('trail-story.media')
  /** The coordinate field takes the focus: the closing menu must not take it back to its button. */
  const [toForm, setToForm] = useState(false)

  function handleCoordinate() {
    setToForm(true)
    onCoordinate()
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold">{t('position')}</span>
        {onMoveEarlier && (
          <PhotoMoveEarlierButton
            name={name}
            onClick={onMoveEarlier}
          />
        )}
      </div>
      <Menu
        width="target"
        returnFocus={!toForm}
        onOpen={() => setToForm(false)}
      >
        <Menu.Target>
          <Button
            fullWidth
            variant="default"
            disabled={disabled}
            aria-label={t('changePosition', { mileage })}
            leftSection={(
              <IconMapPin
                aria-hidden
                size={16}
              />
            )}
            rightSection={(
              <IconChevronDown
                aria-hidden
                size={16}
              />
            )}
            classNames={{
              root: 'h-10! px-2.5! max-lg:h-11!',
              section: 'me-1.5! last:ms-1! last:me-0!',
              inner: 'justify-start!',
              label: 'flex-1 items-baseline gap-2 text-left',
            }}
          >
            <span className="text-[13px] font-semibold">{mileage}</span>
            <span className="font-mono text-[11px] font-normal whitespace-nowrap text-(--ts-muted)">
              {`${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`}
            </span>
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={(
              <IconCurrentLocation
                aria-hidden
                size={16}
              />
            )}
            rightSection={<PlayheadMileage getMileage={getPlayheadMileage} />}
            className={ITEM_CLASS}
            onClick={onHere}
          >
            {t('place.playhead')}
          </Menu.Item>
          <Menu.Item
            disabled={mapDisabled}
            leftSection={(
              <IconMapPin
                aria-hidden
                size={16}
              />
            )}
            className={ITEM_CLASS}
            onClick={onMap}
          >
            {t('place.onMap')}
          </Menu.Item>
          <Menu.Item
            leftSection={(
              <IconWorld
                aria-hidden
                size={16}
              />
            )}
            className={ITEM_CLASS}
            onClick={handleCoordinate}
          >
            {t('place.coordinate')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  )
}
