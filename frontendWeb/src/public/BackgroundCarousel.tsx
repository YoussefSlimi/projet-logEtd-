import { useEffect, useMemo, useState } from 'react'

export type BackgroundCarouselProps = { images: string[]; label: string; intervalMs?: number }

/** Fond photographique en rotation continue : aucun contrôle, aucune pause. */
export function BackgroundCarousel({ images, label, intervalMs = 6000 }: BackgroundCarouselProps) {
  const safeImages = useMemo(() => images.filter(Boolean), [images])
  const [index, setIndex] = useState(0)

  useEffect(() => {
    setIndex((current) => (safeImages.length ? current % safeImages.length : 0))
  }, [safeImages.length])

  useEffect(() => {
    if (safeImages.length < 2) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % safeImages.length), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs, safeImages.length])

  useEffect(() => {
    if (safeImages.length < 2) return
    const preload = new Image()
    preload.src = safeImages[(index + 1) % safeImages.length]
  }, [index, safeImages])

  if (!safeImages.length) return null
  const activeIndex = index % safeImages.length

  return (
    <div className="background-carousel" role="group" aria-label={label}>
      <img
        className="background-carousel__image"
        key={safeImages[activeIndex]}
        src={safeImages[activeIndex]}
        alt=""
        aria-hidden="true"
        width="1200"
        height="800"
        fetchPriority="high"
      />
    </div>
  )
}
