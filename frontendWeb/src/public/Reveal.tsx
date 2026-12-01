import { createElement, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ElementType, HTMLAttributes, ReactNode } from 'react'

type RevealProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType
  children: ReactNode
  /** Délai en millisecondes avant l'apparition, pour décaler des blocs voisins. */
  delay?: number
}

const REVEAL_DELAY_PROPERTY = '--reveal-delay'

/**
 * Révèle son contenu quand il entre dans la fenêtre.
 * Le contenu reste dans le DOM et lisible par les technologies d'assistance :
 * seules l'opacité et la translation changent. Si l'observateur est absent
 * ou si l'utilisateur préfère réduire les animations, le bloc est affiché aussitôt.
 */
export function Reveal({ as = 'div', children, className, delay = 0, style, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    const reduceMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const revealStyle = delay > 0
    ? ({ ...style, [REVEAL_DELAY_PROPERTY]: `${delay}ms` } as CSSProperties)
    : style

  return createElement(
    as,
    {
      ...rest,
      ref,
      className: ['reveal', visible ? 'reveal--visible' : '', className].filter(Boolean).join(' '),
      style: revealStyle,
    },
    children,
  )
}
