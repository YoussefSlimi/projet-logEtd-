import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Alert, Button, TextField } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { adminApi, type AdminListingResponse, type AdminQueueResponse, type AuditLogResponse } from '../api/client'
import { OperationsFrame, OperationsHeading } from './OperationsPages'
import { useAuth } from '../auth/AuthContext'

function errorText(error: unknown, fallback: string) { return error instanceof Error ? error.message : fallback }
function auditDate(value: string, language: string) { return new Date(value).toLocaleString(language === 'ar' ? 'ar' : 'fr-FR') }
function auditPageKey(page: number) { return ['admin-audit', page] as const }
function queueTotal(queue: AdminQueueResponse | undefined) { return queue ? queue.pendingListings.length + queue.openReports.length + queue.latePayments.length : 0 }

function AdminLoadError({ error, retry, label }: { error: unknown; retry: () => void; label: string }) {
  const { t } = useTranslation()
  return <Alert severity="error" action={<Button onClick={retry}>{t('retry')}</Button>}>{errorText(error, label)}</Alert>
}

function QueueSkeleton() { const { t } = useTranslation(); return <div className="admin-skeleton" aria-label={t('loading')}><div/><div/><div/></div> }

function QueueCountChart({ queue }: { queue: AdminQueueResponse }) {
  const { t } = useTranslation()
  const data = [
    { label: t('adminPendingListings'), count: queue.pendingListings.length },
    { label: t('adminOpenReports'), count: queue.openReports.length },
    { label: t('adminLatePayments'), count: queue.latePayments.length },
  ]
  return <figure className="admin-chart" aria-label={t('adminQueueChartLabel')}>
    <figcaption>{t('adminQueueChartCaption')}</figcaption>
    {data.every((item) => item.count === 0) ? <dl className="admin-chart-counts">{data.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.count}</dd></div>)}</dl> : <ResponsiveContainer width="100%" height={208}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 28, bottom: 8, left: 8 }}>
        <CartesianGrid horizontal={false} stroke="var(--color-rule)"/>
        <XAxis type="number" allowDecimals={false} domain={[0, (max: number) => Math.max(max, 1)]} tickLine={false} axisLine={false}/>
        <YAxis type="category" dataKey="label" width={146} tickLine={false} axisLine={false}/>
        <Tooltip cursor={{ fill: 'var(--color-paper-2)' }} formatter={(value) => [value, t('adminQueueItems')]}/>
        <Bar dataKey="count" fill="var(--color-accent)" barSize={22} isAnimationActive={false}>
          <LabelList dataKey="count" position="right" fill="var(--color-ink)" style={{ fontVariantNumeric: 'tabular-nums' }}/>
        </Bar>
      </BarChart>
    </ResponsiveContainer>}
  </figure>
}

function AuditPreview({ rows }: { rows: AuditLogResponse[] }) {
  const { t, i18n } = useTranslation()
  return <section className="admin-region admin-audit-preview">
    <div className="admin-region-heading"><h2>{t('adminRecentAudit')}</h2><Link className="operation-link" to="/admin/audit">{t('adminAudit')}</Link></div>
    {rows.length === 0 ? <div className="admin-empty"><h3>{t('adminNoAudit')}</h3><p>{t('adminNoAuditHelp')}</p></div> : <table className="admin-table"><thead><tr><th scope="col">{t('adminCreatedAt')}</th><th scope="col">{t('adminAction')}</th><th scope="col">{t('adminTarget')}</th><th scope="col">{t('adminActor')}</th></tr></thead><tbody>{rows.slice(0, 5).map((row) => <tr key={row.id}><td data-label={t('adminCreatedAt')}>{auditDate(row.createdAt, i18n.language)}</td><td data-label={t('adminAction')}>{row.action}</td><td data-label={t('adminTarget')}>{row.targetType} {row.targetId}</td><td data-label={t('adminActor')}>{row.actorId == null ? t('adminSystemActor') : row.actorId}</td></tr>)}</tbody></table>}
  </section>
}

