'use client'

import { ActionIcon, Button, Menu } from '@mantine/core'
import { IconChevronDown, IconCurrentLocation, IconMapPin, IconWorld } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { INVERSE_BUTTON_CLASS } from '../inverseButton'

const ITEM_CLASS = 'min-h-11! text-[13px]!'

interface Props {
  disabled: boolean;
  /** There is no map to click on. */
  mapDisabled: boolean;
  onHere: () => void;
  onMap: () => void;
  onCoordinate: () => void;
}

/** Places an unplaced photo: at the playhead with one press, the other ways behind the arrow. */
export function PhotoPlaceSplitButton({ disabled, mapDisabled, onHere, onMap, onCoordinate }: Props) {
  const t = useTranslations('trail-story.media.place')

  return (
    <div className="flex gap-px">
      <Button
        disabled={disabled}
        leftSection={(
          <IconCurrentLocation
            aria-hidden
            size={16}
          />
        )}
        classNames={{ root: `h-9! min-w-0 flex-1 rounded-r-none! px-2.5! text-[13px]! max-lg:h-11! ${INVERSE_BUTTON_CLASS}` }}
        onClick={onHere}
      >
        {t('atPlayhead')}
      </Button>
      <Menu
        position="bottom-end"
        width={220}
      >
        <Menu.Target>
          <ActionIcon
            disabled={disabled}
            aria-label={t('more')}
            className={`h-9! w-10! shrink-0 rounded-l-none! max-lg:h-11! max-lg:w-11! ${INVERSE_BUTTON_CLASS}`}
          >
            <IconChevronDown
              aria-hidden
              size={16}
            />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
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
            {t('onMap')}
          </Menu.Item>
          <Menu.Item
            leftSection={(
              <IconWorld
                aria-hidden
                size={16}
              />
            )}
            className={ITEM_CLASS}
            onClick={onCoordinate}
          >
            {t('coordinate')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  )
}
