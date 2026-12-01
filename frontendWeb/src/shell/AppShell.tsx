import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from './ThemeToggle'
type Props = { className?: string }

export function AppShell({ className = '' }: Props) {
  const { t, i18n } = useTranslation()
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const isPublic = !user
  const home = user?.role === 'ADMIN' ? '/admin' : user?.role === 'OWNER' ? '/owner/listings' : '/listings'
  const links = user?.role === 'ADMIN'
    ? [['/admin', t('adminDashboard')], ['/admin/listings', t('adminListings')], ['/admin/queue', t('adminQueue')], ['/admin/audit', t('adminAudit')], ['/account', t('accountTitle')]]
    : user?.role === 'OWNER'
      ? [['/owner/listings', t('ownerMyListings')], ['/owner/listings/new', t('ownerNewListing')], ['/owner/bookings', t('bookingNavigation')], ['/owner/visits', t('visitNavigation')], ['/account', t('accountTitle')]]
      : user?.role === 'TENANT'
        ? [['/listings', t('searchTitle')], ['/tenant/bookings', t('bookingNavigation')], ['/tenant/visits', t('visitNavigation')], ['/account', t('accountTitle')]]
        : []
  const navLabel = user?.role === 'ADMIN'
    ? t('adminNavigation')
    : user?.role === 'OWNER'
      ? t('ownerNavigation')
      : user?.role === 'TENANT'
        ? t('transactionNavigation')
        : t('publicNavigation')

  const current = (to: string) => {
    if (to === '/listings') return pathname === to || pathname.startsWith('/listings/')
    if (to === '/owner/listings/new') return pathname === to || /^\/owner\/listings\/\d+\/(photos|place)$/.test(pathname)
    if (to === '/admin' || to === '/owner/listings') return pathname === to
    return pathname === to || pathname.startsWith(`${to}/`)
  }

  return (
    <header className={`app-shell-header listings-header ${className}`.trim()}>
      <div className="app-shell-header__inner listings-header__inner">
        <div className="app-shell-header__start">
          <Link className="wordmark" to={isPublic ? '/' : home} aria-label="logEtd">logEtd</Link>
          {isPublic ? (
            <nav id="app-shell-nav" className={`app-shell-nav${menuOpen ? ' is-open' : ''}`} aria-label={navLabel}>
              <Link className="header-fav-chip" to="/listings" onClick={() => setMenuOpen(false)}>{t('headerFavorites')}</Link>
              <Link to="/owner/listings/new" onClick={() => setMenuOpen(false)}>{t('headerPublish')}</Link>
              <Link to="/owner/listings" onClick={() => setMenuOpen(false)}>{t('headerOwnerSolutions')}</Link>
              <a href="/#renter-guide" onClick={() => setMenuOpen(false)}>{t('headerRenterGuide')}</a>
            </nav>
          ) : links.length > 0 && (
            <nav id="app-shell-nav" className={`app-shell-nav${menuOpen ? ' is-open' : ''}`} aria-label={navLabel}>
              {links.map(([to, label]) => (
                <Link key={to} to={to} aria-current={current(to) ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
              ))}
            </nav>
          )}
        </div>
        <div className="listings-header__actions">
          {user && <Link className="listings-user" to="/account" title={t('accountTitle')}>{user.fullName}</Link>}
          <button
            className="language-toggle"
            type="button"
            onClick={() => void i18n.changeLanguage(i18n.language === 'fr' ? 'ar' : 'fr')}
            aria-label={t('language')}
          >
            {t('language')}
          </button>
          <ThemeToggle />
          {user ? (
            <button className="logout-control" type="button" onClick={() => void logout()}>{t('logout')}</button>
          ) : (
            <>
              <Link className="shell-login" to="/login">{t('headerLogin')}</Link>
              <Link className="shell-register" to="/register">{t('headerRegister')}</Link>
            </>
          )}
          <button
            className="header-menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="app-shell-nav"
            aria-label={t('headerMenu')}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M3 5h14M3 10h14M3 15h14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  )
}
