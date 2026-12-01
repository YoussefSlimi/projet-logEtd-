# Prompt à transmettre à l’agent frontend — Refonte « exactement comme rent.com »

> Copier ce document dans le prompt de l’agent frontend. Il **remplace la direction esthétique** de `FRONT_DESIGN_PROMPT.md` (Moooi / Abetterlou / Rim). Ne pas demander `passer` : exécuter, vérifier, documenter, puis signaler la fin.

---

Tu travailles sur `frontendWeb/`, la plateforme de location étudiante **logEtd** à Monastir. Le backend, la carte Leaflet/OpenStreetMap et les 4 annonces réelles `100` à `103` (`PUBLISHED`) sont déjà en place.

Objectif : rendre le frontend **visuellement et structurellement équivalent à `https://www.rent.com/`**, avec le wordmark `logEtd`, la langue fr/ar, les données réelles et la carte conservée. Reproduis le **système visuel et l’ergonomie** observés ; **ne copie pas** le logo, les textes, les photos ni les assets propriétaires de rent.com.

## 0. Règles non négociables

1. Réalise **une seule étape** : refonte rent.com. À la fin, arrête-toi et signale la fin. N’attends pas `passer` pour commencer.
2. **Backend en lecture seule** : aucun endpoint, contrat, migration, logique métier ni donnée inventée. Utilise uniquement les annonces `100`–`103`.
3. **Hallmark obligatoire** : utilise la skill `hallmark`. Cible finale : **0 FAIL / 0 REFLEX / 0 WARN**.
4. Aucune couleur ni `font-family` littérale hors `src/styles/tokens.css` et, si nécessaire, `src/theme.ts`. Les valeurs de ce prompt sont des **cibles de tokens**, pas des literals à disperser dans les composants.
5. Jamais `transition: all` ; n’anime que `opacity` et `transform`. `prefers-reduced-motion: reduce` sur toute animation. `overflow-x: clip` sur `html` et `body`.
6. Carte conservée sur `/` et `/listings` : Leaflet direct, tuiles OpenStreetMap, attribution OSM visible. **Aucun Bearer vers `tile.openstreetmap.org`** ; Bearer uniquement vers `/api/v1/...`.
7. Aucune adresse exacte publique. Coordonnées publiques arrondies par le backend à 3 décimales.
8. Aucun commit ni push.

## 1. Cible visuelle mesurée sur rent.com

Transcris ces valeurs dans `tokens.css` / `theme.ts` sous des noms sémantiques.

### Coque et typographie

- `header` : fond noir `#000000`, hauteur **60 px**, hauteur de page header **3.75rem**.
- Liens du header : blanc `#FFFFFF`, **Inter 14 px / 700**.
- Logo/wordmark : blanc ; utilise `logEtd`, jamais le logo rent.com.
- Pastille « favoris » : fond `#373839`, radius **100 px**.
- Corps : `Inter, "Inter Fallback", system-ui, arial`.
- Titre `h1` : **40 px / 400**, tracking **-0.8 px**.
- Titre `h2` : **40 px / 500**, tracking **-0.8 px**.
- Rôle headline : `GT Flexa` si disponible localement ; sinon fallback Inter. **Ne charge aucune police payante ni distante.**

### Actions et liens

- CTA primaire : `#4561EC`, texte blanc, **16 px / 600**, hauteur **40 px**, radius **4 px**.
- Hover CTA : `#22389C`.
- Lien sur fond clair : `#4561EC`.
- Lien sur fond sombre : `#7E93FB` ; hover `#ADBBFF` ; actif `#061558`.
- Un seul bouton principal par écran. Les actions secondaires restent des liens ou boutons contourés.

### Surfaces et texte

- Fonds clairs : `#F4F6FF`, `#F5F5F6`, `#FFFFFF`.
- Diviseurs : `#E5E5E8`.
- Texte secondaire : `#58585A`.
- Encre sombre : `#17181C`, `#373839`.
- Footer : `#F4F6FF`.
- Container : **1200 px** max ; home : **1325 px** max.

### Cartes de logement

