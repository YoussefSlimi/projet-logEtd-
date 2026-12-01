import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { ProtectedPhoto } from './ProtectedPhoto'

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear() })

function seedTenant() {
  localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'tenant-access', refreshToken: 'tenant-refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }))
}

function renderPhoto(url?: string | null) {
  return render(<MemoryRouter><AuthProvider><ProtectedPhoto url={url} alt="Photo de l’annonce Studio"/></AuthProvider></MemoryRouter>)
}

const photoResponse = () => new Response(new Blob(['octets'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } })

describe('ARR-04 protected photos', () => {
  it('fetches the bytes with the Bearer header and revokes the object URL on unmount', async () => {
    seedTenant()
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:listing-photo')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(photoResponse())
    const view = renderPhoto('/api/v1/listings/10/photos/7')

    expect(await screen.findByAltText('Photo de l’annonce Studio')).toHaveAttribute('src', 'blob:listing-photo')
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('/api/v1/listings/10/photos/7')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tenant-access')
    expect(init?.cache).toBe('no-store')
    expect(create).toHaveBeenCalledOnce()

    view.unmount()
    expect(revoke).toHaveBeenCalledWith('blob:listing-photo')
  })

  it('fetches a published photo anonymously without any Authorization header', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(photoResponse())
    renderPhoto('/api/v1/listings/10/photos/7')
    expect(await screen.findByAltText('Photo de l’annonce Studio')).toHaveAttribute('src', 'blob:photo-test')
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(false)
  })

  it('reports a missing photo without calling the API', () => {
    seedTenant()
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    renderPhoto(null)
    expect(screen.getByText('Aucune photo fournie pour cette annonce.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a failed photo request without exposing the server error', async () => {
    seedTenant()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 404 }))
    renderPhoto('/api/v1/listings/10/photos/7')
    expect(await screen.findByRole('alert')).toHaveTextContent('Les photos de cette annonce ne peuvent pas être chargées.')
  })

  it('never sends the Bearer token to an absolute URL', async () => {
    seedTenant()
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    renderPhoto('https://example.test/photo.jpg')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('revokes the previous object URL when the photo changes', async () => {
    seedTenant()
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second')
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => photoResponse())
    const view = renderPhoto('/api/v1/listings/10/photos/7')
    await screen.findByAltText('Photo de l’annonce Studio')
    view.rerender(<MemoryRouter><AuthProvider><ProtectedPhoto url="/api/v1/listings/10/photos/8" alt="Photo de l’annonce Studio"/></AuthProvider></MemoryRouter>)
    await waitFor(() => expect(screen.getByAltText('Photo de l’annonce Studio')).toHaveAttribute('src', 'blob:second'))
    expect(revoke).toHaveBeenCalledWith('blob:first')
  })
})
