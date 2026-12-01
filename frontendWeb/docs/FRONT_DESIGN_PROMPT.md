# Prompt à transmettre à l'agent — Refonte design `logEtd`

> Copier ce document dans le prompt de l'agent frontend/workflow. Il remplace les goûts personnels par un système de design vérifiable. Ne pas demander `passer` : exécuter, vérifier, documenter, puis signaler la fin.

---

Tu travailles sur `frontendWeb/`, la plateforme de location étudiante à Monastir. Le backend et la carte sont livrés : ne change **aucun contrat API**, aucun endpoint, aucun comportement métier. L'objectif est **visuel et matériel** : refaire la page d'accueil et unifier le style de tous les écrans, sans casser l'honnêteté des données (zéro annonce, faux chiffre, faux témoignage ou pin inventé).

## 1. Ce que l'utilisateur veut, en une phrase

Une entrée publique **cinématographique** : plein écran, une photo par mode qui change toute seule en mouvement lent, titre éditorial énorme, CTA pilule ; puis, dès qu'on cherche, une **catalogue clair et calme** façon rent.com avec cartes de logements propres — le tout dans un système Hallmark strict, avec un mode nuit chaud et un mode clair crème.

## 2. Références à fondre, pas à copier

### Moooi — « midnight showroom, cream plinth »
- Scènes plein écran ~1000 px avec scrim sombre, sous-titre uppercase très espacé, titre display ~76 px/400, CTA pilule clair.
- Après le prologue, bascule sur un catalogue **Paper #ffffff / Plinth Cream #f7f4ef**, objets sur socle, légendes minuscules et centrées.
- Une seule caresse saturée : **Tokyo Blue #2b3e7b**, réservée à un panneau éditorial ; jamais sur les boutons.
- **Linen Sand #e3d9c6** uniquement pour l'état actif d'un filtre.
- **Showroom Graphite #1f1f1f** pour texte et boutons primaires ; **Quiet Gray #757575** pour le secondaire.
- Typographie : SangBleu Sans (substitut **Optima / Marcellus**), Gill Sans MT (substitut **Gill Sans Nova / Lato**) pour les uppercase, Tiempos Text (substitut **Source Serif 4 / Georgia**) pour les petits paragraphes. Ne pas acheter de police commerciale : rester sur les substituts système.

### Abetterlou — « embers on saddle leather »
- Canvas nuit **Espresso #140b00**, surface enfoncée **Midnight Cocoa #0b0600**, encre **Warm Cream #fff1e0**.
- Un seul accent chromatique : **Amber Forge #ffb442**, exclusivement sur l'action primaire et un micro-signal par section. Pas de deuxième accent, pas de pure black/white en mode nuit.
- Bordures **Walnut #43392d**, texte atténué **Driftwood #85796c**, états neutres **Cedar #4f4538**.
- Contraste de formes : **contrôles en pilule 9999 px** (boutons, inputs, liens-inline) posés sur des **surfaces structurantes à 6 px** (cartes, barres, panneaux). Pas d'ombre portée : la profondeur vient du ton de bordure et du contraste.
- PP Neue Montreal (substitut **Inter / Manrope**) en 400 et 500 seulement ; tracking négatif dès 27 px.

### rent.com — référence d'ergonomie, pas de palette
Reprendre la logique « find your perfect place » : recherche visible immédiatement, filtres urbains/budget/type, cartes de résultats denses avec photo, prix, badge, état « trending » honnête (dérivé des données réelles uniquement), blog/conseils en bas. Ne pas copier ses couleurs ni ses textes.

## 3. Décision de design imposée (une seule système, deux registres)

