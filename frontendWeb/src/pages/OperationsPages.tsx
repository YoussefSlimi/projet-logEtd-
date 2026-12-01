import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Button, MenuItem, TextField } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { messagesApi, paymentsApi, reportsApi, type MessageResponse, type PaymentMethod, type PaymentType, type ReportReason } from '../api/client'
import { openMessagesSocket } from '../api/messagesSocket'
import { useAuth } from '../auth/AuthContext'
import { AppShell } from '../shell/AppShell'

function idValue(raw?: string) { const value = Number(raw); return Number.isSafeInteger(value) && value > 0 ? value : null }
function message(error: unknown, fallback: string) { return error instanceof Error ? error.message : fallback }
function locale() { return document.documentElement.lang === 'ar' ? 'ar' : 'fr-FR' }
function pageKey(kind: string, bookingId: number) { return [kind, bookingId] as const }

export function OperationsFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  useEffect(() => {
    document.title = `logEtd · ${t('operationsTitle')}`
    const meta = document.querySelector('meta[name="description"]'); const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', t('operationsPageDescription'))
    return () => { if (meta && previous != null) meta.setAttribute('content', previous) }
  }, [t])
  return <div className="operations-workspace"><AppShell className="operation-header"/><main className="operation-main">{children}</main></div>
}

export function OperationsHeading({ title, intro }: { title: string; intro: string }) { return <header className="operation-heading"><h1>{title}</h1><p>{intro}</p></header> }
function paymentLabel(value: string, t: (key: string) => string) { return t(`paymentStatus_${value}`) }

export function PaymentsPage() {
  const { bookingId: rawId } = useParams(); const bookingId = idValue(rawId)
  const { t } = useTranslation(); const { accessToken, user } = useAuth(); const queryClient = useQueryClient(); const [searchParams, setSearchParams] = useSearchParams(); const requestedPage = Math.max(0, Number(searchParams.get('page')) || 0)
  const payments = useQuery({ queryKey: [...pageKey('payments', bookingId ?? 0), requestedPage], queryFn: () => paymentsApi.history(bookingId!, requestedPage, accessToken!), enabled: Boolean(bookingId && accessToken), retry: false })
  const confirmation = useMutation({ mutationFn: (id: number) => {
    const keyName = `logetd.payment-confirm.${user?.id}.${id}`
    let key = sessionStorage.getItem(keyName)
    if (!key) { key = crypto.randomUUID(); sessionStorage.setItem(keyName, key) }
    return paymentsApi.confirm(id, key, accessToken!)
  }, onSuccess: () => void queryClient.invalidateQueries({ queryKey: pageKey('payments', bookingId ?? 0) }) })
  useEffect(() => { document.title = `${t('paymentsTitle')} · logEtd` }, [t])
  if (!bookingId) return <OperationsFrame><OperationsHeading title={t('paymentsTitle')} intro={t('bookingIdHelp')}/><Alert severity="error">{t('operationsInvalidId')}</Alert></OperationsFrame>
  return <OperationsFrame><OperationsHeading title={t('paymentsTitle')} intro={t('paymentsIntro', { id: bookingId })}/>
    <div className="operation-actions">{user?.role === 'TENANT' && <Link className="operation-link" to={`/bookings/${bookingId}/payments/new`}>{t('paymentDeclare')}</Link>}<Link className="operation-link" to={`/bookings/${bookingId}/messages`}>{t('messagesOpen')}</Link></div>
    {payments.isLoading && <div className="operation-skeleton" aria-label={t('loading')}/>}
    {payments.isError && <Alert severity="error" action={<Button onClick={() => void payments.refetch()}>{t('retry')}</Button>}>{message(payments.error, t('paymentsLoadError'))}</Alert>}
    {payments.data?.content.length === 0 && <section className="operation-empty"><h2>{t('paymentsEmpty')}</h2><p>{t('paymentsEmptyHelp')}</p>{user?.role === 'TENANT' && <Link to={`/bookings/${bookingId}/payments/new`}>{t('paymentDeclare')}</Link>}</section>}
    {payments.data && payments.data.content.length > 0 && <><ol className="operation-list">{payments.data.content.map((payment) => <li className="operation-row" key={payment.id}><div><h2>{t('paymentRecord', { id: payment.id })}</h2><p>{t(`paymentType_${payment.paymentType}`)}, {t(`paymentMethod_${payment.paymentMethod}`)}</p><p>{payment.amountMillimes.toLocaleString(locale())} {t('millimes')}, {new Date(payment.declaredAt).toLocaleString(locale())}</p><p>{t('paymentProofName', { name: payment.proofPath })}</p></div><div className="operation-row-side"><span className="operation-status">{paymentLabel(payment.status, t)}</span>{user?.role === 'OWNER' && payment.status === 'DECLARED' && <Button className="transaction-primary" variant="contained" disabled={confirmation.isPending} onClick={() => confirmation.mutate(payment.id)}>{confirmation.isPending ? t('paymentConfirming') : t('paymentConfirm')}</Button>}</div></li>)}</ol><p className="operation-note">{t('paymentProofUnavailable')}</p><div className="operation-pagination"><Button disabled={requestedPage === 0} onClick={() => setSearchParams({ page: String(requestedPage - 1) })}>{t('previous')}</Button><span>{t('pageOf', { page: requestedPage + 1, total: Math.max(1, payments.data.totalPages) })}</span><Button disabled={requestedPage + 1 >= payments.data.totalPages} onClick={() => setSearchParams({ page: String(requestedPage + 1) })}>{t('next')}</Button></div></>}
    {confirmation.isError && <Alert severity="error" role="alert">{message(confirmation.error, t('paymentConfirmError'))}</Alert>}
    {confirmation.data && <Alert severity="success" role="status">{t('paymentConfirmedSuccess', { id: confirmation.data.id, status: paymentLabel(confirmation.data.status, t) })}</Alert>}
  </OperationsFrame>
}

