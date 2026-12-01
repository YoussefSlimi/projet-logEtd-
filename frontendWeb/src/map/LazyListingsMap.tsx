import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import type { ListingsMapProps } from './ListingsMap'

/** Leaflet et ses tuiles ne sont chargés qu'avec la carte, jamais dans le chunk initial. */
const ListingsMap = lazy(() => import('./ListingsMap').then((module) => ({ default: module.ListingsMap })))

export function LazyListingsMap(props: ListingsMapProps) {
  const { t } = useTranslation()
  return <Suspense fallback={<div className="listing-map listing-map--loading" data-slot="listing-map" role="status" aria-label={props.ariaLabel}>{t('mapLoading')}</div>}><ListingsMap {...props}/></Suspense>
}

export type { ListingsMapProps, MapMarker } from './ListingsMap'
