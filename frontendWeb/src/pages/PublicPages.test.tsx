import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { ThemeModeProvider } from '../themeMode'
import i18n from '../i18n'
import { HomePage, NotFoundPage } from './PublicPages'

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.clearAllMocks()
  localStorage.clear()
  vi.unstubAllGlobals()
  await i18n.changeLanguage('fr')
})

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderPage(initialPath = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <QueryClientProvider client={queryClient}>
        <ThemeModeProvider>
          <AuthProvider>
            <LocationProbe />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/listings" element={<div>listings-destination</div>} />
              <Route path="/login" element={<div>login-destination</div>} />
              <Route path="/tenant/bookings/new" element={<div>booking-destination</div>} />
            </Routes>
          </AuthProvider>
        </ThemeModeProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

function loginAsTenant() {
  localStorage.setItem('logetd.session', JSON.stringify({
    accessToken: 'tenant-access',
    refreshToken: 'tenant-refresh',
    tokenType: 'Bearer',
    expiresIn: 900,
    user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' },
  }))
}

const realListings = [
  {
    id: 100,
    title: 'Studio meublé proche campus – Sidi El Hani',
    city: 'Monastir',
    district: 'Sidi El Hani',
    genderRule: 'MIXED',
    status: 'PUBLISHED',
    photoUrl: '/api/v1/listings/100/photos/1',
    monthlyCostFromMillimes: 480000,
    places: [{ id: 1, label: 'Chambre 1', monthlyRentMillimes: 420000, chargesMillimes: 60000, estimationsMillimes: 0, realMonthlyCostMillimes: 480000 }],
  },
  {
    id: 101,
    title: 'Appartement deux chambres – Monastir Centre',
    city: 'Monastir',
    district: 'Monastir Centre',
    genderRule: 'FEMALE_ONLY',
    status: 'PUBLISHED',
    photoUrl: '/api/v1/listings/101/photos/2',
    monthlyCostFromMillimes: 695000,
    places: [{ id: 2, label: 'Chambre 1', monthlyRentMillimes: 610000, chargesMillimes: 85000, estimationsMillimes: 0, realMonthlyCostMillimes: 695000 }],
  },
  {
    id: 102,
    title: 'Maison familiale à Sahline',
    city: 'Monastir',
    district: 'Sahline',
    genderRule: 'MIXED',
    status: 'PUBLISHED',
    photoUrl: '/api/v1/listings/102/photos/3',
    monthlyCostFromMillimes: 730000,
    places: [{ id: 3, label: 'Place 1', monthlyRentMillimes: 730000, chargesMillimes: 0, estimationsMillimes: 0, realMonthlyCostMillimes: 730000 }],
  },
  {
    id: 103,
    title: 'Chambre étudiante meublée – Jnah',
    city: 'Monastir',
    district: 'Jnah',
    genderRule: 'MALE_ONLY',
    status: 'PUBLISHED',
    photoUrl: '/api/v1/listings/103/photos/4',
    monthlyCostFromMillimes: 445000,
    places: [{ id: 4, label: 'Chambre 1', monthlyRentMillimes: 390000, chargesMillimes: 55000, estimationsMillimes: 0, realMonthlyCostMillimes: 445000 }],
  },
]

function mockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    if (/\/api\/v1\/listings\/\d+\/photos\/\d+/.test(url)) {
      return new Response(new Blob(['img'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } })
    }
    if (url.includes('/api/v1/listings?')) {
      return new Response(JSON.stringify({ content: realListings, page: 0, size: 20, totalElements: 4, totalPages: 1 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
}

describe('ACCUEIL Rimberio', () => {
  it('reproduit la structure du template avec les photos locales et sans coordonnées fictives', () => {
    renderPage()

    const header = within(screen.getByRole('banner'))
    expect(header.getByRole('link', { name: /logEtd/ })).toHaveAttribute('href', '/')
    const nav = within(header.getByRole('navigation'))
    expect(nav.getByRole('link', { name: 'Équipements' })).toHaveAttribute('href', '#features')
    expect(nav.getByRole('link', { name: 'Maisons à louer' })).toHaveAttribute('href', '#listings')
    expect(nav.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '#contact')

    const hero = within(screen.getByRole('region', { name: 'Logement étudiant à Monastir' }))
    expect(hero.getByRole('heading', { level: 1 })).toHaveTextContent('LOGEMENT')
    expect(hero.getByRole('heading', { level: 1 })).toHaveTextContent('À')
    expect(hero.getByRole('heading', { level: 1 })).toHaveTextContent('LOUER')
    expect(header.getByText('logEtd')).toBeInTheDocument()
    expect(header.queryByText('Immobilier')).not.toBeInTheDocument()
    expect(hero.queryByText(/À louer ·/)).not.toBeInTheDocument()
    expect(hero.queryByText(/Découvrez des logements à louer/)).not.toBeInTheDocument()
    expect(hero.getByRole('heading', { name: 'Équipements du logement' })).toBeInTheDocument()
    const featuresRow = document.querySelector('.features-row') as HTMLElement
    expect(featuresRow).toBeInTheDocument()
    for (const label of ['Salle à manger', 'Cuisine', 'Salon', 'Chambre']) {
      expect(within(featuresRow).getByText(label)).toBeInTheDocument()
    }
    expect(hero.getByRole('button', { name: 'RÉSERVER MAINTENANT' })).toBeInTheDocument()
    expect(header.getByText('Nous contacter')).toBeInTheDocument()
    expect(header.getByRole('link', { name: 'Voir les annonces' })).toHaveAttribute('href', '/listings')
    expect(header.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/login')
    expect(header.getByRole('button', { name: 'Changer de langue' })).toHaveTextContent('العربية')

    expect(document.querySelector('.hero-right-gallery')).not.toBeInTheDocument()
    expect(document.querySelector('.hero-exterior img')).toHaveAttribute('src', '/backgrounds/night/neon-roundabout.jpg')

    expect(screen.getByRole('heading', { name: 'Nos Maisons Disponibles à la Location' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Tous' })).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rechercher' })).not.toBeInTheDocument()
    expect(screen.queryByRole('search')).not.toBeInTheDocument()
    expect(screen.queryByText(/connectez-vous pour consulter/i)).not.toBeInTheDocument()

    const stats = within(screen.getByRole('region', { name: 'logEtd en chiffres' }))
    expect(stats.getByText('Chiffres indisponibles pour le moment.')).toBeInTheDocument()
    expect(stats.getAllByText('—')).toHaveLength(4)

    expect(screen.queryByText('Villa Rimberio Signature')).not.toBeInTheDocument()
    expect(screen.queryByText(/240\s*€/)).not.toBeInTheDocument()
    expect(screen.queryByText('+123-456-789')).not.toBeInTheDocument()
    expect(screen.queryByText('hello@reallygreatsite.com')).not.toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain('images.unsplash.com')
    expect(screen.queryByRole('application')).not.toBeInTheDocument()
    expect(screen.queryByText(/trending|avis vérifiés|témoignage/i)).not.toBeInTheDocument()
  })

  it('présente les sections de maquette comme fictives, avec graphiques, contacts et QR code', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'logEtd en quelques repères' })).toBeInTheDocument()
    expect(screen.getByText(/Données d’exemple/)).toBeInTheDocument()
    expect(document.querySelectorAll('#about svg[role="img"]')).toHaveLength(3)

    expect(screen.getByRole('heading', { name: 'Nous contacter' })).toBeInTheDocument()
    expect(screen.getByText('contact@logetd.example')).toBeInTheDocument()
    expect(screen.getByText('+216 00 000 000')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nos partenaires' })).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: 'Téléchargez l’application logEtd' })).toBeInTheDocument()
    expect(document.querySelector('#mobile-app [role="img"]')).toBeInTheDocument()
    expect(document.querySelector('#mobile-app a[download="logetd.apk"]')).toHaveAttribute('href', expect.stringContaining('/downloads/logetd.apk'))
  })

  it('alterne les photos de fond du héros selon le thème et persiste le choix', async () => {
    renderPage()

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('.hero-exterior img')).toHaveAttribute('src', '/backgrounds/night/neon-roundabout.jpg')

    await userEvent.click(screen.getByRole('button', { name: 'Activer le thème clair' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('logetd-theme')).toBe('light')
    expect(document.querySelector('.hero-exterior img')).toHaveAttribute('src', '/backgrounds/light/monastir-promenade.jpg')

    await userEvent.click(screen.getByRole('button', { name: 'Activer le thème sombre' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('.hero-exterior img')).toHaveAttribute('src', '/backgrounds/night/neon-roundabout.jpg')
  })

  it('envoie « Réserver maintenant » vers la recherche quand aucune annonce n’est chargée', async () => {
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'RÉSERVER MAINTENANT' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/listings'))
  })

  it('ouvre et referme le menu à quatre traits', async () => {
    renderPage()

    const toggle = screen.getByRole('button', { name: 'Ouvrir le menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', 'public-nav-links')
    expect(toggle.querySelectorAll('.nav-menu-line')).toHaveLength(4)

    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Fermer le menu' })).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('public-nav-links')).toHaveClass('is-open')

    await userEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: 'Équipements' }))
    expect(screen.getByRole('button', { name: 'Ouvrir le menu' })).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('public-nav-links')).not.toHaveClass('is-open')
  })

  it('affiche uniquement les annonces réelles 100-103, sans options de recherche visibles', async () => {
    loginAsTenant()
    const fetchMock = mockApi()
    renderPage()

    expect(await screen.findByRole('link', { name: 'Studio meublé proche campus – Sidi El Hani' })).toHaveAttribute('href', '/listings/100')
    expect(screen.getByRole('link', { name: 'Appartement deux chambres – Monastir Centre' })).toHaveAttribute('href', '/listings/101')
    expect(screen.getByRole('link', { name: 'Maison familiale à Sahline' })).toHaveAttribute('href', '/listings/102')
    expect(screen.getByRole('link', { name: 'Chambre étudiante meublée – Jnah' })).toHaveAttribute('href', '/listings/103')
    expect(await screen.findByAltText('Vignette de l’annonce Studio meublé proche campus – Sidi El Hani')).toHaveAttribute('src', 'blob:photo-test')

    expect(screen.getByText('480 000 millimes')).toBeInTheDocument()
    expect(screen.getByText('695 000 millimes')).toBeInTheDocument()

    const stats = within(screen.getByRole('region', { name: 'logEtd en chiffres' }))
    const statValue = (label: string) => within(stats.getByText(label).closest('.home-stat-card') as HTMLElement)
    expect(statValue('Annonces publiées').getByText('4')).toBeInTheDocument()
    expect(statValue('Quartiers couverts').getByText('4')).toBeInTheDocument()
    expect(statValue('Places annoncées').getByText('4')).toBeInTheDocument()
    expect(statValue('Loyer mensuel le plus bas').getByText('445 000 millimes')).toBeInTheDocument()
    expect(stats.getAllByText('sur les 4 annonces chargées')).toHaveLength(3)

    expect(document.querySelector('.property-tag')).toHaveTextContent('Sidi El Hani')
    expect(screen.getAllByText('Sahline').length).toBeGreaterThan(0)

    expect(screen.queryByRole('group', { name: 'Tous' })).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()

    const listingsCall = fetchMock.mock.calls.find(([input]) => String(input).includes('/api/v1/listings?'))
    expect(listingsCall).toBeDefined()
    expect(new Headers(listingsCall?.[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
    expect(fetchMock.mock.calls.every(([input]) => !String(input).includes('/listings/map'))).toBe(true)
    expect(fetchMock.mock.calls.every(([input]) => !String(input).includes('tile.openstreetmap.org'))).toBe(true)
  })

  it('affiche les annonces et les statistiques réelles à un visiteur sans session', async () => {
    const fetchMock = mockApi()
    renderPage()

    expect(await screen.findByRole('link', { name: 'Studio meublé proche campus – Sidi El Hani' })).toBeInTheDocument()
    const stats = within(screen.getByRole('region', { name: 'logEtd en chiffres' }))
    expect(stats.getByText('Annonces publiées')).toBeInTheDocument()
    expect(stats.getAllByText('4')).not.toHaveLength(0)
    const readingCalls = fetchMock.mock.calls.filter(([input]) => String(input).startsWith('/api/v1/listings'))
    expect(readingCalls.length).toBeGreaterThan(0)
    expect(readingCalls.every(([, init]) => !new Headers(init?.headers).has('Authorization'))).toBe(true)
  })

  it('continue vers le parcours de réservation réel depuis la modale du template', async () => {
    loginAsTenant()
    mockApi()
    renderPage()
    expect(await screen.findByRole('link', { name: 'Studio meublé proche campus – Sidi El Hani' })).toBeInTheDocument()

    const card = screen.getByRole('link', { name: 'Studio meublé proche campus – Sidi El Hani' }).closest('.property-card') as HTMLElement
    await userEvent.click(within(card).getByRole('button', { name: 'Louer' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Studio meublé proche campus – Sidi El Hani/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nom complet')).toHaveValue('Etudiant')
    expect(within(dialog).getByLabelText('Adresse e-mail')).toHaveValue('tenant@example.test')

    fireEvent.change(within(dialog).getByLabelText('Arrivée'), { target: { value: '2026-12-01' } })
    fireEvent.change(within(dialog).getByLabelText('Départ'), { target: { value: '2026-12-15' } })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuer vers la réservation' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/tenant/bookings/new'))
    expect(screen.getByTestId('location')).toHaveTextContent('listingId=100')
    expect(screen.getByTestId('location')).toHaveTextContent('placeId=1')
    expect(screen.getByTestId('location')).toHaveTextContent('startDate=2026-12-01')
    expect(screen.getByTestId('location')).toHaveTextContent('endDate=2026-12-15')
    expect(screen.queryByText('Demande envoyée !')).not.toBeInTheDocument()
  })

  it('bascule en arabe avec dir=rtl sans quitter l’accueil', async () => {
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Changer de langue' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'مساكننا المتاحة للإيجار' })).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'ابحث' })).not.toBeInTheDocument()
  })

  it('affiche une destination 404 dédiée', () => {
    render(<MemoryRouter><AuthProvider><NotFoundPage /></AuthProvider></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Cette page n’existe pas.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/')
  })
})
