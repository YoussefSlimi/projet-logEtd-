import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { listingsApi, type ListingSummary } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ProtectedPhoto } from '../photos/ProtectedPhoto'
import { BackgroundCarousel } from '../public/BackgroundCarousel'
import { DemoContactSection, DemoDescriptionSection, DemoMobileSection } from '../public/DemoSections'
import { HERO_BACKGROUND_PHOTOS } from '../public/backgroundPhotos'
import { Reveal } from '../public/Reveal'
import { ThemeToggle } from '../shell/ThemeToggle'
import { useThemeMode } from '../themeMode'

const FEATURED_IDS = new Set([100, 101, 102, 103])

function selectFeaturedListings(items: ListingSummary[] | undefined): ListingSummary[] {
  if (!items?.length) return []
  const realPriority = items.filter((item) => FEATURED_IDS.has(item.id))
  return (realPriority.length > 0 ? realPriority : items).slice(0, 4)
}

function genderLabel(rule: ListingSummary['genderRule']): string {
  if (rule === 'MALE_ONLY') return 'maleOnly'
  if (rule === 'FEMALE_ONLY') return 'femaleOnly'
  return 'mixed'
}

function useMillimesFormatter() {
  const { t, i18n } = useTranslation()
  const unit = t('millimes')
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR'
  return (amount: number | undefined) => (
    amount == null ? t('notProvided') : `${new Intl.NumberFormat(locale).format(amount)} ${unit}`
  )
}

function useCountFormatter() {
  const { i18n } = useTranslation()
  return (value: number) => new Intl.NumberFormat(i18n.language === 'ar' ? 'ar-TN' : 'fr-FR').format(value)
}

/* Logo géométrique de la marque, conservé tel quel. */
function RimberioLogo() {
  return (
    <svg width="48" height="48" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M36 6L12 30L24 30L48 6H36Z" fill="#E5E5E5" />
      <path d="M12 30L36 54H48L24 30H12Z" fill="#CFCFCF" />
      <path d="M28 24L44 14L44 28L28 38V24Z" fill="#B5B5B5" />
    </svg>
  )
}

/* Icônes dorées des équipements du logement */
function DiningIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="17" y="8" width="14" height="10" rx="1" />
      <path d="M21 15l3-3 3 3" />
      <path d="M14 25h20M24 25v14M19 39h10" />
      <path d="M8 22v17M8 31h6v8M14 31v8" />
      <path d="M40 22v17M40 31h-6v8M34 31v8" />
    </svg>
  )
}

function KitchenIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="8" y="8" width="14" height="12" />
      <path d="M15 8v12M26 12h14l-2 6H28l-2-6zM33 8v4" />
      <rect x="8" y="24" width="32" height="16" />
      <path d="M22 24v16M27 29h8v7h-8z" />
      <circle cx="14" cy="29" r="1.2" fill="currentColor" />
    </svg>
  )
}

function LivingIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="17" y="7" width="14" height="10" rx="1" />
      <path d="M19 15l4-4 3 3 3-2" />
      <path d="M12 29v-4a3 3 0 013-3h18a3 3 0 013 3v4" />
      <path d="M9 29h30a2 2 0 012 2v7H7v-7a2 2 0 012-2z" />
      <path d="M11 38v3M37 38v3" />
    </svg>
  )
}

function BedroomIcon() {
  return (
    <svg className="feature-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M11 22V14a3 3 0 013-3h20a3 3 0 013 3v8" />
      <rect x="14" y="16" width="8" height="5" rx="1" />
      <rect x="26" y="16" width="8" height="5" rx="1" />
      <rect x="7" y="24" width="34" height="12" rx="2" />
      <path d="M7 30h34M10 36v4M38 36v4" />
    </svg>
  )
}

const featureIcons = [DiningIcon, KitchenIcon, LivingIcon, BedroomIcon]