- Radius carte : **10 px** (`0.625rem`).
- Bordure : `#BEBEC4`.
- Photo : ratio **5 / 3**, coins supérieurs arrondis avec la carte.
- Panneau d’information : fond **#17181C**, texte blanc, coins inférieurs arrondis.
- Badge : fond **#C1E27E**, texte noir, radius **24 px**.
- Prix et chiffres : `tabular-nums`.
- N’affiche un badge que s’il est **dérivé d’une donnée réelle** ; sinon n’en affiche pas.

### Échelle de radius

Respecte uniquement : **2 px, 4 px, 6 px, 8 px, 10 px, 100 px**. Pas de 12/16/20 px arbitraire.

## 2. Page d’accueil à reconstruire

Reprends la séquence rent.com, mais avec du contenu logEtd honnête.

### 2.1 Header noir

Barre fixe ou sticky de 60 px :

- gauche : `logEtd` en blanc ;
- centre/gauche : « Mes favoris », « Publier un logement », « Solutions propriétaires », « Guide du locataire » ;
- droite : « Connexion », « Inscription », bascule de langue fr/ar ;
- pastille favoris `#373839` radius 100 px ;
- en RTL, l’ordre visuel est inversé sans casser l’ordre DOM logique.

### 2.2 Hero plein écran avec carrousel

- Photo de fond locale, pleine largeur ; **une seule photo visible à la fois**.
- Scrim sombre construit avec `color-mix()` / dégradé de tokens, jamais une couleur littérale dans le composant.
- Titre principal : « Trouvez votre prochain chez-vous à Monastir » et sous-titre court. Ne copie pas « Find your perfect place. »
- Sous le titre : barre de recherche visible immédiatement — ville, budget max, type de logement, règle de genre. Elle écrit **uniquement les searchParams déjà supportés** puis navigue vers `/listings`.
- CTA primaire rent.com `#4561EC` vers `/listings` ; CTA secondaire « Publier une annonce » vers le parcours propriétaire.
- Si aucun token : la carte réelle reste visible avec le message honnête existant, sans pin factice.

### 2.3 Annonces « à la une »

- Titre de section façon rent.com : « Logements à découvrir à Monastir ».
- Grille alimentée par `GET /api/v1/listings` / données réelles, avec les listings `100`–`103`.
- Chaque carte : photo protégée réelle via `ProtectedPhoto`, quartier/ville, prix en millimes, nombre de chambres si le DTO le fournit, lien vers la fiche.
- Aucun faux avis, fausse note, faux « trending » ou faux témoignage.
- Si une image manque, affiche l’état honnête existant, pas un stand-in décoratif.

### 2.4 Conseils locataire

- Trois cartes éditoriales : « Comment choisir son logement », « Comprendre le budget », « Préparer sa visite ».
- Textes courts écrits dans `i18n.ts` en fr et ar. Aucun lien vers rent.com ni contenu copié.
- Si aucun contenu métier réel n’existe derrière, reste une section informative statique, sans prétendre être un blog connecté.

### 2.5 Carte et pied de page

- La carte Leaflet réelle reste dans le flux d’accueil, dans un cadre au style rent.com : bordure `#BEBEC4`, radius 10 px, fond `#FFFFFF`.
- Footer `#F4F6FF`, colonnes de liens internes, language switch, mentions légales honnêtes, attribution OSM conservée dans la carte.

## 3. Carrousel de fond — une photo à la fois

- Vérifie les assets : `frontendWeb/backgroundImages/NightMode/` contient 6 `.jpg` ; `frontendWeb/backgroundImages/LightMode/` est vide.
- Copie les images dans `public/backgrounds/night/*.jpg`. Pour le mode clair, utilise le fallback documenté depuis `imagesForHouses/house1..house4`, converti en `.jpg`, dans `public/backgrounds/light/*.jpg`. Ne laisse jamais le hero sans image.
- Composant `src/public/BackgroundCarousel.tsx` ou équivalent :
  - une seule image visible, fondu croisé ~1,2 s, pose ~6 s ;
  - léger Ken Burns `scale(1 → 1.06)` sur ~12 s ;
  - contrôles accessibles pause/reprise, précédent/suivant, indicateur de position ;
  - `prefers-reduced-motion: reduce` → première image fixe, aucun mouvement ;
  - précharger uniquement l’image suivante ;
  - calques décoratifs `aria-hidden="true"`, libellés i18n fr/ar ;
  - en RTL, chevrons et ordre des contrôles inversés.

