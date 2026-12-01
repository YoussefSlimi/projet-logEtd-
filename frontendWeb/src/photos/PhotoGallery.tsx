import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { ListingPhoto } from '../api/client'
import { ProtectedPhoto } from './ProtectedPhoto'
import '../styles/gallery.css'

type PhotoGalleryProps = {
  photos: ListingPhoto[]
  title: string
}

/**
 * Toutes les photos protégées d'une annonce : vignettes, navigation, agrandissement modal.
 * Les octets restent récupérés par ProtectedPhoto avec le Bearer, jamais par une URL d'image directe.
 */
export function PhotoGallery({ photos, title }: PhotoGalleryProps) {
  const { t } = useTranslation()
  const [activeIndex, setActiveIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const modalRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const count = photos.length
  const photoKey = photos.map((photo) => photo.id).join('|')

  useEffect(() => {
    setActiveIndex(0)
    setZoomed(false)
  }, [photoKey])

  const go = useCallback((delta: number) => {
    setActiveIndex((current) => (current + delta + count) % count)
  }, [count])

  /** En RTL, la flèche visuelle droite recule dans la séquence, comme le carousel. */
  const stepFor = (direction: number) => document.documentElement.dir === 'rtl' ? -direction : direction

  useEffect(() => {
    if (!zoomed) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setZoomed(false)
        return
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        go(stepFor(event.key === 'ArrowRight' ? 1 : -1))
        return
      }
      if (event.key === 'Tab') {
        const focusables = Array.from(modalRef.current?.querySelectorAll<HTMLElement>('button') ?? [])
        if (focusables.length === 0) return
        const first = focusables[0]!
        const last = focusables[focusables.length - 1]!
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      returnFocusRef.current?.focus()
    }
  }, [zoomed, go])

  if (count === 0) return null

  const active = photos[activeIndex]!
  const alt = t('listingPhotoAlt', { index: activeIndex + 1, title })
  const counter = t('photoCounter', { index: activeIndex + 1, total: count })
  const openZoom = (event: ReactMouseEvent<HTMLButtonElement>) => {
    returnFocusRef.current = event.currentTarget
    setZoomed(true)
  }

  return <div className="photo-gallery" role="group" aria-label={t('photoGalleryLabel', { title })}>
    <div className="photo-gallery__stage">
      <ProtectedPhoto className="photo-gallery__image" url={active.url} alt={alt} loading="eager"/>
      {count > 1 && <>
        <button className="photo-gallery__nav photo-gallery__nav--previous" type="button" aria-label={t('photoPrevious')} onClick={() => go(stepFor(-1))}>
          <span>{t('photoPreviousShort')}</span>
        </button>
        <button className="photo-gallery__nav photo-gallery__nav--next" type="button" aria-label={t('photoNext')} onClick={() => go(stepFor(1))}>
          <span>{t('photoNextShort')}</span>
        </button>
      </>}
      <button className="photo-gallery__zoom" type="button" aria-label={t('photoOpen', { index: activeIndex + 1, total: count })} onClick={openZoom}>
        <span aria-hidden="true">+</span>
      </button>
      <p className="photo-gallery__counter" aria-live="polite">{counter}</p>
    </div>

    {count > 1 && <ul className="photo-gallery__thumbs" aria-label={t('listingPhotos')}>
      {photos.map((photo, index) => (
        <li key={photo.id}>
          <button
            className={`photo-gallery__thumb${index === activeIndex ? ' is-active' : ''}`}
            type="button"
            aria-label={t('photoSelect', { index: index + 1, total: count })}
            aria-pressed={index === activeIndex}
            onClick={() => setActiveIndex(index)}
          >
            <ProtectedPhoto url={photo.url} alt={t('photoThumbAlt', { index: index + 1, total: count, title })}/>
          </button>
        </li>
      ))}
    </ul>}
    <p className="photo-gallery__caption">{t('listingPhotos')} · {count}</p>

    {zoomed && <div
      className="photo-gallery__modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('photoGalleryLabel', { title })}
      ref={modalRef}
      onMouseDown={(event) => { if (event.target === event.currentTarget) setZoomed(false) }}
    >
      <div className="photo-gallery__modal-inner">
        <button className="photo-gallery__close" type="button" aria-label={t('photoClose')} ref={closeRef} onClick={() => setZoomed(false)}>
          <span aria-hidden="true">×</span>
        </button>
        <ProtectedPhoto className="photo-gallery__modal-image" url={active.url} alt={alt} loading="eager"/>
        {count > 1 && <>
          <button className="photo-gallery__nav photo-gallery__nav--previous" type="button" aria-label={t('photoPrevious')} onClick={() => go(stepFor(-1))}>
            <span>{t('photoPreviousShort')}</span>
          </button>
          <button className="photo-gallery__nav photo-gallery__nav--next" type="button" aria-label={t('photoNext')} onClick={() => go(stepFor(1))}>
            <span>{t('photoNextShort')}</span>
          </button>
        </>}
        <p className="photo-gallery__counter" aria-live="polite">{counter}</p>
      </div>
    </div>}
  </div>
}
