import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accountApi, type ListingSummary, type SavedSearchResponse, type SearchCriteria } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ProtectedPhoto } from '../photos/ProtectedPhoto'
import { Reveal } from '../public/Reveal'
import { AppShell } from '../shell/AppShell'

const CRITERIA_KEYS = ['city', 'district', 'budgetMin', 'budgetMax', 'genderRule', 'furnished', 'chargesIncluded', 'internetIncluded', 'startDate', 'endDate'] as const
const NUMBER_KEYS = ['minLat', 'maxLat', 'minLng', 'maxLng'] as const

function resultsHref(criteria: SearchCriteria): string {
  const params = new URLSearchParams()
  for (const key of CRITERIA_KEYS) {
    const value = criteria[key]
    if (value) params.set(key, String(value))
  }
  for (const key of NUMBER_KEYS) {
    const value = criteria[key]
    if (value != null && Number.isFinite(value)) params.set(key, String(value))
  }
  params.set('page', '0')
  params.set('size', '20')
  return `/listings?${params.toString()}`
}

function criteriaLabel(criteria: SearchCriteria, t: (key: string, options?: Record<string, unknown>) => string): string {
  const budget = criteria.budgetMin || criteria.budgetMax
    ? `${criteria.budgetMin || t('notSpecified')} – ${criteria.budgetMax || t('notSpecified')}`
    : t('notSpecified')
  const area = NUMBER_KEYS.every((key) => criteria[key] != null)
  return t('criteriaSummary', {
    city: criteria.city || t('notSpecified'),
    district: criteria.district || t('notSpecified'),
    budget,
    area: area ? t('yesArea') : t('noArea'),
  })
}

function useMoney() {
  const { t, i18n } = useTranslation()
  const unit = t('millimes')
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR'
  return (amount: number | undefined) => (
    amount == null ? t('notProvided') : `${new Intl.NumberFormat(locale).format(amount)} ${unit}`
  )
}

function ListingCard({ listing }: { listing: ListingSummary }) {
  const { t } = useTranslation()
  const money = useMoney()
  return <article className="account-listing-card">
    <Link className="account-listing-photo" to={`/listings/${listing.id}`} aria-label={t('favoriteOpen')}>
      <ProtectedPhoto url={listing.photoUrl} alt={listing.title} />
    </Link>
    <div className="account-listing-copy">
      <Link to={`/listings/${listing.id}`}>{listing.title}</Link>
      <p>{listing.district ? `${listing.district}, ` : ''}{listing.city}</p>
      <strong>{money(listing.monthlyCostFromMillimes)}</strong>
    </div>
  </article>
}

function SavedSearchCard({ saved }: { saved: SavedSearchResponse }) {
  const { t } = useTranslation()
  const { accessToken, user } = useAuth()
  const queryClient = useQueryClient()
  const [showNew, setShowNew] = useState(false)
  const newListings = useQuery({
    queryKey: ['saved-search-new', saved.id, user?.id],
    queryFn: () => accountApi.newListings(saved.id, accessToken!),
    enabled: showNew && Boolean(accessToken),
    retry: false,
  })
  const remove = useMutation({
    mutationFn: () => accountApi.deleteSearch(saved.id, accessToken!),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['saved-searches', user?.id] }) },
  })
  const count = saved.newListingCount ?? 0

  return <article className="account-search-card">
    <div className="account-search-head">
      <h3>{saved.name || criteriaLabel(saved.criteria, t)}</h3>
      <span className="account-search-count" role="status">
        {count > 0
          ? t('savedSearchNewListings', { count })
          : t('savedSearchNoNew')}
      </span>
    </div>
    <p className="account-search-criteria">{criteriaLabel(saved.criteria, t)}</p>
    <div className="account-search-actions">
      <Link className="quiet-control" to={resultsHref(saved.criteria)}>{t('savedSearchViewResults')}</Link>
      <button className="quiet-control" type="button" aria-expanded={showNew} onClick={() => setShowNew((value) => !value)}>
        {t('savedSearchShowNew')}
      </button>
      <button className="account-delete" type="button" disabled={remove.isPending} onClick={() => remove.mutate()}>{t('savedSearchDelete')}</button>
    </div>
    {showNew && <div className="account-new-listings" aria-busy={newListings.isLoading}>
      {newListings.isLoading && <p role="status">{t('loading')}</p>}
      {newListings.isError && <p role="alert">{t('accountLoadError')}</p>}
      {newListings.isSuccess && newListings.data.length === 0 && <p role="status">{t('savedSearchNoNew')}</p>}
      {newListings.isSuccess && newListings.data.length > 0 && newListings.data.map((listing) => <ListingCard key={listing.id} listing={listing}/>)}
    </div>}
  </article>
}

export function AccountPage() {
  const { t } = useTranslation()
  const { accessToken, user } = useAuth()
  const queryClient = useQueryClient()
  const favorites = useQuery({
    queryKey: ['favorites', user?.id],
    queryFn: () => accountApi.favorites(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
  })
  const savedSearches = useQuery({
    queryKey: ['saved-searches', user?.id],
    queryFn: () => accountApi.savedSearches(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
  })
  const removeFavorite = useMutation({
    mutationFn: (listingId: number) => accountApi.removeFavorite(listingId, accessToken!),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['favorites', user?.id] }) },
  })

  return <div className="listings-shell"><AppShell/><main className="account-main">
    <Reveal as="header" className="account-header">
      <h1>{t('accountTitle')}</h1>
      <p>{t('accountIntro')}</p>
    </Reveal>

    <Reveal as="section" className="account-section" aria-labelledby="account-favorites-title">
      <h2 id="account-favorites-title">{t('favoritesTitle')}</h2>
      {favorites.isLoading && <p role="status" aria-busy="true">{t('loading')}</p>}
      {favorites.isError && <p role="alert">{t('accountLoadError')}</p>}
      {favorites.isSuccess && favorites.data.length === 0 && <div className="account-empty"><p>{t('favoritesEmpty')}</p><p>{t('favoritesEmptyHelp')}</p></div>}
      {favorites.isSuccess && favorites.data.length > 0 && <div className="account-listings">
        {favorites.data.map((favorite) => <div className="account-favorite" key={favorite.id}>
          <ListingCard listing={favorite.listing}/>
          <button className="account-delete" type="button" disabled={removeFavorite.isPending} onClick={() => removeFavorite.mutate(favorite.listingId)}>{t('unsaveAction')}</button>
        </div>)}
      </div>}
    </Reveal>

    <Reveal as="section" className="account-section" aria-labelledby="account-searches-title" delay={100}>
      <h2 id="account-searches-title">{t('savedSearchesTitle')}</h2>
      {savedSearches.isLoading && <p role="status" aria-busy="true">{t('loading')}</p>}
      {savedSearches.isError && <p role="alert">{t('accountLoadError')}</p>}
      {savedSearches.isSuccess && savedSearches.data.length === 0 && <div className="account-empty"><p>{t('savedSearchesEmpty')}</p><p>{t('savedSearchesEmptyHelp')}</p></div>}
      {savedSearches.isSuccess && savedSearches.data.length > 0 && <div className="account-searches">
        {savedSearches.data.map((saved) => <SavedSearchCard key={saved.id} saved={saved}/>)}
      </div>}
    </Reveal>
  </main></div>
}
