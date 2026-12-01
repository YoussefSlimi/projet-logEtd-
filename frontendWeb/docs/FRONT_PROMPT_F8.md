# Prompt à transmettre à l'agent frontend — Étape F8

> Copier ce document dans le prompt de l'agent frontend. L'agent doit s'arrêter à la fin de l'étape et attendre la validation humaine (`passer`). Ne pas enchaîner F9.

---

Tu travailles sur le frontend de **logEtd** (`frontendWeb/`), plateforme de location étudiante à Monastir. Les étapes F1 à F7 sont livrées : authentification et rôles, recherche et fiche annonce, espace propriétaire, réservations et visites, paiements/messagerie REST, back-office ADMIN, messagerie temps réel. Le backend est terminé aux étapes 1 à 7 et son contrat officiel est `backendWeb/logEtd/docs/05-api/API_ENDPOINTS.md`.

## Règle de travail — non négociable

1. Réalise **UNE seule étape** : F8. À la fin, arrête-toi et demande la validation humaine. N'implémente rien d'autre sans `passer`.
2. **Ne modifie aucun fichier du backend** (`backendWeb/` en lecture seule). Si une fonctionnalité demande une route API absente, ne la simule pas : consigne-la dans `frontendWeb/docs/FRONT_TASKS.md` sous « nécessite une étape backend » et passe à autre chose.
3. N'invente aucune donnée métier : pas de fake listing, faux paiement, faux message, statistique décorative ni témoignage. Les écrans doivent rester honnêtes quand le serveur renvoie zéro résultat.
4. Ne remplace pas la photo illustrative par une autre photo stock : elle restera jusqu'à ce que le backend fournisse une route de lecture des photos (arriéré ARR-04).
5. Stack imposée : React + TypeScript + Vite, MUI, TanStack Query, React Router, React Hook Form + Zod, react-i18next fr/ar avec RTL, Vitest + Testing Library. **Pas de Next.js, pas de Tailwind.**
6. Préserve le travail Hallmark : `src/styles/tokens.css`, `src/styles/base.css`, les stamps de fin de fichier et le rapport dans `FRONT_TASKS.md`. Toute nouvelle couleur passe par un token, jamais par une valeur littérale dans un composant. Conserve la capacité à relancer le sweep et à produire les captures 375 / 1280 / 1440 / 1920 px.

## Objectif de F8

Faire paraître logEtd comme **un seul produit professionnel**, cohérent du visiteur public au back-office, sans ajouter de fonctionnalité métier.

### 1. Coque applicative unique

- Crée un composant `AppShell` (ou équivalent) qui possède le wordmark, l'utilisateur connecté, la bascule de langue, la déconnexion et la navigation par rôle.
- Remplace les cinq implémentations actuelles du header : `src/pages/AccessPages.tsx:15`, `ListingsPages.tsx:24`, `OwnerPages.tsx:40`, `TransactionsPages.tsx:39`, `OperationsPages.tsx:33`.
- Garde les comportements existants (401/403 centraux, `aria-current`, `aria-label`, focus visible) et vérifie qu'aucun attribut d'accessibilité ne disparaît dans la fusion.

### 2. Tokens et palette uniques

- Dans `src/styles/tokens.css`, déclare un token de marque explicite basé sur `#0B1F3A`, un seul accent cobalt, et une échelle de nuances partagée.
- Supprime les systèmes parallèles de `app.css`, `owner.css`, `transactions.css`, `operations.css`, `admin.css` : ils doivent consommer les tokens communs, pas redéfinir `paper`, `ink`, `accent` ou `font`.
- Ajoute des tokens sémantiques de statut : neutre / en attente / publié ou confirmé / refusé ou suspendu, avec fonds lisibles. Corrige `owner.css:115-116` où `pending` et `published` partagent la même couleur. Utilise `--color-success`, aujourd'hui défini mais jamais consommé.
- Garde le contraste et ne change pas la hiérarchie des actions (un bouton principal par écran).

### 3. Typographie

- Une famille sans empattement pour la lecture et les formulaires, y compris l'arabe.
- Réserve la monospace aux identifiants, dates, montants et codes, avec `tabular-nums`.
- Déplace les `alt` codés en dur en français (`ListingsPages.tsx:144,166`) et le message « Compte créé. » (`AccessPages.tsx:63`) vers `i18n.ts` dans les deux langues.

### 4. Thème MUI et RTL

- Dans `src/theme.ts`, mappe `palette.primary` sur le token d'accent et ajoute le support de `direction: 'rtl'` (thème sélectionné selon `i18n.language`).
- Vérifie que les composants MUI (`Button contained`, `TextField`, `Alert`, `MenuItem`) suivent la palette et le sens, sans dépendre de la valeur par défaut du thème.
- Confirme visuellement le RTL à 375 px et 1280 px sur au moins un écran formulaire et un écran de liste.

### 5. Entrée publique et 404

- Crée une route `/` publique, statique et sans appel API : présentation de logEtd, pour qui, les trois étapes (trouver, visiter, louer avec des preuves), puis CTA vers `/register` et `/login`. Aucun chiffre ni annonce inventé.
- Crée une page 404 dédiée ; remplace le joker `*` de `src/main.tsx:45` par cette page. La garde `PublicOnly` reste inchangée pour `/login` et `/register`.
- Ne rends pas `GET /api/v1/listings` public : c'est une décision backend hors de ce lot.

### 6. Dette technique et session

- Supprime la dépendance `framer-motion` et remplace l'unique `<motion.section initial={false}>` par un `<section>`.
- Charge `AdminPages` paresseusement avec `React.lazy` + `<Suspense>` afin que Recharts ne soit plus dans le bundle initial.
- Dans `AuthContext.tsx:30`, purge toutes les clés `logetd.*` au logout, pas seulement `logetd.session`.
- Corrige `src/styles/base.css:3` : `var(--space-3xl)` n'existe pas dans `tokens.css` ; utilise un token existant ou ajoute-le.

### 7. Ce qui n'est PAS dans F8

- Historique réservations/visites serveur, lecture des photos, édition d'annonce, traitement admin des signalements/paiements en retard, profil et récupération de mot de passe : ces points exigent une étape backend (voir `backendWeb/logEtd/docs/03-tasks/TASKS.md`, ARR-01 à ARR-06). Continue à afficher les notes de limite actuelles, sans les renforcer ni les inventer.
- Aucune modification du contrat API, aucun nouvel endpoint frontend simulé.

## Vérifications à livrer

- `npm run build` : réussi, en signalant la taille du chunk initial avant/après lazy-loading.
- `npm test` : tous les tests existants restent verts ; ajoute les tests des nouveaux composants (`AppShell`, landing, 404, purge au logout).
- Sweep Hallmark statique et rendu sur `/`, `/login`, `/listings`, une page propriétaire et une page ADMIN, aux largeurs 375 / 1280 / 1440 / 1920 px, plus une capture RTL.
- Mets à jour `frontendWeb/docs/FRONT_TASKS.md` avec une section `## F8` : livré, décisions de design, tokens modifiés, vérifications et rapport Hallmark.

## Arrêt

À la fin de F8, arrête-toi. Ne lance ni F9, ni tâche backend, ni correction des points de l'arriéré ARR. Attends explicitement la validation humaine (`passer`).