export function AdminDashboardPage() {
  const { t } = useTranslation(); const { accessToken } = useAuth()
  const queue = useQuery({ queryKey: ['admin-queue'], queryFn: () => adminApi.queue(accessToken!), enabled: Boolean(accessToken), retry: false })
  const audit = useQuery({ queryKey: auditPageKey(0), queryFn: () => adminApi.audit(0, 20, accessToken!), enabled: Boolean(accessToken), retry: false })
  const total = queueTotal(queue.data)
  useEffect(() => { document.title = `${t('adminDashboard')} · logEtd` }, [t])
  return <OperationsFrame><OperationsHeading title={t('adminDashboard')} intro={t('adminDashboardIntro')}/>
    <div className="admin-dashboard-source">{t('adminDataSource')}</div>
    {(queue.isError || audit.isError) && <AdminLoadError error={queue.error || audit.error} retry={() => { void queue.refetch(); void audit.refetch() }} label={t('adminLoadError')}/>}
    <div className="admin-dashboard-grid">
      <section className="admin-lead-figure"><h2>{t('adminOpenWork')}</h2>{queue.isLoading ? <div className="admin-number-skeleton"/> : <p><strong>{total}</strong><span>{t('adminQueueItems')}</span></p>}<Link className="operation-link" to="/admin/queue">{t('adminQueue')}</Link></section>
      <section className="admin-dashboard-chart">{queue.isLoading ? <QueueSkeleton/> : queue.data && <QueueCountChart queue={queue.data}/>}</section>
      <div className="admin-dashboard-audit">{audit.isLoading ? <QueueSkeleton/> : audit.data && <AuditPreview rows={audit.data.content}/>}</div>
    </div>
  </OperationsFrame>
}

const refusalSchema = z.object({ reason: z.string().trim().min(1, 'adminReasonRequired').max(500, 'adminReasonLong') })
type RefusalFields = z.infer<typeof refusalSchema>

function listingHeading(listing: AdminListingResponse, t: (key: string, options?: Record<string, unknown>) => string) {
  return listing.title?.trim() || t('adminListingFallback', { id: listing.id })
}

function ListingDecisionRow({ listing, onValidate, onRefuse, validating, refusing }: { listing: AdminListingResponse; onValidate: () => void; onRefuse: () => void; validating: boolean; refusing: boolean }) {
  const { t } = useTranslation()
  return <div className="admin-record">
    <div className="admin-record-copy"><h3>{listingHeading(listing, t)}</h3><p>{[listing.district, listing.city, listing.exactAddress].filter(Boolean).join(', ')}</p><p>{listing.status ? t(`listingStatus_${listing.status}`) : t('adminPendingStatus')}</p></div>
    <div className="admin-record-actions"><Button className="transaction-primary" variant="contained" disabled={validating || refusing} onClick={onValidate}>{validating ? t('adminValidating') : t('adminValidate')}</Button><Button className="admin-secondary-action" variant="outlined" disabled={validating || refusing} onClick={onRefuse}>{t('adminRefuse')}</Button></div>
  </div>
}

