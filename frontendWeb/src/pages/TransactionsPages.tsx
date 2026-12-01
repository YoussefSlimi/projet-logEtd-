import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Alert, Button, MenuItem, TextField } from '@mui/material'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { BookingResponse, BookingStatus, VisitResponse } from '../api/client'
import { bookingsApi, listingsApi, visitsApi } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { AppShell } from '../shell/AppShell'

const BOOKING_KEY = 'logetd.tenant-bookings.'
const VISIT_KEY = 'logetd.tenant-visits.'

function localItems<T>(prefix: string, userId: number | undefined): T[] {
  if (userId == null) return []
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`${prefix}${userId}`) || '[]')
    return Array.isArray(value) ? value as T[] : []
  } catch { return [] }
}

function remember<T extends { id: number }>(prefix: string, userId: number | undefined, value: T) {
  if (userId == null) return
  const items = localItems<T>(prefix, userId).filter((item) => item.id !== value.id)
  localStorage.setItem(`${prefix}${userId}`, JSON.stringify([value, ...items]))
}

function errorText(error: unknown, fallback: string) { return error instanceof Error ? error.message : fallback }
function positiveId(value: string) { const number = Number(value); return Number.isSafeInteger(number) && number > 0 ? number : null }
function localDateToday() { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 10) }

function TransactionFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  useEffect(() => {
    const meta = document.querySelector('meta[name="description"]')
    const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', t('transactionPageDescription'))
    return () => { if (meta && previous != null) meta.setAttribute('content', previous) }
  }, [t])
  return <div className="transaction-workspace"><AppShell className="transaction-header"/><main className="transaction-main">{children}</main></div>
}

function TransactionHeading({ title, intro }: { title: string; intro: string }) {
  return <header className="transaction-heading"><h1>{title}</h1><p>{intro}</p></header>
}

function bookingStatusLabel(status: BookingStatus, t: (key: string) => string) {
  const labels: Record<BookingStatus, string> = { REQUESTED: 'bookingRequested', ACCEPTED: 'bookingAccepted', DEPOSIT_PENDING: 'bookingDepositPending', CONFIRMED: 'bookingConfirmed', IN_PROGRESS: 'bookingInProgress' }
  return t(labels[status])
}

export function TenantBookingsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const items = localItems<BookingResponse>(BOOKING_KEY, user?.id)
  useEffect(() => { document.title = `${t('bookingNavigation')} · logEtd` }, [t])
  return <TransactionFrame><TransactionHeading title={t('tenantBookingsTitle')} intro={t('tenantBookingsIntro')}/>
    {items.length === 0 ? <section className="transaction-empty"><h2>{t('tenantBookingsEmpty')}</h2><p>{t('tenantBookingsEmptyHelp')}</p><Link className="transaction-quiet-link" to="/listings">{t('searchTitle')}</Link></section> : <>
      <p className="transaction-limit-note">{t('bookingRegistryNote')}</p>
      <ol className="transaction-rows">{items.map((booking) => <li key={booking.id} className="transaction-row"><div><h2>{t('bookingIdLabel', { id: booking.id })}</h2><p>{t('bookingPeriod', { start: booking.startDate, end: booking.endDate })}</p><p>{t('bookingPlaceId', { id: booking.placeId })}</p><div className="transaction-row-actions"><Link className="transaction-quiet-link" to={`/bookings/${booking.id}/payments`}>{t('paymentsTitle')}</Link><Link className="transaction-quiet-link" to={`/bookings/${booking.id}/messages`}>{t('messagesTitle')}</Link></div></div><span className="transaction-status">{bookingStatusLabel(booking.status, t)}</span></li>)}</ol>
    </>}
  </TransactionFrame>
}