## 4. Autres écrans

### `/listings`

- Fond `#FFFFFF`, barre de filtres compacte sur `#F5F5F6`, diviseurs `#E5E5E8`.
- Liste dense de cartes rent.com : photo 5/3, panneau sombre `#17181C`, prix en `tabular-nums`, badge lime seulement si justifié.
- Vue liste + carte conservée. Le déplacement de carte continue d’écrire la bbox arrondie dans l’URL.

### `/listings/:id`

- Galerie de photos protégées sur fond clair, carte compacte conservée.
- Bloc de réservation à radius 4–6 px, CTA `#4561EC`.
- Adresse exacte jamais affichée ; seulement quartier/ville et coordonnées arrondies côté carte publique.

### Espace propriétaire / ADMIN

- Même header noir et mêmes surfaces claires.
- Formulaires : inputs radius 4 px, labels `#58585A`, focus visible.
- Statuts tokenisés : neutre / en attente / publié / refusé, toujours avec libellé textuel en plus de la couleur.
- Aucun nouveau accent chromatique.

## 5. Tokens à créer ou aligner

Dans `src/styles/tokens.css`, ajoute ou renomme sémantiquement :

- `--color-header`, `--color-header-ink`, `--color-chip-dark` ;
- `--color-cta`, `--color-cta-hover` ;
- `--color-link`, `--color-link-on-dark`, `--color-link-on-dark-hover`, `--color-link-active` ;
- `--color-surface-page`, `--color-surface-muted`, `--color-surface-card`, `--color-divider` ;
- `--color-text-secondary`, `--color-ink-dark`, `--color-badge`, `--color-card-border` ;
- `--radius-2`, `--radius-4`, `--radius-6`, `--radius-8`, `--radius-10`, `--radius-pill` ;
- `--container-max`, `--container-home-max`, `--page-header-height` ;
- `--font-body`, `--font-headline` ;
- `--dur-crossfade`, `--dur-kenburns`.

`theme.ts` doit consommer ces tokens. Les alias existants peuvent rester pour ne pas casser les feuilles, mais les nouvelles feuilles utilisent les noms sémantiques ci-dessus.

## 6. Livrables attendus

1. `src/pages/PublicPages.tsx` et `src/styles/public.css` reconstruits selon la structure rent.com ci-dessus.
2. `src/public/BackgroundCarousel.tsx` + CSS tokenisé, assets `public/backgrounds/night` et `public/backgrounds/light`.
3. `src/styles/tokens.css` et `src/theme.ts` alignés sur la palette mesurée.
4. Feuilles `listings.css`, fiche, propriétaire et admin alignées sur le même système.
5. Nouvelles clés fr/ar dans `src/i18n.ts` pour header, hero, recherche, sections, cartes, carrousel et footer.
6. Tests Vitest : carrousel (changement, pause, reduced motion, RTL), recherche via searchParams, cartes avec données réelles, absence de Bearer vers les tuiles OSM.
7. `frontendWeb/docs/FRONT_TASKS.md` : section `## RENTCOM` avec décisions, tokens retenus, état des assets et vérifications.

## 7. Vérifications obligatoires avant de terminer

- `npm test` vert.
- `npm run build` vert ; signaler la taille du chunk initial et des chunks carte/carrousel.
- Sweep statique : `node C:\Users\pc\.agents\skills\hallmark\scripts\sloplint.mjs src --genre modern-minimal --scope app --json` → **0 FAIL / 0 REFLEX / 0 WARN**.
- Sweep rendu : 6 URL (`/` fr/ar, `/listings` fr/ar, `/listings/100` fr, `/owner/listings/new` ar) × 375 / 1280×800 / 1440×900 / 1920×1080 + 1440 pleine page → **0 FAIL / 0 REFLEX / 0 WARN**.
- Vérifier visuellement : header noir 60 px, CTA bleu `#4561EC`, cartes à panneau sombre, une seule image de fond à la fois, carte Leaflet visible, RTL correct.
- Harnais de capture temporaire supprimé et serveur de dev arrêté.
- Aucun commit ni push.

Termine en signalant simplement la fin avec les résultats des tests, du build et du sweep Hallmark.
