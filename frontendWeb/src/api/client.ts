export type Role = 'TENANT' | 'OWNER' | 'ADMIN'
export type User = { id: number; phone: string; email: string; fullName: string; role: Role; status: string }
export type AuthResponse = { accessToken: string; refreshToken: string; tokenType: 'Bearer'; expiresIn: number; user: User }
export type ApiError = { code?: string; message?: string; details?: Array<{ field?: string; issue?: string }>; timestamp?: string }
export type ListingGenderRule = 'MALE_ONLY' | 'FEMALE_ONLY' | 'MIXED'
export type ListingStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REFUSED' | 'SUSPENDED' | 'TO_RECONFIRM'
export type ListingPhoto = { id: number; url: string; exterior?: boolean; sortOrder?: number }
export type ListingPlace = {
  id: number
  label: string
  monthlyRentMillimes: number
  chargesMillimes?: number
  estimationsMillimes?: number
  realMonthlyCostMillimes?: number
}
export type MapListing = {
  id: number
  title: string
  /** Coordonnées publiques arrondies par le backend (3 décimales), jamais l'adresse exacte. */
  latitude: number | null
  longitude: number | null
  city?: string | null
  district?: string | null
  photoUrl?: string | null
  monthlyCostFromMillimes?: number | null
}
export type MapBounds = { minLat: number; maxLat: number; minLng: number; maxLng: number }
export type MapPosition = { latitude: number; longitude: number }
export type ListingSummary = {
  id: number
  title: string
  city: string
  district?: string | null
  genderRule: ListingGenderRule
  status: 'PUBLISHED'
  photoUrl?: string | null
  monthlyCostFromMillimes: number
  places: ListingPlace[]
  latitude?: number | null
  longitude?: number | null
}
export type ListingDetail = {
  id: number
  title: string
  city: string
  district?: string | null
  genderRule: ListingGenderRule
  status: ListingStatus
  monthlyCostFromMillimes?: number
  places?: ListingPlace[]
  photoUrl?: string | null
  description?: string | null
  exactAddress?: string | null
  furnished?: boolean
  chargesIncluded?: boolean
  internetIncluded?: boolean
  photos?: ListingPhoto[]
  ownerId?: number
  latitude?: number | null
  longitude?: number | null
}
export type ListingCreate = { title: string; description?: string; city?: string; exactAddress?: string; genderRule: ListingGenderRule; district?: string; furnished?: boolean; chargesIncluded?: boolean; internetIncluded?: boolean; latitude?: number; longitude?: number }
export type ListingPlaceCreate = { label: string; monthlyRentMillimes: number; chargesMillimes: number; estimations: string; estimationsMillimes: number }
export type PageResponse<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
export type BookingStatus = 'REQUESTED' | 'ACCEPTED' | 'DEPOSIT_PENDING' | 'CONFIRMED' | 'IN_PROGRESS'
export type BookingResponse = { id: number; placeId: number; listingId: number; tenantId: number; status: BookingStatus; startDate: string; endDate: string; depositMillimes: number }
export type VisitStatus = 'REQUESTED' | 'CONFIRMED' | 'PROVEN'
export type VisitResponse = { id: number; listingId: number; tenantId: number; ownerId: number; scheduledAt: string; status: VisitStatus; provenAt: string | null; proofCode: string | null }
export type PaymentType = 'DEPOSIT' | 'RENT' | 'CAUTION'
export type PaymentMethod = 'D17' | 'BANK_TRANSFER' | 'CASH'
export type PaymentResponse = { id: number; bookingId: number; tenantId: number; paymentType: PaymentType; paymentMethod: PaymentMethod; amountMillimes: number; status: string; tenantDeclared: boolean; ownerConfirmed: boolean; declaredAt: string; confirmedAt: string | null; proofPath: string }
export type MessageResponse = { id: number; bookingId: number; senderId: number; content: string; sentAt: string; readAt: string | null }
export type WebSocketTicket = { ticket: string; expiresAt: string }
export type ReportReason = 'FAKE_LISTING' | 'INAPPROPRIATE_PHOTO' | 'SCAM' | 'OTHER'
export type ReportResponse = { id: number; listingId: number; reporterId: number; reason: ReportReason; details?: string | null; status: string; createdAt?: string }
export type AdminListingResponse = Partial<Omit<ListingDetail, 'id'>> & Pick<ListingDetail, 'id'>
export type LatePaymentResponse = Partial<PaymentResponse> & { id: number }
export type AdminQueueResponse = { pendingListings: AdminListingResponse[]; openReports: ReportResponse[]; latePayments: LatePaymentResponse[] }
export type AuditLogResponse = { id: number; actorId: number | null; action: string; targetType: string; targetId: number; details?: string | null; createdAt: string }

