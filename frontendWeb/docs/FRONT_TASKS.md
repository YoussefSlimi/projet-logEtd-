# Journal frontend logEtd

> **État consolidé (2026-11-29)** : les étapes **F1 à F8 sont livrées**, ainsi que la refonte Rimberio, les deux thèmes et le parcours recherche/carte. Les mentions « en attente de validation » encore présentes dans les sections F2 et F3 sont historiques. La marque affichée est `logEtd / Immobilier` ; le thème sombre est le défaut, le thème clair est persistant, et les photos de fond viennent uniquement des dossiers fournis `LightMode/` et `NightMode/`. Tous les textes visibles du template sont en français (sous-titre, titre du héros, équipements, CTA, contact) ; les cartes d'annonces utilisent les tokens de surface et d'encre du thème actif, y compris après connexion. Le parcours livré part d'une recherche unique dans le héros (`Ville, code postal, ou Autour de moi`) vers une page de résultats où liste et carte Leaflet/OSM sont affichées ensemble et synchronisées ; la fiche détaille le bien avec carte de localisation puis n'exige le login qu'au moment de « Sauvegarder » ou « Contacter ». Le compte expose favoris et recherches sauvegardées avec les nouveaux biens réels. Aucune annonce, avis, témoignage ni statistique n'est inventé. Dernier ajustement : photos dédiées à chaque thème, textes visibles entièrement en français et couleurs des annonces alignées sur le fond. Dernière validation : **92 tests réussis sur 15 fichiers** et build réussi ; `dir="rtl"`, les deux thèmes, l'absence d'anglais visible et l'absence de Bearer sur les fonds vérifiés en navigateur. Aucun commit ni push.

## PHOTOS PAR THÈME / TEXTES FRANÇAIS / COULEURS DES ANNONCES — livrés (2026-11-29)

- **Photos** · `backgroundImages/LightMode` et `backgroundImages/NightMode` sont copiés dans `public/backgrounds/light` et `public/backgrounds/night`. `HERO_BACKGROUND_PHOTOS` ne référence plus que les trois photos fournies par thème ; le héros et les trois photos inclinées suivent `mode`. Les fonds statiques restent chargés sans en-tête `Authorization`.
- **Textes** · `Property` → `Immobilier`, `HOUSE/FOR/RENT` → `LOGEMENT/À/LOUER`, `BOOK NOW` → `RÉSERVER MAINTENANT`, `Contact Us` → `Nous contacter`, `Property Features` → `Équipements du logement` ; les pièces et libellés du formulaire sont aussi en français. Les clés arabes correspondantes sont ajoutées. Le balayage du DOM ne remonte aucun mot anglais visible.
- **Couleurs** · `src/styles/listings.css` et `src/styles/map.css` remplacent les tokens inversés `--color-ink-dark` / `--color-header-ink` par `--color-surface-card`, `--color-ink`, `--color-divider` et `--color-link`. Les cartes de résultats et la fiche flottante de carte suivent ainsi le fond du thème actif, également après connexion.
- **Vérifications** · `npm test -- --run` : 92 tests réussis sur 15 fichiers ; `npm run build` réussi. En navigateur : photos `night/*` en sombre et `light/*` en clair, choix persisté dans `localStorage`, `?lang=ar` → `lang="ar"` / `dir="rtl"`, aucune erreur console, aucun `Authorization` sur les images de fond, et cartes mesurées à `#1D1E1E`/`#FFFFFF` en sombre, `#FFFFFF`/`#2F2416` en clair. Aucun commit ni push.

## AJUSTEMENTS ACCUEIL / INSCRIPTION / RECHERCHE — livrés (2026-11-29)

- **Accueil** · aucun filtre ni champ de recherche n'est rendu au chargement : seules les annonces réelles sont affichées. Le bouton « Rechercher » déploie la barre complète (ville + « Autour de moi ») au clic ; le code postal reste refusé explicitement. Les statistiques et le carrousel de fonds restent inchangés.
- **Résultats** · le formulaire de filtres est replié par défaut ; le même bouton « Rechercher » l'ouvre, et la validation le referme après avoir synchronisé liste et carte. Les filtres, la bbox et la sauvegarde de recherche gardent leurs contrats.
- **Inscription** · `POST /auth/register` est toujours appelé, puis `POST /auth/login` avec les identifiants saisis : le compte est créé *et* la session ouverte. Sans intention en attente, l'utilisateur arrive sur `/account` ; avec une intention, il revient à l'annonce et l'action différée est rejouée. `PublicOnly` redirige aussi vers `/account` après inscription.
- **Compte** · dans `AppShell`, le nom complet de l'utilisateur est un lien vers `/account`, avec focus visible et libellé traduit.
- **Traductions** · `searchPanelOpen` / `searchPanelClose` en français et arabe, avec `aria-expanded` et `aria-controls` sur les deux boutons.
- **Vérifications** · `npm test -- --run` : 92 tests réussis sur 15 fichiers ; `npm run build` réussi ; rendu navigateur contrôlé (accueil sans champ ni filtre avant clic, barre déployée au clic, résultats avec formulaire replié puis ouvert, `?lang=ar` → `lang="ar"` / `dir="rtl"`, lien du nom vers `/account`, aucune erreur console). Aucun commit ni push.

## PARCOURS RECHERCHE / CARTE / COMPTE — livré (2026-11-29)

### Décisions finales

- Le héros garde une seule barre de recherche. La ville part vers `/listings?city=...` ; « Autour de moi » utilise `navigator.geolocation` converti en bbox arrondie à 3 décimales via `boundsAround`. Un code postal est refusé explicitement car le backend ne géocode pas ce critère : aucun résultat n'est simulé.
- `/listings` et `/listings/:id` sont publics en lecture. Liste et carte sont rendues côte à côte (carte en haut sur mobile, liste en bas) avec les mêmes paramètres d'URL ; tout changement de filtre ou de zone cliquée met à jour les deux. Les tuiles OpenStreetMap sont chargées sans en-tête `Authorization`.
- La fiche affiche galerie, description, coûts réels en millimes et carte de position approximative. Les actions « Sauvegarder » et « Contacter » ne déclenchent le mur de connexion qu'au clic : l'intention est conservée dans `sessionStorage` sous `logetd.pending-action` et rejouée après login/inscription, avec retour vers l'annonce.
- Le compte protégé `/account` lit les favoris et recherches sauvegardées du backend. « Voir les résultats » reconstruit l'URL de recherche ; « Voir les nouveaux biens » charge à la demande les annonces dont `id > lastSeenListingId`. Les suppressions passent par les vraies routes `/api/v1/me/...`.
- Les statistiques de l'accueil sont visibles aux anonymes car la lecture est publique : elles reposent sur `totalElements` et les annonces réellement chargées, sans session requise. Bearer uniquement vers `/api/v1/...` quand une session existe ; fonds statiques et tuiles sans Bearer.

### Livrables

- [x] `src/pages/PublicPages.tsx` : recherche unique, géolocalisation, annonces et statistiques anonymes.
- [x] `src/pages/ListingsPages.tsx` : liste + carte synchronisées, filtres URL, sauvegarde de recherche, actions tardives et modale de contact.
- [x] `src/pages/AccessPages.tsx` et `src/auth/Guards.tsx` : notices d'intention, `from`, retour post-login/register et `PublicOnly` compatible.
- [x] `src/pages/AccountPages.tsx` : favoris, recherches sauvegardées, nouveaux biens et suppressions.
- [x] `src/api/client.ts`, `src/photos/ProtectedPhoto.tsx`, `src/map/geo.ts`, `src/main.tsx`, `src/shell/AppShell.tsx`, `src/i18n.ts`, `src/styles/listings.css` : contrats, Bearer conditionnel, bbox, routes publiques, liens de compte, traductions fr/ar et styles.
- [x] Tests : `PublicPages.test.tsx`, `ListingsPages.test.tsx`, `AccountPages.test.tsx`, `AuthContext.test.tsx`, `ProtectedPhoto.test.tsx`.

### Vérifications

- `npm test -- --run` — **89 tests réussis sur 15 fichiers**.
- `npm run build` — réussi ; avertissements Rollup préexistants (Zod, chunk initial > 500 kB), non bloquants.
- `.\mvnw.cmd -q -DskipTests compile` et `test-compile` — réussis ; tests unitaires backend `AccountServiceTest` + `ListingServiceTest` : **26 tests réussis**.
- Rendu navigateur sur le build de production : thème sombre `#151616` et clair `#F7F4ED` avec choix persisté ; `?lang=ar` donne bien `lang="ar"` et `dir="rtl"` avec libellés traduits ; une seule recherche dans le héros, aucun contrôle de carrousel ; liste et carte rendues ensemble sans bouton pour ouvrir la carte ; six tuiles OpenStreetMap chargées sans en-tête `Authorization`. Les 500 observés sur les appels API proviennent du backend local sans base accessible, pas du bundle frontend.
- Les tests `@SpringBootTest` nécessitent une PostgreSQL locale avec `DB_PASSWORD` ; aucun serveur PostgreSQL ni Docker n'est disponible dans l'environnement de vérification, d'où l'impossibilité de les exécuter ici. Aucune donnée de démonstration n'a été ajoutée pour contourner cette limite.

## F1 — Authentification (validée par « passer »)

### Livré

- Vite + React + TypeScript avec React Router, TanStack Query, MUI, Framer Motion, React Hook Form, Zod, react-i18next et Recharts déclarés.
- Proxy Vite `/api` vers `http://localhost:8082` et proxy WebSocket `/ws` vers le backend.
- Client API typé sur `/api/v1`, sans modification backend.
- Connexion `POST /auth/login`, inscription `POST /auth/register` et logout `POST /auth/logout`. Le logout transmet le refresh token dans `Authorization`; aucun renouvellement `/refresh` n'est ajouté.
- AuthContext conserve les deux tokens de session dans le stockage local, déconnecte sur 401 et redirige sur la page d'accès refusé sur 403.
- Routes protégées pour TENANT, OWNER et ADMIN; les écrans de rôle affichent un état d'attente pour les étapes suivantes.
- Formulaires validés côté client, erreurs serveur conservées et boutons désactivés uniquement pendant les requêtes.
- Français par défaut, traduction arabe de F1 et mise à jour de `lang`/`dir` à la sélection de langue.
- Compte de développement référencé dans `.env.local` avec des noms non préfixés `VITE_`, donc non injectés dans le bundle navigateur. Le fichier est ignoré par Git.

### Hallmark · v2.0.0

- **Idea** · l'écran d'accès est un guichet numérique précis pour locataires et propriétaires à Monastir.
- **Look** · papier bleu très clair et encre marine; turquoise limité à l'action principale; Segoe UI système, sans police sous licence fournie.
- **Chrome** · barre courte avec logEtd, contexte de ville et bascule de langue.
- **Screen** · connexion ou création de compte; état d'erreur API, chargement, accès refusé et état de rôle prêt pour les étapes ultérieures.
- **Signature** · formulaire d'accès lié aux rôles TENANT, OWNER et ADMIN réels.
- **Material** · routes, rôles, ville et contraintes de login/register du backend; aucune photo, aucun logo externe, aucun témoignage ni chiffre inventé.
- **Absent** · photographies et police de marque. Aucun stand-in photo n'est requis pour ces écrans d'application.
- **Waivers** · Gate 37: police système faute de fichier de police licencié fourni.
- **Reflex** · les seuls constats 24b du premier sweep ont été corrigés avec l'échelle d'espacement; sweep final: aucun FAIL, REFLEX ou WARN.
- **Finish** · F1 guillemets droits: sans objet; F2 ellipses: caractère typographique; F3 titres équilibrés; F4 un bouton primaire par écran; F5 aucune icône dans une pastille; F6 aucun grand chiffre; F7 largeur de conteneur et rayons cohérents; F8 aucune chorégraphie de scroll; F9 aucun avatar fictif; F10 aucune animation Lottie; F11 aucun surlignage; F12 note flex alignée au centre; F13 une seule famille de police; F14 ligne d'aide réservée par MUI; F15 invariants d'app respectés; F16 sélection, curseur, barre de défilement et focus thémés; F17 aucun texte en colonne étroite; F18 aucun slot image; F19 une famille et deux graisses; F20 aucun item orphelin; F21 hiérarchie h1/h2 continue; F22 aucun texte justifié; F23 `lang`, titre et description présents; F24 aucune ombre avec bordure; F25 aucun contenu retiré au téléphone; F26 titres vérifiés aux captures 375/1280, sans ligne finale orpheline.
- **Sweep** · `sloplint --genre modern-minimal --scope app --render` sur `/login` et `/register`: 0 FAIL, 0 REFLEX, 0 WARN.

### Vérifications

- `npm run build` — réussi. Vite signale une taille de chunk initial supérieure à 500 kB; le découpage sera à traiter quand les écrans ultérieurs utiliseront leurs dépendances.
- `npm test` — 3 tests réussis (requête de login/token, validation sans requête, payload register et en-tête logout).
- Les sweeps ont rendu les routes `/login` et `/register` aux largeurs 1280, 1440, 1920 et 375 px.

### En attente

- F1 clôturée après validation humaine.

## F2 — Recherche et fiche annonce (en attente de validation humaine)

### Livré

- Route `/listings` pour tout utilisateur connecté et `/listings/:id` pour le détail.
- Recherche avec ville, quartier, budget min/max en millimes, règle de genre, meublé, charges/internet compris et période souhaitée.
- Dates validées ensemble et dans le bon ordre; budget min/max contrôlé avant l’appel.
- État des filtres dans l’URL, page 0-based et taille fixe de 20; liens de détail conservent les filtres pour le retour.
- Filtres transmis aux clés exactes du contrat. 401 et 403 suivent le comportement central de F1.
- Résultats limités aux données `PUBLISHED` renvoyées par l’API; coûts affichés en millimes entiers. L’adresse exacte n’apparaît que si le DTO autorisé la fournit.
- Fiche avec description, quartier/ville, disponibilités, règles de genre, options du logement et détail des loyers, charges et estimations.
- Aucun endpoint ne sert les fichiers photo : la fiche présente une photo Hallmark d’ambiance, explicitement légendée comme illustrative et sans lien avec l’annonce. Source Wikimedia Commons, Velvet, CC BY-SA 4.0; crédits affichés. Le chemin de photo renvoyé par l’API n’est pas traité comme une URL.
- Navigation recherche accessible à TENANT, OWNER et ADMIN; `/tenant` ouvre maintenant la recherche.

### Hallmark · v2.0.0

