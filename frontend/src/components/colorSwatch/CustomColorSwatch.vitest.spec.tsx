import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { CustomColorSwatch } from './CustomColorSwatch'
import messages from '../../../messages/en-US.json'

describe('custom color swatch without palettes', () => {
  beforeAll(() => {
    window.matchMedia ??= () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList
    window.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })
  afterEach(cleanup)

  it('has no page switch and no swatches', async () => {
    render(
      <NextIntlClientProvider
        locale="en-US"
        messages={messages}
      >
        <MantineProvider>
          <CustomColorSwatch
            selected
            color={{
              kind: 'custom',
              value: '#123456',
            }}
            label="Custom color"
            size={30}
            onChange={() => {}}
          />
        </MantineProvider>
      </NextIntlClientProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Custom color' }))
    expect(await screen.findByRole('textbox', { name: 'Hex color' })).not.toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('group')).toBeNull()
  })
})
