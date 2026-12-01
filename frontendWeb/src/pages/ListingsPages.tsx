import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ListingGenderRule, ListingPlace, ListingSummary, MapBounds, MapListing, SearchCriteria } from '../api/client'
import { accountApi, listingsApi, photosApi } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { hallmarkSlots } from '../hallmarkSlots'
import { LazyListingsMap, type MapMarker } from '../map/LazyListingsMap'
import { MAP_BOUNDS_KEYS, boundsFromParams, boundsToParams, sameBounds } from '../map/geo'
import { PhotoGallery } from '../photos/PhotoGallery'
import { ProtectedPhoto } from '../photos/ProtectedPhoto'
import { Reveal } from '../public/Reveal'
import { AppShell } from '../shell/AppShell'

const PAGE_SIZE = '20'
const PENDING_ACTION_KEY = 'logetd.pending-action'
const genderLabels: Record<ListingGenderRule, string> = { MALE_ONLY: 'maleOnly', FEMALE_ONLY: 'femaleOnly', MIXED: 'mixed' }

const CRITERIA_KEYS = ['city', 'district', 'budgetMin', 'budgetMax', 'genderRule', 'furnished', 'chargesIncluded', 'internetIncluded', 'startDate', 'endDate'] as const
const BBOX_NUMBER_KEYS = ['minLat', 'maxLat', 'minLng', 'maxLng'] as const

function criteriaFromParams(params: URLSearchParams): SearchCriteria {
  const criteria: SearchCriteria = {}
  for (const key of CRITERIA_KEYS) {
    const value = params.get(key)
    if (value) (criteria as Record<string, string>)[key] = value
  }
  for (const key of BBOX_NUMBER_KEYS) {
    const value = params.get(key)
    if (value && Number.isFinite(Number(value))) (criteria as Record<string, number>)[key] = Number(value)
  }
  return criteria
}

type PendingAction = { listingId: number; type: 'save' | 'contact' }

function readPendingAction(): PendingAction | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_ACTION_KEY) || 'null') as PendingAction | null
    return value && typeof value.listingId === 'number' && (value.type === 'save' || value.type === 'contact') ? value : null
  } catch { return null }
}

function useMoney() {
  const { t } = useTranslation()
  const unit = t('millimes')
  return (amount: number | undefined) => amount == null ? t('notProvided') : `${new Intl.NumberFormat('fr-FR').format(amount)} ${unit}`
}

function normalizedQuery(params: URLSearchParams) {
  const result = new URLSearchParams(params)
  if (!result.get('city')) result.set('city', 'Monastir')
  if (!result.get('page')) result.set('page', '0')
  result.set('size', PAGE_SIZE)
  return result
}

function genderLabel(rule: ListingGenderRule, t: (key: string) => string) { return t(genderLabels[rule]) }

/** Les points viennent de l'endpoint carte : coordonnées déjà arrondies côté backend. */
function mapMarkers(points: MapListing[] | undefined): MapMarker[] {
  return (points ?? []).map((point) => ({
    id: point.id, title: point.title, latitude: point.latitude, longitude: point.longitude,
    city: point.city, district: point.district, price: point.monthlyCostFromMillimes, photoUrl: point.photoUrl,
  }))
}

function ResultRow({ listing, selected }: { listing: ListingSummary; selected: boolean }) {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const money = useMoney()
  const detailHref = `/listings/${listing.id}?${searchParams.toString()}`
  const placeCount = listing.places?.length ?? 0
  return <article className={`listing-row${selected ? ' is-selected' : ''}`} data-selected={selected || undefined}>
    <div className="listing-row__main">
      <div className="listing-row__photo"><ProtectedPhoto url={listing.photoUrl} alt={t('listingThumbnailAlt', { title: listing.title })}/></div>
      <div className="listing-row__copy">
        <Link className="listing-row__title" to={detailHref}>{listing.title}</Link>
        <p className="listing-row__place">{listing.district ? `${listing.district}, ` : ''}{listing.city}</p>
        <p className="listing-row__metadata">
          <span>{genderLabel(listing.genderRule, t)}</span>
          <span aria-hidden="true" className="metadata-rule"/>
          {placeCount > 0 ? <span className="listing-row__badge">{t('placesAvailable', { count: placeCount })}</span> : <span>{t('placesAvailable', { count: 0 })}</span>}
        </p>
      </div>
    </div>
    <div className="listing-row__price"><span>{t('monthlyCostFrom')}</span><strong>{money(listing.monthlyCostFromMillimes)}</strong><Link className="row-detail-link" to={detailHref}>{t('listingDetails')}</Link></div>
  </article>
}

