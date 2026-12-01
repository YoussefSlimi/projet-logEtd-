import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { listingsApi, photosApi, type ListingCreate, type ListingGenderRule, type ListingPlaceCreate, type ListingStatus, type MapPosition } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { LazyListingsMap } from '../map/LazyListingsMap'
import { ProtectedPhoto } from '../photos/ProtectedPhoto'
import { AppShell } from '../shell/AppShell'

const OWNER_IDS_PREFIX = 'logetd.owner-listings.'
const PHOTO_MAX_BYTES = 5 * 1024 * 1024
const photoTypes = ['image/jpeg', 'image/png', 'image/webp']
type ChosenPhoto = { file: File; exterior: boolean; preview: string }
type ListingFormValues = { title: string; description: string; city: string; exactAddress: string; district: string; genderRule: string; furnished: boolean; chargesIncluded: boolean; internetIncluded: boolean; latitude: string; longitude: string }
type PlaceFormValues = { label: string; monthlyRentMillimes: number; chargesMillimes: number; estimations: string; estimationsMillimes: number }

const statusKeys: Record<ListingStatus, string> = { DRAFT: 'ownerStatusDraft', PENDING: 'ownerStatusPending', PUBLISHED: 'ownerStatusPublished', REFUSED: 'ownerStatusRefused', SUSPENDED: 'ownerStatusSuspended', TO_RECONFIRM: 'ownerStatusReconfirm' }

function ownerListingIds(ownerId: number | undefined) {
  if (ownerId == null) return [] as string[]
  try {
    const value = JSON.parse(localStorage.getItem(`${OWNER_IDS_PREFIX}${ownerId}`) || '[]')
    return Array.isArray(value) ? value.map(String).filter((id: string) => /^\d+$/.test(id)) : []
  } catch { return [] as string[] }
}

function rememberOwnerListing(ownerId: number | undefined, id: number) {
  if (ownerId == null) return
  const ids = ownerListingIds(ownerId)
  if (!ids.includes(String(id))) localStorage.setItem(`${OWNER_IDS_PREFIX}${ownerId}`, JSON.stringify([String(id), ...ids]))
}

function OwnerFrame({ children, activeStep }: { children: ReactNode; activeStep?: number }) {
  const { t } = useTranslation()
  const steps = [t('ownerStepDetails'), t('ownerStepPhotos'), t('ownerStepPlace')]
  useEffect(() => {
    const meta = document.querySelector('meta[name="description"]')
    const previous = meta?.getAttribute('content')
    meta?.setAttribute('content', t('ownerPageDescription'))
    return () => { if (meta && previous != null) meta.setAttribute('content', previous) }
  }, [t])
  return <div className="owner-workspace"><AppShell/><main className="owner-main">
    {activeStep != null && <ol className="owner-stepper" aria-label={t('ownerProgress')}>{steps.map((step, index) => <li key={step} aria-current={activeStep === index ? 'step' : undefined} className={index < activeStep ? 'is-complete' : ''}><span>{step}</span></li>)}</ol>}
    {children}
  </main></div>
}

function apiMessage(error: unknown, fallback: string) { return error instanceof Error ? error.message : fallback }
function useListing(id: string | undefined) {
  const { accessToken } = useAuth()
  return useQuery({ queryKey: ['owner-listing', accessToken, id], queryFn: () => listingsApi.get(id!, accessToken!), enabled: Boolean(id && accessToken), retry: false })
}