export function TenantBookingCreatePage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { accessToken, user } = useAuth()
  const listingId = positiveId(params.get('listingId') || '')
  const placeId = positiveId(params.get('placeId') || '')
  const listing = useQuery({ queryKey: ['booking-listing', accessToken, listingId], queryFn: () => listingsApi.get(String(listingId), accessToken!), enabled: Boolean(accessToken && listingId), retry: false })
  const [formError, setFormError] = useState('')
  const mutation = useMutation({ mutationFn: (data: { placeId: number; startDate: string; endDate: string }) => bookingsApi.request(data, accessToken!), onSuccess: (booking) => remember(BOOKING_KEY, user?.id, booking) })
  const place = listing.data?.places?.find((item) => item.id === placeId)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const startDate = String(form.get('startDate') || '')
    const endDate = String(form.get('endDate') || '')
    if (!listingId || !placeId || !place) return
    if (!startDate || !endDate || startDate < localDateToday()) { setFormError(t('bookingDateInvalid')); return }
    if (endDate < startDate) { setFormError(t('bookingEndInvalid')); return }
    setFormError('')
    mutation.mutate({ placeId, startDate, endDate })
  }
  useEffect(() => { document.title = `${t('bookingCreateTitle')} · logEtd` }, [t])
  if (!listingId || !placeId) return <TransactionFrame><TransactionHeading title={t('bookingCreateTitle')} intro={t('bookingFromListingHint')}/><Link className="transaction-quiet-link" to="/listings">{t('returnResults')}</Link></TransactionFrame>
  return <TransactionFrame><TransactionHeading title={t('bookingCreateTitle')} intro={t('bookingCreateIntro')}/>
    {listing.isLoading && <div className="transaction-loading" aria-label={t('loading')}/>}
    {listing.isError && <Alert severity="error" role="alert">{errorText(listing.error, t('transactionLoadError'))}</Alert>}
    {listing.data && !place && <Alert severity="warning">{t('bookingPlaceUnavailable')}</Alert>}
    {place && listing.data && <>
      <dl className="transaction-context"><div><dt>{t('listingDetails')}</dt><dd>{listing.data.title}, {listing.data.city}</dd></div><div><dt>{t('bookingPlaceIdLabel')}</dt><dd>{place.label} · {place.id}</dd></div></dl>
      {!mutation.data ? <form className="transaction-form" onSubmit={submit} noValidate>
        <TextField label={t('startDate')} name="startDate" type="date" required fullWidth InputLabelProps={{ shrink: true }} inputProps={{ min: localDateToday() }} helperText={t('bookingDateHelp')}/>
        <TextField label={t('endDate')} name="endDate" type="date" required fullWidth InputLabelProps={{ shrink: true }} inputProps={{ min: localDateToday() }} helperText=" "/>
        {formError && <Alert severity="error" role="alert">{formError}</Alert>}
        {mutation.isError && <Alert severity="error" role="alert">{errorText(mutation.error, t('bookingRequestError'))}</Alert>}
        <div className="transaction-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending} aria-busy={mutation.isPending}>{mutation.isPending ? t('bookingSending') : t('bookingSubmit')}</Button></div>
      </form> : <Alert severity="success" role="status">{t('bookingRequestSuccess', { id: mutation.data.id, status: bookingStatusLabel(mutation.data.status, t) })} <Link to="/tenant/bookings">{t('bookingNavigation')}</Link></Alert>}
    </>}
  </TransactionFrame>
}

export function OwnerBookingsPage() {
  const { t } = useTranslation()
  const { accessToken } = useAuth()
  const [action, setAction] = useState<'accept' | 'deposit-pending' | 'confirm'>('accept')
  const [bookingId, setBookingId] = useState('')
  const [response, setResponse] = useState<BookingResponse | null>(null)
  const [formError, setFormError] = useState('')
  const mutation = useMutation({ mutationFn: ({ id, next }: { id: number; next: typeof action }) => next === 'accept' ? bookingsApi.accept(id, accessToken!) : next === 'deposit-pending' ? bookingsApi.depositPending(id, accessToken!) : bookingsApi.confirm(id, accessToken!), onSuccess: setResponse })
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const id = positiveId(bookingId); if (!id) { setFormError(t('bookingIdInvalid')); return } setFormError(''); setResponse(null); mutation.mutate({ id, next: action }) }
  useEffect(() => { document.title = `${t('bookingNavigation')} · logEtd` }, [t])
  return <TransactionFrame><TransactionHeading title={t('ownerBookingsTitle')} intro={t('ownerBookingsIntro')}/>
    <p className="transaction-limit-note">{t('ownerBookingIdNote')}</p>
    <form className="transaction-form" onSubmit={submit} noValidate>
      <TextField label={t('bookingIdInput')} value={bookingId} onChange={(event) => setBookingId(event.target.value)} required fullWidth inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }} helperText={t('bookingIdHelp')}/>
      <TextField select label={t('bookingTransition')} value={action} onChange={(event) => setAction(event.target.value as typeof action)} fullWidth>
        <MenuItem value="accept">{t('bookingActionAccept')}</MenuItem><MenuItem value="deposit-pending">{t('bookingActionDeposit')}</MenuItem><MenuItem value="confirm">{t('bookingActionConfirm')}</MenuItem>
      </TextField>
      {formError && <Alert severity="error" role="alert">{formError}</Alert>}
      {mutation.isError && <Alert severity="error" role="alert">{errorText(mutation.error, t('bookingTransitionError'))}</Alert>}
      <div className="transaction-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending} aria-busy={mutation.isPending}>{mutation.isPending ? t('bookingUpdating') : t('bookingUpdate')}</Button></div>
    </form>
    {response && <section className="transaction-response" role="status"><h2>{t('bookingTransitionSuccess')}</h2><dl><div><dt>{t('bookingIdInput')}</dt><dd>{response.id}</dd></div><div><dt>{t('bookingStatusLabel')}</dt><dd className="transaction-status">{bookingStatusLabel(response.status, t)}</dd></div><div><dt>{t('startDate')}</dt><dd>{response.startDate}</dd></div><div><dt>{t('endDate')}</dt><dd>{response.endDate}</dd></div></dl><div className="transaction-row-actions"><Link className="transaction-quiet-link" to={`/bookings/${response.id}/payments`}>{t('paymentsTitle')}</Link><Link className="transaction-quiet-link" to={`/bookings/${response.id}/messages`}>{t('messagesTitle')}</Link></div></section>}
  </TransactionFrame>
}