function LoadingRows() {
  const { t } = useTranslation()
  return <div className="listing-results" aria-label={t('loading')}><div className="result-skeleton"/><div className="result-skeleton"/><div className="result-skeleton"/></div>
}

export function ListingsPage() {
  const { t } = useTranslation()
  const { user, accessToken } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filterError, setFilterError] = useState('')
  const [searchSaveNotice, setSearchSaveNotice] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  useEffect(() => { document.title = `${t('searchTitle')} · logEtd` }, [t])
  const queryParams = useMemo(() => normalizedQuery(searchParams), [searchParams])
  const queryString = queryParams.toString()
  const listings = useQuery({
    queryKey: ['listings', accessToken ?? 'anonymous', queryString],
    queryFn: () => listingsApi.search(new URLSearchParams(queryString), accessToken ?? undefined),
  })
  const bounds = useMemo(() => boundsFromParams(searchParams), [searchParams])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  /** Liste et carte sont deux vues du même jeu de critères, affichées ensemble par défaut. */
  const mapPoints = useQuery({
    queryKey: ['listings-map', accessToken ?? 'anonymous', queryString],
    queryFn: () => listingsApi.map(queryParams, accessToken ?? undefined),
    retry: false,
  })
  /** Un clic sur la carte définit le périmètre des exemples ; un simple déplacement ne filtre plus rien. */
  const handleAreaClick = (next: MapBounds) => {
    if (sameBounds(next, bounds)) return
    const nextParams = new URLSearchParams(searchParams)
    boundsToParams(next).forEach((value, key) => nextParams.set(key, value))
    nextParams.set('page', '0')
    setSelectedId(null)
    setSearchParams(nextParams, { replace: true })
  }
  const clearBounds = () => {
    const nextParams = new URLSearchParams(searchParams)
    MAP_BOUNDS_KEYS.forEach((key) => nextParams.delete(key))
    nextParams.set('page', '0')
    setSelectedId(null)
    setSearchParams(nextParams, { replace: true })
  }
  const submitFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const startDate = String(values.get('startDate') || '')
    const endDate = String(values.get('endDate') || '')
    const budgetMin = String(values.get('budgetMin') || '')
    const budgetMax = String(values.get('budgetMax') || '')
    if (Boolean(startDate) !== Boolean(endDate)) { setFilterError(t('datesTogether')); return }
    if (startDate && endDate && endDate < startDate) { setFilterError(t('dateOrder')); return }
    if (budgetMin && budgetMax && Number(budgetMin) > Number(budgetMax)) { setFilterError(t('budgetOrder')); return }
    setFilterError('')
    const next = new URLSearchParams()
    for (const key of ['city', 'district', 'budgetMin', 'budgetMax', 'genderRule', 'furnished', 'chargesIncluded', 'internetIncluded', 'startDate', 'endDate']) {
      const value = String(values.get(key) || '').trim()
      if (value) next.set(key, value)
    }
    // La zone de la carte survit au changement de filtres : les deux critères restent cumulables.
    MAP_BOUNDS_KEYS.forEach((key) => { const value = searchParams.get(key); if (value) next.set(key, value) })
    next.set('page', '0'); next.set('size', PAGE_SIZE)
    setSelectedId(null)
    setSearchParams(next)
    setFiltersOpen(false)
  }
  const clearFilters = () => { setFilterError(''); setSelectedId(null); setSearchParams(new URLSearchParams({ city: 'Monastir', page: '0', size: PAGE_SIZE })) }
  const saveCurrentSearch = async () => {
    if (!user || !accessToken) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}`, notice: 'loginToSaveSearch' } })
      return
    }
    setSearchSaveNotice('')
    try {
      await accountApi.saveSearch({ name: searchParams.get('city') || undefined, criteria: criteriaFromParams(queryParams) }, accessToken)
      setSearchSaveNotice(t('saveSearchSaved'))
    } catch { setSearchSaveNotice(t('saveSearchError')) }
  }
  const changePage = (page: number) => { const next = new URLSearchParams(queryParams); next.set('page', String(page)); setSearchParams(next) }
  const response = listings.data
  const points = mapMarkers(mapPoints.data)
  const mapStatus = mapPoints.isLoading ? { message: t('mapLoading'), role: 'status' as const }
    : mapPoints.isError ? { message: t('mapLoadError'), role: 'alert' as const }
      : mapPoints.isSuccess && points.length === 0 ? { message: t('mapEmpty'), role: 'status' as const }
        : null
  return <div className="listings-shell"><AppShell/><main className="listings-main">
    <Reveal as="section" className="listings-intro"><h1>{t('searchTitle')}</h1><p>{t('searchDescription')}</p></Reveal>
    <button
      className="quiet-control filters-toggle"
      type="button"
      aria-expanded={filtersOpen}
      aria-controls="listing-filters"
      onClick={() => setFiltersOpen((open) => !open)}
    >
      {filtersOpen ? t('searchPanelClose') : t('searchPanelOpen')}
    </button>
    {filtersOpen && <form id="listing-filters" className="listing-filters" onSubmit={submitFilters} key={searchParams.toString()} noValidate>
      <div className="filter-heading"><h2>{t('filters')}</h2><button className="quiet-control" type="button" onClick={clearFilters}>{t('clearFilters')}</button></div>
      <div className="filter-grid">
        <label className="listing-field"><span>{t('city')}</span><input name="city" defaultValue={searchParams.get('city') || 'Monastir'} autoComplete="address-level2" /></label>
        <label className="listing-field"><span>{t('district')}</span><input name="district" defaultValue={searchParams.get('district') || ''} /></label>
        <label className="listing-field"><span>{t('genderRule')}</span><select name="genderRule" defaultValue={searchParams.get('genderRule') || ''}><option value="">{t('any')}</option><option value="MALE_ONLY">{t('maleOnly')}</option><option value="FEMALE_ONLY">{t('femaleOnly')}</option><option value="MIXED">{t('mixed')}</option></select></label>
        <label className="listing-field"><span>{t('budgetMin')}</span><input type="number" name="budgetMin" inputMode="numeric" min="0" step="1" defaultValue={searchParams.get('budgetMin') || ''} /></label>
        <label className="listing-field"><span>{t('budgetMax')}</span><input type="number" name="budgetMax" inputMode="numeric" min="0" step="1" defaultValue={searchParams.get('budgetMax') || ''} /></label>
        <label className="listing-field"><span>{t('startDate')}</span><input type="date" name="startDate" defaultValue={searchParams.get('startDate') || ''} /></label>
        <label className="listing-field"><span>{t('endDate')}</span><input type="date" name="endDate" defaultValue={searchParams.get('endDate') || ''} /></label>
        {(['furnished', 'chargesIncluded', 'internetIncluded'] as const).map((key) => <label className="listing-field" key={key}><span>{t(key)}</span><select name={key} defaultValue={searchParams.get(key) || ''}><option value="">{t('any')}</option><option value="true">{t('yes')}</option><option value="false">{t('no')}</option></select></label>)}
      </div>
      <div className="filter-footer">
        <p>{t('budgetHelp')}</p>
        <div className="filter-actions">
          <button className="quiet-control" type="button" onClick={() => void saveCurrentSearch()}>{t('saveSearchAction')}</button>
          <button className="filter-submit" type="submit">{t('applyFilters')}</button>
        </div>
      </div>
      {filterError && <p className="filter-error" role="alert">{filterError}</p>}
    </form>}
    {searchSaveNotice && <p className="filter-notice" role="status">{searchSaveNotice}</p>}

    <div className="listing-register">
      <Reveal as="section" className="listing-results" aria-live="polite" aria-busy={listings.isLoading} aria-labelledby="results-title">
        <div className="results-heading"><h2 id="results-title">{t('searchTitle')}</h2>{response && <p>{t('resultCount', { count: response.totalElements })}</p>}</div>
        {listings.isLoading && <LoadingRows/>}
        {listings.isError && <div className="results-message" role="alert"><p>{listings.error instanceof Error ? listings.error.message : t('loadError')}</p><button className="quiet-control" type="button" onClick={() => void listings.refetch()}>{t('retry')}</button></div>}
        {listings.isSuccess && response?.content.length === 0 && <div className="results-message"><h3>{t('emptyResults')}</h3><p>{t('emptyHint')}</p><button className="quiet-control" type="button" onClick={clearFilters}>{t('resetSearch')}</button></div>}
        {listings.isSuccess && response && response.content.length > 0 && <>
          <div className="listing-rows">{response.content.map((listing) => <ResultRow key={listing.id} listing={listing} selected={selectedId === listing.id}/>)}</div>
          {response.totalPages > 1 && <nav className="pagination" aria-label={t('searchTitle')}><button type="button" className="quiet-control" disabled={response.page <= 0} onClick={() => changePage(response.page - 1)}>{t('previous')}</button><span>{t('pageOf', { page: response.page + 1, total: response.totalPages })}</span><button type="button" className="quiet-control" disabled={response.page + 1 >= response.totalPages} onClick={() => changePage(response.page + 1)}>{t('next')}</button></nav>}
        </>}
      </Reveal>
      <Reveal as="section" className="listing-map-panel" aria-labelledby="map-panel-title" delay={100}>
        <div className="map-panel-heading"><h2 id="map-panel-title">{t('mapPanelTitle')}</h2></div>
        {bounds && <p className="map-panel-zone" role="status">{t('mapAreaSelected')} <button className="quiet-control quiet-control--inline" type="button" onClick={clearBounds}>{t('mapClearBounds')}</button></p>}
        <div id="listing-map-explorer" className="listing-map-explorer">
          <p className="map-panel-hint">{t('mapSideBySideHint')}</p>
          {mapPoints.isSuccess && points.length > 0 && <p className="map-panel-count">{t('mapPointsCount', { count: points.length })}</p>}
          <div className="listing-map-frame">
            <LazyListingsMap
              ariaLabel={t('mapAriaResults')}
              points={points}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onAreaClick={handleAreaClick}
              detailHref={(id) => `/listings/${id}?${searchParams.toString()}`}
              statusMessage={mapStatus?.message}
              statusRole={mapStatus?.role}
            />
          </div>
        </div>
      </Reveal>
    </div>
  </main></div>
}

function PlaceRow({ place }: { place: ListingPlace }) {
  const { t } = useTranslation()
  const money = useMoney()
  return <div className="place-row"><strong>{place.label}</strong><dl><div><dt>{t('monthlyRent')}</dt><dd>{money(place.monthlyRentMillimes)}</dd></div><div><dt>{t('charges')}</dt><dd>{money(place.chargesMillimes)}</dd></div><div><dt>{t('estimates')}</dt><dd>{money(place.estimationsMillimes)}</dd></div><div className="place-total"><dt>{t('realCost')}</dt><dd>{money(place.realMonthlyCostMillimes)}</dd></div></dl></div>
}

export function ListingDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { accessToken, user } = useAuth()
  const [contactOpen, setContactOpen] = useState(false)
  const [contactMessage, setContactMessage] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const listingId = Number(id)
  const listing = useQuery({ queryKey: ['listing', accessToken ?? 'anonymous', id], queryFn: () => listingsApi.get(id, accessToken ?? undefined), enabled: Boolean(id && Number.isFinite(listingId)), retry: false })
  const photos = useQuery({ queryKey: ['listing-photos', accessToken ?? 'anonymous', id], queryFn: () => photosApi.list(id, accessToken ?? undefined), enabled: Boolean(id && Number.isFinite(listingId)), retry: false })
  const favorites = useQuery({
    queryKey: ['favorites', user?.id ?? 'anonymous'],
    queryFn: () => accountApi.favorites(accessToken!),
    enabled: Boolean(user && accessToken),
    retry: false,
  })
  useEffect(() => { document.title = `${listing.data?.title || t('listingDetails')} · logEtd` }, [listing.data?.title, t])
  const backLink = `/listings${location.search}`
  const data = listing.data
  const money = useMoney()
  const isSaved = Array.isArray(favorites.data) && favorites.data.some((favorite) => favorite.listingId === listingId)

  const requireLogin = (type: 'save' | 'contact') => {
    sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify({ listingId, type } satisfies PendingAction))
    navigate('/login', { state: { from: `${location.pathname}${location.search}`, notice: type === 'save' ? 'loginToSave' : 'loginToContact' } })
  }

  const toggleSave = async () => {
    if (!user || !accessToken || !Number.isFinite(listingId)) { requireLogin('save'); return }
    setActionNotice(''); setActionError('')
    try {
      if (isSaved) await accountApi.removeFavorite(listingId, accessToken)
      else await accountApi.addFavorite(listingId, accessToken)
      await queryClient.invalidateQueries({ queryKey: ['favorites', user.id] })
      setActionNotice(t(isSaved ? 'unsaveSuccess' : 'saveSuccess'))
    } catch { setActionError(t('saveError')) }
  }

  const openContact = () => {
    if (!user || !accessToken || !Number.isFinite(listingId)) { requireLogin('contact'); return }
    setActionNotice(''); setActionError(''); setContactOpen(true)
  }

  const submitContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user || !accessToken || !contactMessage.trim()) return
    setActionError('')
    try {
      await listingsApi.contact(listingId, contactMessage.trim(), accessToken)
      setContactOpen(false); setContactMessage(''); setActionNotice(t('contactSuccess'))
    } catch { setActionError(t('contactError')) }
  }

  /** Le mur de connexion est tardif : l'intention est rejouée après le retour de /login. */
  useEffect(() => {
    const pending = readPendingAction()
    if (!user || !accessToken || !data || !pending || pending.listingId !== data.id) return
    sessionStorage.removeItem(PENDING_ACTION_KEY)
    if (pending.type === 'contact') { setContactOpen(true); return }
    void accountApi.addFavorite(data.id, accessToken)
      .then(() => { void queryClient.invalidateQueries({ queryKey: ['favorites', user.id] }); setActionNotice(t('saveSuccess')) })
      .catch(() => setActionError(t('saveError')))
  }, [user, accessToken, data, queryClient, t])

  const detailPoints: MapMarker[] = data?.latitude != null && data.longitude != null
    ? [{ id: data.id, title: data.title, latitude: data.latitude, longitude: data.longitude, city: data.city, district: data.district }]
    : []
  const detailCenter = detailPoints.length ? { latitude: data!.latitude!, longitude: data!.longitude! } : null
  useEffect(() => { hallmarkSlots() }, [data?.id, photos.data?.length])
  return <div className="listings-shell"><AppShell/><main className="listing-detail-main">
    <button className="detail-back" type="button" onClick={() => navigate(backLink)}>{t('returnResults')}</button>
    {listing.isLoading && <div className="detail-loading" aria-label={t('loading')}><div className="detail-photo-skeleton"/><div className="result-skeleton"/></div>}
    {listing.isError && <section className="detail-error" role="alert"><h1>{(listing.error as Error & { status?: number }).status === 404 ? t('listingNotFound') : t('detailError')}</h1><button className="filter-submit" type="button" onClick={() => navigate(backLink)}>{t('returnResults')}</button></section>}
    {data && <>
      <div className="detail-layout">
        <div className="detail-visual">
          {photos.isLoading && <div className="detail-photo-skeleton" aria-label={t('photosLoading')} aria-busy="true"/>}
          {photos.isError && <div className="photo-state photo-state--error" role="alert">{t('photosLoadError')}</div>}
          {photos.isSuccess && photos.data.length === 0 && <div className="photo-state photo-state--empty" role="img" aria-label={t('noListingPhoto')}>{t('noListingPhoto')}</div>}
          {photos.isSuccess && photos.data.length > 0 && <PhotoGallery photos={photos.data} title={data.title}/>}
        </div>
        <Reveal as="section" className="detail-heading"><h1>{data.title}</h1><p className="listing-status" role="status">{t('published')}</p><p className="detail-address">{data.district ? `${data.district}, ` : ''}{data.city}</p><p className="detail-price-label">{t('monthlyCostFrom')}</p><p className="detail-price">{money(data.monthlyCostFromMillimes)}<span> / {t('monthlyRent').toLowerCase()}</span></p><p className="detail-address-note">{t('exactAddressHidden')}</p>
          <div className="detail-actions">
            <button className="detail-save" type="button" aria-pressed={isSaved} onClick={() => void toggleSave()}>{isSaved ? t('savedAction') : t('saveAction')}</button>
            <button className="detail-contact" type="button" onClick={openContact}>{t('contactAction')}</button>
          </div>
          {actionNotice && <p className="detail-action-notice" role="status">{actionNotice}</p>}
          {actionError && <p className="detail-action-error" role="alert">{actionError}</p>}
        </Reveal>
      </div>
      <Reveal as="section" className="detail-facts" aria-label={t('listingDetails')} delay={100}>
        <div><span>{t('genderRule')}</span><strong>{genderLabel(data.genderRule, t)}</strong></div>
        <div><span>{t('furnished')}</span><strong>{data.furnished == null ? t('notProvided') : data.furnished ? t('yes') : t('no')}</strong></div>
        <div><span>{t('chargesIncluded')}</span><strong>{data.chargesIncluded == null ? t('notProvided') : data.chargesIncluded ? t('yes') : t('no')}</strong></div>
        <div><span>{t('internetIncluded')}</span><strong>{data.internetIncluded == null ? t('notProvided') : data.internetIncluded ? t('yes') : t('no')}</strong></div>
      </Reveal>
      {data.description && <Reveal as="section" className="detail-description"><h2>{t('listingDetails')}</h2><p>{data.description}</p></Reveal>}
      <Reveal as="section" className="detail-map-section" aria-labelledby="detail-map-title">
        <div className="map-panel-heading"><h2 id="detail-map-title">{t('mapPanelTitle')}</h2></div>
        {detailPoints.length > 0 && <p className="map-panel-hint">{t('mapApproximate')}</p>}
        <div className="listing-map-frame listing-map-frame--compact">
          <LazyListingsMap ariaLabel={t('mapAriaDetail')} points={detailPoints} center={detailCenter} zoom={14} selectedId={data.id} showSelectedCard={false} statusMessage={detailPoints.length ? undefined : t('mapNoPosition')}/>
        </div>
      </Reveal>
      <Reveal as="section" className="detail-places"><h2>{t('monthlyPlaces')}</h2>{data.places?.length ? data.places.map((place) => <div className="bookable-place" key={place.id}><PlaceRow place={place}/>{user?.role === 'TENANT' && <Link className="place-book-link" to={`/tenant/bookings/new?placeId=${place.id}&listingId=${data.id}`}>{t('bookingRequestAction')}</Link>}</div>) : <p>{t('noPlaces')}</p>}</Reveal>
      {user?.role === 'TENANT' && <p className="visit-request-link"><Link to={`/tenant/visits/new?listingId=${data.id}`}>{t('visitRequestAction')}</Link></p>}
      {user?.id !== data.ownerId && <p className="visit-request-link"><Link to={`/listings/${data.id}/report`}>{t('reportTitle')}</Link></p>}
      {contactOpen && <div className="modal-backdrop" onClick={() => setContactOpen(false)}>
        <div className="modal-box" role="dialog" aria-modal="true" aria-labelledby="contact-dialog-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" type="button" onClick={() => setContactOpen(false)} aria-label={t('rimberioModalClose')}>×</button>
          <form onSubmit={(event) => void submitContact(event)}>
            <h3 id="contact-dialog-title">{t('contactTitle')}</h3>
            <p className="modal-subtitle">{t('contactIntro')}</p>
            <div className="form-group"><label htmlFor="contact-message">{t('contactMessageLabel')}</label><textarea id="contact-message" rows={5} maxLength={2000} required placeholder={t('contactMessagePlaceholder')} value={contactMessage} onChange={(event) => setContactMessage(event.target.value)}/></div>
            <button className="filter-submit" type="submit" disabled={!contactMessage.trim()}>{t('contactSubmit')}</button>
            {actionError && <p className="detail-action-error" role="alert">{actionError}</p>}
          </form>
        </div>
      </div>}
    </>}
  </main></div>
}