export function OwnerListingsPage() {
  const { t } = useTranslation()
  const { user, accessToken } = useAuth()
  const ids = useMemo(() => ownerListingIds(user?.id), [user?.id])
  const query = useQuery({
    queryKey: ['owner-listings', accessToken, user?.id, ids.join(',')],
    queryFn: async () => {
      try {
        // Source de vérité : le backend renvoie toutes les annonces du propriétaire, tous statuts.
        return { listings: await listingsApi.mine(accessToken!), errors: 0 }
      } catch (error) {
        // Repli local si la route n'est pas encore déployée : on relit les identifiants de ce navigateur.
        if (ids.length === 0) throw error
        const results = await Promise.allSettled(ids.map((id) => listingsApi.get(id, accessToken!)))
        return { listings: results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []), errors: results.filter((result) => result.status === 'rejected').length }
      }
    }, enabled: Boolean(accessToken),
  })
  useEffect(() => { document.title = `${t('ownerMyListings')} · logEtd` }, [t])
  return <OwnerFrame><div className="owner-page-heading"><div><h1>{t('ownerMyListings')}</h1><p>{t('ownerListingsIntro')}</p></div><Button className="primary-action" component={Link} to="/owner/listings/new" variant="contained">{t('ownerNewListing')}</Button></div>
    {query.isLoading && <div className="owner-listing-table" aria-label={t('loading')} aria-busy="true"><div className="owner-skeleton"/><div className="owner-skeleton"/><div className="owner-skeleton"/></div>}
    {query.isError && <Alert severity="error" role="alert">{apiMessage(query.error, t('ownerListingsError'))}</Alert>}
    {query.isSuccess && query.data.listings.length === 0 && <section className="owner-empty"><h2>{t('ownerEmptyTitle')}</h2><p>{t('ownerEmptyDescription')}</p><p className="owner-local-note">{t('ownerLocalRegistryNote')}</p></section>}
    {query.isSuccess && query.data.listings.length > 0 && <>
      {query.data.errors > 0 && <Alert severity="warning" role="status">{t('ownerSomeListingsUnavailable', { count: query.data.errors })}</Alert>}
      <div className="owner-table-wrap"><table className="owner-listing-table"><thead><tr><th scope="col">{t('ownerListingColumn')}</th><th scope="col">{t('city')}</th><th scope="col">{t('ownerStatusColumn')}</th><th scope="col">{t('ownerPhotosColumn')}</th><th scope="col">{t('ownerPlacesColumn')}</th><th scope="col">{t('ownerActionColumn')}</th></tr></thead><tbody>{query.data.listings.map((listing) => {
        const photos = listing.photos ?? []
        const hasMinimumPhotos = photos.length >= 3 && photos.some((photo) => photo.exterior)
        const nextStep = listing.places?.length ? 'photos' : hasMinimumPhotos ? 'place' : 'photos'
        const route = nextStep === 'photos' ? `/owner/listings/${listing.id}/photos` : `/owner/listings/${listing.id}/place`
        return <tr key={listing.id}><th scope="row"><Link to={route}>{listing.title}</Link></th><td data-label={t('city')}>{listing.district ? `${listing.district}, ` : ''}{listing.city}</td><td data-label={t('ownerStatusColumn')}><span className={`owner-status owner-status--${listing.status.toLowerCase()}`}>{t(statusKeys[listing.status])}</span></td><td data-label={t('ownerPhotosColumn')}>{t('ownerPhotoCount', { count: photos.length })}</td><td data-label={t('ownerPlacesColumn')}>{t('ownerPlaceCount', { count: listing.places?.length ?? 0 })}</td><td data-label={t('ownerActionColumn')}>{listing.status === 'DRAFT' ? <Link className="owner-row-link" to={route}>{t('ownerContinue')}</Link> : <span>{t('ownerAwaitingReview')}</span>}</td></tr>
      })}</tbody></table></div>
      <p className="owner-local-note">{t('ownerLocalRegistryNote')}</p>
    </>}
  </OwnerFrame>
}