const maxProofSize = 5 * 1024 * 1024
const allowedProofTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const paymentSchema = z.object({ paymentType: z.enum(['DEPOSIT', 'RENT', 'CAUTION']), paymentMethod: z.enum(['D17', 'BANK_TRANSFER', 'CASH']), amountMillimes: z.string().regex(/^[1-9]\d*$/, 'paymentAmountInvalid').refine((value) => Number.isSafeInteger(Number(value)), 'paymentAmountInvalid'), proof: z.custom<FileList>().refine((files) => Boolean(files?.length), 'paymentProofRequired').refine((files) => !files?.[0] || allowedProofTypes.includes(files[0].type), 'paymentProofType').refine((files) => !files?.[0] || files[0].size <= maxProofSize, 'paymentProofSize') })
type PaymentFields = z.infer<typeof paymentSchema>

function declarationKey(userId: number | undefined, bookingId: number, fingerprint: string) {
  const storageKey = `logetd.payment-declare.${userId}.${bookingId}`
  try {
    const previous = JSON.parse(sessionStorage.getItem(storageKey) || 'null') as { fingerprint: string; key: string } | null
    if (previous?.fingerprint === fingerprint) return previous.key
    const key = crypto.randomUUID(); sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, key })); return key
  } catch { return crypto.randomUUID() }
}

export function PaymentCreatePage() {
  const { bookingId: rawId } = useParams(); const bookingId = idValue(rawId); const { t } = useTranslation(); const { accessToken, user } = useAuth()
  const form = useForm<PaymentFields>({ resolver: zodResolver(paymentSchema), defaultValues: { paymentType: 'DEPOSIT', paymentMethod: 'D17', amountMillimes: '' } })
  const mutation = useMutation({ mutationFn: ({ values, file, fingerprint }: { values: PaymentFields; file: File; fingerprint: string }) => paymentsApi.declare({ bookingId: bookingId!, paymentType: values.paymentType as PaymentType, paymentMethod: values.paymentMethod as PaymentMethod, amountMillimes: Number(values.amountMillimes), proof: file }, declarationKey(user?.id, bookingId!, fingerprint), accessToken!) })
  const submit = form.handleSubmit((values) => { const file = values.proof[0]; const fingerprint = [values.paymentType, values.paymentMethod, values.amountMillimes, file.name, file.size, file.lastModified].join('|'); mutation.mutate({ values, file, fingerprint }) })
  useEffect(() => { document.title = `${t('paymentDeclare')} · logEtd` }, [t])
  if (!bookingId) return <OperationsFrame><OperationsHeading title={t('paymentDeclare')} intro={t('paymentCreateIntro')}/><Alert severity="error">{t('operationsInvalidId')}</Alert></OperationsFrame>
  return <OperationsFrame><OperationsHeading title={t('paymentDeclare')} intro={t('paymentCreateIntro')}/><div className="operation-actions"><Link className="operation-link" to={`/bookings/${bookingId}/payments`}>{t('paymentsTitle')}</Link></div>
    {!mutation.data ? <form className="operation-form" onSubmit={submit} noValidate>
      <TextField select label={t('paymentType')} fullWidth value={form.watch('paymentType')} onChange={(event) => form.setValue('paymentType', event.target.value as PaymentFields['paymentType'], { shouldDirty: true })}>{(['DEPOSIT', 'RENT', 'CAUTION'] as const).map((value) => <MenuItem key={value} value={value}>{t(`paymentType_${value}`)}</MenuItem>)}</TextField>
      <TextField select label={t('paymentMethod')} fullWidth value={form.watch('paymentMethod')} onChange={(event) => form.setValue('paymentMethod', event.target.value as PaymentFields['paymentMethod'], { shouldDirty: true })}>{(['D17', 'BANK_TRANSFER', 'CASH'] as const).map((value) => <MenuItem key={value} value={value}>{t(`paymentMethod_${value}`)}</MenuItem>)}</TextField>
      <TextField label={t('paymentAmount')} fullWidth inputProps={{ inputMode: 'numeric' }} helperText={t(form.formState.errors.amountMillimes?.message || 'paymentMillimesHelp')} error={Boolean(form.formState.errors.amountMillimes)} {...form.register('amountMillimes')}/>
      <label className="operation-file">{t('paymentProof')}<input aria-label={t('paymentProof')} aria-invalid={Boolean(form.formState.errors.proof)} aria-describedby={form.formState.errors.proof ? 'payment-proof-error' : undefined} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" {...form.register('proof')}/><span>{form.watch('proof')?.[0]?.name || t('paymentProofHelp')}</span></label>
      {Object.entries(form.formState.errors).map(([field, error]) => <p className="operation-field-error" id={field === 'proof' ? 'payment-proof-error' : undefined} role="alert" key={field}>{t(error?.message || 'paymentFormInvalid')}</p>)}
      {mutation.isError && <Alert severity="error" role="alert">{message(mutation.error, t('paymentDeclareError'))}</Alert>}
      <div className="operation-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending} aria-busy={mutation.isPending}>{mutation.isPending ? t('paymentSending') : t('paymentSubmit')}</Button></div>
    </form> : <section className="operation-receipt" role="status"><h2>{t('paymentReceiptTitle', { id: mutation.data.id })}</h2><p>{paymentLabel(mutation.data.status, t)}</p><dl><div><dt>{t('paymentAmount')}</dt><dd>{mutation.data.amountMillimes.toLocaleString(locale())} {t('millimes')}</dd></div><div><dt>{t('paymentProof')}</dt><dd>{mutation.data.proofPath}</dd></div></dl><Link to={`/bookings/${bookingId}/payments`}>{t('paymentsTitle')}</Link></section>}
  </OperationsFrame>
}

