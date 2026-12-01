import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { ThemeModeProvider } from '../themeMode'
import { AppShell } from './AppShell'
import { createAppTheme } from '../theme'

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear() })

describe('F8 shared app shell', () => {
  it('selects matching MUI layout directions', () => {
    expect(createAppTheme('ltr').direction).toBe('ltr')
    expect(createAppTheme('rtl').direction).toBe('rtl')
    expect(createAppTheme('rtl').palette.primary.main).toBe('var(--color-action)')
    expect(createAppTheme('rtl', 'light').palette.mode).toBe('light')
    expect(createAppTheme('ltr', 'dark').palette.mode).toBe('dark')
  })

  it('expose un contrôle de thème accessible en haut du shell', async () => {
    render(<MemoryRouter initialEntries={['/listings']}><ThemeModeProvider><AuthProvider><AppShell/></AuthProvider></ThemeModeProvider></MemoryRouter>)

    const toggle = screen.getByRole('button', { name: 'Activer le thème clair' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Activer le thème sombre' })).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('ouvre le compte en cliquant sur le nom de l’utilisateur connecté', () => {
    localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: 'masked', email: 'tenant@example.test', fullName: 'Locataire', role: 'TENANT', status: 'ACTIVE' } }))
    render(<MemoryRouter initialEntries={['/listings']}><ThemeModeProvider><AuthProvider><AppShell/></AuthProvider></ThemeModeProvider></MemoryRouter>)

    expect(screen.getByRole('link', { name: 'Locataire' })).toHaveAttribute('href', '/account')
  })

  it('marks the current role destination and purges only logetd state on logout', async () => {
    localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: 'masked', email: 'tenant@example.test', fullName: 'Locataire', role: 'TENANT', status: 'ACTIVE' } }))
    localStorage.setItem('logetd.tenant-bookings.4', '[{"id":12}]')
    localStorage.setItem('logetd.owner-listings.4', '["7"]')
    localStorage.setItem('unrelated.preference', 'keep')
    sessionStorage.setItem('logetd.payment-declare.4.12', 'key')
    sessionStorage.setItem('unrelated.tab', 'keep')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    render(<MemoryRouter initialEntries={['/tenant/bookings']}><ThemeModeProvider><AuthProvider><AppShell/></AuthProvider></ThemeModeProvider></MemoryRouter>)

    expect(screen.getByRole('link', { name: 'Réservations' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
    await waitFor(() => expect(localStorage.getItem('logetd.session')).toBeNull())
    expect(localStorage.getItem('logetd.tenant-bookings.4')).toBeNull()
    expect(sessionStorage.getItem('logetd.payment-declare.4.12')).toBeNull()
    expect(localStorage.getItem('logetd.owner-listings.4')).toBe('["7"]')
    expect(localStorage.getItem('unrelated.preference')).toBe('keep')
    expect(sessionStorage.getItem('unrelated.tab')).toBe('keep')
  })
})