/** Critères réellement envoyés au backend par la recherche et la carte ; ils sont persistés tels quels dans une recherche sauvegardée. */
export type SearchCriteria = {
  city?: string
  district?: string
  budgetMin?: string
  budgetMax?: string
  genderRule?: ListingGenderRule
  furnished?: string
  chargesIncluded?: string
  internetIncluded?: string
  startDate?: string
  endDate?: string
  minLat?: number
  maxLat?: number
  minLng?: number
  maxLng?: number
}
export type SavedSearchResponse = { id: number; name: string | null; criteria: SearchCriteria; createdAt: string; newListingCount?: number }
export type FavoriteResponse = { id: number; listingId: number; createdAt: string; listing: ListingSummary }
export type ContactRequestResponse = { id: number; listingId: number; tenantId: number; ownerId: number; message: string; status: string; createdAt: string }

const API_BASE = '/api/v1'
/** Une photo n'est servie que par la route protégée documentée : jamais d'URL absolue, jamais de Bearer hors domaine. */
const PHOTO_URL_PATTERN = /^\/api\/v1\/listings\/\d+\/photos\/\d+$/

export async function apiRequest<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers })
  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => undefined)
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('logetd:unauthorized'))
    if (response.status === 403) window.dispatchEvent(new Event('logetd:forbidden'))
    throw Object.assign(new Error((body as ApiError | undefined)?.message || 'La demande a échoué.'), { status: response.status, apiError: body as ApiError | undefined })
  }
  return body as T
}

/** Récupère les octets d'une photo ; le JWT n'est ajouté que pour la route API documentée, jamais pour une tuile ou un fond statique. */
export async function apiBlobRequest(path: string, token?: string): Promise<Blob> {
  if (!PHOTO_URL_PATTERN.test(path)) throw new Error('URL de photo invalide.')
  const headers = new Headers()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(path, { headers, cache: 'no-store' })
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('logetd:unauthorized'))
    if (response.status === 403) window.dispatchEvent(new Event('logetd:forbidden'))
    throw Object.assign(new Error('La photo ne peut pas être chargée.'), { status: response.status })
  }
  return response.blob()
}

