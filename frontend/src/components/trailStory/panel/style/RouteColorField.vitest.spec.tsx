import { MantineProvider } from '@mantine/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ShareColor } from '@/lib/shareImage/types'
import { RouteColorField } from './RouteColorField'
import messages from '../../../../../messages/en-US.json'

const CUSTOM: ShareColor = {
  kind: 'custom',
  value: '#123456',
}

function renderField(props: Partial<React.ComponentProps<typeof RouteColorField>> = {}) {
  const onChange = vi.fn()
  render(
    <NextIntlClientProvider
      locale="en-US"
      messages={messages}
    >
      <MantineProvider>
        <RouteColorField
          color={CUSTOM}
          onChange={onChange}
          {...props}
        />
      </MantineProvider>
    </NextIntlClientProvider>,
  )
  return {
    onChange,
    swatch: screen.getByRole<HTMLButtonElement>('button', { name: 'Custom color' }),
  }
}

describe('route color field', () => {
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
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('keeps the dropper on a selected custom color', () => {
    const { swatch } = renderField()
    expect(swatch.getAttribute('aria-pressed')).toBe('true')
    expect(swatch.querySelector('.tabler-icon-color-picker')).not.toBeNull()
  })

  it.each([
    ['#123456', 'text-white'],
    ['#C8E6C9', 'text-black'],
    ['#00FFFF', 'text-black'],
  ])('shows a dropper that can be seen on %s', (value, className) => {
    const { swatch } = renderField({
      color: {
        kind: 'custom',
        value,
      },
    })
    expect(swatch.querySelector('.tabler-icon-color-picker')?.classList.contains(className)).toBe(true)
  })

  it('does not select the custom swatch while the color is inherited', () => {
    const { swatch } = renderField({
      inherited: {
        color: CUSTOM,
        label: 'Follow the route',
        active: true,
        onSelect: () => {},
      },
    })
    expect(swatch.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Follow the route' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('offers retro colors, and marks the picked one instead of the custom swatch', () => {
    const { onChange } = renderField()
    fireEvent.click(screen.getByRole('button', { name: 'Red' }))
    expect(onChange).toHaveBeenCalledWith({
      kind: 'custom',
      value: '#C8553D',
    })
    cleanup()

    const { swatch } = renderField({
      color: {
        kind: 'custom',
        value: '#c8553d',
      },
    })
    expect(screen.getByRole('button', { name: 'Red' }).getAttribute('aria-pressed')).toBe('true')
    expect(swatch.getAttribute('aria-pressed')).toBe('false')
  })

  it('applies a valid hex color only', async () => {
    const { swatch, onChange } = renderField()
    fireEvent.click(swatch)
    expect(onChange).not.toHaveBeenCalled()
    const input = await screen.findByRole('textbox', { name: 'Hex color' })
    fireEvent.change(input, { target: { value: '#12' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: '#ff8800' } })
    expect(onChange).toHaveBeenCalledWith({
      kind: 'custom',
      value: '#FF8800',
    })
  })

  it('closes the popover on Escape and returns the focus to the swatch', async () => {
    const { swatch } = renderField()
    fireEvent.click(swatch)
    const input = await screen.findByRole('textbox', { name: 'Hex color' })
    input.focus()
    fireEvent.keyDown(window, { key: 'Escape' })
    await vi.waitFor(() => expect(screen.queryByRole('textbox', { name: 'Hex color' })).toBeNull())
    expect(document.activeElement).toBe(swatch)
  })

  it('cannot be opened while disabled', () => {
    const { swatch } = renderField({ disabled: true })
    expect(swatch.disabled).toBe(true)
    fireEvent.click(swatch)
    expect(screen.queryByRole('textbox', { name: 'Hex color' })).toBeNull()
  })

  // By label rather than by role: jsdom has no layout, so Mantine soon hides the dropdown as detached from its swatch.
  it('applies a palette swatch and stays open', async () => {
    const { swatch, onChange } = renderField()
    fireEvent.click(swatch)
    fireEvent.click(await screen.findByLabelText('Vivid Red'))
    expect(onChange).toHaveBeenCalledWith({
      kind: 'custom',
      value: '#FA5252',
    })
    expect(swatch.parentElement?.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByLabelText('Vivid Red')).not.toBeNull()
  })

  it('marks the swatch of the color in effect, whatever its case', async () => {
    const { swatch } = renderField({
      color: {
        kind: 'custom',
        value: '#fd7e14',
      },
    })
    fireEvent.click(swatch)
    expect((await screen.findByLabelText('Vivid Orange')).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByLabelText('Retro Orange').getAttribute('aria-pressed')).toBe('false')
  })

  it('switches pages and remembers the last one', async () => {
    const { swatch } = renderField()
    fireEvent.click(swatch)
    fireEvent.click(await screen.findByLabelText('Free pick'))
    expect(screen.queryByLabelText('Vivid Red')).toBeNull()
    cleanup()

    fireEvent.click(renderField().swatch)
    const radio = await screen.findByLabelText<HTMLInputElement>('Free pick')
    expect(radio.checked).toBe(true)
    expect(screen.queryByLabelText('Vivid Red')).toBeNull()
  })
})