1. **Registre nuit — accueil / scènes plein écran.** Canvas Espresso, encre Warm Cream, accent Amber, bordures Walnut. Grille : `NightMode` d'abord. Titre display flared, uppercase espacé au-dessus, CTA pilule ambre + CTA pilule contour crème.
2. **Registre clair — recherche, fiche, espace propriétaire, admin.** Paper/Plinth Cream, encre Graphite, filtre actif Linen Sand, un seul panneau Tokyo Blue sur la fiche ou la page « comment ça marche ». C'est le catalogue Moooi + la lisibilité rent.com.
3. **Le mode nuit/clair n'est pas un simple invert :** c'est un choix de registre par écran, plus un préférence utilisateur persistée si tu ajoutes un toggle. Si tu ajoutes un toggle, il pilote `color-scheme` et les tokens, jamais des valeurs en dur dans les composants.
4. **Conserver la carte** sur `/` et `/listings` (exigence CARTE déjà livrée). Sur l'accueil, la carte reste dans un panneau crème/graphite sous le prologue ou à droite du hero ; ne pas la remplacer par une image décorative.

## 4. Travaux à réaliser

### 4.1 Fond changeant, une photo à la fois
- Assets source : `frontendWeb/backgroundImages/NightMode/` contient 6 `.jpg`. `frontendWeb/backgroundImages/LightMode/` est **vide** au moment où ce prompt est écrit. Vérifie-le toi-même.
- Copie/importe les images vers `frontendWeb/public/backgrounds/night/*.jpg` et `frontendWeb/public/backgrounds/light/*.jpg` (Vite ne sert pas un dossier hors `public` par une URL nue). Pour le mode clair, utilise les photos de `imagesForHouses/house1..house4` comme fallback **documenté**, ou attends les fichiers si l'utilisateur les fournit ; ne laisse jamais un hero sans image.
- Nouveau composant `src/public/BackgroundCarousel.tsx` (ou équivalent) :
  - une seule image visible à la fois, fondu croisé ~1,2 s, pose ~6 s, léger Ken Burns `transform: scale(1 → 1,06)` sur ~12 s ;
  - contrôles accessibles : pause/reprise, précédent/suivant, indicateur de position, `aria-hidden="true"` sur les calques décoratifs, libellés i18n fr/ar ;
  - `prefers-reduced-motion: reduce` → première image fixe, aucun mouvement, contrôles toujours utilisables ;
  - précharger seulement l'image suivante ; pas de `transition: all` ; n'animer que `transform` et `opacity`.
- Scrim avec `linear-gradient`/`color-mix` de tokens, jamais une couleur littérale dans le TSX/CSS de composant.

### 4.2 Page d'accueil
- Prologue plein écran : eyebrow uppercase, titre display, phrase courte, CTA « Trouver un logement » vers `/listings`, CTA secondaire « Publier une annonce » vers `/register`/`/owner/listings/new` selon session.
- Barre de recherche rent.com-like au-dessus ou sous le titre : ville, budget, règle de genre, options ; elle écrit les `searchParams` existants et navigue vers `/listings`. Aucune nouvelle route.
- Les trois étapes trouver / visiter / louer restent, mais en bande crème/graphite, numéros en tabular-nums, une idée par carte, aucun chiffre inventé.
- Le panneau carte réel reste visible ; message honnête si pas de token ou si l'API renvoie `[]`.

### 4.3 Catalogue et features
- `/listings` : fond Paper, barre de filtres compacte, cartes Plinth Cream, vignettes protégées (Bearer conservé), prix en millimes avec `tabular-nums`, état selecting via Linen Sand, carte split conservée.
- `/listings/:id` : galerie sur socle crème, carte compacte, bloc de réservation à 6 px, un seul panneau Tokyo Blue possible pour la phrase éditoriale. Adresse exacte jamais affichée.
- Espace propriétaire / ADMIN : registre clair, même vocabulaires de radius (6 px surfaces, 9999 px contrôles), statuts tokenisés distincts (neutre / en attente / publié / refusé).
- Navigation : transparente sur les scènes sombres, Graphite sur Paper ; pas d'ombre, un seul underline fin ou pill actif.

