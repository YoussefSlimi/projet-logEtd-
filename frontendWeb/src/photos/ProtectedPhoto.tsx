import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { photosApi } from '../api/client'
import { useAuth } from '../auth/AuthContext'

type ProtectedPhotoProps = {
  url?: string | null
  alt: string
  className?: string
  loading?: 'eager' | 'lazy'
}

/**
 * Les octets sont récupérés par fetch puis affichés via une URL objet révoquée au nettoyage.
 * Le JWT n'est ajouté que si une session existe ; les tuiles et fonds statiques ne passent jamais ici.
 */
export function ProtectedPhoto({ url, alt, className = '', loading = 'lazy' }: ProtectedPhotoProps) {
  const { accessToken } = useAuth()
  const { t } = useTranslation()
  const [src, setSrc] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | undefined
    setSrc(null)
    if (!url) { setStatus('idle'); return }
    setStatus('loading')
    void photosApi.bytes(url, accessToken ?? undefined).then((blob) => {
      if (cancelled) return
      objectUrl = URL.createObjectURL(blob)
      setSrc(objectUrl)
      setStatus('idle')
    }).catch(() => { if (!cancelled) setStatus('error') })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url, accessToken])

  if (src) return <img className={className || undefined} src={src} alt={alt} loading={loading}/>

  const kind = status === 'error' ? 'error' : status === 'loading' ? 'loading' : 'empty'
  return <div
    className={`photo-state photo-state--${kind}${className ? ` ${className}` : ''}`}
    data-photo-state={kind}
    role={status === 'error' ? 'alert' : 'img'}
    aria-label={status === 'error' ? undefined : alt}
  >{status === 'loading' ? t('photosLoading') : status === 'error' ? t('photosLoadError') : t('noListingPhoto')}</div>
}
