# logEtd — Frontend Web

Client web **React 19 + TypeScript 5.9 + Vite 7** de la plateforme logEtd (immobilier locatif pour étudiants à Monastir). Il consomme exclusivement l’API REST du backend Spring Boot situé dans `../backendWeb/logEtd` (préfixe `/api/v1`).

Le produit est décliné en trois surfaces : **web** (`frontendWeb/`), **mobile Android** (`D:\LogEtdMobile`, dépôt séparé `App-Mobile-LogEtd`) et **backend** (`backendWeb/logEtd`). Ce README couvre le web ; les contrats partagés sont dans `../docs/` (API, spécifications, décisions, tâches).

## Stack

- React 19 + TypeScript 5.9 + Vite 7 (pas de Next.js)
- React Router 7, TanStack Query 5
- MUI 7 + Recharts (route ADMIN, chargé paresseusement)
- React Hook Form + Zod
- react-i18next (français par défaut, arabe avec RTL)
- Vitest + Testing Library + jsdom
- Client API typé écrit à la main (aucun OpenAPI généré côté backend pour l’instant)
- Design piloté par la skill **Hallmark** (`tokens.css`, `base.css`, sweep `sloplint`)

## Prérequis

- Node.js **20.19+** ou **22.12+**
- npm
- Backend logEtd démarré sur `http://localhost:8082` (PostgreSQL local avec `DB_PASSWORD`)

## Installation et commandes

```bash
npm ci
npm run dev       # http://localhost:5173
npm run build     # tsc -b && vite build
npm test          # vitest run
npm run preview   # sert le build de production
```

## Configuration

`vite.config.ts` contient les proxies :

```ts
'/api' -> http://localhost:8082
'/ws'  -> ws://localhost:8082   (ws: true)
```

Le client API utilise `baseURL = '/api/v1'`. Aucune URL absolue du backend n’est codée en dur dans les composants.

`.env.local` est **ignoré par Git** et peut contenir les identifiants locaux, fournis par les variables backend `ADMIN_EMAIL` et `ADMIN_PASSWORD` (voir `backendWeb/logEtd/README.md`) :

```
ADMIN_DEV_EMAIL=<email-admin-local>
ADMIN_DEV_PASSWORD=<mot-de-passe-admin-local>
```

Ces noms ne sont pas préfixés `VITE_`, donc ils ne sont pas injectés dans le bundle navigateur. Aucun identifiant réel n’est conservé dans le dépôt (ARR-01 / D-010).

## Session et autorisations

- `POST /auth/login` stocke `accessToken` + `refreshToken` dans le `AuthContext`.
- Toutes les requêtes protégées envoient `Authorization: Bearer <accessToken>`.
- `POST /auth/logout` envoie le refresh token dans l’en-tête.
- Aucun endpoint `/refresh` n’existe côté backend.
- Un `401` déconnecte et redirige vers `/login` ; un `403` affiche la page « Accès refusé ».
- Routes protégées par rôle : `TENANT`, `OWNER`, `ADMIN`.

## Surface livrée

- **Découverte publique** : route `/`, `/listings`, `/listings/:id` publiées en lecture ; la home ne montre que les **4 dernières annonces réelles** publiées ; les statistiques et le carrousel de fonds restent anonymes ; aucune donnée inventée.
- **Photos protégées (ARR-04)** : `GET /api/v1/listings/{id}/photos` et `/photos/{photoId}` avec Bearer, affichage `blob:` avec révocation ; garde `PHOTO_URL_PATTERN` qui refuse toute URL absolue ou hors route documentée.
- **Espace propriétaire** : création, photos, place, suivi des états ; le registre « Mes annonces » lit désormais `GET /api/v1/listings/mine` (OWNER) — toutes les annonces du propriétaire, tous statuts, du plus récent au plus ancien.
- **Espace admin** : tableau de bord `/admin`, file `/admin/queue`, journal `/admin/audit`, et consultation de toutes les annonces via `GET /api/v1/admin/listings` (ADMIN) — tous statuts, sans limite de visibilité.
- **Réservations / visites / paiements / messagerie REST / signalements** : contrats F4, F5, F7 (ARR-06 pour le WebSocket ticket), intégrés.
- **Design** : tokens Hallmark, deux thèmes (sombre `#151616` par défaut, clair), RTL arabe via `?lang=ar`, i18n français/arabe.