### 4.4 Tokens et thème
- Dans `src/styles/tokens.css`, déclare les deux registres : `:root` (clair) et `[data-theme="night"]` ou équivalent. Toutes les couleurs ci-dessus deviennent des tokens sémantiques (`--color-canvas`, `--color-surface`, `--color-ink`, `--color-accent`, `--color-line`, `--color-muted`, `--color-selected`, `--color-editorial`). Aucun hex hors de ce fichier.
- Typographie uniquement via `--font-display`, `--font-body`, `--font-caption`, `--font-editorial`. Mettre à jour `src/theme.ts` pour que MUI consomme les tokens (les trois valeurs main/light/contrast restent explicites car MUI ne décompose pas `var()`).
- Ajouter les tokens de radius `--radius-control: 999px`, `--radius-surface: 6px`, de durées `--dur-crossfade`, `--dur-kenburns`, et l'espacement 52 px / 12 px du registre sombre si nécessaire.
- Stamps Hallmark en tête de fichiers CSS : remplacer l'ancien « Stage / Cobalt » par le nouveau choix documenté, garder draw/seed/date.

### 4.5 i18n / RTL / accessibilité
- Tout nouveau libellé passe par `src/i18n.ts` en fr et ar. Le carrousel et la barre de recherche fonctionnent en `dir="rtl"` : ordre visuel, flèches, indicateurs et focus inversés.
- `focus-visible` instantané sur chaque contrôle, contraste AA sur les deux registres, pas de piège au clavier, pas d'autoplay qui empêche la lecture.

## 5. Hallmark — portes à ne pas franchir

- Aucune couleur ni `font-family` littérale hors `tokens.css` / `theme.ts`.
- Jamais `transition: all` ; jamais d'animation de `width`, `height`, `top`, `left`.
- `overflow-x: clip` sur `html` et `body` ; jamais `hidden`, jamais `100vw`.
- Grilles d'images en `minmax(0, 1fr)` ; titres avec `overflow-wrap: break-word; min-width: 0`.
- Une seule idée par écran ; pas de statistique/témoignage/logo wall inventé.
- Toute animation a son `prefers-reduced-motion: reduce`.
- Tests et captures : Leaflet reste mocké dans Vitest ; les captures Hallmark utilisent un harnais temporaire supprimé ensuite.

## 6. Ne pas toucher

- Backend, migration SQL, contrat API, endpoints carte, arrondi des coordonnées, en-tête Bearer sur `/api/v1/listings/map`.
- Aucun Bearer vers `tile.openstreetmap.org` ; attribution OSM conservée.
- Aucune dépendance Mapbox/Google Maps, pas de `react-leaflet`, pas de Tailwind, pas de Next.js.
- Aucun commit ni push.

## 7. Livrables attendus

1. `src/public/BackgroundCarousel.tsx` + CSS tokenisé, assets `public/backgrounds/night` et `public/backgrounds/light`.
2. `src/pages/PublicPages.tsx` et `src/styles/public.css` refaits selon les deux registres, carte réelle conservée.
3. `tokens.css`, `theme.ts`, et les feuilles de styles des features alignées sur le nouveau système (aucune valeur en dur).
4. Nouvelles clés fr/ar dans `i18n.ts`, tests Vitest du carrousel (changement d'image, pause, reduced motion, RTL, absence de Bearer vers les tuiles).
5. `frontendWeb/docs/FRONT_TASKS.md` : section `## DESIGN` avec décisions, tokens, registres clair/nuit, état du dossier `LightMode`, décision de fallback, vérifications.

## 8. Vérifications obligatoires avant de terminer

- `npm test` vert ; ajouter les tests du carrousel.
- `npm run build` vert ; signaler la taille du chunk initial et des chunks de backgrounds/carte.
- Sweep statique : `node C:\Users\pc\.agents\skills\hallmark\scripts\sloplint.mjs src --genre modern-minimal --scope app --json` → 0 FAIL / 0 REFLEX / 0 WARN.
- Sweep rendu : 6 URL (`/` fr/ar, `/listings` fr/ar, `/listings/10` fr, `/owner/listings/new` ar) × 375 / 1280×800 / 1440×900 / 1920×1080 + 1440 pleine page → 0 FAIL / 0 REFLEX / 0 WARN. Harnais temporaire supprimé et serveur de dev arrêté après.
- Vérifier visuellement que dans chaque mode **une seule image** est affichée à la fois et qu'elle bouge lentement ; vérifier le `prefers-reduced-motion`.
- Aucun commit ni push. Signaler simplement la fin.
