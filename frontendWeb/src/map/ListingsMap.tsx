import { useEffect, useRef, useState } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useTranslation } from 'react-i18next'
import type { MapBounds, MapListing, MapPosition } from '../api/client'
import { MONASTIR_VIEW, roundCoordinate } from './geo'
import { ProtectedPhoto } from '../photos/ProtectedPhoto'
import '../styles/map.css'

/** Points déjà filtrés et arrondis par le backend : aucune coordonnée n'est calculée ici. */
export type MapMarker = Pick<MapListing, 'id' | 'title' | 'latitude' | 'longitude'> & {
  city?: string | null
  district?: string | null
  price?: number | null
  photoUrl?: string | null
}

export type ListingsMapProps = {
  points?: MapMarker[]
  ariaLabel: string
  className?: string
  center?: MapPosition | null
  zoom?: number
  selectedId?: number | null
  onSelect?: (id: number) => void
  onBoundsChanged?: (bounds: MapBounds) => void
  /** Exploration active : un clic sur la carte définit la zone d'exemples à afficher dans la recherche. */
  onAreaClick?: (bounds: MapBounds) => void
  detailHref?: (id: number) => string
  showSelectedCard?: boolean
  statusMessage?: string
  statusRole?: 'status' | 'alert'
  pickMode?: boolean
  picked?: MapPosition | null
  onPick?: (position: MapPosition) => void
}

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
/** Attribution OSM obligatoire : texte légal, non traduit. */
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

/**
 * Carte réelle Leaflet + tuiles OpenStreetMap (licences BSD-2 / ODbL), chargée en lazy par les pages.
 * Le Bearer n'est jamais envoyé ici : les points proviennent du backend et les tuiles sont publiques.
 */
