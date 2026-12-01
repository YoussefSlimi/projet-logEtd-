import { listingsApi, type ListingSummary, type PageResponse, type Role } from '../api/client'
import { askOllama, type AssistantLanguage, type ChatTurn } from './ollama'

export type AssistantRole = Role | 'PUBLIC'

export type ListingContext = {
  city: string
  totalElements: number
  listings: Array<{
    id: number
    title: string
    city: string
    district: string | null
    monthlyCostText: string
  }>
}

export const ASSISTANT_INTENTS = [
  'search',
  'listings',
  'login',
  'register',
  'account',
  'booking',
  'visit',
  'payment',
  'message',
  'report',
  'publish',
  'admin',
  'general',
] as const

export type AssistantIntent = typeof ASSISTANT_INTENTS[number]
export type Translate = (key: string, options?: Record<string, string | number>) => string

const CITY_ALIASES: Record<string, string> = {
  monastir: 'Monastir',
  sousse: 'Sousse',
  tunis: 'Tunis',
  ariana: 'Ariana',
  mahdia: 'Mahdia',
  sfax: 'Sfax',
  kairouan: 'Kairouan',
  bizerte: 'Bizerte',
  nabeul: 'Nabeul',
  gabès: 'Gabès',
  gabes: 'Gabès',
  medenine: 'Medenine',
  tataouine: 'Tataouine',
  kasserine: 'Kasserine',
  jendouba: 'Jendouba',
  siliana: 'Siliana',
  zaghouan: 'Zaghouan',
  manouba: 'Manouba',
  'ben arous': 'Ben Arous',
}

const formatter = new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 3 })

function formatCost(millimes: number): string {
  return `${formatter.format(millimes / 1000)} TND (${formatter.format(millimes)} millimes)`
}

function detectCity(question: string): string {
  const normalized = question.toLocaleLowerCase('fr')
  for (const [alias, city] of Object.entries(CITY_ALIASES)) {
    if (normalized.includes(alias)) return city
  }
  return 'Monastir'
}

/**
 * Lit uniquement des annonces PUBLISHED réellement renvoyées par l'API publique.
 * Le token est volontairement omis : l'assistant ne doit jamais envoyer de Bearer hors de /api/v1.
 */
export async function loadListingContext(question: string): Promise<ListingContext | null> {
  const city = detectCity(question)
  try {
    const params = new URLSearchParams({ city, page: '0', size: '3' })
    const page: PageResponse<ListingSummary> = await listingsApi.search(params)
    return {
      city,
      totalElements: page.totalElements,
      listings: page.content.slice(0, 3).map((listing: ListingSummary) => ({
        id: listing.id,
        title: listing.title,
        city: listing.city,
        district: listing.district ?? null,
        monthlyCostText: formatCost(listing.monthlyCostFromMillimes),
      })),
    }
  } catch {
    return null
  }
}

const INTENT_DEFINITIONS: Record<AssistantIntent, string> = {
  search: 'Chercher, filtrer ou comprendre comment trouver un logement ; parler de ville, quartier, budget ou carte.',
  listings: 'Demander quelles annonces existent, combien il y en a, ou quel est le prix d’un logement.',
  login: 'Se connecter, ouvrir une session, mot de passe oublié ou accéder à une action privée sans session.',
  register: 'Créer un compte, s’inscrire, devenir locataire ou propriétaire.',
  account: 'Consulter son compte, ses favoris ou ses recherches sauvegardées.',
  booking: 'Réserver, demander une réservation, consulter des réservations, dépôt ou confirmation côté propriétaire.',
  visit: 'Planifier une visite, consulter des visites ou fournir une preuve de visite.',
  payment: 'Déclarer ou confirmer un paiement lié à une réservation.',
  message: 'Envoyer ou lire un message lié à une réservation.',
  report: 'Signaler une annonce, dénoncer une arnaque ou un contenu inapproprié.',
  publish: 'Publier une annonce, ajouter des photos ou une place, gérer ses annonces de propriétaire.',
  admin: 'Administration, validation d’annonce, file d’attente ou journal d’audit.',
  general: 'Question générale, salutation, ou demande qui ne correspond à aucune autre intention.',
}

const CLASSIFICATION_EXAMPLES = [
  '"Comment demander une visite ?" → {"intent":"visit"}',
  '"Comment voir mes visites ?" → {"intent":"visit"}',
  '"Quelles annonces à Monastir ?" → {"intent":"listings"}',
  '"Je veux réserver ce logement" → {"intent":"booking"}',
  '"Comment publier une annonce ?" → {"intent":"publish"}',
  '"Bonjour" → {"intent":"general"}',
]

