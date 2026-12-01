import React, { Suspense, lazy, useEffect, useMemo } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider, CssBaseline } from '@mui/material'
import i18n from './i18n'
import './styles/app.css'
import './styles/listings.css'
import './styles/owner.css'
import './styles/transactions.css'
import './styles/operations.css'
import './styles/admin.css'
import './styles/public.css'
import './styles/rimberio.css'
import './styles/showcase.css'
import './styles/assistant.css'
import { createAppTheme } from './theme'
import { ThemeModeProvider, useThemeMode } from './themeMode'
import { AuthProvider } from './auth/AuthContext'
import { PublicOnly, RequireAuth } from './auth/Guards'
import { AccountPage } from './pages/AccountPages'
import { AccessDeniedPage, LoginPage, RegisterPage } from './pages/AccessPages'
import { ListingDetailPage, ListingsPage } from './pages/ListingsPages'
import { OwnerCreatePage, OwnerListingsPage, OwnerPhotosPage, OwnerPlacePage } from './pages/OwnerPages'
import { OwnerBookingsPage, OwnerVisitsPage, TenantBookingCreatePage, TenantBookingsPage, TenantVisitCreatePage, TenantVisitProofPage, TenantVisitsPage } from './pages/TransactionsPages'
import { ListingReportPage, MessagesPage, PaymentCreatePage, PaymentsPage } from './pages/OperationsPages'
import { HomePage, NotFoundPage } from './pages/PublicPages'
import { ChatbotWidget } from './assistant/ChatbotWidget'

const AdminDashboardPage = lazy(() => import('./pages/AdminPages').then((module) => ({ default: module.AdminDashboardPage })))
const AdminQueuePage = lazy(() => import('./pages/AdminPages').then((module) => ({ default: module.AdminQueuePage })))
const AdminListingsPage = lazy(() => import('./pages/AdminPages').then((module) => ({ default: module.AdminListingsPage })))
const AdminAuditPage = lazy(() => import('./pages/AdminPages').then((module) => ({ default: module.AdminAuditPage })))

const queryClient = new QueryClient()

function LanguageDirection() {
  useEffect(() => {
    const setDirection = (language: string) => { const rtl = language === 'ar'; document.documentElement.lang = rtl ? 'ar' : 'fr'; document.documentElement.dir = rtl ? 'rtl' : 'ltr' }
    const requested = new URLSearchParams(window.location.search).get('lang')
    if (requested === 'ar' || requested === 'fr') void i18n.changeLanguage(requested)
    setDirection(i18n.language)
    i18n.on('languageChanged', setDirection)
    return () => { i18n.off('languageChanged', setDirection) }
  }, [])
  return null
}

/** La route change d'identité à chaque chemin : l'animation reste un fondu, pas un remontage des filtres. */
function AppRoutes() {
  const location = useLocation()
  const { i18n } = useTranslation()
  return <div className="route-transition" key={location.pathname}><Routes location={location}>
    <Route path="/" element={<HomePage/>}/>
    <Route element={<PublicOnly/>}><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/></Route>
    <Route path="/access-denied" element={<AccessDeniedPage/>}/>
    <Route element={<RequireAuth/>}><Route path="/account" element={<AccountPage/>}/><Route path="/listings/:id/report" element={<ListingReportPage/>}/><Route path="/bookings/:bookingId/payments" element={<PaymentsPage/>}/><Route path="/bookings/:bookingId/messages" element={<MessagesPage/>}/></Route>
    {/* Découverte et fiche publiques : le mur de connexion n'intervient qu'au favori ou au contact. */}
    <Route path="/listings" element={<ListingsPage/>}/><Route path="/listings/:id" element={<ListingDetailPage/>}/>
    <Route element={<RequireAuth roles={['TENANT']}/> }><Route path="/bookings/:bookingId/payments/new" element={<PaymentCreatePage/>}/></Route>
    <Route element={<RequireAuth roles={['TENANT']}/> }><Route path="/tenant" element={<Navigate to="/listings" replace/>}/><Route path="/tenant/bookings" element={<TenantBookingsPage/>}/><Route path="/tenant/bookings/new" element={<TenantBookingCreatePage/>}/><Route path="/tenant/visits" element={<TenantVisitsPage/>}/><Route path="/tenant/visits/new" element={<TenantVisitCreatePage/>}/><Route path="/tenant/visits/proof" element={<TenantVisitProofPage/>}/></Route>
    <Route element={<RequireAuth roles={['OWNER']}/> }><Route path="/owner" element={<Navigate to="/owner/listings" replace/>}/><Route path="/owner/listings" element={<OwnerListingsPage/>}/><Route path="/owner/listings/new" element={<OwnerCreatePage/>}/><Route path="/owner/listings/:id/photos" element={<OwnerPhotosPage/>}/><Route path="/owner/listings/:id/place" element={<OwnerPlacePage/>}/><Route path="/owner/bookings" element={<OwnerBookingsPage/>}/><Route path="/owner/visits" element={<OwnerVisitsPage/>}/></Route>
    <Route element={<RequireAuth roles={['ADMIN']}/> }><Route path="/admin" element={<Suspense fallback={<div role="status">{i18n.t('loading')}</div>}><AdminDashboardPage/></Suspense>}/><Route path="/admin/queue" element={<Suspense fallback={<div role="status">{i18n.t('loading')}</div>}><AdminQueuePage/></Suspense>}/><Route path="/admin/listings" element={<Suspense fallback={<div role="status">{i18n.t('loading')}</div>}><AdminListingsPage/></Suspense>}/><Route path="/admin/audit" element={<Suspense fallback={<div role="status">{i18n.t('loading')}</div>}><AdminAuditPage/></Suspense>}/></Route>
    <Route path="*" element={<NotFoundPage/>}/>
  </Routes></div>
}

function ThemedApp() {
  const { i18n } = useTranslation()
  const { mode } = useThemeMode()
  const theme = useMemo(() => createAppTheme(i18n.language === 'ar' ? 'rtl' : 'ltr', mode), [i18n.language, mode])
  return <ThemeProvider theme={theme}><CssBaseline/><BrowserRouter><AuthProvider><LanguageDirection/><AppRoutes/><ChatbotWidget/></AuthProvider></BrowserRouter></ThemeProvider>
}

function App() {
  return <QueryClientProvider client={queryClient}><ThemeModeProvider><ThemedApp/></ThemeModeProvider></QueryClientProvider>
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