export function TenantVisitsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const visits = localItems<VisitResponse>(VISIT_KEY, user?.id)
  useEffect(() => { document.title = `${t('visitNavigation')} · logEtd` }, [t])
  return <TransactionFrame><TransactionHeading title={t('tenantVisitsTitle')} intro={t('tenantVisitsIntro')}/>
    {visits.length === 0 ? <section className="transaction-empty"><h2>{t('tenantVisitsEmpty')}</h2><p>{t('tenantVisitsEmptyHelp')}</p><Link className="transaction-quiet-link" to="/listings">{t('searchTitle')}</Link></section> : <>
      <p className="transaction-limit-note">{t('visitRegistryNote')}</p>
      <ol className="transaction-rows">{visits.map((visit) => <li className="transaction-row" key={visit.id}><div><h2>{t('visitIdLabel', { id: visit.id })}</h2><p>{new Date(visit.scheduledAt).toLocaleString(i18nLocale())}</p></div><div className="transaction-row-actions"><span className="transaction-status">{t(visit.status === 'PROVEN' ? 'visitProven' : visit.status === 'CONFIRMED' ? 'visitConfirmed' : 'visitRequested')}</span>{visit.status !== 'PROVEN' && <Link className="transaction-quiet-link" to={`/tenant/visits/proof?visitId=${visit.id}`}>{t('visitProveAction')}</Link>}</div></li>)}</ol>
    </>}
  </TransactionFrame>
}

function i18nLocale() { return document.documentElement.lang === 'ar' ? 'ar-TN' : 'fr-TN' }

export function TenantVisitCreatePage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { accessToken, user } = useAuth()
  const listingId = positiveId(params.get('listingId') || '')
  const listing = useQuery({ queryKey: ['visit-listing', accessToken, listingId], queryFn: () => listingsApi.get(String(listingId), accessToken!), enabled: Boolean(accessToken && listingId), retry: false })
  const [formError, setFormError] = useState('')
  const mutation = useMutation({ mutationFn: (data: { listingId: number; scheduledAt: string }) => visitsApi.request(data, accessToken!), onSuccess: (visit) => remember(VISIT_KEY, user?.id, visit) })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const scheduledAt = String(new FormData(event.currentTarget).get('scheduledAt') || '')
    const timestamp = new Date(scheduledAt).getTime()
    if (!scheduledAt || timestamp <= Date.now()) { setFormError(t('visitDateInvalid')); return }
    setFormError('')
    if (listingId) mutation.mutate({ listingId, scheduledAt: new Date(timestamp).toISOString() })
  }
  useEffect(() => { document.title = `${t('visitCreateTitle')} · logEtd` }, [t])
  if (!listingId) return <TransactionFrame><TransactionHeading title={t('visitCreateTitle')} intro={t('visitFromListingHint')}/><Link className="transaction-quiet-link" to="/listings">{t('returnResults')}</Link></TransactionFrame>
  return <TransactionFrame><TransactionHeading title={t('visitCreateTitle')} intro={t('visitCreateIntro')}/>
    {listing.isLoading && <div className="transaction-loading" aria-label={t('loading')}/>}
    {listing.isError && <Alert severity="error" role="alert">{errorText(listing.error, t('transactionLoadError'))}</Alert>}
    {listing.data && <><p className="transaction-context-line">{listing.data.title}, {listing.data.city}</p>{!mutation.data ? <form className="transaction-form" onSubmit={submit} noValidate>
      <TextField label={t('visitDateInput')} name="scheduledAt" type="datetime-local" required fullWidth InputLabelProps={{ shrink: true }} helperText={t('visitDateHelp')}/>
      {formError && <Alert severity="error" role="alert">{formError}</Alert>}
      {mutation.isError && <Alert severity="error" role="alert">{errorText(mutation.error, t('visitRequestError'))}</Alert>}
      <div className="transaction-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending} aria-busy={mutation.isPending}>{mutation.isPending ? t('visitSending') : t('visitSubmit')}</Button></div>
    </form> : <Alert severity="success" role="status">{t('visitRequestSuccess', { id: mutation.data.id })} <Link to="/tenant/visits">{t('visitNavigation')}</Link></Alert>}</>}
  </TransactionFrame>
}