export function OwnerCreatePage() {
  const { t } = useTranslation()
  const { accessToken, user } = useAuth()
  const navigate = useNavigate()
  const schema = z.object({
    title: z.string().trim().min(1, t('ownerTitleRequired')),
    description: z.string().trim(), city: z.string().trim().min(1, t('ownerCityRequired')),
    exactAddress: z.string().trim(), district: z.string().trim(),
    genderRule: z.string().refine((value): value is ListingGenderRule => ['MALE_ONLY', 'FEMALE_ONLY', 'MIXED'].includes(value), t('ownerGenderRequired')),
    furnished: z.boolean(), chargesIncluded: z.boolean(), internetIncluded: z.boolean(),
    latitude: z.string().trim(), longitude: z.string().trim(),
  }).superRefine((values, context) => {
    const noLatitude = values.latitude === ''
    const noLongitude = values.longitude === ''
    if (noLatitude !== noLongitude) { context.addIssue({ code: 'custom', path: ['latitude'], message: t('ownerPositionPair') }); return }
    if (noLatitude) return
    const latitude = Number(values.latitude)
    const longitude = Number(values.longitude)
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) context.addIssue({ code: 'custom', path: ['latitude'], message: t('ownerLatitudeInvalid') })
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) context.addIssue({ code: 'custom', path: ['longitude'], message: t('ownerLongitudeInvalid') })
  })
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<ListingFormValues, undefined, z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { title: '', description: '', city: 'Monastir', exactAddress: '', district: '', genderRule: '', furnished: false, chargesIncluded: false, internetIncluded: false, latitude: '', longitude: '' } })
  const [serverError, setServerError] = useState('')
  const [picked, setPicked] = useState<MapPosition | null>(null)
  const pickPosition = (position: MapPosition) => {
    setPicked(position)
    setValue('latitude', position.latitude.toFixed(6), { shouldValidate: true, shouldDirty: true })
    setValue('longitude', position.longitude.toFixed(6), { shouldValidate: true, shouldDirty: true })
  }
  const clearPosition = () => {
    setPicked(null)
    setValue('latitude', '', { shouldValidate: true })
    setValue('longitude', '', { shouldValidate: true })
  }
  const create = useMutation({ mutationFn: (data: ListingCreate) => listingsApi.create(data, accessToken!), onSuccess: (listing) => {
    rememberOwnerListing(user?.id, listing.id)
    void navigate(`/owner/listings/${listing.id}/photos`)
  } })
  useEffect(() => { document.title = `${t('ownerNewListing')} · logEtd` }, [t])
  const submit = handleSubmit(async (values) => {
    setServerError('')
    const data: ListingCreate = { title: values.title.trim(), city: values.city.trim(), genderRule: values.genderRule, furnished: values.furnished, chargesIncluded: values.chargesIncluded, internetIncluded: values.internetIncluded }
    if (values.description.trim()) data.description = values.description.trim()
    if (values.exactAddress.trim()) data.exactAddress = values.exactAddress.trim()
    if (values.district.trim()) data.district = values.district.trim()
    if (values.latitude && values.longitude) { data.latitude = Number(values.latitude); data.longitude = Number(values.longitude) }
    try { await create.mutateAsync(data) } catch (error) { setServerError(apiMessage(error, t('ownerCreateError'))) }
  })
  return <OwnerFrame activeStep={0}><section className="owner-form-panel" aria-labelledby="owner-create-title"><div className="owner-form-heading"><div><h1 id="owner-create-title">{t('ownerCreateTitle')}</h1><p>{t('ownerCreateIntro')}</p></div><span className="owner-stage-label">{t('ownerStepDetails')}</span></div>
    <form className="owner-form" onSubmit={submit} noValidate>
      <TextField label={t('ownerListingTitle')} required fullWidth autoComplete="off" {...register('title')} error={!!errors.title} helperText={errors.title?.message || ' '} />
      <TextField label={t('ownerDescription')} fullWidth multiline minRows={3} {...register('description')} error={!!errors.description} helperText={errors.description?.message || ' '} />
      <div className="owner-fields-two"><TextField label={t('city')} required fullWidth {...register('city')} error={!!errors.city} helperText={errors.city?.message || ' '}/><TextField label={t('district')} fullWidth {...register('district')} helperText=" "/></div>
      <TextField label={t('ownerExactAddress')} fullWidth {...register('exactAddress')} helperText={t('ownerAddressHelp')}/>
      <section className="owner-position-fieldset" role="group" aria-labelledby="owner-position-title">
        <h2 id="owner-position-title" className="owner-position-title">{t('ownerPositionTitle')}</h2>
        <p className="owner-position-help">{t('ownerPositionHelp')}</p>
        <div className="owner-position-map">
          <LazyListingsMap ariaLabel={t('mapAriaPicker')} pickMode picked={picked} onPick={pickPosition} statusMessage={picked ? t('mapPickedPosition') : undefined}/>
        </div>
        <div className="owner-fields-two">
          <TextField label={t('ownerLatitude')} type="number" inputMode="decimal" fullWidth {...register('latitude')} error={!!errors.latitude} helperText={errors.latitude?.message || ' '} inputProps={{ step: 'any', min: -90, max: 90 }}/>
          <TextField label={t('ownerLongitude')} type="number" inputMode="decimal" fullWidth {...register('longitude')} error={!!errors.longitude} helperText={errors.longitude?.message || ' '} inputProps={{ step: 'any', min: -180, max: 180 }}/>
        </div>
        {picked && <button className="quiet-control owner-position-clear" type="button" onClick={clearPosition}>{t('ownerPositionClear')}</button>}
      </section>
      <TextField select label={t('genderRule')} required fullWidth defaultValue="" {...register('genderRule')} error={!!errors.genderRule} helperText={errors.genderRule?.message || ' '}><MenuItem value="" disabled>{t('ownerChooseGender')}</MenuItem><MenuItem value="MALE_ONLY">{t('maleOnly')}</MenuItem><MenuItem value="FEMALE_ONLY">{t('femaleOnly')}</MenuItem><MenuItem value="MIXED">{t('mixed')}</MenuItem></TextField>
      <fieldset className="owner-options"><legend>{t('ownerHomeOptions')}</legend><div>{(['furnished', 'chargesIncluded', 'internetIncluded'] as const).map((key) => <FormControlLabel key={key} control={<Checkbox {...register(key)} />} label={t(key)}/>)}</div></fieldset>
      {(serverError || create.isError) && <Alert severity="error" role="alert">{serverError || apiMessage(create.error, t('ownerCreateError'))}</Alert>}
      <div className="owner-form-actions"><Link className="owner-secondary-link" to="/owner/listings">{t('back')}</Link><Button className="primary-action" type="submit" variant="contained" disabled={isSubmitting || create.isPending} aria-busy={isSubmitting || create.isPending}>{isSubmitting || create.isPending ? `${t('ownerCreateAction')}…` : t('ownerCreateAction')}</Button></div>
    </form>
  </section></OwnerFrame>
}