- **Idea** · la liste des annonces est un registre de coûts réels plutôt qu’une galerie qui ferait passer des images pour des photos de logements.
- **Look** · continuité des tokens F1, papier bleu clair, encre marine et signal turquoise; système Segoe UI.
- **Chrome** · logo, utilisateur, langue et déconnexion.
- **Screen** · filtres URL au-dessus du registre paginé; états chargement, vide, erreur, résultat, 404.
- **Signature** · le coût mensuel réel en millimes, issu de `monthlyCostFromMillimes`.
- **Material** · routes et champs du contrat, enums de genre, pagination et lieux fournis; aucun résultat ou montant n’est inventé dans l’interface.
- **Absent** · aucune annonce n’est publiée dans le backend local au moment du contrôle. La recherche réelle retourne 0 résultat; l’identifiant `1` retourne 404. Les photos d’annonce ne sont pas accessibles via l’API.
- **Stand-in** · photographie d’ambiance uniquement sur la fiche, avec avertissement, crédit et image de secours textuelle si Wikimedia ne répond pas.
- **Reflex** · les deux mesures de texte 25 signalées au premier sweep ont été élargies. Sweep final: aucun FAIL, REFLEX ou WARN.
- **Finish** · F1 guillemets: sans objet; F2 ellipses typographiques; F3 titres équilibrés; F4 une action primaire par écran; F5 aucune icône en pastille; F6 chiffres tabulaires; F7 largeur/rayons cohérents; F8 aucune chorégraphie de scroll; F9 aucun avatar; F10 aucune Lottie; F11 aucun surlignage; F12 rangées alignées; F13 une seule famille; F14 aucune ligne d’aide sans réserve; F15 invariants respectés; F16 surfaces navigateur thémées; F17 mesures vérifiées; F18 slot possède `hallmarkSlots`; F19 deux graisses; F20 aucun élément orphelin; F21 niveaux de titres continus; F22 aucun texte justifié; F23 titre, description et langue présents; F24 aucune ombre sous bordure; F25 contenu adapté au mobile; F26 titres revus aux captures 375 et 1280 px.
- **Sweep** · routes réelles `/listings?city=Monastir&page=0&size=20` et `/listings/1?city=Monastir&page=0&size=20`, sous session admin de rendu révoquée après capture: 0 FAIL, 0 REFLEX, 0 WARN.

### Vérifications

- `npm run build` — réussi. Le bundle initial dépasse toujours 500 kB (dépendances UI déclarées pour les étapes à venir).
- `npm test` — 6 tests réussis, couvrant auth F1, recherche, filtres URL, adresse masquée et coût détaillé.
- Contrôle réel `GET /listings?city=Monastir&page=0&size=20` avec authentification: 0 annonce publiée; `GET /listings/1` retourne 404. Aucun contenu de démonstration n’a été ajouté.

### En attente

- Arrêt après F2 conformément au découpage demandé. Attendre « passer » avant F3.

## F3 — Espace propriétaire (en attente de validation humaine)

### Livré

- Espace protégé OWNER avec « Mes annonces » et assistant en trois étapes : détails, photos, place.
- Création `POST /listings` depuis les valeurs réellement saisies; ville Monastir proposée, sans adresse, loyer ni règle de genre inventés.
- Téléversement multipart `files` et drapeaux `exterior` alignés; contrôle client des formats JPG/JPEG/PNG/WebP, 5 Mo par fichier, 3 à 15 fichiers et au moins une photo extérieure.
- Ajout de place conforme aux noms et unités du contrat, dont montants entiers en millimes; seule `estimationsMillimes` prend la valeur par défaut documentée `0`.
- L’état serveur est relu après chaque étape. La progression vers `PENDING` reste décidée par le backend après ses conditions métier (trois photos, une extérieure, une place); l’interface ne fabrique pas ce statut.
- La documentation API ne définit pas de route « mes annonces ». L’écran conserve donc, par utilisateur et dans le navigateur, les identifiants créés via ce parcours puis relit chacun avec `GET /listings/{id}`. L’état vide expose clairement cette limite.
- Traductions françaises et arabes, mise en page RTL, erreurs API, chargement, validations et aperçu local révocable des fichiers sélectionnés.
- Aucune modification du backend. Le client de prévisualisation Hallmark et son faux utilisateur ont été supprimés après les captures.

### Hallmark · v2.0.0 · Cobalt (deal 1/3)

- **Idea** · un guichet de gestion des annonces OWNER, avec un registre de statuts et un assistant court.
- **Look** · tokens du scaffold Hallmark importés et consommés par MUI; encre d’ancrage `#0B1F3A`, fond papier froid, actions cobalt; police système faute de fichier de police fourni.
- **Chrome** · navigation OWNER, langue, déconnexion et rail de progression du parcours.
- **Screen** · registre vide/chargement/erreur/résultats et trois formulaires d’étape; un bouton principal par écran.
- **Signature** · états DRAFT/PENDING lus du serveur et état de progression accessible.
- **Material** · endpoints/champs, formats et limites de photo, statuts, rôles, ville Monastir et millimes issus des documents API; aucun logement ou montant de démonstration laissé dans l’application.
- **Absent** · l’API ne fournit ni listing OWNER paginé ni service de photos affichables. Les aperçus sont des URL objet locales pour les fichiers choisis; aucune photographie ni logo externe.
- **Stand-in** · aucun stand-in photo nécessaire : les images sont celles choisies par l’utilisateur et prévisualisées localement.
- **Waivers** · Gate 37: pile système, aucun fichier de police licencié livré. Gate 48: tokens cobalt de la racine du scaffold Hallmark intégrés aux tokens partagés; alias d’écran limités à `.owner-workspace`.
- **Reflex** · les espacements mobile, le retour à la ligne, le champset et les actions ont été ajustés après les premiers sweeps; revue finale en contexte: aucun constat restant.
- **Finish** · F1 guillemets droits, sans chaîne à guillemets typographiques; F2 aucune ellipse en trois points; F3 titres en une face, une graisse et une couleur; F4 une action principale remplie par écran; F5 aucune icône dans une pastille; F6 aucun grand chiffre décoratif; F7 conteneur et rayons partagés; F8 aucune chorégraphie de défilement; F9 aucun avatar; F10 aucune Lottie; F11 liens soulignés avec épaisseur/offset sûrs; F12 rangées flex alignées; F13 trois graisses; F14 ligne d’aide MUI réservée; F15 une action, largeur de conteneur et niveaux de rayon cohérents; F16 sélection, curseur, scrollbar et focus thémés par la base; F17 aucune mesure de texte excessivement étroite; F18 aucun slot image; F19 trois graisses au total; F20 options empilées au téléphone et aperçu impair pleine largeur; F21 hiérarchie h1/h2/h3 suivie; F22 aucun texte justifié; F23 langue, titre et description présents; F24 pas d’ombre large avec bordure; F25 contenu et navigation restent accessibles au téléphone; F26 titres vérifiés à 375 et 1280 px, sans ligne orpheline ni texte provisoire.
- **Sweep** · quatre routes OWNER rendues à 375, 1280, 1440 et 1920 px, dont captures pleine page : 0 FAIL, 0 REFLEX, 0 WARN. Le rendu utilise temporairement un état local de capture et la réponse connue du parcours; ce mécanisme a été retiré avant livraison. Sweep statique final sur les fichiers réels après retrait : 0 FAIL, 0 REFLEX, 0 WARN.

### Vérifications

- `npm run build` — réussi; avertissements Rollup sur annotations de commentaires de Zod et chunk initial de 874,35 kB supérieur au seuil de 500 kB.
- `npm test -- --run` — réussi, 10 tests sur 3 fichiers (F1: 3, F2: 3, F3: 4).
- Tests F3 : création avec session/payload; répétition des fichiers et drapeaux extérieurs; payload place puis affichage de PENDING; explication de l’absence de route OWNER.

### En attente

- Arrêt après F3 conformément au découpage demandé. Attendre « passer » avant F4.

## F4 — Réservations et visites (terminée, validée par « passer »)

### Livré

- Depuis la fiche existante, une place mène au formulaire de réservation et l’annonce au formulaire de visite.
- TENANT : `POST /bookings` avec `placeId`, dates inclusives `YYYY-MM-DD`; contrôle futur et ordre des dates. Le dépôt optionnel n’est pas demandé ni inventé.
- OWNER : transitions `REQUESTED → ACCEPTED → DEPOSIT_PENDING → CONFIRMED` via les routes exactes. Le choix est explicite; la réponse du serveur fournit le statut montré, les statuts incompatibles restent rejetés par l’API.
- TENANT : `POST /visits` avec date future convertie local→UTC ISO 8601, puis `POST /visits/{id}/proof` avec six chiffres uniquement. Les coordonnées restent facultatives et ne sont pas sollicitées.
- OWNER : `POST /visits/{id}/confirm`; le `proofCode` retourné est montré dans la page courante uniquement, jamais stocké dans le navigateur. Côté TENANT, le code s’efface après preuve réussie.
- L’API ne définit aucun GET de réservations ou visites. Le navigateur conserve les réponses créées par le locataire; cela ne se synchronise pas avec les transitions OWNER. Les écrans OWNER demandent l’ID communiqué par le locataire, puis affichent uniquement la réponse immédiate du serveur. Cette limite apparaît sur les registres et les formulaires.
- En-têtes Bearer, erreurs 401/403 centrales, routes TENANT/OWNER protégées, dates et ID validés, boutons disponibles hors requête, traductions fr/ar avec RTL.
- Aucune modification backend ni donnée de réservation/visite de démonstration laissée en production.

### Hallmark · v2.0.0 · Wayfind (deal 1/3)

- **Idea** · panneaux de statut lisibles pour les demandes de logement et la preuve de visite.
- **Look** · Wayfind platform, papier froid, encre bleu-noir, action cobalt, cadres carrés; tokens Hallmark partagés et tokens Wayfind consommés par les routes F4. Mono générique (un seul nom de famille) faute du fichier Chivo Mono; aucune fonte distante.
- **Chrome** · barre de recherche et destinations selon le rôle, langue et déconnexion.
- **Screen** · registres TENANT, demande de réservation, transition OWNER, demande de visite, confirmation OWNER et saisie de preuve TENANT.
- **Signature** · statut de transition renvoyé par l’API et code à usage unique issu de la réponse de confirmation.
- **Material** · exemples de DTO, routes et règles des documents API/Postman; dates, IDs et code dans les rendus viennent des exemples du contrat. En production, valeurs uniquement renvoyées par le backend ou saisies par l’utilisateur.
- **Absent** · aucun endpoint GET pour l’historique, aucun slot photo/logo/témoignage requis. Pas de stand-in visuel nécessaire.
- **Picks ajustés** · draw `e51a18`; le hero Marquee et les horaires proposés par l’anatomie restaurant sont écartés car F4 est une suite d’écrans app et l’API ne donne aucun créneau libre.
- **Waivers** · aucune waiver. Gate 1 n’est pas activé par son garde-fou (une seule famille déclarée); mono générique faute de fichier Chivo Mono, sans import réseau.
- **Reflex** · le sweep final n’a laissé aucun constat. Revue de fin fraîche : `fix`, note de registre des visites confondue avec les réservations; libellé séparé, captures confirmées, décision finale `ship`.
- **Finish** · F1 aucun guillemet droit en prose; F2 aucun `...`; F3 headings en `text-wrap: pretty`; F4 une action remplie par formulaire, liens détail discrets; F5 aucune icône en pastille; F6 le code réel est tabulaire; F7 largeur de conteneur et rayons cohérents; F8 aucun défilement chorégraphié; F9 aucun avatar; F10 aucune Lottie; F11 soulignement 1px/0,16em; F12 rangées alignées; F13 aucune face hors famille; F14 aide MUI réservée sur `1lh`; F15 recette de bouton/conteneur/rayon cohérente; F16 sélection, caret et scrollbar thémés par les bases partagées; F17 mesures sans colonne étroite; F18 aucun slot; F19 trois graisses 400/500/800; F20 registres en colonne, aucun item orphelin; F21 h1 puis h2; F22 aucun texte justifié; F23 `lang`, titre et description; F24 aucune ombre large sous bordure; F25 navigation, champs et lignes restent visibles sur téléphone; F26 titres revus à 375/1280, pas de stub.
- **Sweep** · sept routes F4 et une capture RTL, rendues à 375, 1280, 1440 et 1920 px : 0 FAIL, 0 REFLEX, 0 WARN. Après la correction de copie issue de la revue, `/tenant/visits` recapturé à 375 et 1440 pleine page : clean. Le simulateur temporaire reposait exclusivement sur les exemples API et a été supprimé après les rendus.
- **Material ask** · aucun slot d’image à fournir. Pour remplacer les registres locaux par un historique partagé et synchronisé, il faudrait des GET réservations/visites propres à l’utilisateur; hors périmètre F4 frontend seul.

### Vérifications

- `npm run build` — réussi; Vite signale les annotations Zod supprimées et un chunk initial de 901,68 kB (>500 kB).
- `npm test -- --run` — réussi après la correction, 16 tests sur 4 fichiers (F1: 3, F2: 3, F3: 4, F4: 6).
- Sweep statique final, simulateur retiré : 0 FAIL, 0 REFLEX, 0 WARN. Revue fraîche `fix` corrigée puis confirmée `ship`.
- F4 couvre payload de réservation, fuseau ISO des visites, endpoints des transitions OWNER, code de preuve à usage unique, mises à jour locales TENANT et copie de limite API.

### Validation

- F4 validée par « passer »; F5 suit ci-dessous.

## F5 — Paiements, messagerie REST et signalements (terminée, en attente de validation humaine)

### Livré

- Client typé pour `GET /payments/booking/{id}`, `POST /payments`, `POST /payments/{id}/confirm`, lecture/envoi des messages REST et `POST /reports`. Aucun endpoint WebSocket n’est utilisé à F5.
- TENANT : déclaration multipart avec `bookingId`, `paymentType`, `paymentMethod`, entier positif `amountMillimes` et preuve JPG/JPEG/PNG/WEBP/PDF de 5 Mo maximum. Le navigateur laisse le navigateur fixer le `Content-Type` multipart.
- `Idempotency-Key` générée par tentative immuable et conservée en `sessionStorage` pour les reprises réseau; la confirmation OWNER utilise aussi sa clé stable par paiement. Le GET paiements et le GET messages utilisent `page` dans l’URL, taille 20.
- OWNER : confirmation des paiements `DECLARED`; le reçu et le statut affichés viennent de la réponse API. Le nom `proofPath` n’est jamais traité comme une URL, aucun téléchargement n’est suggéré.
- Messagerie par réservation avec `GET` paginé et `POST` jusqu’à 2 000 caractères. Le contenu affiché vient de l’API; le masquage des numéros tunisiens est réalisé par le backend et rappelé dans l’écran. Les ADMIN consultent sans envoyer.
- Signalement depuis la fiche d’annonce, motifs exacts de l’enum API, détails facultatifs limités à 1 000 caractères; succès `OPEN` affiché depuis la réponse. Le backend reste l’autorité pour interdire le signalement de sa propre annonce.
- Rôles/gardes, erreurs 401/403 centrales, validations RHF/Zod, langues fr/ar avec RTL, routes de paiement/messages liées aux réservations F4. Aucun code backend modifié.
- Fixtures temporaires de capture exclusivement basées sur les exemples DTO API/Postman; routes et interception de capture supprimées avant le build. Aucun faux historique ou message livré dans le produit.

