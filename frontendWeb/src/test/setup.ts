import '@testing-library/jest-dom/vitest'
import '../i18n'
import { vi } from 'vitest'

// jsdom ne rend pas Leaflet et ne doit jamais appeler les serveurs de tuiles :
// le module est stubé globalement pour tous les tests, y compris les imports dynamiques.
vi.mock('leaflet', () => {
  type Listener = (...args: unknown[]) => void
  const mapListeners = new Map<string, Set<Listener>>()
  const mapInstance = {
    setView: vi.fn(() => mapInstance),
    invalidateSize: vi.fn(() => mapInstance),
    removeLayer: vi.fn(() => mapInstance),
    remove: vi.fn(),
    getBounds: vi.fn(() => ({ getSouth: () => 10, getNorth: () => 11, getWest: () => 10, getEast: () => 11 })),
    on: vi.fn((event: string, callback: Listener) => {
      const callbacks = mapListeners.get(event) ?? new Set<Listener>()
      callbacks.add(callback)
      mapListeners.set(event, callbacks)
      return mapInstance
    }),
    off: vi.fn((event: string, callback: Listener) => {
      mapListeners.get(event)?.delete(callback)
      return mapInstance
    }),
    emit: (event: string, ...args: unknown[]) => { mapListeners.get(event)?.forEach((callback) => callback(...args)) },
  }
  return {
    map: vi.fn(() => mapInstance),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    divIcon: vi.fn((options: unknown) => ({ options })),
    marker: vi.fn((latlng: [number, number]) => {
      const listeners = new Map<string, Set<Listener>>()
      let position = { lat: latlng[0], lng: latlng[1] }
      const marker = {
        latlng,
        addTo: vi.fn(() => marker),
        bindPopup: vi.fn(() => marker),
        on: vi.fn((event: string, callback: Listener) => {
          const callbacks = listeners.get(event) ?? new Set<Listener>()
          callbacks.add(callback)
          listeners.set(event, callbacks)
          return marker
        }),
        off: vi.fn(() => marker),
        setIcon: vi.fn(() => marker),
        getLatLng: vi.fn(() => position),
        setLatLng: vi.fn((next: { lat: number; lng: number }) => {
          position = { lat: next.lat, lng: next.lng }
          return marker
        }),
        emit: (event: string, ...args: unknown[]) => { listeners.get(event)?.forEach((callback) => callback(...args)) },
      }
      return marker
    }),
  }
})

if (!URL.createObjectURL) URL.createObjectURL = () => 'blob:photo-test'
if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {}