export function OwnerPhotosPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { accessToken } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const listing = useListing(id)
  const savedPhotos = useQuery({ queryKey: ['listing-photos', accessToken, id], queryFn: () => photosApi.list(id!, accessToken!), enabled: Boolean(id && accessToken), retry: false })
  const [photos, setPhotos] = useState<ChosenPhoto[]>([])
  const [fileError, setFileError] = useState('')
  const [serverError, setServerError] = useState('')
  const existingPhotos = savedPhotos.data ?? []
  const hasExistingExterior = existingPhotos.some((photo) => photo.exterior)
  const upload = useMutation({ mutationFn: () => listingsApi.uploadPhotos(id!, photos.map(({ file, exterior }) => ({ file, exterior })), accessToken!), onSuccess: async (updated) => {
    await queryClient.setQueryData(['owner-listing', accessToken, id], updated)
    await queryClient.invalidateQueries({ queryKey: ['listing-photos', accessToken, id] })
    photos.forEach((photo) => URL.revokeObjectURL(photo.preview))
    void navigate(`/owner/listings/${id}/place`)
  } })
  useEffect(() => { document.title = `${t('ownerStepPhotos')} · logEtd` }, [t])
  useEffect(() => () => photos.forEach((photo) => URL.revokeObjectURL(photo.preview)), [photos])
  if (!id || !/^\d+$/.test(id)) return <Navigate to="/owner/listings" replace/>
  const changeFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? [])
    setFileError('')
    const invalid = files.find((file) => !photoTypes.includes(file.type) || file.size > PHOTO_MAX_BYTES)
    if (invalid) { setFileError(!photoTypes.includes(invalid.type) ? t('ownerPhotoTypeError') : t('ownerPhotoSizeError')); event.currentTarget.value = ''; return }
    photos.forEach((photo) => URL.revokeObjectURL(photo.preview))
    setPhotos(files.map((file) => ({ file, exterior: false, preview: URL.createObjectURL(file) })))
  }
  const toggleExterior = (index: number, exterior: boolean) => setPhotos((current) => current.map((photo, photoIndex) => photoIndex === index ? { ...photo, exterior } : photo))
  const totalPhotos = existingPhotos.length + photos.length
  const hasExterior = hasExistingExterior || photos.some((photo) => photo.exterior)
  const canUpload = photos.length > 0 && !savedPhotos.isLoading && totalPhotos >= 3 && totalPhotos <= 15 && hasExterior
  const submit = async () => {
    setFileError(''); setServerError('')
    if (!canUpload) { setFileError(t(totalPhotos < 3 ? 'ownerPhotoCountError' : totalPhotos > 15 ? 'ownerPhotoMaxError' : 'ownerExteriorError')); return }
    try { await upload.mutateAsync() } catch (error) { setServerError(apiMessage(error, t('ownerUploadError'))) }
  }
  return <OwnerFrame activeStep={1}><section className="owner-form-panel" aria-labelledby="owner-photos-title"><div className="owner-form-heading"><div><h1 id="owner-photos-title">{t('ownerPhotosTitle')}</h1><p>{t('ownerPhotosIntro')}</p></div><span className="owner-stage-label">{t('ownerStepPhotos')}</span></div>
    {listing.isLoading && <div className="owner-skeleton" aria-label={t('loading')} aria-busy="true"/>}
    {listing.isError && <Alert severity="error" role="alert">{apiMessage(listing.error, t('ownerLoadListingError'))}</Alert>}
    {listing.data && <>
      {savedPhotos.isLoading && <div className="owner-skeleton" aria-label={t('photosLoading')} aria-busy="true"/>}
      {savedPhotos.isError && <Alert severity="error" role="alert">{t('photosLoadError')}</Alert>}
      {savedPhotos.isSuccess && existingPhotos.length === 0 && <p className="owner-existing-photos">{t('noListingPhoto')}</p>}
      {existingPhotos.length > 0 && <>
        <p className="owner-existing-photos">{t('ownerExistingPhotos', { count: existingPhotos.length })}</p>
        <ul className="owner-saved-photos" aria-label={t('ownerSavedPhotos')}>{existingPhotos.map((photo) => <li key={photo.id}><figure className="owner-saved-photo"><ProtectedPhoto url={photo.url} alt={t('listingPhotoAlt', { index: photo.sortOrder == null ? photo.id : photo.sortOrder + 1, title: listing.data?.title || '' })}/>{photo.exterior && <figcaption>{t('photoExteriorBadge')}</figcaption>}</figure></li>)}</ul>
      </>}
      <label className="owner-upload-field"><span>{t('ownerChoosePhotos')}</span><input type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple onChange={changeFiles} aria-describedby="owner-photo-help"/><small id="owner-photo-help">{t('ownerPhotoRules', { count: totalPhotos })}</small></label>
      {photos.length > 0 && <div className="owner-photo-list" aria-label={t('ownerSelectedPhotos')}>{photos.map((photo, index) => <figure className="owner-photo-item" key={`${photo.file.name}-${index}`}><img src={photo.preview} alt="" width="480" height="360"/><figcaption><span>{photo.file.name}</span><label><input type="checkbox" checked={photo.exterior} onChange={(event) => toggleExterior(index, event.target.checked)}/>{t('ownerExterior')}</label></figcaption></figure>)}</div>}
      {(fileError || serverError) && <Alert severity="error" role="alert">{fileError || serverError}</Alert>}
      {upload.isSuccess && <Alert severity="success" role="status">{t('ownerPhotosUploaded')}</Alert>}
      <div className="owner-form-actions"><Link className="owner-secondary-link" to="/owner/listings">{t('ownerSaveAndExit')}</Link><Button className="primary-action" type="button" variant="contained" disabled={upload.isPending} aria-busy={upload.isPending} onClick={() => void submit()}>{upload.isPending ? `${t('ownerUploadAction')}…` : t('ownerUploadAction')}</Button></div>
    </>}
  </section></OwnerFrame>
}