### Hallmark · v2.0.0 · Wayfind · modern-minimal · app screens

- **Pre-flight** · l’API/Postman est la matière réelle; `frontendWeb` conserve `tokens.css`, `base.css`, React/TS/Vite, MUI, React Query et le thème Wayfind du shell transactions. Phase 2 est archivée sous `docs/archive`; son stack confirme React/TS/Vite et RHF/Zod. Aucun `docs/08-design` n’existe.
- **Ask once** · matière, audience, usages et ton déjà fournis dans le prompt; aucune question répétée.
- **Shape** · écrans opératoires authentifiés, un CTA par formulaire; aucune hero marketing, image ou donnée comptable inventée.
- **Direction** · deal modern-minimal (Dusk, Coral, Dose observés); conservation de Wayfind, seul système qui garde l’ancrage bleu nuit et le langage déjà adopté par F4. Draw `b6b771`; la forme app écarte le Banner et les sections éditoriales.
- **Material** · routes/DTO/enums D-006/D-007 et exemples Postman; preuve locale choisie par TENANT. **Absent** : photo, logo, témoignage, chiffre décoratif, téléchargement de preuve. Aucun stand-in visuel nécessaire.
- **Picks** · reçu serveur (statut, millimes et nom de preuve), lecture REST par réservation, formulaire de signalement. F5 reste REST; WebSocket reste F7.
- **Look** · Wayfind, papier froid, encre bleu-noir, cobalt d’action, contrôles carrés, mono système déjà présent. `operations.css` importe les tokens/base du scaffold et ne déclare aucune couleur ou fonte littérale.
- **Reflex** · sweep final propre, 0 REFLEX. La première revue `fix` a relevé l’ordre du header à 375px et les contours qui traversaient les libellés MUI; grille mobile et fond tokenisé des labels appliqués, captures de confirmation propres.
- **Waivers** · aucune waiver; garde 1 satisfaite avec une seule famille déclarée.
- **Finish** · F1 aucun guillemet droit dans la prose; F2 aucune ellipse ASCII; F3 titres en une face/une graisse/couleur avec `pretty`; F4 une recette de CTA principal, actions répétées uniquement avec le même style; F5 aucune icône dans une pastille; F6 chiffres en taille de corps et tabulaires; F7 conteneur/rayons partagés; F8 aucun scroll choreographié; F9 aucun avatar; F10 aucune Lottie; F11 soulignements 1px à 0,16em; F12 rangées alignées et listes en colonne; F13 une famille mono, trois graisses au plus; F14 aide MUI réservée sur `1lh`; F15 mêmes conteneur, écart et rayon; F16 sélection/caret/scrollbar liés aux tokens Wayfind; F17 aucun texte en colonne étroite; F18 aucun slot; F19 trois graisses au plus en rendu; F20 pas de rangée isolée; F21 h1 puis h2; F22 aucun texte justifié; F23 `lang`, titre et description présents; F24 aucune ombre large sous une bordure; F25 en-tête, formulaires et enregistrements restent lisibles au téléphone; F26 titres vérifiés à 375 et 1280 sans orphelin.
- **Finish review** · subagent : `fix`, 2 constats; les 2 sont corrigés et recapturés (header mobile regroupé, labels select lisibles). Résultat confirmé `ship` par relecture des rendus 375/1280.
- **Sweep** · 4 écrans (paiements OWNER, déclaration TENANT, messages, signalement), 5 captures chacun : 375, 1280×800, 1440×900, 1920×1080 et pleine page 1440. Après correction : 0 FAIL, 0 REFLEX, 0 WARN. Routes/fetch de capture temporaires retirées; sweep final exécuté avec Vite et URL locale.

### Vérifications

- `npm run build` — réussi; avertissements connus de Rollup pour annotations de commentaires Zod et chunk initial 924,07 kB (>500 kB).
- `npm test` — réussi : 20 tests sur 5 fichiers (F1: 3, F2: 3, F3: 4, F4: 6, F5: 4).
- F5 teste multipart, en-têtes Bearer/Idempotency-Key, absence de `Content-Type` multipart forcé, endpoint/key de confirmation sans body, messages REST et payload de signalement.
- Hallmark `sloplint --render --url` : 0 FAIL, 0 REFLEX, 0 WARN sur les quatre routes de capture; après retrait des captures temporaires, sweep final du code livré propre.

### F6 · back-office ADMIN

- **Périmètre** · tableau `/admin`, file `/admin/queue`, audit paginé `/admin/audit`; garde de rôle ADMIN. Aucun fichier backend modifié.
- **Contrat** · `GET /admin/queue`, `POST /admin/listings/{id}/validate`, `POST /admin/listings/{id}/refuse` avec `{reason}` obligatoire limité à 500 caractères, `GET /admin/audit?page=&size=20`. Contrats et pagination conservés.
- **Données** · contrôle local ADMIN : les trois listes et le journal ont retourné zéro entrée. Les écrans montrent les états vides réels; aucun dossier ou événement métier n’a été ajouté. Les signalements et paiements restent consultatifs; seuls les dossiers PENDING ont les actions de modération.
- **Picks** · shape app screen; Wayfind (deal 3/3), draw `32c761`, Banner écarté par le scope applicatif. Signature : totaux des trois listes serveur et dernières lignes du journal d’audit. Au total nul, les nombres sont montrés en lignes tabulaires; Recharts apparaît quand le serveur renvoie des valeurs.
- **Look** · Wayfind et les tokens/base du scaffold; MUI consomme les alias de tokens. Tables adaptatives, sections à règles, états chargement/erreur/vide/données, pagination d’audit conservée dans l’URL, français/arabe RTL.
- **Finish** · F1–F26 répondus dans le stamp de `src/styles/admin.css`; liens/surfaces/rayons/largeur hérités de l’app, chiffres tabulaires, mêmes actions principales, titres vérifiés aux captures 375/1280/1440/1920.
- **Waivers** · aucun.
- **Sweep** · `/admin`, `/admin/queue`, `/admin/audit`, cinq rendus par écran; 0 FAIL, 0 REFLEX, 0 WARN après correction de la représentation zéro et de la sémantique de liste. Capture avec session du backend local; bootstrap de capture temporaire retiré.
- **Finish review** · subagent : `fix`, 1 constat corrigé puis recapturé; total réel mis en évidence, décision finale `ship`.

### Vérifications F6

- `npm run build` — réussi. Avertissements non bloquants de Rollup sur les annotations Zod et le chunk JavaScript initial dépassant 500 kB.
- `npm test` — 24 tests réussis sur 6 fichiers; les 4 tests F6 couvrent zéro réel, validation, motif obligatoire/refus et données consultatives/pagination.
- Hallmark `sloplint --render --url` — propre sur les 3 routes ADMIN, 15 captures (375 pleine page, 1280×800, 1440×900, 1920×1080 et 1440 pleine page par route).

### F7 · messagerie temps réel (optionnelle)

- **Périmètre** · amélioration du fil de messages existant, sans nouvel écran ni changement de backend.
- **Contrat (état initial F7, remplacé depuis par ARR-06)** · WebSocket brut `ws(s)://<hôte>/ws/messages?token=<accessToken>`; trame entrante `SUBSCRIBE` avec `bookingId`, accusé `SUBSCRIBED`, messages diffusés sous `MESSAGE`. Le token était l’access token, jamais le refresh token. Voir la section ARR-06 ci-dessous pour le contrat courant.
- **Flux** · le frontend s’abonne comme TENANT ou OWNER; les trames `MESSAGE` du booking courant sont dédupliquées dans la vue et l’historique REST correspondant est invalidé. L’envoi reste `POST /api/v1/messages`, que le serveur diffuse aux abonnés; le canal WebSocket en panne n’empêche donc pas l’envoi. ADMIN garde sa lecture REST et ne s’abonne pas.
- **État** · connexion, souscription, déconnexion et action de reconnexion sont accessibles en français/arabe. Les messages reçus sont conservés temporairement en mémoire d’écran (20 maximum) pour rester visibles même si la page d’historique courante est antérieure.
- **Picks** · continuité Wayfind; aucune nouvelle page ou décision d’identité. Le statut temps réel reprend le texte d’aide existant; aucune donnée conversationnelle fictive.
- **Tests** · deux tests client de protocole (authentification, souscription, filtrage booking, erreur/fermeture) et un test d’intégration UI (broadcast entrant, envoi REST inchangé), réécrits depuis pour le ticket ARR-06.

### Vérifications F7

- `npm run build` — réussi; avertissements Rollup non bloquants pour annotations Zod et chunk initial supérieur à 500 kB.
- `npm test` — 27 tests réussis sur 8 fichiers à la livraison F7 ; **28 tests** sur 8 fichiers depuis ARR-06 (3 tests de protocole dont le ticket).
- Hallmark `sloplint --render` — scan statique 0 FAIL, 0 REFLEX, 0 WARN avec les feuilles partagées. Le rendu URL est sauté : F7 ne livre pas de nouvel écran.

### ARR-06 — ticket WebSocket (livré et validé)

Date : 2026-11-27. Suite à l'arbitrage humain (backend **D-015**), la dette de sécurité F7 est soldée dans la même étape que le backend.

- **Contrat courant** · `POST /api/v1/ws/ticket` avec l'access token en `Authorization: Bearer` renvoie `{ ticket, expiresAt }` ; le socket est ensuite ouvert sur `ws(s)://<hôte>/ws/messages?ticket=<ticket>`. Le ticket est signé côté backend, à usage unique et valable 60 s. Plus aucun JWT ni en-tête Bearer dans l'URL ni au handshake ; `?token=` est refusé par le serveur (`1008 UNAUTHENTICATED`).
- **Code** · `src/api/client.ts` ajoute `WebSocketTicket` et `socketApi.ticket(token)` ; `src/api/messagesSocket.ts` demande le ticket avant `new WebSocket(...)`, conserve la signature `openMessagesSocket(bookingId, accessToken, callbacks)` et garde le repli REST. Aucune page n'a été modifiée (`OperationsPages.tsx` inchangé).
- **Flux dégradé** · échec du ticket (401/expiré), erreur protocolaire ou fermeture serveur appellent `onUnavailable()` sans ouvrir de socket ; l'envoi continue de passer par `POST /api/v1/messages`.
- **Tests** · `src/api/messagesSocket.test.ts` (3 tests) vérifie l'en-tête `Bearer` sur la requête de ticket, l'URL `?ticket=` sans `?token=`, la souscription, le filtrage `bookingId`, la panne de ticket et la fermeture ; `MessagesLive.test.tsx` et `OperationsPages.test.tsx` distinguent désormais la requête de ticket de l'envoi REST.
- **Vérifications** · `npm test` : **28 tests réussis sur 8 fichiers** ; `npm run build` réussi (avertissements Rollup non bloquants sur Zod et le chunk > 500 kB).
- **Validation** · **validée le 2026-11-27 par l'humain (« passer »)**. Passage à F8 ; l'étape frontend des photos reste hors périmètre.

### En attente

- F7, ARR-06, F8 et ARR-04 livrés et validés (`passer` le 2026-11-27). ARR-05 (traitement ADMIN) reste à faire.

---

## Audit post-F7 — points manquants identifiés (NON IMPLÉMENTÉS)

Date : 2026-11-27. Constats issus de la revue du code livré F1–F7. Les éléments ci-dessous décrivent l'état **avant F8** : les points A et B sont traités dans la section F8 ci-dessous ; le point C reste à faire. Le déroulé et le prompt sont dans `frontendWeb/docs/FRONT_PROMPT_F8.md`.

### A. Design et couleurs — frontend seul

- [ ] Coque applicative unique absente : le header est réécrit cinq fois (`AccessPages.tsx:15`, `ListingsPages.tsx:24`, `OwnerPages.tsx:40`, `TransactionsPages.tsx:39`, `OperationsPages.tsx:33`). Créer un composant `AppShell` partagé.
- [ ] Quatre identités visuelles coexistent : turquoise `oklch(43% 0.13 194)` + Segoe UI (auth/recherche), `#0B1F3A` + cobalt + rayons 6–8 px (propriétaire), Wayfind cobalt + monospace + rayons 0 (réservations/visites), Wayfind cobalt + monospace + rayons 4 (paiements/messages/admin).
- [ ] Aucun token de marque dans `tokens.css` : `#0B1F3A` n'existe que dans `owner.css:18`.
- [ ] Monospace appliquée aux textes longs et à l'arabe : la réserver aux identifiants, dates et montants.
- [ ] Statuts sans sémantique : `owner.css:115-116` donne le même accent à `pending` et `published`, le rouge à `refused`/`suspended`. `--color-success` est défini mais jamais utilisé.
- [ ] `theme.ts` ne définit pas `direction` : le RTL MUI reste incomplet malgré `document.dir` positionné dans `main.tsx:28`.
- [ ] `base.css:3` référence `var(--space-3xl)` qui n'existe pas (`tokens.css` s'arrête à `--space-2xl`) : `scroll-padding-top` est ignoré.
- [ ] Textes codés en dur en français alors que l'interface est en arabe : `ListingsPages.tsx:144,166` (attributs `alt`) et `AccessPages.tsx:63` (« Compte créé. »).

### B. Fonctions — frontend seul

- [ ] Aucune route `/` : le visiteur est redirigé vers `/login` (`main.tsx:45`). Créer une landing publique statique.
- [ ] Pas de page 404 dédiée : le joker `*` renvoie vers la connexion.
- [ ] Purge incomplète à la déconnexion : `AuthContext.tsx:30` supprime seulement `logetd.session`, pas `logetd.tenant-bookings.*`, `logetd.tenant-visits.*` ni `logetd.owner-listings.*`.
- [ ] `framer-motion` inutile : une seule `<motion.section initial={false}>` sans animation (`AccessPages.tsx:35`).
- [ ] Recharts importé statiquement dans `AdminPages.tsx:9` : à charger paresseusement avec la route ADMIN (bundle initial ~1,37 Mo).

### C. Fonctions — nécessitent une étape backend (arriéré `TASKS.md` ARR-01 à ARR-06)