export function HomePage() {
  const { t, i18n } = useTranslation()
  const { accessToken, user } = useAuth()
  const { mode } = useThemeMode()
  const navigate = useNavigate()
  const money = useMillimesFormatter()
  const formatCount = useCountFormatter()
  const today = new Date().toISOString().slice(0, 10)
  const themePhotos = HERO_BACKGROUND_PHOTOS[mode]

  const [navOpen, setNavOpen] = useState(false)
  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [selectedListing, setSelectedListing] = useState<ListingSummary | null>(null)
  const [formData, setFormData] = useState({ name: '', email: '', checkIn: '', checkOut: '', guests: '4' })

  useEffect(() => {
    document.title = `logEtd · ${t('header')}`
  }, [t])

  useEffect(() => {
    if (user) setFormData((previous) => ({ ...previous, name: previous.name || user.fullName, email: previous.email || user.email }))
  }, [user])

  const listings = useQuery({
    queryKey: ['listings', 'rimberio-home', accessToken ?? 'anonymous'],
    queryFn: () => listingsApi.search(new URLSearchParams({ city: 'Monastir', page: '0', size: '50' }), accessToken ?? undefined),
    retry: false,
  })

  const loaded = listings.data?.content ?? []
  /* Accueil : uniquement les 4 annonces les plus récentes (les dernières de la liste triée par identifiant). */
  const visible = loaded.slice(-4)
  const featured = selectFeaturedListings(loaded)
  const heroListing = featured[0]

  /* L'accueil montre uniquement des annonces : aucun filtre ni champ de recherche n'est rendu avant le clic. */
  /* Statistiques honnêtes : total serveur et agrégats des seules annonces réellement chargées. */
  const statsReady = listings.isSuccess
  const loadedCount = loaded.length
  const districtCount = new Set(loaded.map((item) => item.district).filter(Boolean)).size
  const placesCount = loaded.reduce((total, item) => total + (item.places?.length ?? 0), 0)
  const lowestCost = loaded.length > 0 ? Math.min(...loaded.map((item) => item.monthlyCostFromMillimes)) : undefined
  const loadedHint = t('rimberioStatsLoadedHint', { count: loadedCount })

  const openBookingFor = (listing: ListingSummary | undefined) => {
    if (!listing) { navigate('/listings'); return }
    setSelectedListing(listing)
    setBookingModalOpen(true)
  }

  const handleBookingSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedListing) return
    const params = new URLSearchParams({ listingId: String(selectedListing.id) })
    const placeId = selectedListing.places?.[0]?.id
    if (placeId) params.set('placeId', String(placeId))
    if (formData.checkIn) params.set('startDate', formData.checkIn)
    if (formData.checkOut) params.set('endDate', formData.checkOut)
    setBookingModalOpen(false)
    navigate(`/tenant/bookings/new?${params.toString()}`)
  }

  return (
    <div className="app-container public-home">
      {/* Barre de navigation supérieure */}
      <header className="navbar">
        <Link to="/" className="brand-logo">
          <RimberioLogo />
          <div className="brand-text">
            <span className="brand-title">logEtd</span>
          </div>
        </Link>

        <nav id="public-nav-links" className={`nav-links${navOpen ? ' is-open' : ''}`} aria-label={t('publicNavigation')}>
          <a href="#features" onClick={() => setNavOpen(false)}>{t('rimberioNavFeatures')}</a>
          <a href="#listings" onClick={() => setNavOpen(false)}>{t('rimberioNavListings')}</a>
          <a href="#contact" onClick={() => setNavOpen(false)}>{t('rimberioNavContact')}</a>
        </nav>

        {/* Les quatre actions demandées restent en haut, sur toutes les largeurs. */}
        <div className="navbar-actions">
          <a className="navbar-action" href="#contact" onClick={() => setNavOpen(false)}>{t('rimberioContactUs')}</a>
          <Link className="navbar-action" to="/listings" onClick={() => setNavOpen(false)}>{t('rimberioContactListings')}</Link>
          <Link
            className="navbar-action navbar-action--login"
            to={user ? (user.role === 'ADMIN' ? '/admin' : user.role === 'OWNER' ? '/owner/listings' : '/tenant/bookings') : '/login'}
            onClick={() => setNavOpen(false)}
          >
            {user ? user.fullName : t('rimberioContactLogin')}
          </Link>
          <ThemeToggle className="navbar-action navbar-action--theme" iconClassName="navbar-theme-icon" />
          <button
            className="navbar-language"
            type="button"
            aria-label={t('rimberioContactLanguage')}
            onClick={() => void i18n.changeLanguage(i18n.language === 'fr' ? 'ar' : 'fr')}
          >
            {t('language')}
          </button>
        </div>

        {/* Quatre traits empilés : le menu des trois liens sur les écrans où ils sont repliés. */}
        <button
          className="nav-menu-toggle"
          type="button"
          aria-label={navOpen ? t('navMenuClose') : t('navMenuOpen')}
          aria-expanded={navOpen}
          aria-controls="public-nav-links"
          onClick={() => setNavOpen((open) => !open)}
        >
          <span className="nav-menu-line" />
          <span className="nav-menu-line" />
          <span className="nav-menu-line" />
          <span className="nav-menu-line" />
        </button>
      </header>

      {/* HERO SECTION — Design fidèle au document */}
      <section id="top" className="hero-wrapper marble-surface" aria-label={t('header')}>
        {/* Photographies locales du dossier de fonds, une par thème */}
        <div className="hero-exterior">
          <BackgroundCarousel images={[...themePhotos]} label={t('header')} />
        </div>

        {/* Fond marbre avec découpe diagonale */}
        <div className="hero-diagonal-body marble-surface" />

        {/* Grille de contenu principale */}
        <div className="hero-content-grid">
          {/* Colonne gauche */}
          <div className="hero-left">
            <h1 className="hero-title">
              <span>{t('rimberioHeroTitleLine1')}</span>{' '}
              <span>{t('rimberioHeroTitleLine2')}</span>{' '}
              <span>{t('rimberioHeroTitleLine3')}</span>
            </h1>

            {/* Équipements du logement */}
            <div id="features">
              <h2 className="features-heading">{t('rimberioFeaturesHeading')}</h2>
              <div className="features-row">
                {featureIcons.map((Icon, index) => (
                  <div className="feature-item" key={index}>
                    <Icon />
                    <span className="feature-label">{t(['rimberioFeatureDining', 'rimberioFeatureKitchen', 'rimberioFeatureLiving', 'rimberioFeatureBedroom'][index])}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Barre inférieure : la réservation reste ici ; les quatre actions sont remontées dans l'en-tête. */}
        <div className="hero-footer-bar">
          <button className="btn-book-now" type="button" onClick={() => openBookingFor(heroListing)}>
            {t('rimberioBookNow')}
          </button>
        </div>

        <div className="gold-bottom-accent" />
      </section>

      {/* SECTION CATALOGUE DES MAISONS À LOUER */}
      <Reveal as="section" id="listings" className="listings-section">
        <Reveal className="section-header">
          <div>
            <h2>{t('rimberioListingsTitle')}</h2>
            <p>{t('rimberioListingsIntro')}</p>
          </div>
        </Reveal>

        {listings.isLoading && <p className="listings-state" role="status" aria-busy="true">{t('homeListingsLoading')}</p>}
        {listings.isError && <p className="listings-state" role="alert">{t('homeListingsError')}</p>}
        {listings.isSuccess && visible.length === 0 && <p className="listings-state" role="status">{t('homeListingsEmpty')}</p>}

        {visible.length > 0 && (
          <Reveal className="listings-grid" delay={120}>
            {visible.map((house) => (
              <article key={house.id} className="property-card">
                <div className="property-card-img">
                  <ProtectedPhoto url={house.photoUrl} alt={t('listingThumbnailAlt', { title: house.title })} />
                  <span className="property-tag">{house.district || t('noDistrict')}</span>
                </div>

                <div className="property-card-body">
                  <h3 className="property-card-title">
                    <Link to={`/listings/${house.id}`}>{house.title}</Link>
                  </h3>
                  <p className="property-card-location">
                    {house.city} • {t(genderLabel(house.genderRule))} • {t('placesAvailable', { count: house.places?.length ?? 0 })}
                  </p>

                  <div className="property-card-meta">
                    <div className="property-price num">
                      {money(house.monthlyCostFromMillimes)} <span>{t('rimberioPerMonth')}</span>
                    </div>
                    <button className="btn-card-rent" type="button" onClick={() => openBookingFor(house)}>
                      {t('rimberioRent')}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </Reveal>
        )}
      </Reveal>

      {/* STATISTIQUES — calculées sur les annonces réelles de l'API, aucune donnée inventée */}
      <Reveal as="section" className="home-stats-section" aria-labelledby="rimberio-stats-title">
        <div className="home-stats-inner">
          <h2 id="rimberio-stats-title">{t('rimberioStatsTitle')}</h2>
          <p className="home-stats-intro">{t('rimberioStatsIntro')}</p>
          {!statsReady && <p className="home-stats-notice" role="status">{t('rimberioStatsNoData')}</p>}

          <Reveal className="home-stats-grid" delay={120}>
            <article className="home-stat-card">
              <span className="home-stat-value num">{statsReady ? formatCount(listings.data?.totalElements ?? 0) : '—'}</span>
              <span className="home-stat-label">{t('rimberioStatsListings')}</span>
              <span className="home-stat-hint">{t('rimberioStatsTotalHint')}</span>
            </article>
            <article className="home-stat-card">
              <span className="home-stat-value num">{statsReady ? formatCount(districtCount) : '—'}</span>
              <span className="home-stat-label">{t('rimberioStatsDistricts')}</span>
              <span className="home-stat-hint">{loadedHint}</span>
            </article>
            <article className="home-stat-card">
              <span className="home-stat-value num">{statsReady ? formatCount(placesCount) : '—'}</span>
              <span className="home-stat-label">{t('rimberioStatsPlaces')}</span>
              <span className="home-stat-hint">{loadedHint}</span>
            </article>
            <article className="home-stat-card">
              <span className="home-stat-value num">{statsReady ? money(lowestCost) : '—'}</span>
              <span className="home-stat-label">{t('rimberioStatsLowestRent')}</span>
              <span className="home-stat-hint">{loadedHint}</span>
            </article>
          </Reveal>
        </div>
      </Reveal>

      {/* SECTIONS DE MAQUETTE : contenus fictifs signalés comme tels, à remplacer plus tard. */}
      <DemoDescriptionSection />
      <DemoContactSection />
      <DemoMobileSection />

      {/* MODALE DE RÉSERVATION */}
      {bookingModalOpen && selectedListing && (
        <div className="modal-backdrop" onClick={() => setBookingModalOpen(false)}>
          <div className="modal-box" role="dialog" aria-modal="true" aria-labelledby="rimberio-booking-title" onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => setBookingModalOpen(false)} aria-label={t('rimberioModalClose')}>
              ×
            </button>

            <form onSubmit={handleBookingSubmit}>
              <h3 id="rimberio-booking-title">{t('rimberioModalTitle')}</h3>
              <p className="modal-subtitle">{selectedListing.title} · {t('rimberioModalHint')}</p>

              <div className="form-group">
                <label htmlFor="rimberio-name">{t('rimberioFormName')}</label>
                <input
                  id="rimberio-name"
                  type="text"
                  required
                  placeholder="Ex: Nadia Ben Ali"
                  value={formData.name}
                  onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                />
              </div>

              <div className="form-group">
                <label htmlFor="rimberio-email">{t('rimberioFormEmail')}</label>
                <input
                  id="rimberio-email"
                  type="email"
                  required
                  placeholder="vous@exemple.com"
                  value={formData.email}
                  onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="rimberio-checkin">{t('rimberioFormArrival')}</label>
                  <input
                    id="rimberio-checkin"
                    type="date"
                    required
                    min={today}
                    value={formData.checkIn}
                    onChange={(event) => setFormData({ ...formData, checkIn: event.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="rimberio-checkout">{t('rimberioFormDeparture')}</label>
                  <input
                    id="rimberio-checkout"
                    type="date"
                    required
                    min={formData.checkIn || today}
                    value={formData.checkOut}
                    onChange={(event) => setFormData({ ...formData, checkOut: event.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="rimberio-guests">{t('rimberioFormGuests')}</label>
                <select
                  id="rimberio-guests"
                  value={formData.guests}
                  onChange={(event) => setFormData({ ...formData, guests: event.target.value })}
                >
                  {[2, 4, 6].map((count) => <option key={count} value={count}>{t('rimberioGuestsCount', { count })}</option>)}
                  <option value="8">{t('rimberioGuestsEight')}</option>
                </select>
              </div>

              <button type="submit" className="btn-book-now" style={{ width: '100%', marginTop: '8px' }}>
                {t('rimberioFormSubmit')}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="public-page">
      <div className="public-not-found-top"><ThemeToggle className="theme-toggle--top" /></div>
      <main className="public-main public-not-found">
        <h1>{t('notFoundTitle')}</h1>
        <p className="public-lead">{t('notFoundBody')}</p>
        <Link className="primary-action public-primary" to="/">{t('notFoundAction')}</Link>
      </main>
    </div>
  )
}