export function MessagesPage() {
  const { bookingId: rawId } = useParams(); const bookingId = idValue(rawId); const { t } = useTranslation(); const { accessToken, user } = useAuth(); const queryClient = useQueryClient(); const [searchParams, setSearchParams] = useSearchParams(); const requestedPage = Math.max(0, Number(searchParams.get('page')) || 0); const [content, setContent] = useState(''); const [liveMessages, setLiveMessages] = useState<MessageResponse[]>([]); const [liveState, setLiveState] = useState<'connecting' | 'connected' | 'unavailable' | null>(null); const [socketAttempt, setSocketAttempt] = useState(0)
  const query = useQuery({ queryKey: ['messages', bookingId, requestedPage], queryFn: () => messagesApi.history(bookingId!, requestedPage, accessToken!), enabled: Boolean(bookingId && accessToken), retry: false })
  const send = useMutation({ mutationFn: () => messagesApi.send(bookingId!, content.trim(), accessToken!), onSuccess: (sent) => { setContent(''); setLiveMessages((current) => [...current.filter((item) => item.id !== sent.id), sent].slice(-20)); void query.refetch() } })
  useEffect(() => {
    if (!bookingId || !accessToken || (user?.role !== 'TENANT' && user?.role !== 'OWNER')) { setLiveState(null); return }
    setLiveState('connecting')
    return openMessagesSocket(bookingId, accessToken, {
      onSubscribed: () => setLiveState('connected'),
      onMessage: (incoming) => {
        setLiveMessages((current) => [...current.filter((item) => item.id !== incoming.id), incoming].slice(-20))
        void queryClient.invalidateQueries({ queryKey: ['messages', bookingId] })
      },
      onUnavailable: () => setLiveState('unavailable'),
    }).close
  }, [bookingId, accessToken, user?.role, socketAttempt, queryClient])
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (content.trim() && content.length <= 2000) send.mutate() }
  useEffect(() => { document.title = `${t('messagesTitle')} · logEtd` }, [t])
  if (!bookingId) return <OperationsFrame><OperationsHeading title={t('messagesTitle')} intro=""/><Alert severity="error">{t('operationsInvalidId')}</Alert></OperationsFrame>
  const visibleMessages = [...(query.data?.content ?? []), ...liveMessages.filter((live) => !query.data?.content.some((saved) => saved.id === live.id))].sort((left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id - right.id)
  return <OperationsFrame><OperationsHeading title={t('messagesTitle')} intro={t('messagesIntro', { id: bookingId })}/><p className="operation-note">{t('messagesMaskNote')}</p>
    {liveState && <div className="operation-actions"><p className="operation-note" role="status" aria-live="polite">{t(`messagesRealtime_${liveState}`)}</p>{liveState === 'unavailable' && <Button onClick={() => setSocketAttempt((attempt) => attempt + 1)}>{t('messagesRealtimeRetry')}</Button>}</div>}
    {query.isLoading && <div className="operation-skeleton" aria-label={t('loading')}/>}{query.isError && <Alert severity="error" action={<Button onClick={() => void query.refetch()}>{t('retry')}</Button>}>{message(query.error, t('messagesLoadError'))}</Alert>}
    {query.data && visibleMessages.length === 0 && <section className="operation-empty"><h2>{t('messagesEmpty')}</h2><p>{t('messagesEmptyHelp')}</p></section>}
    {query.data && visibleMessages.length > 0 && <><ol className="operation-list operation-messages">{visibleMessages.map((item) => <li className="operation-row" key={item.id}><div><h2>{t('messageFrom', { id: item.senderId })}</h2><p>{new Date(item.sentAt).toLocaleString(locale())}</p><p className="operation-message-content">{item.content}</p></div></li>)}</ol><div className="operation-pagination"><Button disabled={requestedPage === 0} onClick={() => setSearchParams({ page: String(requestedPage - 1) })}>{t('previous')}</Button><span>{t('pageOf', { page: requestedPage + 1, total: Math.max(1, query.data.totalPages) })}</span><Button disabled={requestedPage + 1 >= query.data.totalPages} onClick={() => setSearchParams({ page: String(requestedPage + 1) })}>{t('next')}</Button></div></>}
    {user?.role !== 'ADMIN' && <form className="operation-form operation-message-form" onSubmit={submit}><TextField label={t('messageCompose')} value={content} onChange={(event) => setContent(event.target.value.slice(0, 2000))} multiline minRows={3} fullWidth inputProps={{ maxLength: 2000 }}/><p className="operation-note">{content.length}/2000</p>{send.isError && <Alert severity="error" role="alert">{message(send.error, t('messageSendError'))}</Alert>}<div className="operation-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={!content.trim() || send.isPending}>{send.isPending ? t('messageSending') : t('messageSend')}</Button></div></form>}
  </OperationsFrame>
}

const reportSchema = z.object({ reason: z.enum(['FAKE_LISTING', 'INAPPROPRIATE_PHOTO', 'SCAM', 'OTHER']), details: z.string().max(1000, 'reportDetailsLong').optional() })
type ReportFields = z.infer<typeof reportSchema>
export function ListingReportPage() {
  const { id: rawId } = useParams(); const listingId = idValue(rawId); const { t } = useTranslation(); const { accessToken } = useAuth(); const form = useForm<ReportFields>({ resolver: zodResolver(reportSchema), defaultValues: { reason: 'FAKE_LISTING', details: '' } })
  const mutation = useMutation({ mutationFn: (values: ReportFields) => reportsApi.create({ listingId: listingId!, reason: values.reason as ReportReason, ...(values.details?.trim() ? { details: values.details.trim() } : {}) }, accessToken!) })
  const submit = form.handleSubmit((values) => mutation.mutate(values))
  useEffect(() => { document.title = `${t('reportTitle')} · logEtd` }, [t])
  if (!listingId) return <OperationsFrame><OperationsHeading title={t('reportTitle')} intro=""/><Alert severity="error">{t('operationsInvalidId')}</Alert></OperationsFrame>
  return <OperationsFrame><OperationsHeading title={t('reportTitle')} intro={t('reportIntro', { id: listingId })}/>{mutation.data ? <section className="operation-receipt" role="status"><h2>{t('reportSuccess')}</h2><p>{t('reportStatus', { status: mutation.data.status, id: mutation.data.id })}</p><Link to={`/listings/${listingId}`}>{t('listingDetails')}</Link></section> : <form className="operation-form" onSubmit={submit} noValidate><TextField select label={t('reportReason')} fullWidth value={form.watch('reason')} onChange={(event) => form.setValue('reason', event.target.value as ReportFields['reason'], { shouldDirty: true })}>{(['FAKE_LISTING', 'INAPPROPRIATE_PHOTO', 'SCAM', 'OTHER'] as const).map((value) => <MenuItem value={value} key={value}>{t(`reportReason_${value}`)}</MenuItem>)}</TextField><TextField label={t('reportDetails')} multiline minRows={4} fullWidth inputProps={{ maxLength: 1000 }} helperText={form.formState.errors.details ? t('reportDetailsLong') : ' '} error={Boolean(form.formState.errors.details)} {...form.register('details')}/>{mutation.isError && <Alert severity="error" role="alert">{message(mutation.error, t('reportError'))}</Alert>}<div className="operation-submit"><Button className="transaction-primary" variant="contained" type="submit" disabled={mutation.isPending}>{mutation.isPending ? t('reportSending') : t('reportSubmit')}</Button></div></form>}</OperationsFrame>
}
