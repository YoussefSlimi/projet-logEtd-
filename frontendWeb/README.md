# logEtd — Frontend

Client web React de la plateforme logEtd. Il consomme l'API du backend situé dans `../backendWeb/logEtd`.

Les spécifications communes (Phase 1 / Phase 2) sont centralisées dans `../docs/` à la racine du dépôt. Le journal propre au frontend reste dans `docs/FRONT_TASKS.md`.

## Stack

- React 19 + TypeScript 5.9 + Vite 7 (pas de Next.js)
- React Router 7, TanStack Query 5
- MUI 7 + Recharts (chargé avec la route ADMIN)
- React Hook Form + Zod
- react-i18next (français par défaut, arabe avec RTL)
- Vitest + Testing Library + jsdom
- Client API typé écrit à la main (aucun OpenAPI généré côté backend pour l'instant)
- Design piloté par la skill **Hallmark** (`tokens.css`, `base.css`, sweep `sloplint`)

## Prérequis

- Node.js **20.19+** ou **22.12+**
- npm
- Backend logEtd démarré sur `http://localhost:8082`

## Installation et commandes

```powershell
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

Le client API utilise donc `baseURL = '/api/v1'`. Aucune URL absolue du backend n'est codée en dur dans les composants.

`.env.local` est **ignoré par Git** et peut contenir les identifiants locaux, fournis par les variables backend `ADMIN_EMAIL` et `ADMIN_PASSWORD` (voir `backendWeb/logEtd/README.md`) :

```
ADMIN_DEV_EMAIL=<email-admin-local>
ADMIN_DEV_PASSWORD=<mot-de-passe-admin-local>
```

Ces noms ne sont pas préfixés `VITE_`, donc ils ne sont pas injectés dans le bundle navigateur. Aucun identifiant réel n'est conservé dans le dépôt (ARR-01 / D-010).

## Session et autorisations

- `POST /auth/login` stocke `accessToken` + `refreshToken` dans le `AuthContext`.
- Toutes les requêtes protégées envoient `Authorization: Bearer <accessToken>`.
- `/auth/logout` envoie le **refresh token** dans l'en-tête.
- Aucun endpoint `/refresh` n'existe côté backend.
- Un `401` déconnecte et redirige vers `/login` ; un `403` affiche la page « Accès refusé ».
- Routes protégées par rôle : `TENANT`, `OWNER`, `ADMIN`.

## Structure

```
src/
├── api/              client typé, intercepteurs et socket messagerie
├── auth/             AuthContext et gardes de rôles
├── pages/            écrans publics, auth, annonces, propriétaire, opérations, admin
├── photos/           ProtectedPhoto : octets authentifiés affichés en blob:
├── shell/            AppShell partagé (navigation, langue, déconnexion)
├── styles/           tokens.css, base.css et feuilles par domaine (Hallmark)
├── test/             configuration Vitest
├── i18n.ts           français / arabe + RTL
├── main.tsx          routes, gardes, lazy ADMIN, ?lang=
└── theme.ts          MUI ThemeProvider directionnel alimenté par les tokens Hallmark
```

## Design Hallmark

La skill Hallmark fournit les tokens et le floor visuel. `theme.ts` consomme `tokens.css` via `createTheme()` : aucune couleur ni police littérale ne doit apparaître en dehors des tokens.

Vérification avant de considérer un écran terminé :

```powershell
node C:\Users\pc\.agents\skills\hallmark\scripts\sloplint.mjs src --genre modern-minimal --scope app --render --url http://localhost:5173/login
```

Tout `FAIL` doit être corrigé. Les `REFLEX` sont corrigés ou waivés par écrit, les `Finish` reçoivent une réponse. Le rapport est consigné dans `docs/FRONT_TASKS.md`.

## État actuel

**ARR-04 — lecture des photos d'annonces : livrée et validée par l'humain (`passer`).**

F1 à F8 et ARR-06 sont validés. ARR-04 remplace le stand-in des annonces par les photos réelles servies par l'API : vignettes en recherche, galerie en fiche et photos enregistrées chez le propriétaire, toutes lues avec le Bearer puis affichées en `blob:` avec révocation. La landing et sa photo créditée restent inchangées. Détails et décisions : `docs/FRONT_TASKS.md`, sections `## F8` et `## ARR-04`.

Vérifications ARR-04 : `npm test` — 39 tests sur 11 fichiers ; `npm run build` — réussi (chunk initial 816,94 kB, CSS 55,94 kB, Recharts séparé dans `AdminPages`) ; Hallmark — 0 FAIL / 0 REFLEX / 0 WARN sur 6 URL et 30 captures, dont une liste en RTL.

À venir, une étape à la fois et toujours après validation `passer` :

- actions ADMIN sur signalements et paiements en retard (ARR-05, backend puis frontend)
- audit accessibilité complet (clavier, lecteur d'écran, contraste, RTL mobile)

## Notes techniques

- Le WebSocket de messagerie demande d'abord un ticket via `POST /api/v1/ws/ticket` avec l'access token en en-tête, puis ouvre `ws://…/ws/messages?ticket=...` : aucun JWT n'apparaît dans l'URL. Le ticket est à usage unique ; le repli REST reste `POST /api/v1/messages`.
- La photo de la landing est une copie locale de la même image Wikimedia (crédit dans le footer et `index.html`) ; elle est illustrative et distincte des photos d'annonces.
- Les photos d'annonces sont lues sur `/api/v1/listings/{id}/photos` puis `/photos/{photoId}` avec l'en-tête Bearer : `ProtectedPhoto` affiche un `blob:` révoqué au nettoyage. Une URL absolue ou hors de cette route est refusée, afin de ne jamais envoyer le jeton à un autre domaine. Sans photo ou en cas d'erreur, l'écran le dit explicitement.
- Aucune carte géographique n'est prévue au niveau 1 (élément reporté aux niveaux 2-4 de la spec).
- Journal détaillé : `docs/FRONT_TASKS.md`. Spécifications communes : `../docs/`.