export function OwnerPlacePage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { accessToken } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const listing = useListing(id)
  const schema = z.object({ label: z.string().trim().min(1, t('ownerPlaceLabelRequired')), monthlyRentMillimes: z.number().int().nonnegative(t('ownerAmountInvalid')).safe(), chargesMillimes: z.number().int().nonnegative(t('ownerAmountInvalid')).safe(), estimations: z.string().trim(), estimationsMillimes: z.number().int().nonnegative(t('ownerAmountInvalid')).safe() })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<PlaceFormValues>({ resolver: zodResolver(schema), defaultValues: { label: '', estimations: '', estimationsMillimes: 0 } })
  const [serverError, setServerError] = useState('')
  const addPlace = useMutation({ mutationFn: (data: ListingPlaceCreate) => listingsApi.addPlace(id!, data, accessToken!), onSuccess: async (updated) => {
    await queryClient.setQueryData(['owner-listing', accessToken, id], updated)
    await queryClient.invalidateQueries({ queryKey: ['owner-listings', accessToken] })
    void navigate('/owner/listings', { state: { completedStatus: updated.status } })
  } })
  useEffect(() => { document.title = `${t('ownerStepPlace')} · logEtd` }, [t])
  if (!id || !/^\d+$/.test(id)) return <Navigate to="/owner/listings" replace/>
  const submit = handleSubmit(async (values) => {
    setServerError('')
    try { await addPlace.mutateAsync({ label: values.label.trim(), monthlyRentMillimes: values.monthlyRentMillimes, chargesMillimes: values.chargesMillimes, estimations: values.estimations.trim(), estimationsMillimes: values.estimationsMillimes }) }
    catch (error) { setServerError(apiMessage(error, t('ownerPlaceError'))) }
  })
  if (listing.data?.places?.length) return <Navigate to="/owner/listings" replace state={{ completedStatus: listing.data.status }}/>
  const amountField = (name: 'monthlyRentMillimes' | 'chargesMillimes' | 'estimationsMillimes', label: string) => <TextField label={label} type="number" inputMode="numeric" required={name !== 'estimationsMillimes'} fullWidth {...register(name, { valueAsNumber: true })} error={!!errors[name]} helperText={errors[name]?.message || t('ownerMillimesHelp')} inputProps={{ min: 0, step: 1 }}/>
  return <OwnerFrame activeStep={2}><section className="owner-form-panel" aria-labelledby="owner-place-title"><div className="owner-form-heading"><div><h1 id="owner-place-title">{t('ownerPlaceTitle')}</h1><p>{t('ownerPlaceIntro')}</p></div><span className="owner-stage-label">{t('ownerStepPlace')}</span></div>
    {listing.isLoading && <div className="owner-skeleton" aria-label={t('loading')} aria-busy="true"/>}
    {listing.isError && <Alert severity="error" role="alert">{apiMessage(listing.error, t('ownerLoadListingError'))}</Alert>}
    {listing.data && listing.data.photos?.length === 0 && <Alert severity="warning" role="status">{t('ownerPhotosFirst')} <Link to={`/owner/listings/${id}/photos`}>{t('ownerReturnPhotos')}</Link></Alert>}
    {listing.data && listing.data.photos && listing.data.photos.length > 0 && <form className="owner-form" onSubmit={submit} noValidate>
      <TextField label={t('ownerPlaceLabel')} required fullWidth {...register('label')} error={!!errors.label} helperText={errors.label?.message || ' '}/>
      {amountField('monthlyRentMillimes', t('ownerMonthlyRent'))}
      {amountField('chargesMillimes', t('ownerMonthlyCharges'))}
      <TextField label={t('ownerEstimations')} fullWidth multiline minRows={2} {...register('estimations')} helperText={t('ownerEstimationDescriptionHelp')}/>
      {amountField('estimationsMillimes', t('ownerEstimationAmount'))}
      {serverError && <Alert severity="error" role="alert">{serverError}</Alert>}
      <div className="owner-form-actions"><Link className="owner-secondary-link" to={`/owner/listings/${id}/photos`}>{t('ownerBackToPhotos')}</Link><Button className="primary-action" type="submit" variant="contained" disabled={isSubmitting || addPlace.isPending} aria-busy={isSubmitting || addPlace.isPending}>{isSubmitting || addPlace.isPending ? `${t('ownerAddPlaceAction')}…` : t('ownerAddPlaceAction')}</Button></div>
    </form>}
  </section></OwnerFrame>
}
