import { ColorSwatch, SegmentedControl, UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { NAV_SEGMENT_CLASSES } from '@/app/components/navSegments'
import type { IconMarkerStyle } from '@/lib/trailStory/noteMarkerDraw'
import type { FigureSize, MapTone, ModelColor } from '../types'

interface Props {
  style: IconMarkerStyle;
  color: ModelColor;
  palette: readonly string[];
  tone: MapTone;
  size: FigureSize;
  onStyleChange: (style: IconMarkerStyle) => void;
  onColorChange: (color: ModelColor) => void;
  onToneChange: (tone: MapTone) => void;
  onSizeChange: (size: FigureSize) => void;
}

const SELECTED_RING = 'outline-2 outline-offset-2 outline-(--surface-inverse) outline-solid'

export function NoteModelControls({ style, color, palette, tone, size, onStyleChange, onColorChange, onToneChange, onSizeChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <SegmentedControl
        aria-label="Marker style"
        classNames={NAV_SEGMENT_CLASSES}
        value={style}
        data={[
          {
            value: 'model',
            label: 'Model',
          },
          {
            value: 'sticker',
            label: 'Sticker',
          },
          {
            value: 'patch',
            label: 'Patch',
          },
        ]}
        onChange={value => onStyleChange(value as IconMarkerStyle)}
      />
      <div
        role="group"
        aria-label="Note color"
        className="flex flex-wrap items-center gap-2.5"
      >
        <UnstyledButton
          aria-pressed={color === 'mixed'}
          className={clsx(
            'h-7 rounded-full! border border-(--mantine-color-default-border) px-3! text-sm!',
            color === 'mixed' && 'border-(--surface-inverse)! bg-(--surface-inverse)! text-(--text-inverse)!',
          )}
          onClick={() => onColorChange('mixed')}
        >
          Mixed
        </UnstyledButton>
        {palette.map(swatch => (
          <ColorSwatch
            key={swatch}
            component="button"
            type="button"
            size={24}
            color={swatch}
            aria-label={`Color ${swatch}`}
            aria-pressed={color === swatch}
            className={clsx('cursor-pointer', color === swatch && SELECTED_RING)}
            onClick={() => onColorChange(swatch)}
          />
        ))}
      </div>
      <SegmentedControl
        aria-label="Map background"
        classNames={NAV_SEGMENT_CLASSES}
        value={tone}
        data={[
          {
            value: 'light',
            label: 'Light map',
          },
          {
            value: 'dark',
            label: 'Dark map',
          },
        ]}
        onChange={value => onToneChange(value as MapTone)}
      />
      <SegmentedControl
        aria-label="Model size"
        classNames={NAV_SEGMENT_CLASSES}
        value={size}
        data={[
          {
            value: 'large',
            label: 'Large',
          },
          {
            value: 'video',
            label: 'In video (70px)',
          },
        ]}
        onChange={value => onSizeChange(value as FigureSize)}
      />
    </div>
  )
}