/**
 * Garde-fou déterministe : les mots explicites d'une action privée priment sur la classification du modèle.
 * llama3.2 choisit toujours une intention dans la liste fermée ; ce garde-fou évite qu'un mot comme
 * « Comment » fasse classer une demande de visite comme une recherche.
 */
const LOCAL_INTENT_RULES: Array<{ intent: AssistantIntent; pattern: RegExp }> = [
  { intent: 'admin', pattern: /\badmin\b|administration|validation d’annonce|file de validation|audit|إدارة|مراجعة|تدقيق/i },
  { intent: 'visit', pattern: /\bvisites?\b|زيارة|زيارات/i },
  { intent: 'booking', pattern: /réserv|reserv|\bbook(ing)?\b|حجز|حجوزات/i },
  { intent: 'payment', pattern: /paiement|payer|payé|مدفوعات?|دفع/i },
  { intent: 'message', pattern: /messag|رسائل?/i },
  { intent: 'report', pattern: /signal|arnaque|dénoncer|إبلاغ|احتيال/i },
  { intent: 'publish', pattern: /publier|publication|ajouter des photos|mes annonces|نشر|إعلاناتي/i },
  { intent: 'account', pattern: /favoris|recherches sauvegard|mon compte|حسابي|المفضلة|عمليات البحث المحفوظة/i },
  { intent: 'register', pattern: /inscri|créer un compte|devenir (locataire|propriétaire)|إنشاء حساب|تسجيل جديد/i },
  { intent: 'login', pattern: /connect|connexion|session|mot de passe|تسجيل الدخول|دخول/i },
  { intent: 'listings', pattern: /quelles? annonces?|combien d’annonces|prix|tarif|إعلانات|سعر/i },
  { intent: 'search', pattern: /recherch|cherche|trouver|ville|quartier|budget|carte|autour de moi|بحث|حي|ميزانية/i },
]

function detectLocalIntent(question: string): AssistantIntent | null {
  return LOCAL_INTENT_RULES.find((rule) => rule.pattern.test(question))?.intent ?? null
}

/** Le modèle choisit une intention fermée avant de rédiger une réponse à partir des seuls faits vérifiés. */
export function buildClassificationPrompt(role: AssistantRole): string {
  return [
    'Tu es le classifyeur de l’assistant logEtd, une plateforme de location de logements.',
    'Choisis exactement une intention parmi cette liste fermée :',
    ...ASSISTANT_INTENTS.map((intent) => `- ${intent} : ${INTENT_DEFINITIONS[intent]}`),
    'Exemples à respecter :',
    ...CLASSIFICATION_EXAMPLES,
    'Une demande de visite est toujours « visit », même si la phrase commence par « Comment ».',
    `Contexte du visiteur : ${role}.`,
    'Réponds uniquement avec un objet JSON de la forme {"intent":"..."} où la valeur est l’une des intentions ci-dessus.',
    'N’ajoute aucune explication, aucun prix, aucune annonce et aucune autre clé.',
  ].join('\n')
}

function parseIntent(raw: string): AssistantIntent | null {
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    const parsed = JSON.parse(cleaned) as { intent?: unknown }
    if (typeof parsed.intent === 'string' && (ASSISTANT_INTENTS as readonly string[]).includes(parsed.intent)) {
      return parsed.intent as AssistantIntent
    }
  } catch { /* réponse non JSON : intention générale */ }
  return null
}

export async function classifyQuestion(input: {
  question: string
  history: ChatTurn[]
  language: AssistantLanguage
  role: AssistantRole
  signal?: AbortSignal
}): Promise<AssistantIntent> {
  const raw = await askOllama({
    system: buildClassificationPrompt(input.role),
    question: input.question,
    history: input.history,
    language: input.language,
    signal: input.signal,
    responseFormat: 'json',
    maxTokens: 80,
    temperature: 0,
  })
  const classified = parseIntent(raw) ?? 'general'
  const local = detectLocalIntent(input.question)
  return local ?? classified
}

const ANSWER_KEYS: Record<AssistantIntent, string> = {
  search: 'chatAnswerSearch',
  listings: 'chatAnswerListings',
  login: 'chatAnswerLogin',
  register: 'chatAnswerRegister',
  account: 'chatAnswerAccount',
  booking: 'chatAnswerBooking',
  visit: 'chatAnswerVisit',
  payment: 'chatAnswerPayment',
  message: 'chatAnswerMessage',
  report: 'chatAnswerReport',
  publish: 'chatAnswerPublish',
  admin: 'chatAnswerAdmin',
  general: 'chatAnswerGeneral',
}

const PROTECTED_INTENTS: ReadonlySet<AssistantIntent> = new Set([
  'account', 'booking', 'visit', 'payment', 'message', 'report', 'publish', 'admin',
])