export function AdminQueuePage() {
  const { t } = useTranslation(); const { accessToken } = useAuth(); const queryClient = useQueryClient()
  const [refusalId, setRefusalId] = useState<number | null>(null); const [notice, setNotice] = useState('')
  const refusalForm = useForm<RefusalFields>({ resolver: zodResolver(refusalSchema), defaultValues: { reason: '' } })
  const query = useQuery({ queryKey: ['admin-queue'], queryFn: () => adminApi.queue(accessToken!), enabled: Boolean(accessToken), retry: false })
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['admin-queue'] })
  const validate = useMutation({ mutationFn: (id: number) => adminApi.validateListing(id, accessToken!), onSuccess: (listing) => { setNotice(t('adminActionDone', { id: listing.id })); refresh() } })
  const refuse = useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => adminApi.refuseListing(id, reason, accessToken!), onSuccess: (listing) => { setNotice(t('adminActionDone', { id: listing.id })); setRefusalId(null); refusalForm.reset(); refresh() } })
  const submitRefusal = refusalForm.handleSubmit(({ reason }) => { if (refusalId != null) refuse.mutate({ id: refusalId, reason: reason.trim() }) })
  useEffect(() => { document.title = `${t('adminQueue')} · logEtd` }, [t])
  const queue = query.data
  return <OperationsFrame><OperationsHeading title={t('adminQueue')} intro={t('adminQueueIntro')}/>
    {notice && <Alert severity="success" role="status">{notice}</Alert>}
    {(validate.isError || refuse.isError) && <Alert severity="error" role="alert">{errorText(validate.error || refuse.error, t('adminActionError'))}</Alert>}
    {query.isLoading && <QueueSkeleton/>}{query.isError && <AdminLoadError error={query.error} retry={() => void query.refetch()} label={t('adminLoadError')}/>}
    {queue && <div className="admin-queue-sections">
      <section className="admin-region"><div className="admin-region-heading"><h2>{t('adminPendingListings')}</h2><span>{queue.pendingListings.length}</span></div>
        {queue.pendingListings.length === 0 ? <div className="admin-empty"><h3>{t('adminSectionEmpty')}</h3><p>{t('adminSectionEmptyHelp')}</p></div> : <ol className="admin-record-list">{queue.pendingListings.map((listing) => <li key={listing.id}>
          <ListingDecisionRow listing={listing} onValidate={() => { setNotice(''); validate.mutate(listing.id) }} onRefuse={() => { setNotice(''); refusalForm.reset(); setRefusalId(refusalId === listing.id ? null : listing.id) }} validating={validate.isPending} refusing={refuse.isPending}/>
          {refusalId === listing.id && <form className="admin-refusal-form" onSubmit={submitRefusal} noValidate><TextField label={t('adminRefusalReason')} fullWidth multiline minRows={2} inputProps={{ maxLength: 500 }} helperText={refusalForm.formState.errors.reason ? t(refusalForm.formState.errors.reason.message || 'adminReasonRequired') : t('adminReasonHelp')} error={Boolean(refusalForm.formState.errors.reason)} {...refusalForm.register('reason')}/><div className="admin-record-actions"><Button type="button" onClick={() => { setRefusalId(null); refusalForm.reset() }}>{t('back')}</Button><Button className="admin-secondary-action" variant="outlined" type="submit" disabled={refuse.isPending}>{refuse.isPending ? t('adminRefusing') : t('adminConfirmRefusal')}</Button></div></form>}
        </li>)}</ol>}
      </section>
      <section className="admin-region"><div className="admin-region-heading"><h2>{t('adminOpenReports')}</h2><span>{queue.openReports.length}</span></div>
        {queue.openReports.length === 0 ? <div className="admin-empty"><h3>{t('adminSectionEmpty')}</h3><p>{t('adminReportsEmptyHelp')}</p></div> : <ol className="admin-record-list">{queue.openReports.map((report) => <li className="admin-record" key={report.id}><div className="admin-record-copy"><h3>{t('adminReportRecord', { id: report.id })}</h3><p>{t(`reportReason_${report.reason}`)} · {t('adminListingReference', { id: report.listingId })}</p>{report.details && <p>{report.details}</p>}<p>{t('adminReportStatus', { status: report.status })}{report.createdAt ? `, ${auditDate(report.createdAt, document.documentElement.lang)}` : ''}</p></div><Link className="operation-link" to={`/listings/${report.listingId}`}>{t('listingDetails')}</Link></li>)}</ol>}
      </section>
      <section className="admin-region"><div className="admin-region-heading"><h2>{t('adminLatePayments')}</h2><span>{queue.latePayments.length}</span></div>
        {queue.latePayments.length === 0 ? <div className="admin-empty"><h3>{t('adminSectionEmpty')}</h3><p>{t('adminPaymentsEmptyHelp')}</p></div> : <ol className="admin-record-list">{queue.latePayments.map((payment) => <li className="admin-record" key={payment.id}><div className="admin-record-copy"><h3>{t('adminPaymentRecord', { id: payment.id })}</h3><p>{payment.amountMillimes != null ? `${payment.amountMillimes.toLocaleString(document.documentElement.lang === 'ar' ? 'ar' : 'fr-FR')} ${t('millimes')}` : ''}{payment.bookingId != null ? `, ${t('bookingIdLabel', { id: payment.bookingId })}` : ''}</p><p>{payment.declaredAt ? auditDate(payment.declaredAt, document.documentElement.lang) : ''}</p><p>{payment.status ? t(`paymentStatus_${payment.status}`) : t('paymentStatus_DECLARED')}</p></div></li>)}</ol>}
      </section>
    </div>}
  </OperationsFrame>
}