## Structure

```
frontendWeb/
├── public/             fonds, photos de landing, downloads (APK)
├── src/
│   ├── api/            client typé, intercepteurs, socket messagerie
│   ├── auth/           AuthContext et gardes de rôles
│   ├── pages/          écrans publics, auth, annonces, propriétaire, opérations, admin
│   ├── photos/         ProtectedPhoto : octets authentifiés affichés en blob
│   ├── shell/          AppShell partagé (navigation, langue, déconnexion)
│   ├── styles/         tokens.css, base.css et feuilles par domaine (Hallmark)
│   ├── test/           configuration Vitest
│   ├── assistant/      widget chatbot (siteContext, ollama, tests)
│   ├── map/            Leaflet : liste + carte synchronisées
│   ├── i18n.ts         français / arabe + RTL
│   ├── main.tsx        routes, gardes, lazy ADMIN, ?lang=
│   └── theme.ts        MUI ThemeProvider directionnel alimenté par les tokens Hallmark
├── docs/               FRONT_TASKS.md, prompts design, structure
├── index.html, vite.config.ts, package.json
└── README.md
```

## Design Hallmark

La skill Hallmark fournit les tokens et le floor visuel. `theme.ts` consomme `tokens.css` via `createTheme()` : aucune couleur ni police littérale ne doit apparaître en dehors des tokens.

Vérification avant de considérer un écran terminé :

```bash
node C:\Users\pc\.agents\skills\hallmark\scripts\sloplint.mjs src --genre modern-minimal --scope app --render --url http://localhost:5173/login
```

Tout `FAIL` doit être corrigé. Les `REFLEX` sont corrigés ou waivés par écrit, les `Finish` reçoivent une réponse. Le rapport est consigné dans `docs/FRONT_TASKS.md`.

## État actuel

- F1 à F8 livrés, ARR-04, ARR-06, F5, F6 livrés et validés ; états en attente : ARR-05 (traitement admin), audit accessibilité complet.
- Vérifications récentes : `npm test` — **103 tests réussis sur 18 fichiers** ; `npm run build` — réussi ; backend redémarré avec `GET /api/v1/listings/mine` (OWNER) et `GET /api/v1/admin/listings` (ADMIN).
- Les points de dette connus sont consignés dans `docs/FRONT_TASKS.md` (audit post-F7) et les étapes suivantes restent une à une, après validation humaine.

## Notes techniques

- Le WebSocket de messagerie demande d'abord un ticket via `POST /api/v1/ws/ticket` avec l'access token en en-tête, puis ouvre `ws(s)://<hôte>/ws/messages?ticket=...` : aucun JWT ni Bearer dans l'URL. Le ticket est signé côté backend, à usage unique et valable 60 s (ARR-06 / D-015).
- La photo de la landing est une copie locale de la même image Wikimedia (crédits dans le footer et `index.html`) ; elle est illustrative et distincte des photos d'annonces.
- Les photos d'annonces sont lues sur `/api/v1/listings/{id}/photos` puis `/photos/{photoId}` avec le Bearer : `ProtectedPhoto` affiche un `blob:` révoqué au nettoyage. Une URL absolue ou hors de cette route est refusée, afin de ne jamais envoyer le jeton à un autre domaine.
- Les fonds statiques et tuiles OpenStreetMap sont chargés **sans** en-tête `Authorization` ; le Bearer n'est envoyé que vers `/api/v1/...` quand une session existe.
- Aucune donnée de démonstration n'est inventée : toutes les annonces affichées viennent du backend.

## Dépendances externes du produit

- Backend : `backendWeb/logEtd` — contrat complet dans `../docs/05-api/API_ENDPOINTS.md`.
- Mobile : dépôt séparé `App-Mobile-LogEtd` (`https://github.com/YoussefSlimi/App-Mobile-LogEtd.git`) — APK distribué via `frontendWeb/public/downloads/logetd.apk` et section « Mobile » du site.
- Base de données : PostgreSQL (migrations Flyway `V1__exclusion_constraint`, `V2__listing_coordinates`).
