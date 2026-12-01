import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './AuthContext'
import { PublicOnly } from './Guards'
import { LoginPage, RegisterPage } from '../pages/AccessPages'
import { authApi } from '../api/client'

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear() })

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

type AccessState = { from?: string; notice?: string; intentNotice?: string }

function renderAccess(path: string, state?: AccessState) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <AuthProvider>
        <LocationProbe/>
        <Routes>
          <Route path="/login" element={<LoginPage/>}/>
          <Route path="/register" element={<RegisterPage/>}/>
          <Route path="/listings/:id" element={<output>résultat</output>}/>
          <Route path="/account" element={<output>compte</output>}/>
          <Route path="/tenant" element={<output>espace locataire</output>}/>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

const sessionResponse = () => new Response(JSON.stringify({ accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('F1 authentication', () => {
  it('sends the documented login body and stores returned tokens', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    render(<BrowserRouter><AuthProvider><LoginPage/></AuthProvider></BrowserRouter>)
    await userEvent.type(screen.getByRole('textbox', { name: /e-mail ou téléphone/i }), 'tenant@example.test')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'Motdepasse1!')
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/login', expect.objectContaining({ method: 'POST' })))
    expect(JSON.parse(localStorage.getItem('logetd.session') || '{}')).toMatchObject({ accessToken: 'access', refreshToken: 'refresh' })
  })

  it('shows field validation without making an API request', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    render(<BrowserRouter><AuthProvider><LoginPage/></AuthProvider></BrowserRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    expect(await screen.findByText('Saisissez votre e-mail ou votre téléphone.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuse un e-mail invalide et un mot de passe faible sans appel API', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    renderAccess('/register')

    await userEvent.type(screen.getByLabelText('Nom complet'), 'Etudiant')
    await userEvent.type(screen.getByLabelText('Téléphone'), '+21600000000')
    await userEvent.type(screen.getByLabelText('E-mail'), 'etudiant@example')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'motdepasse')
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))

    expect(await screen.findByText('Saisissez une adresse e-mail valide.')).toBeInTheDocument()
    expect(await screen.findByText('Ajoutez au moins une majuscule.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('uses the documented register and logout requests', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 9, phone: '+21600000000', email: 'owner@example.test', fullName: 'Propriétaire', role: 'OWNER', status: 'ACTIVE' }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    await authApi.register({ phone: '+21600000000', email: 'owner@example.test', password: 'Motdepasse1!', fullName: 'Propriétaire', role: 'OWNER' })
    await authApi.logout('refresh-token')
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/v1/auth/register', expect.objectContaining({ method: 'POST', body: JSON.stringify({ phone: '+21600000000', email: 'owner@example.test', password: 'Motdepasse1!', fullName: 'Propriétaire', role: 'OWNER' }) }))
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/v1/auth/logout', expect.objectContaining({ method: 'POST' }))
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer refresh-token')
  })

  it('affiche la raison du mur de connexion tardif et revient à l’annonce après login', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse())
    renderAccess('/login', { notice: 'loginToSave', from: '/listings/10' })

    expect(screen.getByText('Connectez-vous pour sauvegarder cette annonce.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: /e-mail ou téléphone/i }), 'tenant@example.test')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'Motdepasse1!')
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/listings/10'))
    expect(screen.getByText('résultat')).toBeInTheDocument()
  })

  it('crée le compte, ouvre la session et termine l’intention après inscription', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 9, phone: '+21600000000', email: 'new@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(sessionResponse())
    renderAccess('/register', { notice: 'loginToContact', from: '/listings/10' })

    await userEvent.type(screen.getByLabelText('Nom complet'), 'Etudiant')
    await userEvent.type(screen.getByLabelText('Téléphone'), '+21600000000')
    await userEvent.type(screen.getByLabelText('E-mail'), 'new@example.test')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'Motdepasse1!')
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/listings/10'))
    expect(screen.getByText('résultat')).toBeInTheDocument()
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual(['/api/v1/auth/register', '/api/v1/auth/login'])
    expect(localStorage.getItem('logetd.session')).toContain('"accessToken":"access"')
  })

  it('ouvre directement le compte après une inscription sans retour en attente', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 9, phone: '+21600000000', email: 'new@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(sessionResponse())
    renderAccess('/register')

    await userEvent.type(screen.getByLabelText('Nom complet'), 'Etudiant')
    await userEvent.type(screen.getByLabelText('Téléphone'), '+21600000000')
    await userEvent.type(screen.getByLabelText('E-mail'), 'new@example.test')
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'Motdepasse1!')
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/account'))
    expect(screen.getByText('compte')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('laisse un utilisateur déjà connecté terminer son retour d’intention sur /login', () => {
    localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }))
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/listings/10' } }]}>
        <AuthProvider>
          <LocationProbe/>
          <Routes>
            <Route element={<PublicOnly/>}><Route path="/login" element={<LoginPage/>}/></Route>
            <Route path="/listings/:id" element={<output>résultat</output>}/>
            <Route path="/tenant" element={<output>espace locataire</output>}/>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('location')).toHaveTextContent('/listings/10')
  })

  it('ouvre le compte quand un utilisateur connecté revient sur /register', () => {
    localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: 'masked', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }))
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <LocationProbe/>
          <Routes>
            <Route element={<PublicOnly/>}><Route path="/register" element={<RegisterPage/>}/></Route>
            <Route path="/account" element={<output>compte</output>}/>
            <Route path="/tenant" element={<output>espace locataire</output>}/>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('location')).toHaveTextContent('/account')
    expect(screen.getByText('compte')).toBeInTheDocument()
  })
})