function routeForIntent(intent: AssistantIntent, role: AssistantRole): string {
  switch (intent) {
    case 'search': return '/listings'
    case 'login': return '/login'
    case 'register': return '/register'
    case 'account': return role === 'PUBLIC' ? '/login' : '/account'
    case 'booking':
      if (role === 'PUBLIC') return '/login'
      return role === 'OWNER' ? '/owner/bookings' : role === 'ADMIN' ? '/admin' : '/tenant/bookings/new'
    case 'visit':
      if (role === 'PUBLIC') return '/login'
      return role === 'OWNER' ? '/owner/visits' : role === 'ADMIN' ? '/admin' : '/tenant/visits'
    case 'payment':
    case 'message': return role === 'PUBLIC' ? '/login' : '/tenant/bookings'
    case 'report': return role === 'PUBLIC' ? '/login' : '/listings'
    case 'publish': return role === 'PUBLIC' ? '/login' : '/owner/listings/new'
    case 'admin': return role === 'ADMIN' ? '/admin/queue' : '/login'
    case 'listings':
    case 'general': return '/listings'
  }
}

/** Construit la réponse affichée à partir de modèles traduits et des seules données réelles de l'API. */
export function answerForIntent(input: {
  intent: AssistantIntent
  listings: ListingContext | null
  role: AssistantRole
  t: Translate
}): string {
  const { intent, listings, role, t } = input
  const route = routeForIntent(intent, role)

  if (role === 'PUBLIC' && PROTECTED_INTENTS.has(intent)) {
    return t('chatAnswerLogin', { route: '/login' })
  }

  if (intent === 'listings') {
    if (!listings || listings.totalElements === 0 || listings.listings.length === 0) {
      return t('chatAnswerListingsEmpty', { route: '/listings' })
    }
    const lines = listings.listings.map((listing) => t('chatAnswerListingsLine', {
      title: listing.title,
      cost: listing.monthlyCostText,
    }))
    return [
      t('chatAnswerListings', { count: listings.totalElements, city: listings.city }),
      ...lines,
      t('chatAnswerListingsNote', { route: '/listings' }),
    ].join('\n')
  }

  return t(ANSWER_KEYS[intent], { route })
}

const ROUTES = [
  '/',
  '/listings',
  '/listings/:id',
  '/login',
  '/register',
  '/account',
  '/tenant/bookings',
  '/tenant/bookings/new',
  '/tenant/visits',
  '/tenant/visits/new',
  '/tenant/visits/proof',
  '/bookings/:bookingId/payments',
  '/bookings/:bookingId/messages',
  '/owner/listings',
  '/owner/listings/new',
  '/owner/listings/:id/photos',
  '/owner/listings/:id/place',
  '/owner/bookings',
  '/owner/visits',
  '/admin',
  '/admin/queue',
  '/admin/audit',
]

const ROLE_ACTIONS: Record<AssistantRole, string[]> = {
  PUBLIC: ['Rechercher un logement sur /listings', 'Se connecter sur /login', 'Créer un compte sur /register'],
  TENANT: [
    'Voir les réservations sur /tenant/bookings',
    'Créer une réservation sur /tenant/bookings/new',
    'Voir les visites sur /tenant/visits',
    'Planifier une visite avec un identifiant d’annonce sur /tenant/visits/new',
    'Voir le compte sur /account',
  ],
  OWNER: [
    'Voir les annonces sur /owner/listings',
    'Publier une annonce sur /owner/listings/new',
    'Voir les réservations sur /owner/bookings',
    'Voir les visites sur /owner/visits',
    'Voir le compte sur /account',
  ],
  ADMIN: [
    'Ouvrir l’administration sur /admin',
    'Valider les annonces sur /admin/queue',
    'Consulter le journal sur /admin/audit',
  ],
}

const ANSWER_ROUTE_PREFIXES = [
  '/listings', '/login', '/register', '/account',
  '/tenant/bookings', '/tenant/visits', '/bookings',
  '/owner/listings', '/owner/bookings', '/owner/visits', '/admin',
]

const FORBIDDEN_FR = ['notification', 'témoignage', 'avis client', 'commentaire', 'évaluation', 'statut', 'bouton', 'recevrez']
const FORBIDDEN_AR = ['إشعار', 'شهادة', 'تقييم', 'تعليق', 'زر']

function normalizeNumberValue(value: string): string {
  return value.normalize('NFKC').replace(/[\s\u00a0\u202f.,]/g, '')
}

function extractCurrencyValues(text: string): string[] {
  return [...text.matchAll(/(\d[\d\s\u00a0\u202f.,]*)\s*(?:TND|دينار)/gi)].map((match) => normalizeNumberValue(match[1] || ''))
}