export function AdminListingsPage() {
  const { t } = useTranslation(); const { accessToken } = useAuth()
  const query = useQuery({ queryKey: ['admin-listings'], queryFn: () => adminApi.listings(accessToken!), enabled: Boolean(accessToken), retry: false })
  useEffect(() => { document.title = `${t('adminListings')} · logEtd` }, [t])
  const rows = query.data ?? []
  return <OperationsFrame><OperationsHeading title={t('adminListings')} intro={t('adminListingsIntro')}/>
    {query.isLoading && <QueueSkeleton/>}{query.isError && <AdminLoadError error={query.error} retry={() => void query.refetch()} label={t('adminListingsLoadError')}/>}
    {query.data && rows.length === 0 && <div className="admin-empty"><h2>{t('adminListingsEmpty')}</h2><p>{t('adminListingsEmptyHelp')}</p></div>}
    {query.data && rows.length > 0 && <table className="admin-table"><thead><tr><th scope="col">{t('adminListingId')}</th><th scope="col">{t('ownerListingColumn')}</th><th scope="col">{t('city')}</th><th scope="col">{t('adminListingOwner')}</th><th scope="col">{t('adminListingStatus')}</th><th scope="col">{t('adminListingCoordinates')}</th></tr></thead><tbody>{rows.map((listing) => <tr key={listing.id}><td data-label={t('adminListingId')}>{listing.id}</td><td data-label={t('ownerListingColumn')}><Link className="operation-link" to={`/listings/${listing.id}`}>{listingHeading(listing, t)}</Link></td><td data-label={t('city')}>{[listing.district, listing.city].filter(Boolean).join(', ') || t('notProvided')}</td><td data-label={t('adminListingOwner')}>{listing.ownerId ?? t('notProvided')}</td><td data-label={t('adminListingStatus')}><span className={`owner-status owner-status--${(listing.status ?? 'DRAFT').toLowerCase()}`}>{listing.status ? t(`listingStatus_${listing.status}`) : t('adminPendingStatus')}</span></td><td data-label={t('adminListingCoordinates')}>{listing.latitude != null && listing.longitude != null ? `${listing.latitude.toFixed(5)}, ${listing.longitude.toFixed(5)}` : t('notProvided')}</td></tr>)}</tbody></table>}
  </OperationsFrame>
}

export function AdminAuditPage() {
  const { t, i18n } = useTranslation(); const { accessToken } = useAuth(); const [searchParams, setSearchParams] = useSearchParams(); const page = Math.max(0, Number(searchParams.get('page')) || 0)
  const audit = useQuery({ queryKey: auditPageKey(page), queryFn: () => adminApi.audit(page, 20, accessToken!), enabled: Boolean(accessToken), retry: false })
  useEffect(() => { document.title = `${t('adminAudit')} · logEtd` }, [t])
  const rows = audit.data?.content ?? []
  return <OperationsFrame><OperationsHeading title={t('adminAudit')} intro={t('adminAuditIntro')}/>
    {audit.isLoading && <QueueSkeleton/>}{audit.isError && <AdminLoadError error={audit.error} retry={() => void audit.refetch()} label={t('adminAuditLoadError')}/>}
    {audit.data && rows.length === 0 && <div className="admin-empty"><h2>{t('adminNoAudit')}</h2><p>{t('adminNoAuditHelp')}</p></div>}
    {audit.data && rows.length > 0 && <table className="admin-table"><thead><tr><th scope="col">{t('adminCreatedAt')}</th><th scope="col">{t('adminAction')}</th><th scope="col">{t('adminTarget')}</th><th scope="col">{t('adminActor')}</th><th scope="col">{t('adminDetails')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td data-label={t('adminCreatedAt')}>{auditDate(row.createdAt, i18n.language)}</td><td data-label={t('adminAction')}>{row.action}</td><td data-label={t('adminTarget')}>{row.targetType} {row.targetId}</td><td data-label={t('adminActor')}>{row.actorId == null ? t('adminSystemActor') : row.actorId}</td><td data-label={t('adminDetails')}>{row.details || t('notProvided')}</td></tr>)}</tbody></table>}
    {audit.data && <div className="operation-pagination"><Button disabled={page === 0} onClick={() => setSearchParams({ page: String(page - 1) })}>{t('previous')}</Button><span>{t('pageOf', { page: page + 1, total: Math.max(1, audit.data.totalPages) })}</span><Button disabled={page + 1 >= audit.data.totalPages} onClick={() => setSearchParams({ page: String(page + 1) })}>{t('next')}</Button></div>}
  </OperationsFrame>
}