- [ ] Historique réservations/visites : registres navigateur et notes `bookingRegistryNote` / `visitRegistryNote` (`TransactionsPages.tsx:69,147`).
- [x] ~~Photos d'annonces : une seule image Wikimedia illustrative sur toutes les fiches (`ListingsPages.tsx:13,144,166`) ; aucune route de lecture serveur~~ — traité dans l'étape ARR-04 ci-dessous.
- [ ] Édition d'annonce : `PUT /listings/{id}` existe côté API mais aucun écran ; le parcours propriétaire s'arrête à « Awaiting review » (`OwnerPages.tsx:87`).
- [ ] Traitement admin des signalements et paiements en retard : file consultative, seules les annonces `PENDING` ont des actions.
- [ ] Compte et assistance : profil, mot de passe oublié, vérification téléphone, aide/CGU — hors contrat Phase 1.
- [x] ~~Ticket WebSocket court plutôt que le JWT dans l'URL (`?token=`)~~ — livré dans l'étape ARR-06 (section ci-dessus), hors F8.

### D. Qualité

- [ ] Audit accessibilité complet : navigation clavier, lecteur d'écran, contraste et RTL sur téléphone (les attributs ARIA de base sont déjà en place).
- [x] ~~Rejouer `npm run build`, `npm test` et le sweep Hallmark après F8~~ — voir « Vérifications » dans la section F8 ci-dessous.

### Consignation

- Ces constats sont antérieurs à F8 : les points A, B et la revérification D y sont traités ; le point C reste en arriéré. Une seule étape à la fois, arrêt et validation humaine (`passer`) avant toute modification de code.
- Journaux mis à jour : `backendWeb/logEtd/docs/03-tasks/TASKS.md` (arriéré ARR-01 à ARR-06) et le présent fichier.

---

## F8 — cohérence visuelle et entrée publique (livrée et validée)

Date : 2026-11-27. Étape strictement frontend : `backendWeb/` est resté en lecture seule. Aucune route API n'a été ajoutée ni simulée, aucune donnée métier inventée.

### Périmètre livré

- **Coque unique** · `src/shell/AppShell.tsx` possède le wordmark, l'utilisateur connecté, la bascule de langue, la déconnexion et la navigation par rôle. Les cinq headers locaux (auth, recherche, propriétaire, réservations/visites, opérations/admin) l'utilisent. `aria-current`, `aria-label` et le focus visible sont conservés ; `AppShell.test.tsx` couvre la navigation par rôle et la purge des clés `logetd.*`.
- **Palette et typographie** · `src/styles/tokens.css` porte désormais `--color-brand` (`#0B1F3A`), l'accent cobalt unique, l'échelle neutre et les statuts sémantiques `--color-status-{neutral,pending,success,refused}` avec fonds lisibles ; `--color-success` est enfin consommé. `--font-display`/`--font-body` sont en sans empattement, y compris pour l'arabe ; `--font-outlier` (monospace) est réservé aux identifiants, dates, montants et codes avec `tabular-nums`. Les feuilles `app.css`, `owner.css`, `transactions.css`, `operations.css`, `admin.css`, `listings.css` et `public.css` consomment les tokens communs. `--space-3xl` a été ajouté et `base.css:3` corrigé. Aucune couleur littérale n'a été introduite hors des tokens.
- **Thème MUI et RTL** · `src/theme.ts` utilise `createTheme({ cssVariables: true, direction })`. `light`, `dark` et `contrastText` sont fournis explicitement depuis les tokens, car MUI ne décompose pas `var()` : cela supprime l'erreur `Unsupported var(--color-accent) color` de `alpha()`. `palette.primary.main` reste `var(--color-accent)` (invariant imposé par le test). `?lang=ar` est accepté dans `LanguageDirection` pour produire les captures RTL. Les avertissements MUI `palette.*Channel` restent non bloquants dans `npm test`.
- **Entrée publique** · la route `/` est statique (`src/pages/PublicPages.tsx`) : présentation, public visé, trois étapes « trouver / visiter / louer avec des preuves », CTA vers `/register` et `/login`, sans appel API ni chiffre ou annonce inventé. La même photo Wikimedia que celle utilisée auparavant est copiée localement dans `public/photos/` (`home-study-960.jpg`, `home-study-1280.jpg`) pour satisfaire le gate Hallmark 76 sans changer d'illustration ; le crédit figure dans le footer, dans `index.html` (meta) et dans `data-photo-credit`.
- **404 et session** · le joker `*` pointe désormais vers `NotFoundPage` ; `PublicOnly` est inchangé pour `/login` et `/register`. `AdminPages` est chargé par `React.lazy` + `Suspense`, donc Recharts sort du bundle initial. `framer-motion` a été supprimé. `AuthContext` purge toutes les clés `logetd.*` des deux stockages au logout.
- **i18n et dette** · les `alt` des fiches, le message « Compte créé. » et la source de la photo viennent de `i18n.ts` en français et en arabe. Les doublons non référencés `frontendWeb/tokens.css` et `frontendWeb/base.css` ont été retirés.

### Décisions de design

- Une seule famille sans empattement pour la lecture, les formulaires et l'arabe ; monospace uniquement pour les données techniques et `tabular-nums` pour les chiffres.
- Un seul bouton principal par écran, conservé depuis F1–F7 ; les statuts se distinguent par la couleur **et** le libellé, sans redéfinir `paper`, `ink`, `accent` ou `font` dans les feuilles de pages.
- MUI consomme les alias CSS des tokens plutôt que des couleurs en dur ; le RTL est piloté par `i18n.language` et appliqué au thème comme au `document.documentElement`.

### Vérifications

- `npm test` — **32 tests réussis sur 10 fichiers** (28 avant F8 ; +2 pour `AppShell`, +2 pour la landing/404).
- `npm run build` — réussi. Chunk initial **814,21 kB** (gzip 248,02 kB) contre 924,07 kB avant F8 ; `AdminPages-Ccjw5beo.js` **433,47 kB** (gzip 124,32 kB) désormais séparé ; CSS 54,20 kB. Avertissements Rollup non bloquants sur les commentaires Zod et le seuil de 500 kB.
- Hallmark statique — `sloplint src --genre modern-minimal --scope app --json` : **0 FAIL, 0 REFLEX, 0 WARN**, 1 `ANSWERED` (F7, réponse historique conservée).
- Hallmark rendu — 6 URL (`/`, `/login`, liste locataire, liste propriétaire, tableau de bord ADMIN, liste locataire en arabe), **30 captures** (375 pleine page, 1280×800, 1440×900, 1920×1080 et 1440 pleine page par URL), même rapport : 0 FAIL, 0 REFLEX, 0 WARN. Le harnais temporaire `hallmark-session.html` (session simulée, réponses API vides et honnêtes) n'a servi qu'aux captures ; il a été supprimé ensuite, comme le serveur de dev.

### Rapport RTL et contournement de capture

- `?lang=ar` produit bien `dir="rtl"` et `lang="ar"` avec les libellés arabes, sans erreur console, sur un formulaire et une liste simulés dans le harnais.
- Bug de capture identifié : le `fullPage` de Chrome en RTL sur une page dont la hauteur vaut exactement le viewport (`/login?lang=ar` et `/register?lang=ar` à 375×800) produisait une image blanche de 4,3 Ko, alors que le DOM est correct et que la capture viewport fait 23 Ko. Aucun hack applicatif n'a été retenu : la preuve RTL 375 reste la liste du locataire (375×1721, 42,6 Ko) et l'URL courte a été retirée du sweep. C'est un artefact d'outil de capture, pas un défaut d'affichage.

### Reste hors périmètre

- L'historique réservations/visites, l'édition d'annonce, le traitement admin des signalements et paiements en retard, le profil et la récupération de mot de passe restent en arriéré. La lecture authentifiée des photos est désormais livrée dans la section ARR-04 ci-dessous ; ARR-05 nécessite toujours une étape backend puis une étape frontend dédiée.

### Validation

- Livré le 2026-11-27 et **validé le 2026-11-27 par l'humain (`passer`)**. Aucun commit ni push n'a été effectué pendant cette étape.

---

## ARR-04 — lecture des photos d'annonces (frontend, livrée)

Date : 2026-11-27. Étape strictement frontend lancée après validation de F8 : `backendWeb/` est resté en lecture seule. Le contrat consommé est celui livré par l'étape backend ARR-04 (`backendWeb/logEtd/docs/05-api/API_ENDPOINTS.md`) ; aucune route n'a été simulée dans le code applicatif et aucune donnée métier n'a été inventée.

### Périmètre livré

- **Contrat** · `ListingSummary.photoUrl` et `ListingDetail.photos[]` contiennent des URLs relatives `/api/v1/listings/{id}/photos/{photoId}` (ex-`photoPath`/`path`, désormais `url`). Le nom de fichier de stockage n'est jamais affiché ni deviné ; le tri du serveur est conservé.
- **Client API** · `src/api/client.ts` ajoute `photosApi.list` et `apiBlobRequest`. La garde `PHOTO_URL_PATTERN` refuse toute URL absolue ou hors route documentée : le Bearer n'est jamais envoyé à un autre domaine. Les 401/403 suivent le comportement central (`logetd:unauthorized` / `logetd:forbidden`) ; un 404 remonte un état d'erreur local sans exposer le message serveur.
- **Composant protégé** · `src/photos/ProtectedPhoto.tsx` récupère les octets avec `fetch`, `Authorization: Bearer` et `cache: 'no-store'`, puis les affiche via `URL.createObjectURL`. L'URL objet est révoquée au démontage et à chaque changement de photo. Trois états honnêtes — chargement, échec, absence — sans image de substitution.
- **Recherche et fiche** · vignette réelle sur chaque ligne de résultat ; la fiche affiche la galerie renvoyée par l'API (photo principale puis vignettes), le nombre de photos et des `alt` numérotés traduits fr/ar. Le stand-in Wikimedia d'annonce, sa légende « illustrative » et son crédit ont été retirés. La photo de la landing reste inchangée et créditée.
- **Espace propriétaire** · l'étape photos lit les photos déjà enregistrées par la route protégée, les affiche avec le badge « Extérieure » quand le DTO le déclare, et invalide le cache `listing-photos` après upload. Le compteur inclut les photos serveur ; l'envoi multipart reste inchangé.
- **i18n et style** · clés fr/ar ajoutées : `photosLoading`, `photosLoadError`, `noListingPhoto`, `listingPhotos`, `ownerSavedPhotos`, `photoExteriorBadge`, `listingPhotoAlt`, `listingThumbnailAlt`. Couleurs, rayons et espacements viennent des tokens existants, sans literal hors tokens.

### Décisions

- Pas d'URL signée ni de `<img src>` nu : ce dernier ne transporte pas l'en-tête Bearer exigé par le backend (D-013).
- Aucune URL distante acceptée comme `photoUrl` : la garde protège le jeton et empêche le chargement d'une ressource externe.
- La visibilité des annonces non publiées reste décidée par le backend (propriétaire ou ADMIN) ; le frontend n'escalade pas et affiche un état d'erreur.

### Vérifications

