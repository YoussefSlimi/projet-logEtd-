import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import * as L from 'leaflet'
import i18n from '../i18n'
import { ListingsMap } from './ListingsMap'

beforeEach(() => { vi.clearAllMocks() })
afterEach(async () => { cleanup(); document.documentElement.dir = 'ltr'; await i18n.changeLanguage('fr') })

type MockMap = { emit: (event: string, ...args: unknown[]) => void }
type MockMarker = { latlng: [number, number]; emit: (event: string, ...args: unknown[]) => void }

function lastMap(): MockMap {
  return vi.mocked(L.map).mock.results.at(-1)!.value as unknown as MockMap
}

describe('CARTE — composant Leaflet partagé', () => {
  it('charges des tuiles OpenStreetMap avec attribution et aucun en-tête d’autorisation', async () => {
    render(<ListingsMap ariaLabel="Carte de test"/>)
    expect(await screen.findByRole('application', { name: 'Carte de test' })).toBeInTheDocument()
    expect(L.tileLayer).toHaveBeenCalledWith(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      expect.objectContaining({ maxZoom: 19, attribution: expect.stringContaining('https://www.openstreetmap.org/copyright') }),
    )
    const options = vi.mocked(L.tileLayer).mock.calls[0][1] as Record<string, unknown>
    expect(options.className).toBe('listing-map__tiles')
    expect(options).not.toHaveProperty('headers')
    expect(options.attribution).toContain('OpenStreetMap')
    expect(lastMap().emit).toBeTypeOf('function')
  })

  it('pose un marqueur par point localisé et ignore les coordonnées absentes', async () => {
    render(<ListingsMap ariaLabel="Carte de test" points={[
      { id: 1, title: 'Studio', latitude: 35.786, longitude: 10.812 },
      { id: 2, title: 'Sans position', latitude: null, longitude: null },
    ]}/>)
    await screen.findByRole('application', { name: 'Carte de test' })
    expect(L.marker).toHaveBeenCalledTimes(1)
    expect(L.marker).toHaveBeenCalledWith([35.786, 10.812], expect.objectContaining({ title: 'Studio' }))
    expect(vi.mocked(L.divIcon).mock.calls[0][0]).toEqual(expect.objectContaining({
      iconSize: [30, 38], iconAnchor: [15, 37], html: expect.stringContaining('<svg'),
    }))
  })

  it('renvoie la bbox de la vue après un déplacement de carte', async () => {
    const onBoundsChanged = vi.fn()
    render(<ListingsMap ariaLabel="Carte de test" onBoundsChanged={onBoundsChanged}/>)
    await screen.findByRole('application', { name: 'Carte de test' })
    await act(async () => { lastMap().emit('moveend') })
    expect(onBoundsChanged).toHaveBeenCalledWith({ minLat: 10, maxLat: 11, minLng: 10, maxLng: 11 })
    expect(L.map).toHaveBeenCalledTimes(1)
  })

  it('renvoie une bbox autour de la zone cliquée sans confondre un déplacement avec un choix', async () => {
    const onAreaClick = vi.fn()
    const onBoundsChanged = vi.fn()
    render(<ListingsMap ariaLabel="Carte de test" onAreaClick={onAreaClick} onBoundsChanged={onBoundsChanged}/>)
    await screen.findByRole('application', { name: 'Carte de test' })
    await act(async () => { lastMap().emit('moveend') })
    expect(onBoundsChanged).toHaveBeenCalledTimes(1)
    expect(onAreaClick).not.toHaveBeenCalled()
    await act(async () => { lastMap().emit('click', { latlng: { lat: 35.8, lng: 10.8 } }) })
    expect(onAreaClick).toHaveBeenCalledWith({ minLat: 35.75, maxLat: 35.85, minLng: 10.75, maxLng: 10.85 })
  })

  it('désactive la sélection de zone en mode choix de position propriétaire', async () => {
    const onAreaClick = vi.fn()
    render(<ListingsMap ariaLabel="Choisir une position" pickMode onAreaClick={onAreaClick}/>)
    await screen.findByRole('application', { name: 'Choisir une position' })
    await act(async () => { lastMap().emit('click', { latlng: { lat: 35.8, lng: 10.8 } }) })
    expect(onAreaClick).not.toHaveBeenCalled()
  })

  it('sélectionne le marqueur cliqué sans ouvrir la fiche automatiquement', async () => {
    const onSelect = vi.fn()
    render(<ListingsMap ariaLabel="Carte de test" points={[{ id: 7, title: 'Chambre', latitude: 35.7, longitude: 10.8 }]} onSelect={onSelect}/>)
    await screen.findByRole('application', { name: 'Carte de test' })
    const marker = vi.mocked(L.marker).mock.results[0].value as unknown as MockMarker
    await act(async () => { marker.emit('click') })
    expect(onSelect).toHaveBeenCalledWith(7)
  })

  it('permet de choisir puis de déplacer une position côté propriétaire', async () => {
    const onPick = vi.fn()
    const { rerender } = render(<ListingsMap ariaLabel="Choisir une position" pickMode onPick={onPick}/>)
    await screen.findByRole('application', { name: 'Choisir une position' })
    await act(async () => { lastMap().emit('click', { latlng: { lat: 35.801234567, lng: 10.789876543 } }) })
    expect(onPick).toHaveBeenCalledWith({ latitude: 35.801234567, longitude: 10.789876543 })
    const position = onPick.mock.calls[0][0] as { latitude: number; longitude: number }
    rerender(<ListingsMap ariaLabel="Choisir une position" pickMode picked={position} onPick={onPick}/>)
    await vi.waitFor(() => expect(L.marker).toHaveBeenCalledWith([35.801234567, 10.789876543], expect.objectContaining({ draggable: true })))
    const marker = vi.mocked(L.marker).mock.results.at(-1)!.value as unknown as MockMarker & { setLatLng: (position: { lat: number; lng: number }) => void }
    marker.setLatLng({ lat: 35.9, lng: 10.9 })
    await act(async () => { marker.emit('dragend') })
    expect(onPick).toHaveBeenLastCalledWith({ latitude: 35.9, longitude: 10.9 })
  })

  it('affiche un état vide ou d’erreur sans inventer de marqueur', async () => {
    const { rerender } = render(<ListingsMap ariaLabel="Carte de test" statusMessage="Aucun logement localisé dans cette zone."/>)
    expect(await screen.findByRole('status')).toHaveTextContent('Aucun logement localisé dans cette zone.')
    expect(L.marker).not.toHaveBeenCalled()
    rerender(<ListingsMap ariaLabel="Carte de test" statusMessage="Les points de la carte ne peuvent pas être chargés." statusRole="alert"/>)
    expect(await screen.findByRole('alert')).toHaveTextContent('Les points de la carte ne peuvent pas être chargés.')
  })

  it('reste lisible en arabe avec une direction RTL', async () => {
    await i18n.changeLanguage('ar')
    document.documentElement.dir = 'rtl'
    render(<ListingsMap ariaLabel="خريطة السكن" statusMessage={i18n.t('mapEmpty')}/>)
    expect(await screen.findByRole('application', { name: 'خريطة السكن' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('لا يوجد سكن محدد في هذه المنطقة.')
    expect(document.documentElement.dir).toBe('rtl')
  })
})