function extractPathTokens(text: string): string[] {
  return [...text.matchAll(/(?:^|[\s(])\/([a-zA-Z][\w:/-]*)(?:\?[^\s)]*)?/g)].map((match) => `/${match[1]}`)
}

function isAllowedRoute(path: string): boolean {
  const base = path.split('?')[0].replace(/[).,;:]+$/, '')
  return ANSWER_ROUTE_PREFIXES.some((prefix) => base === prefix || base.startsWith(`${prefix}/`))
}

/** Bloque les hallucinations les plus coûteuses : prix, comptes d'annonces, routes et éléments inexistants. */
function isGroundedAnswer(answer: string, listings: ListingContext | null): boolean {
  const lowerFr = answer.toLocaleLowerCase('fr')
  const lowerAr = answer.toLocaleLowerCase('ar')
  if (FORBIDDEN_FR.some((term) => lowerFr.includes(term))) return false
  if (FORBIDDEN_AR.some((term) => lowerAr.includes(term))) return false

  const allowedAmounts = new Set(listings?.listings.map((listing) => normalizeNumberValue(listing.monthlyCostText.match(/(\d[\d\s\u00a0\u202f.,]*)\s*TND/i)?.[1] || '')) ?? [])
  const amounts = extractCurrencyValues(answer)
  if (amounts.some((amount) => !allowedAmounts.has(amount))) return false
  if ((!listings || listings.listings.length === 0) && amounts.length > 0) return false

  const allowedCounts = new Set(listings ? [listings.totalElements, listings.listings.length] : [0])
  const counts = [...answer.matchAll(/(\d+)\s*(?:annonces?|إعلان(?:ات)?)/gi)].map((match) => Number(match[1]))
  if (counts.some((count) => !allowedCounts.has(count))) return false

  return extractPathTokens(answer).every(isAllowedRoute)
}

export function buildAnswerPrompt(input: {
  intent: AssistantIntent
  listings: ListingContext | null
  role: AssistantRole
}): string {
  const route = input.role === 'PUBLIC' && PROTECTED_INTENTS.has(input.intent)
    ? '/login'
    : routeForIntent(input.intent, input.role)

  const facts = [
    `Rôle du visiteur : ${input.role}.`,
    `Chemin réel à proposer : ${route}.`,
    ...ROLE_ACTIONS[input.role].map((action) => `Action réelle : ${action}.`),
  ]

  if (!input.listings || input.listings.listings.length === 0) {
    facts.push('Aucune annonce réelle n’a pu être lue : ne cite aucun prix ni aucune annonce.')
  } else {
    facts.push(`L’API a renvoyé ${input.listings.totalElements} annonce(s) publiée(s) pour ${input.listings.city} ; voici les premières :`)
    input.listings.listings.forEach((listing) => {
      const district = listing.district ? `, quartier ${listing.district}` : ''
      facts.push(`- ${listing.title} (${listing.city}${district}) : ${listing.monthlyCostText} par mois.`)
    })
  }

  return [
    'Tu es l’assistant conversationnel de logEtd, une plateforme de location de logements.',
    'Réponds en 2 à 4 phrases courtes, naturelles et utiles, en tenant compte de la conversation précédente.',
    'Utilise uniquement les FAITS ci-dessous. N’ajoute aucun fait, aucun chiffre, aucun prix, aucun nom d’annonce, aucun avis, témoignage, notification, bouton, champ ou statut.',
    'Ne dis jamais que tu as exécuté une action : indique seulement le chemin à ouvrir.',
    'Si les faits ne suffisent pas, dis que tu ne connais pas cette information et propose le chemin réel.',
    '',
    'ROUTES UTILISABLES :',
    ...ROUTES,
    '',
    'FAITS VÉRIFIÉS :',
    ...facts,
  ].join('\n')
}

/** Le modèle rédige la réponse, mais seulement à partir des faits vérifiés ; sinon on revient au modèle sûr. */
export async function composeAnswer(input: {
  question: string
  intent: AssistantIntent
  listings: ListingContext | null
  role: AssistantRole
  language: AssistantLanguage
  history: ChatTurn[]
  t: Translate
  signal?: AbortSignal
}): Promise<string> {
  const fallback = () => answerForIntent({ intent: input.intent, listings: input.listings, role: input.role, t: input.t })
  try {
    const raw = await askOllama({
      system: buildAnswerPrompt({ intent: input.intent, listings: input.listings, role: input.role }),
      question: input.question,
      history: input.history,
      language: input.language,
      signal: input.signal,
      maxTokens: 220,
      temperature: 0.25,
    })
    const generated = raw.replace(/^```(?:markdown|texte)?/i, '').replace(/```$/, '').trim()
    return generated && isGroundedAnswer(generated, input.listings) ? generated : fallback()
  } catch {
    return fallback()
  }
}