- `npm test` — **39 tests réussis sur 11 fichiers** (32 avant ARR-04). Le nouveau `src/photos/ProtectedPhoto.test.tsx` couvre l'en-tête Bearer, `cache: 'no-store'`, la révocation des URLs objets, l'absence de photo, l'erreur serveur et le refus d'une URL absolue ; `ListingsPages.test.tsx` et `OwnerPages.test.tsx` couvrent la vignette protégée, la galerie réelle, l'absence/erreur de photo et les photos enregistrées côté propriétaire.
- `npm run build` — réussi. Chunk initial **816,94 kB** (gzip 248,47 kB), CSS **55,94 kB**, `AdminPages` **433,47 kB** séparé. Avertissements Rollup (commentaires Zod, seuil 500 kB) et MUI `palette.*Channel` non bloquants.
- Hallmark statique — `sloplint src --genre modern-minimal --scope app --json` : **0 FAIL, 0 REFLEX, 0 WARN**, 1 `ANSWERED` (F7, réponse historique conservée).
- Hallmark rendu — 6 URL (`/`, recherche, fiche d'annonce, photos propriétaire, `/admin`, recherche en arabe), **30 captures**, **0 FAIL / 0 REFLEX / 0 WARN** après correction de deux constats : titre de ligne à 375 px (vignette 48 px et `--text-md`) et débordement de `figure.detail-photo` à 375 px (`width: 100%`, `min-height: 0`). Le harnais de capture temporaire a été supprimé et le serveur de dev arrêté.

### Validation

- Livré le 2026-11-27 et **validé le 2026-11-27 par l'humain (`passer`)**. Aucun commit ni push n'a été effectué pendant cette étape ; la prochaine étape sera choisie avant tout nouveau travail.

---

## CARTE — Carte géographique réelle (livrée — frontend)

Date : 2026-11-28. Dépend du livrable backend `CARTE` ci-dessus. La carte apparaît dès l'ouverture du site (`/`) et pendant la recherche (`/listings`). Outils gratuits : Leaflet et tuiles OpenStreetMap ; aucun Mapbox ni Google Maps. L'image de référence `image.png` n'étant pas lisible par l'agent, aucun style n'a été recopié depuis elle : le rendu a été contrôlé par les captures Hallmark ci-dessous, sans comparaison pixel avec cette image.

### Tâches frontend

- [x] Dépendances : `leaflet` et `@types/leaflet` sans `react-leaflet` (version incompatible avec React 19) ; import dynamique et feuille de style Leaflet chargés uniquement avec la carte, via `src/map/LazyListingsMap.tsx` + `Suspense`.
- [x] Composant partagé `src/map/ListingsMap.tsx` : initialisation Leaflet, calque de tuiles OSM avec attribution obligatoire, marqueurs themés depuis les tokens, popups accessibles au clavier et états chargement/erreur/vide honnêtes. Aucun Bearer n'est envoyé au serveur de tuiles.
- [x] Landing `/` : carte OSM visible dès l'ouverture, alimentée par `GET /api/v1/listings/map` seulement lorsqu'un token est présent ; sinon message honnête `mapLoginNotice`, sans pin factice. Aucun point n'est affiché quand l'API renvoie `[]`.
- [x] Recherche `/listings` : vue liste + carte. Les filtres existants continuent de piloter TanStack Query ; le déplacement de la carte écrit une bbox arrondie à 3 décimales dans l'URL avec `setSearchParams(..., { replace: true })`, gardée contre la boucle URL → carte → URL par `sameBounds` ; un clic sur un marqueur sélectionne la ligne sans ouvrir la fiche automatiquement, et le lien de fiche conserve les filtres.
- [x] Fiche `/listings/:id` : carte compacte avec le point arrondi du logement et retour vers la recherche ; si le logement n'a pas de coordonnées, la carte reste visible avec `mapNoPosition`. L'adresse exacte n'apparaît pas sur la carte publique.
- [x] Espace propriétaire : sélecteur de position sur carte (clic ou déplacement du marqueur) dans le formulaire d'annonce, validation Zod des bornes et de la paire latitude/longitude, envoi au backend et réouverture de la position enregistrée.
- [x] i18n fr/ar RTL : libellés de carte, attribution, popups, états vides/erreur, bascule `dir=rtl` du panneau liste/carte et des contrôles.
- [x] Hallmark : aucune couleur littérale hors `tokens.css` et thème MUI ; marqueurs et contrôles intégrés aux stamps existants ; captures 375/1280/1440/1920 + RTL sans FAIL/REFLEX/WARN. En tests, Leaflet est stubé globalement (jsdom ne rend pas la carte) ; les captures utilisent des tuiles OSM live et des réponses API honnêtes via un harnais temporaire supprimé après coup.
- [x] Tests Vitest/Testing Library : mock de Leaflet, rendu de la landing, mise à jour des `searchParams` au déplacement, sélection d'un marqueur, états vide/erreur, fiche compacte, validation du formulaire propriétaire (paire et bornes) et vérification RTL.
- [x] Performance : carte chargée en `lazy` + `Suspense`, listeners libérés au démontage ; taille du build vérifiée (voir ci-dessous).

### Décisions

- Leaflet direct plutôt que `react-leaflet` : évite une dépendance dont la version ne suit pas React 19 et garde le contrôle des listeners Leaflet.
- Tuiles OSM chargées par `L.tileLayer` sans option `headers` : l'en-tête `Bearer` reste exclusivement sur les appels backend ; des tests vérifient qu'aucun appel `fetch` ne vise `tile.openstreetmap.org`.
- Coordonnées publiques arrondies à 3 décimales par le backend, jamais l'adresse exacte ; `MONASTIR_VIEW` n'est qu'un centre de vue, pas une position d'annonce.
- Bbox dans l'URL de recherche plutôt qu'un état local only : le lien reste partageable sans boucle de mise à jour.

### Vérifications

- `npm test` — **56 tests réussis sur 12 fichiers** (39 avant CARTE), dont landing sans fuite Bearer, bbox et `sameBounds`, sélection de marqueur, états vides/erreur, fiche compacte, picker propriétaire et validation Zod, RTL.
- `npm run build` — réussi. Chunk initial **826,06 kB** (gzip 251,06 kB) ; `ListingsMap` séparé en **152,79 kB** de JS (gzip 44,60 kB) et **19,82 kB** de CSS (gzip 7,60 kB) ; CSS initial **57,79 kB** (gzip 9,20 kB) ; `AdminPages` **433,47 kB** séparé. Avertissements Rollup non bloquants sur les commentaires Zod et le seuil de 500 kB.
- Hallmark statique — `sloplint src --genre modern-minimal --scope app --json` : **0 FAIL, 0 REFLEX, 0 WARN**, 1 `ANSWERED` (F7, réponse historique conservée).
- Hallmark rendu — 6 URL (`/` fr/ar, `/listings` fr/ar, `/listings/10` fr, `/owner/listings/new` ar), **30 captures** (375, 1280×800, 1440×900, 1920×1080 et 1440 pleine page), **0 FAIL / 0 REFLEX / 0 WARN** après correction de trois constats : `white-space: nowrap` sur `.logout-control`, titre de ligne ellipsé et marqueur de champ remplacé par un `section role="group"`. Le harnais temporaire `hallmark-session.html` a été supprimé et le serveur de dev arrêté.

### Validation

- Livré le 2026-11-28. Aucun commit ni push n'a été effectué pendant cette étape ; les modifications restent dans l'arbre de travail.

## DESIGN

Date : 2026-11-28. Refonte frontend appliquée selon `FRONT_DESIGN_PROMPT.md` avec Hallmark (`modern-minimal`). Le backend, les routes et contrats API, ainsi que la logique métier n’ont pas été modifiés dans cette étape.

### Décisions visuelles et assets

- Accueil : scène nuit pleine hauteur avec photos locales NightMode, carrousel lent contrôlable (pause/reprise/précédente/suivante), recherche rapide qui écrit uniquement les paramètres de recherche existants, puis carte Leaflet réelle, parcours en trois étapes et pied de page.
- Catalogue, fiche, propriétaire et admin : registre clair Paper/Plinth, Graphite pour le texte et l’action principale, Linen pour la sélection et un token bleu éditorial pour un accent limité. Les anciens noms de tokens sont conservés comme alias sémantiques, ce qui aligne toutes les feuilles existantes sans changer leur logique.
- Registre nuit : Espresso, crème chaude, Amber Forge, contrôles en pilules et surfaces à 6 px. Les commandes du carrousel héritent du sens de lecture RTL.
- `backgroundImages/LightMode/` a été vérifié vide. Les six JPEG NightMode sont copiés dans `public/backgrounds/night/`. Quatre photos réelles issues de `imagesForHouses/house1..house4` (AVIF) forment le fallback documenté dans `public/backgrounds/light/`; les écrans actuels n’utilisent pas un faux hero clair.
- Le carrousel expose une image décorative à la fois (`alt` vide, `aria-hidden`), ne précharge que la suivante, respecte `prefers-reduced-motion`, et garde ses commandes utilisables. Les tuiles OSM restent chargées par Leaflet sans Bearer ; l’attribution reste dans la carte.
- Le thème Hallmark retenu est Rim pour le registre nuit, adapté au contexte local par les assets Monastir déjà fournis. Le registre clair reprend la consigne paper/plinth. Les familles de substitution par rôle sont déclarées dans les tokens ; le projet n’ajoute aucune police payante.

### Livrables

- [x] `src/public/BackgroundCarousel.tsx` + feuille CSS tokenisée et six images locales.
- [x] `src/pages/PublicPages.tsx` et `src/styles/public.css` refaits; la carte sur `/` reste la vraie carte Leaflet.
- [x] `tokens.css` et `theme.ts` consomment les rôles sémantiques communs; les styles de pages consomment les aliases conservés.
- [x] Clés françaises et arabes ajoutées pour la scène, ses contrôles et la recherche.
- [x] Tests du carrousel : changement automatique, pause/reprise, mouvement réduit, commandes RTL ; les tests carte vérifient la requête backend authentifiée et l’absence d’appel fetch aux tuiles.

### Vérifications

- `npm test` — **60 tests réussis sur 13 fichiers**.
- `npm run build` — réussi. Chunk initial **832,33 kB** (gzip 252,99 kB) ; carte Leaflet isolée (**153,32 kB JS**, gzip 44,85 kB; **24,26 kB CSS**, gzip 8,67 kB) ; CSS initial **65,52 kB** (gzip 10,52 kB) ; admin isolé **433,47 kB** (gzip 124,32 kB). Rollup signale le chunk initial supérieur à 500 kB et deux commentaires `@__PURE__` tiers dans Zod.
- Sweep statique demandé — **0 FAIL / 0 REFLEX / 0 WARN**. Les findings `ANSWERED` sont des contrôles de finition et le slot de familles système déclaré reste `WAIVED`.
- Sweep rendu des six parcours (`/` fr/ar, `/listings` fr/ar, `/listings/100` fr, `/owner/listings/new` ar), aux largeurs 375/1280/1440/1920 plus 1440 pleine page : **30 captures, 0 FAIL / 0 REFLEX / 0 WARN**. Un WAIVED documenté (familles gratuites de remplacement des cinq rôles typographiques nommés) et trois constats de finition ANSWERED.
- Aucun commit ni push.
## CARTE — rapprochement visuel avec la référence HotPads

Date : 2026-11-28. La référence montre une carte sombre, des marqueurs logement orange/teal, une fiche annonce sur sélection et un contrôle de zoom. Conserver Leaflet + tuiles OpenStreetMap pour éviter Google Maps, Mapbox et tout fournisseur payant. Aucun service externe de style ou clé API n'est ajouté.

### Tâches frontend

- [x] Donner un rendu nuit au fond OSM standard par filtre CSS appliqué aux seules tuiles ; l'attribution reste lisible et les marqueurs ne sont pas filtrés.
- [x] Remplacer le point circulaire par une épingle logement accessible au clavier, distinguer l'annonce sélectionnée et afficher sa photo protégée, son quartier/ville, son prix et le lien vers sa fiche dans une carte superposée.
- [x] Garder zoom, déplacement, sélecteur propriétaire, états erreur/vide, affichage mobile et RTL fonctionnels.
- [x] Envoyer les critères visibles de recherche au endpoint carte pour éviter des marqueurs qui ne correspondent pas à la liste.
- [x] Ajouter un relief discret aux épingles et à la fiche sélectionnée, avec une animation légère et respect de prefers-reduced-motion.
- [ ] Ajouter le contour exact d'un secteur si un jeu de limites administratives libre correspondant à la ville de l'annonce est retenu ; ne pas dessiner de frontière approximative.
- [ ] Faire une revue visuelle dans un navigateur avec tuiles live ; régler le filtre de couleur si nécessaire.

### Coût et limites

- Aucun nouveau package et aucun compte/API key requis.
- Les tuiles OSM publiques sont gratuites à consulter selon leur politique, avec attribution, cache et usage humain normal ; disponibilité best-effort, sans SLA. Ne pas précharger des zones ni ajouter de mode hors-ligne.

### Vérification de la mise à jour visuelle

- [x] `npm test -- --run` : 56 tests réussis sur 12 fichiers ; les 18 tests carte/recherche ciblés réussissent après les derniers changements de filtres.
- [x] `npm run build` : TypeScript et Vite réussis. Avertissements Rollup préexistants sur commentaires Zod et chunk principal supérieur à 500 kB.

## RENTCOM — refonte « exactement comme rent.com » (livrée)

Date : 2026-11-28. Nouvelle direction esthétique demandée par l'utilisateur. Elle **remplace** la direction Moooi / Abetterlou / Rim de la section `DESIGN` précédente ; seules les contraintes techniques, Hallmark, i18n/RTL et de préservation de la carte restent applicables. Le prompt exécuté est `frontendWeb/docs/FRONT_RENTCOM_PROMPT.md`.

### Décisions visuelles et tokens

- Coque : header noir mesuré 60 px, Inter 14 px/700 blanc, pastille favoris `#373839` radius 100 px ; container 1200 px et home 1325 px. Aucun logo, texte ni asset propriétaire de rent.com n'est copié ; le wordmark reste `logEtd`.
- Typographie : h1 40 px/400 et h2 40 px/500, tracking `-0.8px` ; CTA primaire `#4561EC`, 16 px/600, hauteur 40 px, radius 4 px, hover `#22389C`. Un seul principal par écran.
- Surfaces : `#F4F6FF` (footer), `#F5F5F6` (filtres), `#FFFFFF`, diviseurs `#E5E5E8`, encre `#17181C` / `#373839`, texte secondaire `#58585A`. Échelle de radius strictement 2/4/6/8/10/100 px.
- Cartes : radius 10 px, bordure `#BEBEC4`, photo ratio 5/3, panneau d'information sombre `#17181C`, badge lime `#C1E27E` uniquement si issu d'une donnée réelle, prix en `tabular-nums`. Le respect de la lisibilité Hallmark impose une bordure `--color-text-secondary` sur les champs et une hauteur minimale de 32 px aux champs MUI.
- Palette et familles déclarées une seule fois dans `src/styles/tokens.css` ; `src/theme.ts` consomme les mêmes tokens. Aucune police payante ni distante ; `GT Flexa` reste un nom de rôle avec repli Inter local.

### Assets et données

- `public/backgrounds/night/` : six JPEG locaux existants ; `backgroundImages/LightMode/` est vide, donc `public/backgrounds/light/` utilise quatre JPEG réels convertis depuis `imagesForHouses/house1..house4` (les AVIF sont refusés par le backend).
- Carrousel : une seule image visible à la fois, fondu lent, préchargement de la suivante seulement, pause/reprise, précédent/suivant, indicateur de position, `prefers-reduced-motion`, fr/ar et RTL.
- Annonces `100`–`103` réelles et publiées, photos protégées, quartier/ville et coordonnées publiques arrondies. Aucun avis, note, témoignage ou badge inventé. Leaflet conserve les tuiles OpenStreetMap avec attribution ; le Bearer ne part que vers `/api/v1/...`, jamais vers le serveur de tuiles.

### Livrables

- [x] `src/pages/PublicPages.tsx` et `src/styles/public.css` reconstruits : héro photographique, recherche à searchParams supportés, trois guides locataire, carte Leaflet réelle et footer.
- [x] `src/public/BackgroundCarousel.tsx` + `background-carousel.css` et les huit images locales.
- [x] `src/styles/tokens.css`, `src/theme.ts`, `src/styles/public.css`, `src/styles/app.css`, `src/styles/listings.css` et `src/styles/owner.css` alignés sur le système mesuré.
- [x] Clés fr/ar ajoutées dans `src/i18n.ts`, y compris les contrôles du carrousel et le RTL.
- [x] Tests Vitest du carrousel, de la recherche, des cartes `100`–`103` et de l'absence d'en-tête d'autorisation vers les tuiles OSM.

### Vérifications

- `npm test -- --run` — **61 tests réussis sur 13 fichiers**. Le test du héro cible son propre `region` car le lien « Explorer les logements » existe aussi dans le pied de page.
- `npm run build` — réussi. Chunk initial **843,24 kB** (gzip 255,60 kB) ; carte Leaflet isolée (**153,32 kB JS**, gzip 44,85 kB ; **23,76 kB CSS**, gzip 8,55 kB) ; CSS initial **74,52 kB** (gzip 10,94 kB) ; admin isolé **433,47 kB** (gzip 124,32 kB). Avertissements Rollup préexistants sur deux commentaires `@__PURE__` dans Zod et le chunk initial supérieur à 500 kB ; avertissements MUI `palette.*Channel` dans les tests, non bloquants.
- Sweep statique — **0 FAIL / 0 REFLEX / 0 WARN** (38 fichiers), 7 `WAIVED` documentés pour le noir mesuré et 1 `ANSWERED`.
- Sweep rendu — six URL (`/` fr/ar, `/listings` fr/ar, `/listings/100` fr, `/owner/listings/new` ar), **30 captures** (375, 1280×800, 1440×900, 1920×1080 et 1440 pleine page), **0 FAIL / 0 REFLEX / 0 WARN** après correction de trois constats réels : bordures de champs sous 3:1 sur `/listings` et au parcours propriétaire, champs MUI à 24 px et titres de lignes repliés à 320 px. 7 `WAIVED` et 3 `ANSWERED` documentés.
- Revue programmatique des styles calculés sur les six URL : header 60 px noir, liens Inter 14 px/700, h1 40 px/400 et h2 40 px/500, CTA `#4561EC` 16 px/600 40 px radius 4 px, cartes radius 10 px/bordure `#BEBEC4`/photo 5:3/panneau sombre, footer `#F4F6FF`, **une seule image** de carrousel visible en `prefers-reduced-motion`, carte Leaflet et tuiles `tile.openstreetmap.org`, `dir="rtl"` sur les URL arabe, annonces `100`–`103` visibles.
- Harnais temporaire `hallmark-session.html` supprimé après capture ; serveur Vite arrêté à l'issue de cette étape. Aucun commit ni push.

## POSTER — accueil noir/or/blanc (historique, remplacé sur l'accueil)

Date : 2026-11-28. Direction choisie par l'utilisateur : le PPTX noir/or/blanc `docs/Black Gold and White Modern House for Sale Instagram Post.pptx` a remplacé la direction rent.com **sur l'accueil uniquement**. Elle est conservée ici comme étape historique : la section **ACCUEIL STANDARD** ci-dessous garde la photographie et l'or comme décor du héros, mais retire la carte et le filtre du `/` et aligne le reste de la page sur le fond blanc commun. Le reste de l'application conserve le système rent.com décrit ci-dessus. Le backend, les routes et contrats API, la logique métier et les coordonnées publiques arrondies n'ont pas été modifiés.

### Décisions visuelles et assets

- Palette mesurée sur la maquette : fond `#100000` / `#1F2120`, or `#CB8A1F` / `#D9B65A` / `#FFD379`, papier `#FDFDFD`, encre `#2F2416`. Les tokens `--color-poster-*` et `--font-poster` sont déclarés dans `src/styles/tokens.css` ; le registre global rent.com reste inchangé.
- Typographie : titre serif uppercase (`Bodoni MT` → Georgia), eyebrow doré en casse de phrase, corps Poppins/Inter. Aucune police payante ni distante n'est ajoutée.
- Héro : scène d'affiche avec quatre photographies locales réelles `/backgrounds/light/house-1.jpg` à `house-4.jpg`, CTA or sur encre et barre de recherche sombre à filets dorés.
- Sections : annonces réelles `100`–`103` sur papier, guide locataire en bande charcoal avec compteurs dorés, carte Leaflet réelle, pied de page noir à filets dorés. Aucun chiffre, avis, témoignage, badge ou pin inventé.
- Le carrousel montre une seule image à la fois, respecte `prefers-reduced-motion` et garde des contrôles accessibles. Le fr/ar bascule `dir="rtl"` ; le Bearer ne part que vers `/api/v1/...`, jamais vers les tuiles OpenStreetMap.

### Livrables

- [x] `src/styles/tokens.css` : tokens poster ajoutés, sans bloc scoped polluant le registre global.
- [x] `src/styles/public.css` : transposition complète de l'affiche, règles limitées à `.public-home`, overrides CTA/hover/focus/badges/cartes/footer et ellipsis des titres d'annonces à 320 px en arabe.
- [x] `src/pages/PublicPages.tsx` : `heroScenes` remplacé par les quatre photos de maison locales et eyebrow aligné sur `t('header')`.
- [x] `src/public/background-carousel.css` et `src/public/BackgroundCarousel.tsx` : scrim, une image visible, contrôles et mouvement réduit conservés.
- [x] `.hallmark/log.json` : entrée `custom-poster` ajoutée en tête et validée par `JSON.parse` (9 entrées, `0/0/0`).

### Vérifications

- `npm test -- --run` — **61 tests réussis sur 13 fichiers**, dont les tests du héro, de la recherche, des annonces `100`–`103` et de la séparation Bearer API / tuiles OSM. Les avertissements MUI `palette.*Channel` sont préexistants et non bloquants.
- `npm run build` — réussi. Chunk initial **842,58 kB** (gzip **255,33 kB**) ; CSS initial **80,82 kB** (gzip **11,78 kB**) ; carte **153,32 kB JS** / **24,23 kB CSS** ; admin **433,47 kB**. Avertissements Rollup Zod/chunk préexistants, non bloquants.
- Sweep statique — **0 FAIL / 0 REFLEX / 0 WARN** sur 38 fichiers, 7 `WAIVED` documentés et 1 `ANSWERED`.
- Sweep rendu — six URL effectives (`/` fr, `/?lang=ar`, `/listings` fr/ar, `/listings/100` fr, `/owner/listings/new` ar), **30 captures** à 375, 1280×800, 1440×900 et 1920×1080 : **0 FAIL / 0 REFLEX / 0 WARN** après correction des titres d'annonces repliés à 320 px en arabe. 7 `WAIVED` et 1 `ANSWERED` documentés.
- Revue programmatique des styles calculés : h1 serif `Bodoni MT` 51,2 px/400 uppercase `#FDFDFD`, eyebrow `#FFD379` en casse de phrase, CTA `#CB8A1F` sur encre `#2F2416` (hover `#8A6828` + papier), champ de recherche papier sur fond sombre avec bordure `#D9B65A`, footer `#100000` et filet doré. Contrôle RTL/data : `dir="rtl"` et `lang="ar"`, liens `/listings/100` à `/listings/103`, une seule image de carrousel visible en `prefers-reduced-motion`, tuiles `tile.openstreetmap.org` sans `Authorization`.
- Harnais temporaire `hallmark-session.html` et script de revue supprimés ; serveur Vite arrêté. Le backend local préexistant lancé depuis IntelliJ n'a ni été arrêté ni redémarré. Aucun commit ni push.

## ACCUEIL STANDARD — page réelle, carte de recherche et galerie (livrée)

Date : 2026-11-28. Refonte historique demandée par l'utilisateur. Elle a remplacé sur `/` la direction POSTER décrite ci-dessus, tout en conservant ses photographies locales comme décor du héros. Elle est désormais supplantée par la section RIMBERIO PROPERTY ci-dessous. Le backend, les routes, les contrats API et les coordonnées publiques arrondies n'ont pas été modifiés.

### Décisions finales

- Accueil standard : ni carte ni formulaire de filtrage. Le héros garde le carrousel photographique noir/or, les actions mènent directement à `/listings` et à la publication ; le reste de la page est sur fond blanc avec des actions `#4561EC`. L'or n'est plus qu'un décor du héros et du pied de page.
- Annonces et chiffres : `100`–`103` sont sélectionnées depuis la vraie réponse API ; `#home-stats` affiche `totalElements`, le nombre de quartiers distincts parmi les annonces chargées et la somme des places de ces annonces. Aucun chiffre, avis, badge ou témoignage n'est inventé ; sans session, l'interface l'indique au lieu d'afficher des substituts.
- Recherche `/listings` : la carte Leaflet/OSM est masquée par défaut et chargée seulement à l'ouverture via « Explorer sur la carte » / « Masquer la carte ». Un clic sur une zone définit un périmètre d'exemples ; un simple `moveend` ne filtre plus. « Voir toute la ville » efface le périmètre. Les bounds `minLat`/`maxLat`/`minLng`/`maxLng` sont arrondis à trois décimales, conservés dans l'URL et rouvrent la carte. Le Bearer ne part que vers `/api/v1/...`, jamais vers les tuiles OpenStreetMap.
- Fiche d'une annonce : `PhotoGallery` rend **toutes** les photos protégées, chacune avec sa vignette et son `alt` distinct, précédent/suivant, agrandissement modal, Échap/flèches au clavier, focus rendu au déclencheur et sens inversé en RTL. Le nom visible des flèches est traduit, sans glyphe collé au libellé.
- Cohérence d'interface : transition de route en fondu keyée sur `location.pathname`, avec repli `prefers-reduced-motion` ; `dir="rtl"` et `lang="ar"` restent pilotés par la langue ; tous les contrôles gardent `:focus-visible`.

### Livrables

- [x] `src/pages/PublicPages.tsx` et `src/styles/public.css` : accueil sans carte ni filtre, annonces réelles, guide, statistiques API, CTA bleus et pied de page papier à filet doré.
- [x] `src/pages/ListingsPages.tsx` et `src/styles/listings.css` : carte à la demande, avis de zone, bouton « Voir toute la ville », galerie intégrée à la fiche.
- [x] `src/map/ListingsMap.tsx`, `src/map/geo.ts` et `src/styles/map.css` : `onAreaClick`, bbox cliquée arrondie via `roundCoordinate`, `ResizeObserver` + `window.resize` avec `invalidateSize({ pan: false })`, conteneur Leaflet à `width`/`height: 100%`.
- [x] `src/photos/PhotoGallery.tsx` et `src/styles/gallery.css` : vignettes, navigation, modal, clavier, focus et RTL.
- [x] `src/main.tsx` et `src/styles/app.css` : `AppRoutes` keyé sur le chemin et `.route-transition`.
- [x] `src/i18n.ts` : clés fr/ar de la carte, des stats et de la galerie, y compris `photoThumbAlt`, `photoPreviousShort` et `photoNextShort`.
- [x] Tests mis à jour : `PublicPages.test.tsx`, `ListingsPages.test.tsx`, `ListingsMap.test.tsx` et `PhotoGallery.test.tsx`.

### Vérifications

- `npm test -- --run` — **68 tests réussis sur 14 fichiers**. Avertissements MUI `palette.*Channel` préexistants et non bloquants.
- `npm run build` — réussi. Chunk initial **848,48 kB** (gzip **256,55 kB**) ; CSS initial **80,22 kB** (gzip **11,88 kB**) ; `ListingsMap` isolé (**154,04 kB JS** / gzip 45,07 kB ; **24,28 kB CSS** / gzip 8,75 kB) ; `AdminPages` isolé (**433,47 kB**). Avertissements Rollup sur les commentaires `@__PURE__` de Zod et le chunk supérieur à 500 kB, préexistants et non bloquants.
- Sweep statique final — **0 FAIL / 0 REFLEX / 0 WARN** sur 41 fichiers, 6 `WAIVED` documentés (noir mesuré du header et des badges) et 1 `ANSWERED`.
- Sweep rendu final — six URL effectives (`/` fr/ar, `/listings` fr/ar, `/listings/100` fr, `/owner/listings/new` ar), **30 captures** à 375, 1280×800, 1440×900, 1920×1080 et 1440 pleine page : **0 FAIL / 0 REFLEX / 0 WARN**, 6 `WAIVED` et 1 `ANSWERED`. Le premier passage avait signalé le faible contraste du focus sur les boutons de la galerie ; il a été corrigé par un anneau encre sur les contrôles posés sur photo et un anneau blanc dans la modale, puis confirmé.
- Harnais temporaire `hallmark-session.html` et fichiers de rapport supprimés ; serveur Vite arrêté. Le backend local préexistant sur `http://localhost:8082` n'a ni été arrêté ni redémarré. Aucun commit ni push.

## RIMBERIO PROPERTY — design du template appliqué à toute l'application (livré)

Date : 2026-11-28. Dernière demande : reproduire exactement le design de `docs/frontendStructure/Rimberio-Property` sur toute l'application logEtd, en remplaçant uniquement les photos Unsplash par les photographies locales du projet. Les directions POSTER et ACCUEIL STANDARD ci-dessus restent documentées comme étapes historiques.

### Décisions finales

- La feuille `src/styles/rimberio.css` reprend `App.css` du template à l'identique ; seules sont ajoutées les variables absentes du template (`--gold`, `--gold-hover`, `--bg-dark`, `--text-white`, `--text-muted`), les règles globales de son `index.css`, les ajustements RTL et les adaptations aux photos protégées.
- Les tokens partagés (`src/styles/tokens.css`) et le thème MUI (`src/theme.ts`) passent au registre du template pour tous les écrans : fond `#151616`, or `#D6A64C`, texte blanc, Montserrat, `color-scheme: dark`. Le contraste des actions reste `#151616` sur l'or.
- `HomePage` conserve la structure du template : navbar transparente, héros marbre avec découpe diagonale, badge de prix réel, titre `HOUSE / FOR / RENT`, quatre Property Features, galerie inclinée à trois photos locales, barre CTA/Contact, ligne dorée, pills de filtre, cartes et deux modales. La marque affichée est `logEtd / Property`, pas le nom fictif du template.
- Les annonces `100`–`103` viennent de `listingsApi.search` et leurs vignettes passent par `ProtectedPhoto` / `photosApi.bytes`, jamais par une URL d'image nue. Les prix sont affichés en millimes réels, sans maison ni tarif inventé.
- La modale « BOOK NOW » / « Louer » garde le design du template ; sa soumission continue vers `/tenant/bookings/new?listingId=...&placeId=...&startDate=...&endDate=...` et ne simule pas un envoi réussi. Sans annonce chargée, le CTA renvoie vers `/listings`.
- Les coordonnées fictives, numéros de téléphone, e-mails, avis, témoignages et statistiques du template ne sont pas repris. Le fr/ar, `dir="rtl"`, les contrôles accessibles et `prefers-reduced-motion` restent en place ; le Bearer ne part que vers `/api/v1/...`, jamais vers les tuiles OpenStreetMap ni Unsplash.

### Livrables

- [x] `src/styles/rimberio.css` : copie du CSS de référence, variables manquantes, global rules, RTL, photos API et mouvement réduit.
- [x] `src/styles/tokens.css` et `src/theme.ts` : palette et typographie Rimberio appliquées à toute l'application.
- [x] `src/pages/PublicPages.tsx` : accueil reconstruit avec la structure du template et les vraies annonces API.
- [x] `src/i18n.ts` : clés fr/ar `rimberio*`, y compris la fermeture des modales.
- [x] `src/main.tsx` et `index.html` : import final de `rimberio.css`, Montserrat et `theme-color="#151616"`.
- [x] `src/pages/PublicPages.test.tsx` : tests de structure, photos locales `house-1.jpg` à `house-4.jpg`, annonces réelles, filtre par quartier, modale de réservation et bascule arabe.

### Vérifications

- `npm test -- --run` — **71 tests réussis sur 14 fichiers**, dont les sept tests de l'accueil Rimberio. Avertissements MUI `palette.*Channel` préexistants et non bloquants.
- `npm run build` — réussi. Chunk initial **854,04 kB** (gzip 258,92 kB) ; CSS initial **91,20 kB** (gzip 14,23 kB) ; `ListingsMap` isolé (**154,04 kB JS** / gzip 45,07 kB ; **24,30 kB CSS** / gzip 8,73 kB) ; `AdminPages` isolé (**433,47 kB**). Avertissements Rollup Zod/chunk préexistants, non bloquants.
- Comparaison `git diff --no-index` entre `App.css` du template et `rimberio.css` : seules les 49 lignes d'en-tête/compatibilité documentées s'ajoutent à la feuille de référence.
- Rendu navigateur sur `http://localhost:5173/` : fond `rgb(21, 22, 22)`, texte blanc, Montserrat, CTA `rgb(214, 166, 76)` à rayon `999px`, titre `HOUSEFORRENT`, quatre labels de features, trois photos locales chargées (`naturalWidth > 0`), fond `house-1.jpg`, zéro erreur console et zéro requête `images.unsplash.com`. Après bascule de langue : `lang="ar"` et `dir="rtl"`. Aucun commit ni push.

## DEUX THÈMES — fond photographique local, clair et sombre (livré)

Date : 2026-11-28. Nouvelle demande : utiliser les photographies du dossier de fonds dans le premier background et créer les deux thèmes clair (« day/light ») et sombre, chaque thème utilisant les photos de son dossier. Le design Rimberio, les annonces réelles et les contrats API restent inchangés.

### Décisions finales

- `backgroundImages/NightMode/` contient six JPEG, copiés dans `public/backgrounds/night/` : ils alimentent le carrousel du héros en thème sombre. `backgroundImages/LightMode/` est vide ; le thème clair utilise les quatre JPEG réels déjà servis dans `public/backgrounds/light/` (`house-1.jpg` … `house-4.jpg`, issus de `imagesForHouses/house1..4`).
- `src/public/backgroundPhotos.ts` déclare les deux jeux de photos locales. Le héros utilise `BackgroundCarousel` en rotation continue, sans bouton pause/précédent/suivant ni compteur ; le défilement automatique ne s'arrête pas, seul le mouvement Ken Burns est désactivé sous `prefers-reduced-motion`. Le scrim du template reste le seul filtre.
- `src/themeMode.tsx` fournit un thème persistant (`dark` par défaut, `light` en variante), positionne `data-theme` sur `<html>` et met à jour `meta[theme-color]`. `index.html` applique le thème avant le premier rendu pour éviter un flash. Le choix survit à la navigation ; la clé `logetd-theme` est hors de la purge `logetd.*` faite à la déconnexion.
- `createAppTheme(direction, mode)` pilote le `palette.mode` MUI ; `tokens.css` et `rimberio.css` définissent le registre clair papier/or lisible sans modifier la feuille de référence du template. Le contraste des actions devient blanc sur or soutenu en clair, sombre sur or en nuit.
- Une bascule accessible est présente en haut de **toutes** les routes : dans la barre applicative `AppShell`, dans la barre supérieure de l'accueil et sur la page 404. `aria-pressed` reflète le thème sombre, l'aria-label annonce le thème cible, libellés fr/ar fournis. En l'absence de provider (rendus isolés), le registre sombre reste le défaut.
- Aucune photo n'est servie avec un Bearer : les fonds sont des fichiers statiques locaux ; les vignettes d'annonces continuent de passer par `ProtectedPhoto` / `photosApi.bytes`, uniquement vers `/api/v1/...`.
- Une section de statistiques clôt l'accueil : elle affiche le `totalElements` renvoyé par l'API et agrège les seules annonces réellement chargées (quartiers, places annoncées, loyer mensuel le plus bas). Sans session, les valeurs sont `—` avec une note de connexion : aucune statistique ni décompte n'est inventé.

### Livrables

- [x] `src/public/backgroundPhotos.ts`, `src/themeMode.tsx`, `src/shell/ThemeToggle.tsx`.
- [x] `src/main.tsx`, `src/theme.ts`, `index.html` : provider de thème, MUI `mode`, application avant painting.
- [x] `src/pages/PublicPages.tsx` : carrousel de fond par thème et bascule dans la barre Contact.
- [x] `src/shell/AppShell.tsx`, `src/pages/PublicPages.tsx`, `src/styles/app.css`, `src/styles/tokens.css`, `src/styles/rimberio.css`, `src/i18n.ts` : contrôle de thème en haut de chaque page, palettes clair/sombre, libellés fr/ar.
- [x] `src/pages/PublicPages.test.tsx`, `src/shell/AppShell.test.tsx` : photos par thème, persistance, `aria-pressed`, modes MUI.
- [x] `src/public/BackgroundCarousel.tsx` et ses tests : plus aucun contrôle, rotation automatique permanente, une seule image visible et préchargement de la suivante.

### Vérifications

- `npm test -- --run` — **73 tests réussis sur 14 fichiers**, dont huit tests de l'accueil : structure Rimberio, annonces réelles, modale, deux thèmes et deux états des statistiques. Avertissements MUI `palette.*Channel` préexistants et non bloquants.
- `npm run build` — réussi. Chunk initial **859,39 kB** (gzip 260,37 kB) ; CSS initial **94,07 kB** (gzip 14,80 kB) ; `ListingsMap` isolé (**154,04 kB JS** / gzip 45,07 kB ; **25,74 kB CSS** / gzip 9,04 kB) ; `AdminPages` isolé (**433,47 kB**). Avertissements Rollup Zod/chunk préexistants, non bloquants.
- Rendu navigateur `http://localhost:5173/` : thème sombre `data-theme="dark"`, fond `rgb(21, 22, 22)`, photo `/backgrounds/night/0afa0fd91c70f62a9617bf2c49564c68.jpg` chargée (`naturalWidth > 0`), `theme-color="#151616"`. Après bascule : `data-theme="light"`, `theme-color="#F7F4ED"`, photo `/backgrounds/light/house-2.jpg` chargée, choix conservé dans `localStorage`. Aucun bouton pause/précédent/suivant dans les deux thèmes ; la source de l'image change toute seule en sombre (`night/0afa…` → `night/10f8…`) et en clair (`light/house-2.jpg` → `light/house-3.jpg`).
- Statistiques de fin d'accueil vérifiées sans session : quatre valeurs `—` et note de connexion traduite. Le chemin connecté (total API, quartiers, places et loyer minimal sur quatre annonces) est couvert par `PublicPages.test.tsx` avec une session simulée ; aucune valeur n'est inventée dans l'application.
- RTL vérifié avec `?lang=ar` en thème clair : `lang="ar"`, `dir="rtl"`, libellé de bascule `تفعيل الوضع الداكن`, statistiques et note en arabe. Zéro erreur console, zéro requête `images.unsplash.com`, aucun en-tête `Authorization` sur les fichiers de fond. Aucun commit ni push.

## LISIBILITÉ, PHOTOS D’ANNONCES ET MENU À QUATRE TRAITS (livré)

Date : 2026-11-29. Demandes : « l’écriture est trop petit et l’affichage est trop espacé », « dans les trois box photo, utiliser des photos des annonces et pas du background », « les photos sont seulement un design : supprimer l’ouverture au clic », « ajouter 4 lignes en haut comme une barre de tâche ».

### Décisions finales

- Échelle typographique resserrée : liens de navigation et sous-titre de marque à `1rem`, badge à `1rem`, description à `1.15rem`, libellés d’équipements à `0.95rem`, légendes des vignettes à `0.85rem`, « Nous contacter » à `1.1rem`, textes des cartes et statistiques agrandis. Les titres du héros et des sections restent à leur taille d’origine.
- Rythme vertical compact : bannière `470px` (`340px` sous `600px`), coupe diagonale remontée, grille de contenu et colonnes remontées, galerie et barre CTA rapprochées, catalogue et statistiques moins aérés. Les points de rupture `960px` et `600px` ont été recalculés avec le même objectif.
- Les trois vignettes inclinées affichent désormais les trois premières annonces réelles pourvues de `photoUrl`, via `ProtectedPhoto`. Le carrousel de fond continue d’utiliser uniquement `HERO_BACKGROUND_PHOTOS[mode]` ; aucune photo de fond n’alimente les vignettes.
- Les vignettes sont purement décoratives : plus de `role="button"`, plus de `tabIndex`, plus de lightbox, plus de changement au survol. Les légendes portent le titre réel de l’annonce, sans MAJUSCULES forcées, avec ellipsis si le titre est long.
- Un bouton `nav-menu-toggle` à quatre traits est ajouté dans la barre supérieure. Il est visible seulement quand les trois liens d’ancrage sont repliés (`<= 960px`), porte `aria-expanded` / `aria-controls`, une étiquette fr/ar, et referme le panneau après le clic sur un lien. Le RTL décale le panneau à gauche.

### Livrables

- [x] `src/pages/PublicPages.tsx` : vignettes issues des annonces, suppression de la lightbox, menu à quatre traits.
- [x] `src/styles/rimberio.css` : typographie, espacements, vignettes non interactives, panneau de menu et variante claire.
- [x] `src/i18n.ts` : `navMenuOpen` / `navMenuClose` en français et en arabe.
- [x] `src/pages/PublicPages.test.tsx` : vignettes réelles non cliquables, absence de photos de fond dans la galerie, ouverture/fermeture du menu.

### Vérifications

- `npm test -- --run` — **93 tests réussis sur 15 fichiers**, dont treize tests de l’accueil (vignettes d’annonces, galerie non cliquable, menu à quatre traits). Avertissements MUI `palette.*Channel` préexistants et non bloquants.
- `npm run build` — réussi. Chunk initial **877,13 kB** (gzip 265,02 kB) ; CSS initial **102,03 kB** (gzip 15,83 kB) ; `ListingsMap` isolé (**154,04 kB JS** / gzip 45,07 kB ; **25,71 kB CSS** / gzip 9,04 kB). Avertissements Rollup Zod/chunk préexistants, non bloquants.
- Aucun commit ni push.

## ASSISTANT IA LOCAL OLLAMA (livré)

Date : 2026-11-29. Demande : « j'ai le model ollama et ollama3.2 dans mon pc , utiliser le pour ajouter la feature chatbot et assitant ai convenable avec le sites et les actions deja existant ».

### Décisions finales

- Le widget est monté globalement dans `src/main.tsx`, comme frère de `<AppRoutes/>` : il reste disponible sur l’accueil, les résultats et les pages connectées sans être remonté à chaque changement d’itinéraire.
- `src/assistant/ollama.ts` appelle directement `http://127.0.0.1:11434/api/chat` depuis le navigateur avec `model: "llama3.2"`, `stream: false`, `format: "json"`, `temperature: 0` et `num_predict: 80`. Aucun jeton n’est joint : Ollama n’est pas une route `/api/v1/...`. Si l’application est servie depuis une autre origine, documenter `OLLAMA_ORIGINS` côté Ollama.
- `src/assistant/siteContext.ts` enchaîne deux appels au modèle local. Le premier choisit une intention dans une liste fermée de treize valeurs ; le second rédige librement la réponse à partir d’un bloc `FAITS VÉRIFIÉS` composé des routes existantes, des actions autorisées par rôle et des seules annonces réellement renvoyées par `listingsApi.search({ city, page: 0, size: 3 })`, appelé sans Bearer. Un garde-fou rejette prix, comptes, routes ou éléments inventés et revient au modèle de repli traduit. Si l’API échoue, le message indique qu’aucune annonce réelle n’a pu être lue.
- Après vérification navigateur, la génération libre avait inventé des champs, un bouton « Demander une visite » et une notification. Elle est donc écartée. Le prompt contient maintenant des exemples, et un garde-fou local fr/ar corrige les intentions explicites : `llama3.2` avait classé « Comment demander une visite ? » comme `search` avant cet ajout.
- Les intentions privées (`account`, `booking`, `visit`, `payment`, `message`, `report`, `publish`, `admin`) renvoient vers `/login` pour un visiteur public, sans prétendre qu’une action a été exécutée. Pour un locataire, la visite est expliquée depuis une annonce réelle vers `/tenant/visits` avec le chemin `/tenant/visits/new?listingId=<id>` et uniquement les champs date et heure : aucun notification, commentaire, note ou bouton non documenté n’est mentionné.
- Les raccourcis d’action dépendent du rôle issu de `useAuth()` : public, locataire, propriétaire ou administrateur. `src/styles/assistant.css` utilise les tokens de thème, les propriétés logiques pour le RTL et `prefers-reduced-motion`. `src/i18n.ts` fournit les libellés du widget et toutes les réponses en français et en arabe.

### Livrables

- [x] `src/assistant/ollama.ts` : client `/api/chat` sans `Authorization`, format JSON optionnel, modèle `llama3.2`.
- [x] `src/assistant/siteContext.ts` : classification fermée, rédaction générative ancrée, garde-fou anti-hallucination, repli traduit, données d’annonces réelles et routage par rôle.
- [x] `src/assistant/ChatbotWidget.tsx` : panneau accessible `role="dialog"`, `Escape`, focus, état de chargement, erreur traduite et raccourcis par rôle.
- [x] `src/styles/assistant.css` : surface clair/sombre, logique RTL, responsive et mouvement réduit.
- [x] `src/i18n.ts` : libellés du widget et réponses de repli fr/ar.
- [x] `src/main.tsx` : import CSS et montage global hors du conteneur keyé par itinéraire.
- [x] `src/assistant/ChatbotWidget.test.tsx` : ouverture/fermeture, deux appels Ollama par question, absence de Bearer vers Ollama et l’API publique, annonces réelles affichées, correction de classification, repli anti-hallucination, erreur traduite et arabe.

### Vérifications

- `npm test -- --run` — **101 tests réussis sur 17 fichiers** ; huit tests concernent l’assistant. Avertissements MUI `palette.*Channel` et log React « No routes matched location /login » préexistants, non bloquants.
- `npm run build` — réussi. Chunk initial **896,17 kB** (gzip 271,20 kB) ; CSS initial **107,41 kB** (gzip 16,82 kB) ; `ListingsMap` (**154,04 kB JS** / gzip 45,07 kB ; **25,71 kB CSS** / gzip 9,04 kB) et `AdminPages` (**433,47 kB**) isolés. Avertissements Rollup Zod/chunk préexistants, non bloquants.
- Deux requêtes réseau observées par question : `POST http://127.0.0.1:11434/api/chat` → 200 avec `format: "json"`, `temperature: 0` et réponse `{"intent":"listings"}`, puis un second POST 200 sans `format`, avec `temperature: 0.25` et le bloc `FAITS VÉRIFIÉS` contenant les vraies annonces. Aucun en-tête applicatif `Authorization` sur les deux appels. L’appel `/api/v1/listings?city=Monastir&page=0&size=3` du widget est également sans Bearer ; le `proxy-authorization` visible est environnemental et ne vient pas du code.
- Réponses générées vérifiées en navigateur : pour `Quelles annonces à Monastir ?`, le modèle a cité les trois annonces renvoyées par l’API avec leurs prix réels ; pour `Comment demander une visite ?`, la classification locale a imposé `visit` et le modèle a proposé `/tenant/visits/new` sans notification, commentaire ni champ inventé. Sans session, une intention privée oriente vers `/login`.
- Thèmes vérifiés sur le panneau : sombre `rgb(29, 30, 30)` / texte `rgb(255, 255, 255)`, clair `rgb(255, 255, 255)` / texte `rgb(47, 36, 22)`. Avec `?lang=ar` : `lang="ar"`, `dir="rtl"`, `direction: rtl` sur le journal, libellés et réponse arabe générée avec `/listings`. Zéro erreur console navigateur.
- Si le backend local renvoie `500` sur `/api/v1/listings`, le widget affiche uniquement le message « aucune annonce réelle n’a pu être lue ». Aucune photo de fond ni requête Ollama ne reçoit de Bearer applicatif. Aucun commit ni push.

## FINITIONS D'ACCUEIL, SECTIONS DE MAQUETTE ET NOUVEAU VISUEL DU WIDGET (livré)

Date : 2026-11-29. Demandes : remonter « Nous contacter / Voir les annonces / Se connecter / العربية » dans l'en-tête, remplacer la légende des trois vignettes, ajouter une description avec graphiques, une partie contacts/partenaires, une partie application mobile avec QR code, enfin refaire la maison 3D du widget et inverser son thème.

### Décisions finales

- Les quatre actions sont désormais dans `.navbar-actions` de l'accueil, en haut à droite sous le logo ; la barre inférieure du héros ne garde que « RÉSERVER MAINTENANT ». L'ancienne bande `.contact-strip` est supprimée, sans contrôle dupliqué.
- La bascule clair/sombre est remontée dans la barre supérieure de chaque écran : `AppShell` pour les pages applicatives et d'accès, barre d'accueil pour `/`, page 404 incluse. Le contrôle flottant `GlobalThemeToggle` est retiré. `aria-pressed`, l'aria-label et les libellés fr/ar restent inchangés.
- Le titre superposé aux trois photos du héros est retiré (`.photo-caption`, variantes RTL et clair comprises). Le vrai titre de l'annonce reste le `alt` de l'image ; les cartes du catalogue gardent leur titre et leur quartier.
- `src/public/DemoSections.tsx` ajoute trois sections **explicitement signalées comme maquette** : graphiques SVG locaux (barres, anneau, ligne), coordonnées et partenaires fictifs, puis présentation de la future application mobile avec un QR code réel généré localement par `qrcode.react` vers `https://logetd.example/app`. Aucune donnée de ces sections ne vient de l'API ni n'est présentée comme réelle.
- La section « Nous contacter » utilise exactement le même fond que « logEtd en quelques repères » : la classe `showcase-section--tinted` (mélange or) a été retirée du `<section id="contact">` et sa règle CSS supprimée. Les trois sections de maquette partagent désormais `var(--bg-dark)` (`rgb(21, 22, 22)` en sombre, `rgb(247, 244, 237)` en clair).
- Le widget remplace l'icône plate par une maison isométrique en facettes (toit, faux faîtage, cheminée, deux façades, porte, fenêtre, ombre), reprise aussi dans l'en-tête du panneau. Les variables `--house-*` et `--assistant-shadow` font varier la palette.
- Le panneau inverse volontairement le thème de l'application : clair sur fond sombre (`rgb(247, 244, 237)` / texte `rgb(47, 36, 22)`) et sombre sur fond clair (`rgb(29, 30, 30)` / texte `rgb(255, 255, 255)`). La maison suit la même inversion : toit blanc en mode sombre, toit gris foncé en mode clair. Le Bearer, Ollama, les intentions fermées et le garde-fou anti-hallucination ne changent pas.

### Livrables

- [x] `src/pages/PublicPages.tsx` et `src/styles/rimberio.css` : actions en haut, suppression de la légende des vignettes, intégration des sections de maquette.
- [x] `src/shell/AppShell.tsx`, `src/styles/app.css`, `src/styles/public.css` : thème en haut sur toutes les routes, suppression du contrôle flottant.
- [x] `src/public/DemoSections.tsx`, `src/styles/showcase.css`, `src/i18n.ts` : graphiques, contacts, partenaires, application mobile, QR code et traductions fr/ar.
- [x] `src/assistant/ChatbotWidget.tsx` et `src/styles/assistant.css` : maison 3D, palette inversée, icône dans l'en-tête.
- [x] `package.json` / `package-lock.json` : dépendance locale `qrcode.react`.
- [x] `src/pages/PublicPages.test.tsx`, `src/shell/AppShell.test.tsx`, `src/assistant/ChatbotWidget.test.tsx` : actions en haut, sections de maquette, maison 3D et bulle « Hey ! ».

### Vérifications

- `npm test -- --run` — **102 tests réussis sur 17 fichiers**. Avertissements MUI `palette.*Channel` préexistants et non bloquants.
- `npm run build` — réussi en 6,80 s, puis revérifié en 6,46 s après l'uniformisation du fond « Nous contacter ».
- Navigateur `http://127.0.0.1:5173/` : en-tête mesuré à 90 px du haut avec les cinq contrôles visibles, zéro erreur console, trois graphiques, trois partenaires, un QR code, maison 3D visible dans le bouton et l'en-tête du panneau. Fonds mesurés identiques pour `#about`, `#contact` et `#mobile-app` : `rgb(21, 22, 22)` en sombre et `rgb(247, 244, 237)` en clair.
- Bascule observée : en mode application sombre, le panneau est `rgb(247, 244, 237)` et le toit `rgb(255, 255, 255)` ; en mode application clair, le panneau est `rgb(29, 30, 30)` et le toit `rgb(74, 75, 75)`. Avec `?lang=ar` : `lang="ar"`, `dir="rtl"` et toutes les nouvelles sections traduites.
- Aucun commit ni push.

## ÉPURAGE DU HÉROS, TEXTES COURTS ET GRAPHIQUES EN VOLUME (livré)

Date : 2026-11-29. Demandes : supprimer le badge « À louer · 480 000 millimes / mois », le paragraphe « Découvrez… », le mot « Immobilier » et le bouton de recherche de l'accueil ; minimiser les textes descriptifs ; refaire les trois graphiques en 3D soignée.

### Décisions finales

- Le logo n'affiche plus que « logEtd » : `rimberioBrandSubtitle` et `.brand-subtitle` sont retirés (fr/ar).
- Le héros ne contient plus ni badge de prix, ni paragraphe de description, ni bouton « Rechercher » : le bloc replié, le champ ville, « Autour de moi » et leurs états/handlers sont supprimés. Les annonces restent accessibles via l'action supérieure « Voir les annonces ». Les styles morts correspondants sont retirés de `rimberio.css`.
- Les textes longs sont raccourcis en français et en arabe : annonces, statistiques, maquette, contacts, partenaires et application mobile. Le long paragraphe `demoDescriptionBody` est supprimé ; les phrases courtes et l'étiquette « Maquette à remplacer » conservent l'information fictive.
- Les trois graphiques de maquette sont redessinés en SVG avec volume : barres à trois faces (avant, dessus, côté) et ombre portée, anneau doublé d'une courbe arrière sombre avec légende, courbe avec aire dégradée, ombre projetée et points en perles. Les dégradés utilisent `--demo-chart-hi/-lo/-side` pilotés par le thème ; la maquette reste explicitement fictive.

### Livrables

- [x] `src/pages/PublicPages.tsx` : suppression du sous-titre, du badge, du paragraphe et de la recherche repliée.
- [x] `src/i18n.ts` : clés devenues inutiles retirées, libellés fr/ar raccourcis.
- [x] `src/styles/rimberio.css` : règles CSS mortes retirées.
- [x] `src/public/DemoSections.tsx` et `src/styles/showcase.css` : graphiques en volume et panneaux de cartes retravaillés.
- [x] `src/pages/PublicPages.test.tsx` : assertions des éléments supprimés et des textes courts.

### Vérifications

- `npm test -- --run` — **99 tests réussis sur 17 fichiers** (trois tests de la recherche repliée supprimés avec la fonctionnalité).
- `npm run build` — réussi en 6,82 s.
- Aucun commit ni push.

## CONTRÔLE DE SAISIE INSCRIPTION : E-MAIL ET MOT DE PASSE (livré)

Date : 2026-11-30. Demande : vérifier l'e-mail et imposer un mot de passe robuste dès l'inscription.

### Décisions finales

- L'e-mail est obligatoire, limité à 255 caractères, sans espace, avec un `@` et un domaine contenant un point. La validation existe côté formulaire (Zod) et côté backend (`@Email` + `@Pattern`).
- Le mot de passe doit contenir 8 à 72 caractères, au moins une minuscule, une majuscule, un chiffre et un symbole, sans espace. Les mêmes règles sont appliquées par Zod et par `RegisterRequest`.
- Le login ne réapplique pas ces règles : les comptes existants avec un ancien mot de passe restent utilisables.
- Les messages d'erreur sont traduits en français et en arabe, et le libellé d'aide sous le champ rappelle la politique complète.

### Livrables

- [x] `src/pages/AccessPages.tsx` : schéma Zod renforcé pour l'e-mail et le mot de passe.
- [x] `src/i18n.ts` : messages `passwordLower`, `passwordUpper`, `passwordDigit`, `passwordSpecial`, `passwordNoSpaces`, `longEmail` et aide mise à jour en fr/ar.
- [x] `src/auth/AuthContext.test.tsx` : mots de passe de test conformes et test de refus sans appel API.
- [x] Backend : `RegisterRequest` avec `@Pattern` e-mail et mot de passe, `RegisterRequestValidationTest`, tests `AuthServiceTest` mis à jour.

### Vérifications

- `npm test -- --run` — **100 tests réussis sur 17 fichiers**.
- `npm run build` — réussi en 9,94 s.
- `.\mvnw.cmd -B -Dtest=RegisterRequestValidationTest test` — **3 tests réussis**.
- `.\mvnw.cmd -B -Dtest=AuthServiceTest test` — **8 tests réussis**.
- Aucun commit ni push.

## NOUVELLES PHOTOS DE FOND DU HÉROS (livré)

Date : 2026-11-30. Demande : relier les photos remplacées dans `frontendWeb/backgroundImages` au projet.

### Correspondance des fichiers

| Source | Fichier public |
| --- | --- |
| `LightMode/Promenade ensoleillée de Monastir.png` | `backgrounds/light/monastir-promenade.jpg` |
| `LightMode/Port de Mahdia au coucher du soleil.png` | `backgrounds/light/port-mahdia-sunset.jpg` |
| `LightMode/0afa0fd91c70f62a9617bf2c49564c68.jpg` | `backgrounds/light/0afa0fd91c70f62a9617bf2c49564c68.jpg` |
| `NightMode/Neon Roundabout Under Tunisian Night Skies.png` | `backgrounds/night/neon-roundabout.jpg` |
| `NightMode/Tunisian Coastal Fortress at Night.png` | `backgrounds/night/tunisian-fortress-night.jpg` |
| `NightMode/65b6943c351050c57c0a79f6e734f38a.jpg` | `backgrounds/night/65b6943c351050c57c0a79f6e734f38a.jpg` |

- Les deux JPEG déjà présents dans chaque dossier source sont conservés à l'identique (empreintes SHA-256 vérifiées).
- Les quatre PNG fournis sont convertis en JPEG qualité 88, sans redimensionnement, pour rester sous 600 Ko par photo.
- L'ordre du carrousel commence par une nouvelle photo dans chaque thème : `neon-roundabout` en sombre, `monastir-promenade` en clair.

### Livrables

- [x] `public/backgrounds/light` et `public/backgrounds/night` : nouveaux JPEG servis par Vite.
- [x] `src/public/backgroundPhotos.ts` : `HERO_BACKGROUND_PHOTOS` pointe vers les six photos réellement servies.
- [x] `src/pages/PublicPages.test.tsx` : source initiale attendue mise à jour pour les deux thèmes.

### Vérifications

- `npm test -- --run` — **100 tests réussis sur 17 fichiers**.
- `npm run build` — réussi en 8,68 s.
- `dist/backgrounds` contient bien les six photos référencées.
- Aucun commit ni push.

### Ajustements visuels de l'accueil

- Le titre `LOGEMENT À LOUER` passe sur une seule ligne compacte, en haut à gauche, avec une taille réduite (`clamp(1.7rem, 2.7vw, 2.4rem)`) et un espacement de lettres plus fin. Il reste sous la barre de navigation sur les largeurs intermédiaires.
- Les trois boîtes photos inclinées du héros sont supprimées : plus de galerie, plus de requête de photos d'annonces dans le héros, plus de styles `tilted-photo-card`.
- La grille du héros ne garde qu'une colonne de `680px` maximum pour le titre et les équipements ; la partie droite laisse apparaître la photo de fond.
- Le voile du héros est allégé : `0.12 → 0.02 → 0.30` en sombre et `0.12 → 0.02 → 0.34` en clair, au lieu de `0.22/0.06/0.48` et `0.28/0.04/0.84`. Les photos de fond restent donc visibles tout en gardant un texte lisible.
- Le texte du titre conserve une ombre portée adaptée à chaque thème, et l'apparition du carrousel démarre à `0.55` d'opacité au lieu de `0.25`.
- Vérification navigateur sur `http://localhost:4173/` : galerie absente, aucun élément `.tilted-photo-card`, titre sur une ligne, grille en une colonne, thème clair et sombre corrects, photos `/backgrounds/night/neon-roundabout.jpg` et `/backgrounds/light/monastir-promenade.jpg` chargées.
- `npm test -- --run` — **99 tests réussis sur 17 fichiers** (le test des trois vignettes du héros est retiré avec la fonctionnalité).
- `npm run build` — réussi en 7,03 s.

## TRANSITIONS AU DÉFILEMENT (livré)

Date : 2026-11-30. Demande : rendre dynamiques l'accueil et les autres pages, avec les descriptions qui apparaissent quand on atteint une section.

### Fonctionnement

- Nouveau composant `src/public/Reveal.tsx` : il observe son bloc avec `IntersectionObserver` et ajoute `reveal--visible` quand le bloc entre dans la fenêtre.
- Les styles `.reveal` / `.reveal--visible` sont dans `src/styles/app.css` : fondu et translation verticale de `28px` sur `620ms`.
- La propriété `delay` permet de décaler les blocs voisins (par exemple les cartes après l'en-tête de section).
- Le contenu reste dans le DOM et lisible par les lecteurs d'écran : seules l'opacité et la transformation changent, la mise en page ne bouge pas.
- Si `IntersectionObserver` est absent ou si `prefers-reduced-motion: reduce` est actif, le bloc est affiché immédiatement, sans animation.
- Sur les navigateurs modernes, l'observateur ne se déclenche que lorsque l'onglet est visible ; les blocs déjà affichés au chargement apparaissent dès que la page redevient active.

### Blocs animés

- Accueil : catalogue des annonces (en-tête puis grille), statistiques (section puis grille), section description de la maquette, section contact, section application mobile.
- Liste des annonces : introduction, résultats et panneau de carte.
- Fiche d'annonce : en-tête, caractéristiques, description, carte et places mensuelles.
- Connexion / inscription : colonne de présentation et formulaire.
- Compte : en-tête, favoris et recherches enregistrées.

### Vérifications

- `npm test -- --run` — **102 tests réussis sur 18 fichiers**, dont 3 nouveaux tests pour `Reveal`.
- `npm run build` — réussi en 7,12 s.
- Vérification navigateur sur `http://localhost:4173/` : les blocs passent de `opacity: 0` à `opacity: 1` au défilement, les sections déjà visibles apparaissent au chargement, et les pages `/listings` et `/login` se comportent de la même façon.
- Aucun commit ni push.
