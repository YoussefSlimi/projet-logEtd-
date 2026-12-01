import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '../i18n'
import { BackgroundCarousel } from './BackgroundCarousel'

const images = ['/backgrounds/light/e1d699bd850a4f824939006227a98420.jpg', '/backgrounds/light/0afa0fd91c70f62a9617bf2c49564c68.jpg', '/backgrounds/light/99cfb1afeba9c993e55223b4c7f786d8.jpg']

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.documentElement.dir = 'ltr'
  void i18n.changeLanguage('fr')
})

describe('BackgroundCarousel', () => {
  it('advances one visible image at a time and preloads only the next image', () => {
    vi.useFakeTimers()
    const preloaded: string[] = []
    const OriginalImage = globalThis.Image
    vi.stubGlobal('Image', class MockImage {
      set src(value: string) { preloaded.push(value) }
    } as unknown as typeof Image)

    render(<BackgroundCarousel images={images} label="Scenes" intervalMs={6000} />)
    const group = screen.getByRole('group', { name: 'Scenes' })
    expect(group.querySelectorAll('img')).toHaveLength(1)
    expect(group.querySelector('img')).toHaveAttribute('src', images[0])
    expect(group.querySelector('img')).toHaveAttribute('aria-hidden', 'true')
    expect(preloaded).toEqual([images[1]])

    act(() => { vi.advanceTimersByTime(6000) })
    expect(group.querySelectorAll('img')).toHaveLength(1)
    expect(group.querySelector('img')).toHaveAttribute('src', images[1])
    expect(preloaded).toEqual([images[1], images[2]])

    vi.stubGlobal('Image', OriginalImage)
  })

  it('keeps rotating without pause, previous or next controls', () => {
    vi.useFakeTimers()
    render(<BackgroundCarousel images={images} label="Scenes" intervalMs={6000} />)
    const group = screen.getByRole('group', { name: 'Scenes' })

    expect(group.querySelectorAll('button')).toHaveLength(0)
    act(() => { vi.advanceTimersByTime(12000) })
    expect(group.querySelector('img')).toHaveAttribute('src', images[2])
    act(() => { vi.advanceTimersByTime(6000) })
    expect(group.querySelector('img')).toHaveAttribute('src', images[0])
  })

  it('keeps the rotation running even when reduced motion is requested', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'), media: query,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })))

    render(<BackgroundCarousel images={images} label="Scenes" intervalMs={6000} />)
    const group = screen.getByRole('group', { name: 'Scenes' })
    act(() => { vi.advanceTimersByTime(12000) })
    expect(group.querySelector('img')).toHaveAttribute('src', images[2])
  })

  it('renders one decorative local image with an Arabic label in RTL', async () => {
    document.documentElement.dir = 'rtl'
    await act(async () => { await i18n.changeLanguage('ar') })
    render(<BackgroundCarousel images={images} label="مشاهد" />)
    const group = screen.getByRole('group', { name: 'مشاهد' })

    expect(group.querySelectorAll('img')).toHaveLength(1)
    expect(group.querySelector('img')).toHaveAttribute('aria-hidden', 'true')
    expect(group.querySelectorAll('button')).toHaveLength(0)
  })
})