export const authApi = {
  login: (identifier: string, password: string) => apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  register: (data: { phone: string; email: string; password: string; fullName: string; role: Exclude<Role, 'ADMIN'> }) => apiRequest<User>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  logout: (refreshToken: string) => apiRequest<void>('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${refreshToken}` } }),
}

export const listingsApi = {
  /** Lecture publique des annonces PUBLISHED : le token reste optionnel et n'est jamais envoyé hors de /api/v1. */
  search: (params: URLSearchParams, token?: string) => apiRequest<PageResponse<ListingSummary>>(`/listings?${params.toString()}`, {}, token),
  /** Points carte : le Bearer reste sur cette requête backend, jamais sur les tuiles OpenStreetMap. */
  map: (searchParams: URLSearchParams | null, token?: string) => {
    const params = new URLSearchParams()
    for (const key of ['minLat', 'maxLat', 'minLng', 'maxLng', 'city', 'district', 'budgetMin', 'budgetMax', 'genderRule', 'furnished', 'chargesIncluded', 'internetIncluded', 'startDate', 'endDate']) {
      const value = searchParams?.get(key)
      if (value != null && value.trim() !== '') params.set(key, value)
    }
    params.set('limit', '500')
    return apiRequest<MapListing[]>(`/listings/map?${params.toString()}`, {}, token)
  },
  get: (id: string, token?: string) => apiRequest<ListingDetail>(`/listings/${encodeURIComponent(id)}`, {}, token),
  /** Annonces du propriétaire connecté (tous statuts) : route protégée OWNER, jamais appelée sans Bearer. */
  mine: (token: string) => apiRequest<ListingDetail[]>('/listings/mine', {}, token),
  contact: (id: number, message: string, token?: string) => apiRequest<ContactRequestResponse>(`/listings/${id}/contact`, { method: 'POST', body: JSON.stringify({ message }) }, token),
  create: (data: ListingCreate, token: string) => apiRequest<ListingDetail>('/listings', { method: 'POST', body: JSON.stringify(data) }, token),
  uploadPhotos: (id: string, files: Array<{ file: File; exterior: boolean }>, token: string) => {
    const body = new FormData()
    files.forEach(({ file, exterior }) => { body.append('files', file); body.append('exterior', String(exterior)) })
    return apiRequest<ListingDetail>(`/listings/${encodeURIComponent(id)}/photos`, { method: 'POST', body }, token)
  },
  addPlace: (id: string, data: ListingPlaceCreate, token: string) => apiRequest<ListingDetail>(`/listings/${encodeURIComponent(id)}/places`, { method: 'POST', body: JSON.stringify(data) }, token),
}

export const photosApi = {
  list: (id: string, token?: string) => apiRequest<ListingPhoto[]>(`/listings/${encodeURIComponent(id)}/photos`, {}, token),
  bytes: (url: string, token?: string) => apiBlobRequest(url, token),
}

export const accountApi = {
  favorites: (token: string) => apiRequest<FavoriteResponse[]>('/me/favorites', {}, token),
  addFavorite: (listingId: number, token: string) => apiRequest<FavoriteResponse>('/me/favorites', { method: 'POST', body: JSON.stringify({ listingId }) }, token),
  removeFavorite: (listingId: number, token: string) => apiRequest<void>(`/me/favorites/${listingId}`, { method: 'DELETE' }, token),
  savedSearches: (token: string) => apiRequest<SavedSearchResponse[]>('/me/saved-searches', {}, token),
  saveSearch: (data: { name?: string; criteria: SearchCriteria }, token: string) => apiRequest<SavedSearchResponse>('/me/saved-searches', { method: 'POST', body: JSON.stringify(data) }, token),
  deleteSearch: (id: number, token: string) => apiRequest<void>(`/me/saved-searches/${id}`, { method: 'DELETE' }, token),
  newListings: (id: number, token: string) => apiRequest<ListingSummary[]>(`/me/saved-searches/${id}/new-listings`, {}, token),
}

export const bookingsApi = {
  request: (data: { placeId: number; startDate: string; endDate: string }, token: string) => apiRequest<BookingResponse>('/bookings', { method: 'POST', body: JSON.stringify(data) }, token),
  accept: (id: number, token: string) => apiRequest<BookingResponse>(`/bookings/${id}/accept`, { method: 'POST' }, token),
  depositPending: (id: number, token: string) => apiRequest<BookingResponse>(`/bookings/${id}/deposit-pending`, { method: 'POST' }, token),
  confirm: (id: number, token: string) => apiRequest<BookingResponse>(`/bookings/${id}/confirm`, { method: 'POST' }, token),
}

export const visitsApi = {
  request: (data: { listingId: number; scheduledAt: string }, token: string) => apiRequest<VisitResponse>('/visits', { method: 'POST', body: JSON.stringify(data) }, token),
  confirm: (id: number, token: string) => apiRequest<VisitResponse>(`/visits/${id}/confirm`, { method: 'POST' }, token),
  prove: (id: number, proofCode: string, token: string) => apiRequest<VisitResponse>(`/visits/${id}/proof`, { method: 'POST', body: JSON.stringify({ proofCode }) }, token),
}

export const paymentsApi = {
  history: (bookingId: number, page: number, token: string) => apiRequest<PageResponse<PaymentResponse>>(`/payments/booking/${bookingId}?page=${page}&size=20`, {}, token),
  declare: (data: { bookingId: number; paymentType: PaymentType; paymentMethod: PaymentMethod; amountMillimes: number; proof: File }, key: string, token: string) => {
    const body = new FormData()
    body.set('bookingId', String(data.bookingId)); body.set('paymentType', data.paymentType); body.set('paymentMethod', data.paymentMethod); body.set('amountMillimes', String(data.amountMillimes)); body.set('proof', data.proof)
    return apiRequest<PaymentResponse>('/payments', { method: 'POST', headers: { 'Idempotency-Key': key }, body }, token)
  },
  confirm: (id: number, key: string, token: string) => apiRequest<PaymentResponse>(`/payments/${id}/confirm`, { method: 'POST', headers: { 'Idempotency-Key': key } }, token),
}

export const messagesApi = {
  history: (bookingId: number, page: number, token: string) => apiRequest<PageResponse<MessageResponse>>(`/messages/booking/${bookingId}?page=${page}&size=20`, {}, token),
  send: (bookingId: number, content: string, token: string) => apiRequest<MessageResponse>('/messages', { method: 'POST', body: JSON.stringify({ bookingId, content }) }, token),
}

/** Ticket de handshake : l'access token reste dans l'en-tête HTTP, jamais dans l'URL WebSocket. */
export const socketApi = {
  ticket: (token: string) => apiRequest<WebSocketTicket>('/ws/ticket', { method: 'POST' }, token),
}

export const reportsApi = {
  create: (data: { listingId: number; reason: ReportReason; details?: string }, token: string) => apiRequest<ReportResponse>('/reports', { method: 'POST', body: JSON.stringify(data) }, token),
}

export const adminApi = {
  queue: (token: string) => apiRequest<AdminQueueResponse>('/admin/queue', {}, token),
  listings: (token: string) => apiRequest<AdminListingResponse[]>('/admin/listings', {}, token),
  validateListing: (id: number, token: string) => apiRequest<AdminListingResponse>(`/admin/listings/${id}/validate`, { method: 'POST' }, token),
  refuseListing: (id: number, reason: string, token: string) => apiRequest<AdminListingResponse>(`/admin/listings/${id}/refuse`, { method: 'POST', body: JSON.stringify({ reason }) }, token),
  audit: (page: number, size: number, token: string) => apiRequest<PageResponse<AuditLogResponse>>(`/admin/audit?page=${page}&size=${size}`, {}, token),
}
