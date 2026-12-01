import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Reveal } from './Reveal'

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = []
  private readonly callback: IntersectionObserverCallback
  private readonly elements = new Set<Element>()

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
    MockIntersectionObserver.instances.push(this)
  }

  observe(element: Element) { this.elements.add(element) }
  unobserve(element: Element) { this.elements.delete(element) }
  disconnect() { this.elements.clear() }
  takeRecords(): IntersectionObserverEntry[] { return [] }

  enter() {
    const entries = [...this.elements].map((target) => ({
      target,
      isIntersecting: true,
      intersectionRatio: 1,
    })) as IntersectionObserverEntry[]
    this.callback(entries, this as unknown as IntersectionObserver)
  }
}

afterEach(() => {
  cleanup()
  MockIntersectionObserver.instances = []
  vi.unstubAllGlobals()
})

describe('Reveal', () => {
  it('affiche aussitôt le contenu quand IntersectionObserver est absent', async () => {
    render(<Reveal as="section" aria-label="Bloc de démonstration"><p>Description</p></Reveal>)

    const block = screen.getByRole('region', { name: 'Bloc de démonstration' })
    expect(block).toHaveClass('reveal')
    await waitFor(() => expect(block).toHaveClass('reveal--visible'))
  })

  it('révèle le bloc seulement quand il entre dans la fenêtre', () => {
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    render(<Reveal as="section" aria-label="Bloc de démonstration"><p>Description</p></Reveal>)

    const block = screen.getByRole('region', { name: 'Bloc de démonstration' })
    expect(block).toHaveClass('reveal')
    expect(block).not.toHaveClass('reveal--visible')

    act(() => { MockIntersectionObserver.instances[0].enter() })
    expect(block).toHaveClass('reveal--visible')
  })

  it('reporte le délai dans une propriété personnalisée', async () => {
    render(<Reveal as="section" aria-label="Bloc de démonstration" delay={120}><p>Description</p></Reveal>)

    const block = screen.getByRole('region', { name: 'Bloc de démonstration' })
    expect(block.style.getPropertyValue('--reveal-delay')).toBe('120ms')
    await waitFor(() => expect(block).toHaveClass('reveal--visible'))
  })
})
