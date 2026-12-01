import type { MapBounds, MapPosition } from '../api/client'

export const MAP_BOUNDS_KEYS = ['minLat', 'maxLat', 'minLng', 'maxLng'] as const

/** Public coordinates and search bounds share the same 3-decimal contract. */
export const roundCoordinate = (value: number) => Math.round(value * 1000) / 1000

const round = roundCoordinate

/** Bbox optionnelle lue depuis l'URL : absente ou incomplète, elle ne filtre pas la recherche. */
export function boundsFromParams(params: URLSearchParams): MapBounds | null {
  const values = MAP_BOUNDS_KEYS.map((key) => {
    const raw = params.get(key)
    if (raw == null || raw.trim() === '') return null
    const value = Number(raw)
    return Number.isFinite(value) ? value : null
  })
  if (values.some((value) => value == null)) return null
  return { minLat: values[0]!, maxLat: values[1]!, minLng: values[2]!, maxLng: values[3]! }
}

export function boundsToParams(bounds: MapBounds): URLSearchParams {
  const params = new URLSearchParams()
  MAP_BOUNDS_KEYS.forEach((key) => params.set(key, String(round(bounds[key]))))
  return params
}

export function sameBounds(a: MapBounds | null, b: MapBounds | null): boolean {
  if (a == null || b == null) return a === b
  return MAP_BOUNDS_KEYS.every((key) => round(a[key]) === round(b[key]))
}

/** « Autour de moi » : une bbox carrée autour de la position navigateur, sans inventer de rayon serveur. */
export function boundsAround(position: MapPosition, halfSpan = 0.05): MapBounds {
  const span = Math.min(Math.max(halfSpan, 0.004), 0.05)
  return {
    minLat: round(position.latitude - span),
    maxLat: round(position.latitude + span),
    minLng: round(position.longitude - span),
    maxLng: round(position.longitude + span),
  }
}

/** Le centre de la vue cartographique, pas une position d'annonce : aucune coordonnée de logement n'est inventée. */
export const MONASTIR_VIEW: MapPosition = { latitude: 35.78, longitude: 10.81 }
