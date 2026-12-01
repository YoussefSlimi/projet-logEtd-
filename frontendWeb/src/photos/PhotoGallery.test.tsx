import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import type { ListingPhoto } from '../api/client'
import { PhotoGallery } from './PhotoGallery'

const title = 'Studio campus Monastir'
const photos: ListingPhoto[] = [1, 2, 3].map((id) => ({ id, url: `/api/v1/listings/10/photos/${id}`, sortOrder: id - 1 }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
  document.documentElement.dir = 'ltr'
})

function seedTenant() {
  localStorage.setItem('logetd.session', JSON.stringify({
    accessToken: 'tenant-access',
    refreshToken: 'tenant-refresh',
    tokenType: 'Bearer',
    expiresIn: 900,
    user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' },
  }))
}

function renderGallery() {
  seedTenant()
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    if (/\/api\/v1\/listings\/\d+\/photos\/\d+/.test(String(input))) {
      return new Response(new Blob(['img'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } })
    }
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  return render(<MemoryRouter><AuthProvider><PhotoGallery photos={photos} title={title}/></AuthProvider></MemoryRouter>)
}

describe('GALERIE — toutes les photos d’une annonce', () => {
  it('rend chaque photo accessible par une vignette et une navigation', async () => {
    renderGallery()
    expect(await screen.findByAltText(`Photo 1 de l’annonce ${title}`)).toHaveAttribute('src', 'blob:photo-test')
    expect(screen.getByText('Photo 1 sur 3')).toBeInTheDocument()
    expect(screen.getByText('Photos de l’annonce · 3')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Voir la photo/ })).toHaveLength(3)

    await userEvent.click(screen.getByRole('button', { name: 'Voir la photo 2 sur 3' }))
    expect(await screen.findByAltText(`Photo 2 de l’annonce ${title}`)).toBeInTheDocument()
    expect(screen.getByText('Photo 2 sur 3')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Photo suivante' }))
    expect(screen.getByText('Photo 3 sur 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Photo précédente' }))
    expect(screen.getByText('Photo 2 sur 3')).toBeInTheDocument()
  })

  it('agrandit la photo, navigue au clavier et rend le focus au bouton d’origine', async () => {
    renderGallery()
    await screen.findByAltText(`Photo 1 de l’annonce ${title}`)
    await userEvent.click(screen.getByRole('button', { name: 'Agrandir la photo 1 sur 3' }))

    const dialog = screen.getByRole('dialog')
    const close = within(dialog).getByRole('button', { name: 'Fermer la galerie de photos' })
    expect(close).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(within(dialog).getByText('Photo 2 sur 3')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agrandir la photo 2 sur 3' })).toHaveFocus()
  })

  it('inverse le sens des flèches en RTL', async () => {
    document.documentElement.dir = 'rtl'
    renderGallery()
    await screen.findByAltText(`Photo 1 de l’annonce ${title}`)
    await userEvent.click(screen.getByRole('button', { name: 'Agrandir la photo 1 sur 3' }))
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('dialog')).toHaveTextContent('Photo 3 sur 3')
  })
})