export function OwnerVisitsPage() {
  const { t } = useTranslation()
  const { accessToken } = useAuth()
  const [visitId, setVisitId] = useState('')
  const [visit, setVisit] = useState<VisitResponse | null>(null)
  const [formError, setFormError] = useState('')
  const mutation = useMutation({ mutationFn: (id: number) => visitsApi.confirm(id, accessToken!), onSuccess: setVisit })
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const id = positiveId(visitId); if (!id) { setFormError(t('visitIdInvalid')); return } setFormError(''); setVisit(null); mutation.mutate(id) }
  useEffect(() => { document.title = `${t('visitNavigation')} · logEtd` }, [t])
  return <TransactionFrame><TransactionHeading title={t('ownerVisitsTitle')} intro={t('ownerVisitsIntro')}/>
    <p className="transaction-limit-note">{t('ownerVisitIdNote')}</p>
    <form className="transaction-form" onSubmit={submit} noValidate>
      <TextField label={t('visitIdInput')} value={visitId} onChange={(event) => setVisitId(event.target.value)} required fullWidth inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }} helperText={t('visitIdHelp')}/>
      {formError && <Alert severity="error" role="alert">{formError}</Alert>}
      {mutation.isError && <Alert severity="error" role="alert">{errorText(mutation.error, t('visitConfirmError'))}</Alert>}
      <div className="transaction-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending} aria-busy={mutation.isPending}>{mutation.isPending ? t('visitConfirming') : t('visitConfirmAction')}</Button></div>
    </form>
    {visit && <section className="transaction-proof" role="status"><h2>{t('visitConfirmSuccess')}</h2><p>{t('visitProofShare')}</p><output aria-label={t('visitProofCode')}>{visit.proofCode}</output><p>{t('visitCodeOneTime')}</p></section>}
  </TransactionFrame>
}

export function TenantVisitProofPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { accessToken, user } = useAuth()
  const [visitId, setVisitId] = useState(params.get('visitId') || '')
  const [proofCode, setProofCode] = useState('')
  const [formError, setFormError] = useState('')
  const mutation = useMutation({ mutationFn: ({ id, code }: { id: number; code: string }) => visitsApi.prove(id, code, accessToken!), onSuccess: (visit) => { remember(VISIT_KEY, user?.id, visit); setProofCode('') } })
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const id = positiveId(visitId); if (!id) { setFormError(t('visitIdInvalid')); return } if (!/^\d{6}$/.test(proofCode)) { setFormError(t('visitCodeInvalid')); return } setFormError(''); mutation.mutate({ id, code: proofCode }) }
  useEffect(() => { document.title = `${t('visitProofTitle')} · logEtd` }, [t])
  return <TransactionFrame><TransactionHeading title={t('visitProofTitle')} intro={t('visitProofIntro')}/>
    <form className="transaction-form" onSubmit={submit} noValidate>
      <TextField label={t('visitIdInput')} value={visitId} onChange={(event) => setVisitId(event.target.value.replace(/\D/g, ''))} required fullWidth inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }} helperText=" "/>
      <TextField label={t('visitProofCode')} value={proofCode} onChange={(event) => setProofCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required fullWidth inputProps={{ inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6 }} helperText={t('visitProofCodeHelp')}/>
      {formError && <Alert severity="error" role="alert">{formError}</Alert>}
      {mutation.isError && <Alert severity="error" role="alert">{errorText(mutation.error, t('visitProofError'))}</Alert>}
      {mutation.data && <Alert severity="success" role="status">{t('visitProofSuccess', { id: mutation.data.id })}</Alert>}
      <div className="transaction-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending} aria-busy={mutation.isPending}>{mutation.isPending ? t('visitProofSending') : t('visitProofSubmit')}</Button></div>
    </form>
  </TransactionFrame>
}