export function ListingsMap({
  points = [], ariaLabel, className, center, zoom, selectedId, onSelect, onBoundsChanged, onAreaClick,
  detailHref, showSelectedCard = true, statusMessage, statusRole = 'status', pickMode = false, picked, onPick,
}: ListingsMapProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.Marker[]>([])
  const pickMarkerRef = useRef<L.Marker | null>(null)
  const callbacks = useRef({ onBoundsChanged, onAreaClick, onSelect, onPick })
  const [dismissedCardId, setDismissedCardId] = useState<number | null>(null)
  callbacks.current = { onBoundsChanged, onAreaClick, onSelect, onPick }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [center?.latitude ?? MONASTIR_VIEW.latitude, center?.longitude ?? MONASTIR_VIEW.longitude],
      zoom: zoom ?? 12,
      zoomControl: true,
    })
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION, className: 'listing-map__tiles' }).addTo(map)
    map.invalidateSize()
    const handleMove = () => {
      const bounds = map.getBounds()
      callbacks.current.onBoundsChanged?.({
        minLat: bounds.getSouth(), maxLat: bounds.getNorth(),
        minLng: bounds.getWest(), maxLng: bounds.getEast(),
      })
    }
    map.on('moveend', handleMove)
    const handlePick = (event: L.LeafletMouseEvent) => {
      callbacks.current.onPick?.({ latitude: event.latlng.lat, longitude: event.latlng.lng })
    }
    if (pickMode) map.on('click', handlePick)
    mapRef.current = map
    return () => {
      map.off('moveend', handleMove)
      if (pickMode) map.off('click', handlePick)
      map.remove()
      mapRef.current = null
      markersRef.current = []
      pickMarkerRef.current = null
    }
    // La carte est créée une seule fois ; les changements de points sont gérés par les effets ci-dessous.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Leaflet mesure son conteneur au montage : un resize ou une panneau qui s'ouvre doit recalculer la taille. */
  useEffect(() => {
    const map = mapRef.current
    const node = containerRef.current
    if (!map || !node) return
    const refresh = () => map.invalidateSize({ pan: false })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh)
    observer?.observe(node)
    window.addEventListener('resize', refresh)
    refresh()
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', refresh)
    }
  }, [])

  /** Une zone cliquée devient un périmètre de recherche, jamais une coordonnée d'annonce inventée. */
  useEffect(() => {
    const map = mapRef.current
    if (!map || !onAreaClick || pickMode) return
    const handleAreaClick = (event: L.LeafletMouseEvent) => {
      const view = map.getBounds()
      const step = (span: number) => Math.max(0.004, Math.min(span / 4, 0.05))
      const latStep = step(view.getNorth() - view.getSouth())
      const lngStep = step(view.getEast() - view.getWest())
      callbacks.current.onAreaClick?.({
        minLat: roundCoordinate(event.latlng.lat - latStep),
        maxLat: roundCoordinate(event.latlng.lat + latStep),
        minLng: roundCoordinate(event.latlng.lng - lngStep),
        maxLng: roundCoordinate(event.latlng.lng + lngStep),
      })
    }
    map.on('click', handleAreaClick)
    return () => { map.off('click', handleAreaClick) }
  }, [onAreaClick, pickMode])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !center) return
    map.setView([center.latitude, center.longitude], zoom ?? 14, { animate: false })
  }, [center?.latitude, center?.longitude, zoom])

  const pointsKey = points.map((point) => `${point.id}:${point.latitude}:${point.longitude}:${point.id === selectedId}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((marker) => map.removeLayer(marker))
    markersRef.current = []
    if (pickMode) return
    for (const point of points) {
      if (point.latitude == null || point.longitude == null) continue
      const icon = L.divIcon({
        className: `listing-map__pin${point.id === selectedId ? ' is-selected' : ''}`,
        html: '<span aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M3 10.5 12 3l9 7.5v10a.5.5 0 0 1-.5.5H15v-6h-6v6H3.5a.5.5 0 0 1-.5-.5z"/></svg></span>',
        iconSize: [30, 38],
        iconAnchor: [15, 37],
      })
      const marker = L.marker([point.latitude, point.longitude], {
        icon, keyboard: true, title: point.title,
      })
      marker.on('click', () => {
        setDismissedCardId(null)
        callbacks.current.onSelect?.(point.id)
      })
      marker.addTo(map)
      markersRef.current.push(marker)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey, pickMode])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !pickMode) return
    if (pickMarkerRef.current) map.removeLayer(pickMarkerRef.current)
    pickMarkerRef.current = null
    if (!picked) return
    const marker = L.marker([picked.latitude, picked.longitude], {
      draggable: true,
      keyboard: true,
      icon: L.divIcon({ className: 'listing-map__pin is-selected', html: '<span aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M3 10.5 12 3l9 7.5v10a.5.5 0 0 1-.5.5H15v-6h-6v6H3.5a.5.5 0 0 1-.5-.5z"/></svg></span>', iconSize: [30, 38], iconAnchor: [15, 37] }),
    })
    marker.bindPopup(t('mapPickedPosition'))
    marker.on('dragend', () => {
      const position = marker.getLatLng()
      callbacks.current.onPick?.({ latitude: position.lat, longitude: position.lng })
    })
    marker.addTo(map)
    pickMarkerRef.current = marker
  }, [pickMode, picked?.latitude, picked?.longitude, t])

  return <div className={`listing-map${className ? ` ${className}` : ''}`} data-slot="listing-map">
    <div ref={containerRef} className="listing-map__canvas" role="application" aria-label={ariaLabel}/>
    {showSelectedCard && points.find((point) => point.id === selectedId && point.id !== dismissedCardId) && (() => {
      const selectedPoint = points.find((point) => point.id === selectedId)!
      const place = [selectedPoint.district, selectedPoint.city].filter(Boolean).join(', ')
      const price = selectedPoint.price == null ? '' : new Intl.NumberFormat(document.documentElement.lang || 'fr-FR').format(selectedPoint.price) + ' ' + t('millimes')
      return <article className="listing-map__listing-card" aria-live="polite">
        <button className="listing-map__card-close" type="button" aria-label={t('mapCloseCard')} onClick={() => setDismissedCardId(selectedPoint.id)}>×</button>
        <ProtectedPhoto className="listing-map__card-photo" url={selectedPoint.photoUrl} alt={t('listingPhotoAlt', { index: 1, title: selectedPoint.title })}/>
        <strong>{selectedPoint.title}</strong>
        {place && <span>{place}</span>}
        {price && <b>{price}</b>}
        {detailHref && <a href={detailHref(selectedPoint.id)}>{t('mapOpenListing')}</a>}
      </article>
    })()}
    {statusMessage && <p className="listing-map__status" role={statusRole}>{statusMessage}</p>}
  </div>
}

export default ListingsMap
