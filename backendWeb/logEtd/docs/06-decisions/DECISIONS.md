# Journal des décisions

Format : une entrée par décision importante.
L'agent ajoute une entrée à chaque décision structurante.

---

## D-001 — Initialisation du backend (Étape 1)

- Date : 2026-11-23
- Étape : 1
- Décision :
  - Cibler **Java 17** (`<java.version>17</java.version>`) : c'est le JDK par défaut de la machine (`JAVA_HOME`) et l'une des versions autorisées par `PROJECT.md`. Le scaffold initial ciblait Java 25, ce qui empêchait la compilation avec l'environnement local.
  - Conserver le schéma généré par Hibernate (`ddl-auto=update`) pour toutes les tables, et n'utiliser **Flyway que pour la contrainte anti-chevauchement** (`V1__exclusion_constraint.sql`), conformément au rapport d'architecture.
  - Reporter la migration Flyway **après** la création du schéma Hibernate grâce à un `FlywayMigrationStrategy` neutre et un `ApplicationRunner` qui appelle `flyway.migrate()` : sans cela, le `ALTER TABLE bookings` échoue car la table n'existe pas encore. L'import est `org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy` (package Spring Boot 4).
  - Poser `spring.flyway.baseline-on-migrate=true` **et** `spring.flyway.baseline-version=0` : Hibernate ayant déjà créé les tables, Flyway refusait sinon de migrer un schéma non vide sans table d'historique (`FlywayException: Found non-empty schema(s) "public"`). Un baseline en version 0 laisse la migration `V1` s'appliquer normalement (un baseline en version 1 l'aurait ignorée).
  - Stocker les énumérations en **chaîne** (`@Enumerated(EnumType.STRING)`) et les montants en **millimes** (`Long`), jamais en `ORDINAL` ni en virgule flottante.
  - Concentrer les 9 énumérations dans `org.logetd.shared` et les 6 entités dans les packages `domain.*`, sans exposer d'entité via l'API.
  - Configurer PostgreSQL local (`jdbc:postgresql://localhost:5432/logetd`) dans `application.properties`.
- Alternatives écartées :
  - `ddl-auto=validate` / `create` : `validate` exigerait un schéma préexistant complet, `create` détruirait les données à chaque démarrage.
  - Définir la contrainte d'exclusion directement dans une annotation Hibernate : la portabilité et la lisibilité sont moindres qu'un fichier SQL versionné.
  - Passer en Java 25 : inutile pour l'Étape 1 et non compilable avec le `JAVA_HOME` courant.
- Impact :
  - Le démarrage crée les tables `users`, `listings`, `places`, `bookings`, `visits`, `payments`, puis applique la contrainte `no_overlap_active_booking` (extension `btree_gist`).
  - Point à valider par l'humain : le `pom.xml` garde la version Spring Boot **4.2.0** issue du scaffold initial, alors que `PROJECT.md` mentionne 3.5.x. Aucun changement de version n'a été fait pendant l'Étape 1 afin de ne pas casser les noms de starters générés ; à arbitrer avant l'Étape 2.

---

## D-002 — Authentification (Étape 2)

- Date : 2026-11-23
- Étape : 2
- Décision :
  - **jjwt 0.12.6** (`jjwt-api` + `jjwt-impl` + `jjwt-jackson`) pour la génération/validation des JWT : API moderne `Jwts.builder()/parser()`, signature HMAC via une clé secrète Base64 (`app.jwt.secret`). Secret de développement codé dans `application.properties` ; **à remplacer par une variable d'environnement en production**.
  - Deux types de tokens différenciés par la claim `type` : **access token** (TTL 900 s, claims `sub` = id utilisateur et `role`) et **refresh token** (TTL 604800 s). Le filtre `JwtAuthenticationFilter` n'accepte que les access tokens et vérifie que l'utilisateur est `ACTIVE`.
  - Le refresh token en clair n'est **jamais** stocké : seule son empreinte **SHA-256** (HexFormat) est persistée dans `refresh_tokens.token_hash` (unique). Le logout révoque par hash et est idempotent.
  - **BCrypt coût 12** (`new BCryptPasswordEncoder(12)`) pour le hash des mots de passe ; validation d'inscription 8–72 caractères avec au moins une minuscule, une majuscule, un chiffre et un symbole, sans espace (limite BCrypt). Le login ne réapplique pas ces règles afin de ne pas bloquer les comptes existants.
  - Inscription limitée aux rôles `TENANT` et `OWNER` (le rôle `ADMIN` est refusé avec `REGISTER_ROLE_NOT_ALLOWED`) ; les comptes créés sont `ACTIVE`.
  - Login par email **ou** téléphone (`identifier`) avec un message d'erreur unique `INVALID_CREDENTIALS` pour ne pas révéler si le compte existe.
  - Couche **DTO** systématique (`RegisterRequest`, `LoginRequest`, `UserResponse`, `TokenResponse`) : aucune entité JPA n'est sérialisée par l'API, le champ `passwordHash` n'apparaît jamais dans une réponse.
  - Format d'erreur standard du contrat `{code, message, details, timestamp}` centralisé dans `GlobalExceptionHandler`, y compris pour les `401/403` émis par Spring Security (`UNAUTHENTICATED`, `ACCESS_DENIED`).
  - Dépendances ajoutées : `spring-boot-starter-security`, `spring-boot-starter-validation` et `spring-boot-starter-json` (Spring Boot 4 n'inclut pas Jackson dans le starter `webmvc`).
- Spécificités Spring Boot 4 rencontrées :
  - Jackson 3 : import `tools.jackson.databind.ObjectMapper` (et non `com.fasterxml.jackson.databind.ObjectMapper`).
  - Tests MockMvc : import `org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc` (et non `org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc`).
- Alternatives écartées :
  - Stocker le refresh token en clair en base : risque de vol de session en cas de fuite de la base.
  - Réponse de login incluant l'entité `User` : exposerait le hash du mot de passe et violerait le contrat d'API.
  - Distinguer « email inconnu » et « mot de passe incorrect » : permettrait une énumération des comptes.
  - Downgrader vers Spring Boot 3.5.x : reporté, la décision D-001 reste à arbitrer par l'humain.
- Impact :
  - Routes publiques : `/api/v1/auth/**` ; toutes les autres routes exigent `Authorization: Bearer <access token>` et renvoient `401 UNAUTHENTICATED` sinon.
  - `mvn test` : 15 tests, 0 échec, 0 erreur (`AuthServiceTest` 8 tests unitaires, `AuthControllerTest` 6 tests MockMvc + 1 test de sécurité).
  - Point à valider par l'humain : le secret JWT de développement et l'absence de mécanisme de rotation/refresh automatique (le refresh token sert uniquement au logout pour l'instant).

---

## D-003 — Annonces, photos et places (Étape 3)

- Date : 2026-11-23
- Étape : 3
- Décision :
  - Ajout d'une **7ᵉ entité** `ListingPhoto` (table `listing_photos`) absente des 6 entités de l'Étape 1 mais nécessaire au dépôt des photos : `path`, `exterior`, `sortOrder`, `uploadedAt`. Conformément au rapport d'architecture, le binaire reste sur le **disque local** (`app.storage.photos-dir=uploads/photos`) et seul le nom de fichier généré est persisté.
  - `FileStorageService` génère un nom UUID, n'accepte que `jpg/jpeg/png/webp`, limite à 5 Mo par fichier et rejette tout nom de fichier résolvant hors du dossier configuré (path traversal). Les fichiers déjà écrits sont supprimés si une règle métier échoue ensuite.
  - Multipart `POST /listings/{id}/photos` : les drapeaux `exterior` sont transmis comme paramètres répétés **alignés par index** sur les fichiers. Règles : 3 photos minimum, 15 maximum (existante + nouvelles), au moins 1 extérieure — codes dédiés `PHOTO_COUNT_INVALID` / `PHOTO_EXTERIOR_REQUIRED` / `INVALID_PHOTO_TYPE` / `PHOTO_TOO_LARGE`.
  - Transition de statut : création en `DRAFT`, passage automatique en `PENDING` dès que l'annonce réunit ≥ 3 photos dont 1 extérieure et ≥ 1 place. Le passage en `PUBLISHED` est volontairement reporté à l'Étape 7 (validation administrateur).
  - **Double contrôle d'accès** : `hasRole("OWNER")` dans `SecurityConfig` pour les écritures, puis vérification `LISTING_NOT_OWNED` dans `ListingService` pour empêcher un propriétaire de modifier l'annonce d'un autre.
  - **Masquage de l'adresse exacte** : `GET /listings/{id}` renvoie `exactAddress: null` pour tout utilisateur autre que le propriétaire ou un `ADMIN` (mesure de lutte contre la fuite de données avant visite).
  - Aucune entité JPA exposée : DTO `ListingRequest`, `ListingResponse`, `PlaceRequest`, `PlaceResponse` et `PhotoResponse` ; les montants restent des `Long` en millimes.
  - Tests MockMvc sans dépendance supplémentaire : de **vrais access tokens JWT** sont générés par `JwtService` et le `UserRepository` est mocké pour simuler le propriétaire/le locataire — le filtre `JwtAuthenticationFilter` et `hasRole` sont donc réellement exercés.
- Alternatives écartées :
  - Stocker les photos en BLOB dans PostgreSQL : alourdit la base et complique la substitution par un stockage objet (S3) plus tard.
  - Faire confiance uniquement à `hasRole("OWNER")` : n'empêcherait pas un propriétaire d'agir sur l'annonce d'un autre.
  - Exposer `Listing`/`Place` directement : violerait la convention « aucune entité JPA dans l'API » et risquerait de fuir l'adresse exacte et les données du propriétaire.
  - Ajouter `spring-security-test` : inutile, les JWT réels couvrent mieux le chemin de sécurité complet.
- Impact :
  - Table `listing_photos` créée et vérifiée dans PostgreSQL ; répertoire `uploads/photos` utilisé au premier upload.
  - `mvn clean compile` puis `mvn test` : **31 tests, 0 échec, 0 erreur** (`AuthServiceTest` 8, `AuthControllerTest` 6, `ListingServiceTest` 9, `ListingControllerTest` 7, `LogEtdApplicationTests` 1).
  - Point à valider par l'humain : le contrat d'upload (parties `files` + paramètres `exterior` alignés) et le passage automatique `DRAFT` → `PENDING`, qui seront à réconcilier avec la future validation admin de l'Étape 7.

---

## D-004 — Recherche, projection et coût réel (Étape 4)

- Date : 2026-11-23
- Étape : 4
- Décision :
  - **JPA `Specification`** (via `JpaSpecificationExecutor`) plutôt que des requêtes dérivées combinées : les critères sont optionnels et hétérogènes (texte, booléens, intervalle, enum), la composition dynamique reste lisible et testable. `city` en égalité `lower()`, `district` en `LIKE`, budget appliqué sur `places.monthlyRentMillimes` avec `query.distinct(true)` pour ne pas dupliquer les annonces.
  - **Projection en 4 requêtes au plus** au lieu du chargement des relations en cascade : 1 page d'annonces, 1 `findByListingIdIn...` pour les places, 1 pour les photos, 1 pour les places réservées ; assemblage en mémoire dans `ListingSummaryDTO` / `PlaceSummaryDTO`. Aucune entité JPA ni adresse exacte n'est exposée.
  - **Coût réel mensuel** = loyer + charges + `estimationsMillimes` (nouveau champ `Long` sur `Place`, défaut 0). `estimations` (texte libre) reste conservé pour l'affichage. `monthlyCostFromMillimes` est le minimum des coûts réels des places disponibles d'une annonce. Les constructeurs DTO de l'Étape 3 sont conservés pour ne pas casser les tests existants.
  - **Exclusion des réservations** : seules les places avec une réservation active (`ACCEPTED`, `DEPOSIT_PENDING`, `CONFIRMED`, `IN_PROGRESS`) et dont l'intervalle chevauche la période demandée (`start < end` ET `end > start`) sont retirées. Les statuts `CANCELLED`, `REFUSED`, `EXPIRED`, `CLOSED`, `REQUESTED` ne bloquent pas une place. Sans période fournie, aucune exclusion n'est appliquée. `BookingRepository` est introduit ici (réutilisé à l'Étape 5).
  - **Visibilité transitoire** : le filtre admet `PUBLISHED` **et** `PENDING` jusqu'à l'Étape 7 (validation admin) — sinon aucune annonce de démonstration ne serait retournée. À réévaluer quand le back-office existera.
  - **Validation explicite des paramètres** : `PAGE_SIZE_TOO_LARGE`, `INVALID_PAGE_SIZE`, `INVALID_PAGE`, `INVALID_BUDGET_RANGE`, `INVALID_PERIOD` — tous `400` avec le format d'erreur standard (pas de `500` sur une entrée utilisateur).
- Alternatives écartées :
  - `@Query` JPQL figé avec de multiples `(:param is null or ...)` : moins lisible et plus difficile à faire évoluer qu'une `Specification`.
  - Chargement `EAGER` des photos/places puis filtrage Java : risque de N+1 et de fuite de l'adresse exacte via les entités.
  - Exclure les places réservées dans la `Specification` elle-même : la période est optionnelle et le calcul de coût porte sur les places restantes ; le filtrage après récupération groupée est plus simple et reste en 4 requêtes.
  - Filtrer uniquement `PUBLISHED` dès maintenant : rendrait la recherche vide avant l'Étape 7.
- Impact :
  - `mvn test` (Étapes 1 à 4) : **41 tests, 0 échec, 0 erreur** — `ListingSearchServiceTest` 7 et `ListingSearchControllerTest` 3 ajoutés.
  - Endpoint `GET /api/v1/listings` désormais implémenté et documenté dans `API_ENDPOINTS.md`.
  - Point à valider par l'humain : la limitation de la recherche au loyer (et non au coût réel) pour `budgetMin/budgetMax`, et l'inclusion temporaire des annonces `PENDING`.

---

## D-005 — Visites, réservations et concurrence (Étape 5)

- Date : 2026-11-23
- Étape : 5
- Décision :
   - **Code de preuve de visite** : à la confirmation par le propriétaire, `VisitService` génère un code à 6 chiffres avec `SecureRandom` et ne le renvoie que dans la réponse de `POST /visits/{id}/confirm`. Le code est comparé avec `MessageDigest.isEqual` (temps constant) puis **mis à `null`** dès que l'étudiant le présente avec succès : un code ne peut servir qu'une fois. La position (`proof_latitude`, `proof_longitude`, nouvelles colonnes de `visits` créées par `ddl-auto=update`) est facultative et enregistrée avec `provenAt`. Le statut évolue `REQUESTED → CONFIRMED → PROVEN`.
   - **Anti-chevauchement en deux couches** : la contrainte SQL `no_overlap_active_booking` (V1) ne couvre pas `REQUESTED`. La création prend donc un **verrou pessimiste** sur la place (`Place.findByIdForUpdate`) et vérifie `existsOverlapping` sur les statuts bloquants `REQUESTED`, `ACCEPTED`, `DEPOSIT_PENDING`, `CONFIRMED`, `IN_PROGRESS` : les deux demandes concurrentes sont sérialisées et la seconde reçoit un `409` immédiat. Les transitions de statut utilisent `saveAndFlush` pour que la contrainte d'exclusion PostgreSQL joue également en cas de course entre deux acceptations.
   - **Bornes de dates inclusives** : la contrainte Flyway utilise `daterange(start_date, end_date, '[]')`, donc la recherche de l'Étape 4 et le pré-contrôle `existsOverlapping` passent de `start < end / end > start` à `start <= end / end >= start`. Cela corrige D-004 : une réservation se terminant le même jour qu'une autre en commence est désormais considérée comme chevauchante, comme en base.
   - **Conflits DB traduits en 409, jamais 500** : `DataIntegrityViolationException` (violation d'exclusion `SQLSTATE 23P01`) **et** `CannotAcquireLockException` (deadlock `SQLSTATE 40P01` observé lors de deux acceptations concurrentes sur la contrainte d'exclusion) sont transformés en `409 BOOKING_DATES_UNAVAILABLE`, à la fois dans `BookingService` et dans `GlobalExceptionHandler`. Le test `BookingConcurrencyTest` interdit explicitement tout résultat inattendu (`UNEXPECTED:*`).
   - **Transitions explicites** : la chaîne `REQUESTED → ACCEPTED → DEPOSIT_PENDING → CONFIRMED` est exposée par trois endpoints distincts (`/accept`, `/deposit-pending`, `/confirm`) plutôt qu'un unique endpoint générique : chaque appel vérifie le statut attendu (`409 BOOKING_STATUS_INVALID` sinon) et la propriété (`403 BOOKING_NOT_OWNED`). Le versement lui-même reste à l'Étape 6 ; `depositMillimes` est facultatif et vaut `0` par défaut.
   - **Sécurité en deux niveaux** (comme à l'Étape 3) : `hasRole` dans `SecurityConfig` puis vérification de la relation propriétaire/locataire dans les services. Aucune entité JPA n'est exposée ; les DTO `VisitResponse` / `BookingResponse` ne renvoient le `proofCode` qu'au propriétaire au moment de la confirmation.
- Alternatives écartées :
   - Se fier uniquement à la contrainte PostgreSQL : `REQUESTED` n'y figure pas, deux demandes concurrentes pouvaient être acceptées avant toute transition ; le verrou + pré-contrôle comble ce vide.
   - Laisser remonter la violation SQL en `500` : inacceptable pour un cas métier attendu (deux étudiants visent la même place) ; le contrat exige un `409` stable.
   - Conserver le code de preuve indéfiniment ou le renvoyer dans toutes les réponses : risque de réutilisation et de fuite ; suppression après usage et exposition unique au propriétaire.
   - Un seul endpoint de changement de statut avec un corps libre : validation plus faible et transitions non testables individuellement.
   - Ajouter une nouvelle migration Flyway : inutile, les champs ajoutés sont créés par Hibernate et la contrainte V1 existe déjà.
- Impact :
   - `mvn clean test` (Étapes 1 à 5) : **78 tests, 0 échec, 0 erreur**, BUILD SUCCESS — nouveaux : `VisitServiceTest` 11, `BookingServiceTest` 12, `VisitControllerTest` 6, `BookingControllerTest` 6, `BookingConcurrencyTest` 2 (vrais threads + vraie PostgreSQL, conflits `23P01` et `40P01` observés puis traduits en 409).
   - Routes documentées dans `API_ENDPOINTS.md` ; colonnes `proof_latitude` / `proof_longitude` ajoutées à `visits`.
   - Point à valider par l'humain : la traduction large de tout `CannotAcquireLockException` en `BOOKING_DATES_UNAVAILABLE`, l'absence d'expiration automatique du code de preuve (statut `EXPIRED` non implémenté), les trois endpoints de transition supplémentaires, l'acompte à `0` par défaut et l'absence de paiement effectif avant l'Étape 6.

---

## D-006 — Paiements, idempotence et alerte 48 h (Étape 6)

- Date : 2026-11-24
- Étape : 6
- Décision :
    - **Idempotence par hash stocké** : `Idempotency-Key` est obligatoire sur `POST /payments` et `POST /payments/{id}/confirm`. Le service calcule SHA-256 de `scope|targetId|clé` (`declaration` + `bookingId`, `confirmation` + `paymentId`) et persiste le résultat dans `declaration_idempotency_hash` / `confirmation_idempotency_hash` (colonnes uniques créées par `ddl-auto=update`). Un appel identique renvoie la réponse déjà calculée ; la contrainte unique sert de filet de sécurité, pas de mécanisme principal. Des verrous pessimistes sur la réservation puis sur le paiement sérialisent les courses concurrentes : `PaymentIdempotencyTest` vérifie deux appels séquentiels **et** deux appels simultanés sur la vraie PostgreSQL.
    - **Double validation** : la déclaration étudiante crée un paiement `DECLARED` (`tenantDeclared=true`, `ownerConfirmed=false`, `declaredAt` renseigné) et fait passer la réservation `ACCEPTED → DEPOSIT_PENDING`. La confirmation propriétaire pose `ownerConfirmed=true` et `confirmedAt` ; `status = CONFIRMED` seulement si `tenantDeclared && ownerConfirmed`, puis la réservation passe `DEPOSIT_PENDING → CONFIRMED`. Une confirmation sans déclaration est refusée (`409 PAYMENT_NOT_DECLARED`).
    - **Interprétation du statut d'attente** : la formulation « le statut reste PENDING tant que le propriétaire n'a pas confirmé » est comprise comme **le maintien de l'état d'attente de la réservation** (`DEPOSIT_PENDING`) pendant que le **paiement est `DECLARED`**. `PaymentStatus.PENDING` reste réservé à un paiement non déclaré et n'est pas produit par le flux normal ; le rendre explicite évite d'écraser l'information `tenantDeclared=true`.
    - **Preuve de paiement locale** : `PaymentProofStorageService` écrit le binaire dans `app.storage.payment-proofs-dir=uploads/payment-proofs`, accepte `jpg/jpeg/png/webp/pdf`, limite à 5 Mo (`app.storage.max-payment-proof-size-bytes=5242880`), génère un nom UUID et ne persiste que ce nom dans `Payment.proofPath`. Un contrôle `startsWith(directory)` bloque le path traversal et la suppression est best-effort si une règle métier échoue après l'écriture. Aucun endpoint de téléchargement de preuve n'est ajouté à cette étape.
    - **Alerte 48 h en journal uniquement** : `@EnableScheduling` + `PaymentAlertScheduler` (`fixedDelayString=${app.payment.alert-check-interval-ms:3600000}`, valeur par défaut 1 h) interroge `status = DECLARED` et `declaredAt < now - 48h`, puis journalise `ALERTE_ADMIN PAYMENT_UNCONFIRMED_48H paymentId=… bookingId=…` en `WARN`. Seuls des identifiants techniques apparaissent dans les logs (convention « aucune donnée personnelle »). Aucun e-mail, WebSocket ou enregistrement d'alerte en base : la notification admin réelle est repoussée à l'Étape 7, qui introduit le back-office.
    - **Erreurs d'entrée cadrées** : en plus des codes métier, `GlobalExceptionHandler` traduit `MissingServletRequestParameterException`, `MissingServletRequestPartException` et `MethodArgumentTypeMismatchException` en `400 VALIDATION_ERROR` ; une clé absente donne `400 IDEMPOTENCY_KEY_MISSING` et une clé trop longue `400 IDEMPOTENCY_KEY_INVALID`. Aucune entrée utilisateur ne doit produire un `500`.
    - **Sécurité en deux niveaux** (cohérent avec D-003/D-005) : `hasRole("TENANT")` à la déclaration, `hasRole("OWNER")` à la confirmation, puis vérification de la relation réservation ↔ locataire/propriétaire dans `PaymentService` (`PAYMENT_NOT_FOR_TENANT`, `PAYMENT_NOT_OWNED`). `GET /payments/booking/{bookingId}` est limité aux parties prenantes ou à un `ADMIN`. Aucune entité JPA n'est exposée : DTO `PaymentDeclaration`, `PaymentResponse`, `PaymentPageResponse`.
- Alternatives écartées :
    - Table dédiée `idempotency_keys` avec politique d'expiration : rajouterait une table et un nettoyage à gérer ; le hash sur le paiement suffit ici car la portée est toujours une ressource métier existante.
    - Se fier à l'unicité SQL seule : la seconde requête lèverait `DataIntegrityViolationException` (500) au lieu de renvoyer la réponse initiale ; le contrôle applicatif précède l'insert et la contrainte ne reste qu'un filet.
    - Conserver `PaymentStatus.PENDING` après déclaration : perdrait la distinction entre « rien n'a été déclaré » et « déclaré mais pas confirmé / en alerte 48 h ».
    - Stocker la preuve en BLOB PostgreSQL : alourdirait la base et rendrait difficile la migration future vers un stockage objet, comme pour les photos (D-003).
    - Envoyer une vraie notification admin dès maintenant : aucun canal/admin back-office n'existe avant l'Étape 7 ; un log horodaté avec identifiants techniques est vérifiable immédiatement sans dépendance externe.
- Impact :
    - Nouveaux fichiers : `PaymentRepository`, `PaymentProofStorageService`, `PaymentService`, `PaymentController`, `PaymentAlertScheduler`, DTOs `PaymentDeclaration`/`PaymentResponse`/`PaymentPageResponse`, 4 classes de test dédiées (27 tests).
    - `Payment` gagne `proof_path`, `declared_at`, `confirmed_at`, `declaration_idempotency_hash` et `confirmation_idempotency_hash` (colonnes créées par Hibernate, aucune migration Flyway supplémentaire). `@EnableScheduling` est ajouté à `LogEtdApplication`.
    - `mvn clean test` (Étapes 1 à 6) : **105 tests, 0 échec, 0 erreur**, BUILD SUCCESS. Routes documentées dans `API_ENDPOINTS.md`.
    - Point à valider par l'humain : l'interprétation du « statut PENDING » comme état d'attente de la réservation, l'obligation de `Idempotency-Key` également sur la confirmation, le stockage local des preuves et l'alerte 48 h limitée à un log.

---

## D-007 — Messagerie, signalements et back-office (Étape 7)

- Date : 2026-11-24
- Étape : 7
- Décision :
  - **Dépendances Boot 4** : ajout de `spring-boot-starter-websocket` et de `spring-boot-starter-aspectj`. Le starter `spring-boot-starter-aop` n'existe plus dans le BOM Spring Boot 4.2.0 (Maven refusait une version manquante) : c'est `spring-boot-starter-aspectj` qui fournit `spring-aop`, AspectJ Weaver et l'auto-configuration AOP.
  - **WebSocket brut plutôt que STOMP** : `/ws/messages` échange des trames JSON (`SUBSCRIBE` puis `MESSAGE`) sans broker STOMP/SockJS, suffisant pour la messagerie demandée. Le handshake est `permitAll` côté Spring Security car un client WebSocket natif ne peut pas toujours poser d'en-tête `Authorization` : le `MessagingWebSocketHandler` vérifie ensuite le JWT (paramètre `token` ou en-tête Bearer), exige un **access token** d'utilisateur `ACTIVE`, puis ferme la session avec `1008` sinon. `MessageBroadcaster` maintient les sessions par `bookingId` et diffuse la même trame à tous les abonnés.
  - **Un seul chemin métier** : la trame WebSocket `MESSAGE` et `POST /api/v1/messages` appellent le même `MessagingService.send` (participation, filtrage, persistance, broadcast). Le REST n'est pas une simple file « offline » : il notifie lui aussi les abonnés, ce qui évite deux règles divergentes.
  - **Masquage conservatif des téléphones** : `PhoneMaskingService` remplace les formats tunisiens internationaux (`+216`, `216`, `00216`, avec séparateurs) et les numéros locaux à 8 chiffres commençant par 2/4/5/9 par `+216******`, **avant** persistance et **avant** diffusion. Les séparateurs ne sont consommés que s'ils précèdent un chiffre, afin de ne pas avaler l'espace suivant le numéro. Le masquage s'applique aussi au corps renvoyé au client : aucun numéro en clair ne transite par l'API ni par la base.
  - **Suspension après 3 signalants distincts** : `ReportRepository.countDistinctReportersByListingId` compte `count(distinct reporter_id)`. Au seuil 3, `Listing.status` passe automatiquement en `SUSPENDED` et une entrée d'audit système est écrite avec `actorId = null`. Un même utilisateur peut signaler plusieurs fois mais ne compte qu'une fois ; signaler sa propre annonce est interdit. Les motifs sont limités à l'enum `ReportReason`.
  - **Audit par AOP `@Audited`** : l'annotation porte l'action, le type de cible et des expressions SpEL pour l'identifiant (`#result.id()`) et les détails (`#args[2].reason()`). `AuditAspect` journalise **après** le succès de la méthode avec l'acteur issu du `SecurityContext` (ou `null` pour une action système) ; une cible introuvable lève une erreur explicite plutôt que d'écrire une entrée incomplète. `@Transactional` sur `AuditService.log` permet de joindre la transaction appelante. Le motif de refus est conservé dans les détails de l'audit sans code spécifique dans le contrôleur.
  - **Back-office minimal** : `GET /admin/queue` réunit les annonces `PENDING`, les signalements `OPEN` et les paiements `DECLARED` vieux de plus de 48 h (même fenêtre que le job de l'Étape 6, sans nouvel e-mail). La validation ne concerne que `PENDING` (`409 LISTING_STATUS_INVALID` sinon) et horodate `lastConfirmedAt` ; le refus exige un motif. `ROLE_ADMIN` est imposé par `SecurityConfig` et revérifié dans `AdminService`.
  - **Compte ADMIN bootstrapé** : pas d'inscription publique ADMIN (D-002 maintenu). `AdminBootstrap` crée au démarrage un administrateur uniquement si `app.admin.bootstrap.enabled=true` et si l'email et le téléphone configurés sont libres. Les identifiants de développement initialement présents dans `application.properties` sont remplacés par des variables d'environnement depuis **D-010** (`ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD`) ; le bootstrap est désormais désactivé par défaut.
  - **Visibilité resserrée** : `ListingSearchService` n'expose plus que `PUBLISHED`. Le statut `PENDING` reste visible pour son propriétaire et l'admin via `GET /listings/{id}`, mais disparaît de la recherche publique ; la note transitoire de D-004 est donc supprimée et `ListingVisibilityTest` vérifie la nouvelle règle sur la vraie PostgreSQL.
  - **Nouvelles tables** : `messages`, `reports`, `audit_logs` sont créées par Hibernate (`ddl-auto=update`) comme les tables précédentes ; aucune migration Flyway supplémentaire n'est nécessaire. Les enums restent stockés en chaîne. Aucune entité JPA n'est sérialisée : DTO `MessageResponse`, `ReportResponse`, `AdminQueueResponse`, `AuditLogPageResponse`, etc.
- Alternatives écartées :
  - STOMP + broker en mémoire : ajoute une couche de protocole et un courtier à configurer pour un usage simple ; le JSON brut suffit et reste testable avec une session mockée.
  - Faire confiance au seul filtre HTTP pour le WebSocket : les clients natifs ne peuvent pas toujours envoyer d'en-tête au handshake ; l'authentification est donc refaite dans le handler après ouverture, avec fermeture explicite en cas d'échec.
  - Appliquer le filtre téléphone uniquement à l'affichage : les numéros resteraient en clair en base et seraient diffusés aux autres participants pendant la fenêtre de persistance.
  - Compter tous les signalements (ou dédupliquer par annonce) : un usage répété par un seul utilisateur pourrait suspendre une annonce ; le décompte par signalant distinct est la règle demandée.
  - `@EntityListener` pour l'audit : il ne voit pas l'acteur du `SecurityContext` et ne permet pas de conserver le motif d'un refus sans annoter l'entité ; l'AOP au niveau service est plus expressif.
  - Inscription publique d'un ADMIN : risque d'élévation de privilèges ; le bootstrap local est conditionné par une propriété et l'unicité email/téléphone.
  - Garder `PENDING` visible dans la recherche : la validation admin n'aurait aucun effet sur la visibilité et l'Étape 7 perdrait son sens.
- Impact :
  - Nouveaux fichiers : entités/repositories `Message`, `Report`, `AuditLog` ; enums `ReportReason`, `ReportStatus`, `AuditAction`, `Audited` ; services `MessagingService`, `ReportService`, `AdminService`, `AuditService`, `PhoneMaskingService`, `MessageBroadcaster` ; `MessagingWebSocketHandler`, `WebSocketConfig`, `AuditAspect`, `AdminBootstrap` ; contrôleurs `MessagingController`, `ReportController`, `AdminController` ; 11 DTO ; 8 classes de test dédiées (40 tests).
  - `SecurityConfig` : `/ws/messages` est permis au niveau HTTP pour le handshake, `/api/v1/admin/**` exige `ROLE_ADMIN` ; les routes messages/signalements restent authentifiées avec contrôle métier de participation.
  - Suite ciblée Étape 7 : **40 tests, 0 échec, 0 erreur**, BUILD SUCCESS. Suite complète Étapes 1 à 7 : **145 tests, 0 échec, 0 erreur**, BUILD SUCCESS (`mvn clean test`).
  - Validation humaine : **validée le 2026-11-24** via « passer ». Les points soumis à validation — protocole WebSocket (trames `SUBSCRIBE`/`MESSAGE` et query `token`), accès des ADMIN aux messages d'une réservation, masquage des numéros locaux à 8 chiffres, seuil de 3 signalants distincts, compte ADMIN bootstrapé et retrait des annonces `PENDING` de la recherche publique — sont acceptés en l'état.

---

## D-008 — Organisation de la documentation commune (transverse, hors étape d'implémentation)

- Date : 2026-11-24
- Étape : transverse — aucun changement de code ni d'API
- Décision :
  - Créer `docs/` à la racine du dépôt comme **source de vérité unique** des documents lus par les deux agents : 3 fichiers Phase 1 (`.docx`) et 2 fichiers Phase 2 (`.html`).
  - Supprimer les 3 copies présentes dans `backendWeb/logEtd/docs/01-specs/` après vérification de leur empreinte SHA-256 (identiques aux originaux). Le dossier a ensuite été entièrement retiré (voir D-009).
  - Laisser les documents spécifiques dans leur projet : `backendWeb/logEtd/docs/` (contexte, architecture, conventions, tâches, API, décisions, Postman, prompt agent) et `frontendWeb/docs/FRONT_TASKS.md` (journal + rapports Hallmark). Les tokens Hallmark restent dans `frontendWeb/src/styles/`.
  - Mettre à jour les trois README et ajouter un aiguillage dans `AGENT_1_PROMPT.md` et `00-context/PROJECT.md` pour référencer `docs/` et rappeler la règle « ne pas dupliquer ».
- Alternatives écartées :
  - Conserver une copie des specs dans chaque projet : risque de divergence (une copie modifiée, l'autre lue par l'agent).
  - Déplacer `API_ENDPOINTS.md` et la collection Postman dans `docs/` : ces artefacts sont produits et maintenus par le backend ; ils restent dans `backendWeb/logEtd/docs/` et sont consommés par le frontend par référence.
- Impact :
  - Aucun changement de code, de route ni de test : `API_ENDPOINTS.md` et la suite de 145 tests restent inchangés.

---

## D-009 — Nettoyage des docs et fusion du contrat d'API (transverse)

- Date : 2026-11-24
- Étape : transverse — aucun changement de code ni d'API
- Décision :
  - Fusionner les 4 règles générales de `02-architecture/API_CONTRACT.md` (518 octets, aucune route) dans `05-api/API_ENDPOINTS.md` sous `## Règles générales`, puis supprimer ce fichier et le dossier `02-architecture/` devenu vide.
  - Corriger `API_ENDPOINTS.md` : retrait de la note de travail d'intégration et du bloc ```` ```markdown ```` non fermé en tête de fichier, qui faisait rendre tout le contrat comme un bloc de code sur GitHub.
  - Déplacer les 3 documents antérieurs (2 specs Phase 1 du 16 nov, rapport Phase 2 du 16 nov) dans `docs/archive/` avec un index indiquant la version réellement implémentée. Ces fichiers ne sont pas des doublons (SHA-256 différents) mais des versions remplacées.
  - Supprimer `backendWeb/logEtd/docs/01-specs/README.md` et le dossier vide ; mettre à jour les README et ajouter les bandeaux « document historique » dans `AGENT_1_PROMPT.md` et `00-context/PROJECT.md`.
- Alternatives écartées :
  - Laisser `API_CONTRACT.md` : contenu redondant avec `CONVENTIONS.md` et jamais consulté hors du prompt de l'Étape 1.
  - Supprimer purement les anciennes versions : l'option B retenue conserve la traçabilité de l'évolution du cahier des charges.
- Impact :
  - Aucun changement de code, de route ni de test : la suite reste à 145 tests réussis.
  - `API_ENDPOINTS.md` reste la seule source de vérité de l'API et s'affiche désormais correctement sur GitHub.
  - Le contrat d'API et les décisions D-001 à D-007 restent en place ; seule l'organisation des fichiers de spécification évolue.

---

## D-010 — Externalisation de la configuration sensible (ARR-01)

- Date : 2026-11-27
- Étape : arriéré backend ARR-01 — aucun changement de route ni de contrat d'API
- Décision :
  - `spring.datasource.url`, `spring.datasource.username` et `spring.datasource.password` sont lus depuis `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`. Aucun mot de passe n'a de valeur par défaut : le démarrage échoue s'il n'est pas fourni.
  - `app.jwt.secret` est lu depuis `JWT_SECRET`. En l'absence de valeur, `JwtService` génère une clé HMAC-SHA256 aléatoire et émet un avertissement : aucun secret n'est codé en dur, les jetons sont invalidés au redémarrage. Une valeur fournie est décodée en base64 et doit représenter au moins 32 octets.
  - Le bootstrap ADMIN passe à `false` par défaut via `ADMIN_BOOTSTRAP_ENABLED`. `ADMIN_EMAIL`, `ADMIN_PHONE` et `ADMIN_PASSWORD` sont vides par défaut ; `AdminBootstrap.run()` refuse déjà toute création si l'un manque. Aucun identifiant réel n'est conservé dans les fichiers versionnés.
  - Les noms de variables sont documentés dans `backendWeb/logEtd/README.md`, sans valeurs.
  - Surefire fixe la taille des pools Hikari pendant les tests (2 connexions max, 0 idle) : 9 contextes Spring chargés pouvaient épuiser les 100 connexions de PostgreSQL local. Le défaut de production n'est pas modifié.
- Alternatives écartées :
  - Conserver les valeurs de développement dans `application.properties` avec un avertissement : le dépôt est public et les valeurs étaient déjà exposées dans le commit `e1ce879`.
  - Ajouter un `application-test.properties` avec un secret de test : il masquerait la configuration principale et introduirait une valeur sensible supplémentaire dans le dépôt.
  - Passer les tests sur H2 : la migration Flyway `V1__exclusion_constraint.sql` est spécifique à PostgreSQL et serait à réécrire, hors périmètre d'ARR-01.
- Impact :
  - Aucune route, aucun DTO, aucun statut ni format d'erreur modifiés ; `API_ENDPOINTS.md` inchangé hormis la note de non-impact.
  - `.\mvnw.cmd -B clean test` avec `DB_PASSWORD` et sans `JWT_SECRET` (clé éphémère) puis `.\mvnw.cmd -B test` avec les deux variables (clé explicite) : **145 tests, 0 échec, 0 erreur, BUILD SUCCESS** à chaque exécution (2026-11-27).
  - Identifiants retirés des README, de `API_ENDPOINTS.md`, des décisions D-007, du journal Étape 7 et de la collection Postman ; le secret de fixture du test WebSocket a été remplacé par une valeur de test sans rapport.
  - **Décision humaine encore requise** : passer le dépôt GitHub en privé ou purger l'historique Git. ARR-01 protège la configuration future mais n'efface pas les valeurs déjà commitées dans `e1ce879`.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**.

---

## D-011 — Périmètre de lecture des réservations (ARR-02)

- Date : 2026-11-27
- Étape : arriéré backend ARR-02 — ajout de `GET /api/v1/bookings`
- Décision (arbitrage humain) :
  - Un `ADMIN` voit **toutes les réservations**, en pagination, comme pour la file back-office et le journal d'audit ; il n'est pas traité comme un simple propriétaire et n'est pas exclu de la route.
  - `TENANT` voit ses propres réservations ; `OWNER` voit celles portant sur ses annonces. Le filtrage est appliqué côté service à partir de l'utilisateur authentifié, jamais depuis un paramètre de requête.
  - La réponse est un DTO paginé `BookingPageResponse` (`content`, `page`, `size`, `totalElements`, `totalPages`), trié par `id` croissant ; aucune entité JPA n'est sérialisée.
  - `page >= 0` et `1 <= size <= 50` ; les erreurs suivent le format standard `{code, message, details, timestamp}` avec `INVALID_PAGE`, `INVALID_PAGE_SIZE` ou `PAGE_SIZE_TOO_LARGE`.
- Alternatives écartées :
  - ADMIN limité à ses propres annonces : incohérent avec son rôle de modération ; la file d'attente et l'audit donnent déjà une vue globale.
  - `403` pour ADMIN : l'aurait empêché d'instruire une réservation litigieuse.
  - Accepter un `tenantId`/`ownerId` en paramètre : risque de lecture croisée ; le périmètre est déduit du token.
- Impact :
  - Nouvelle route documentée dans `API_ENDPOINTS.md` et ajoutée à la collection Postman ; aucun contrat existant n'est modifié.
  - 6 tests ajoutés (service + contrôleur) : suite complète à **151 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
  - Le frontend conservera ses registres `localStorage` jusqu'à une étape dédiée ; la migration vers l'API n'est pas incluse dans ARR-02.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**.

---

## D-012 — Périmètre de lecture des visites et non-divulgation du code (ARR-03)

- Date : 2026-11-27
- Étape : arriéré backend ARR-03 — ajout de `GET /api/v1/visits`
- Décision :
  - Le contrat de lecture aligne celui des réservations (D-011) : `TENANT` voit ses visites, `OWNER` celles portant sur ses annonces (`listing.owner.id`), `ADMIN` **toutes** les visites. Le périmètre est déduit du token, jamais d'un paramètre de requête.
  - `page >= 0` et `1 <= size <= 50`, tri par `id` croissant, réponse `VisitPageResponse` de DTO (`VisitResponse`), aucune entité JPA sérialisée. Erreurs `INVALID_PAGE`, `INVALID_PAGE_SIZE`, `PAGE_SIZE_TOO_LARGE` au format standard.
  - Le `proofCode` n'est **jamais** renvoyé par cette route, quel que soit le rôle : la règle de l'étape 3 (D-004 / `API_ENDPOINTS.md`) reste la seule source de vérité — code à 6 chiffres révélé au propriétaire uniquement par `POST /visits/{id}/confirm`, comparé en temps constant puis effacé après `POST /visits/{id}/proof`. `status`, `scheduledAt` et `provenAt` sont en revanche exposés normalement.
- Alternatives écartées :
  - Réutiliser `VisitResponse.from(visit, true)` pour le propriétaire : cela transformerait une lecture en seconde divulgation d'un secret à usage unique et contredirait le contrat documenté.
  - Filtrer `OWNER` sur le champ `owner_id` figé à la demande : le rattachement à l'annonce (`listing.owner.id`) est la relation de référence, cohérente avec ARR-02.
  - Ajouter une règle `hasRole` dans `SecurityConfig` : tous les rôles authentifiés sont légitimes pour consulter leur périmètre ; le filtrage métier suffit.
- Impact :
  - Nouvelle route documentée dans `API_ENDPOINTS.md` et ajoutée à la collection Postman ; aucun contrat existant n'est modifié.
  - 6 tests ajoutés (service + contrôleur) : suite complète à **157 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
  - Le frontend conserve ses registres `localStorage` jusqu'à une étape dédiée ; la migration n'est pas incluse dans ARR-03.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**.

---

## D-013 — Lecture protégée des photos d'annonces (ARR-04)

- Date : 2026-11-27
- Étape : arriéré backend ARR-04 — lecture des photos et retrait des chemins de stockage des DTO
- Décision (arbitrage humain) :
  - **Endpoint protégé retenu** : `GET /api/v1/listings/{listingId}/photos/{photoId}` authentifié, qui vérifie la visibilité de l'annonce et diffuse les octets avec le bon type MIME et `Cache-Control: no-store`. `GET /api/v1/listings/{id}/photos` fournit la liste des URLs relatives.
  - URLs signées à courte durée **écartées** : elles placeraient une signature dans l'URL (donc dans les journaux, préoccupation déjà soulevée en ARR-06) et demanderaient un secret de signature supplémentaire.
  - Les DTO ne contiennent plus de valeur de stockage : `PhotoResponse.path` devient `url`, `ListingSummaryDTO.photoPath` devient `photoUrl`. La règle « jamais d'entité JPA exposée » est conservée ; `app.storage.photos-dir` et le nom de fichier généré restent internes.
  - Visibilité : annonce `PUBLISHED` pour tout utilisateur authentifié ; annonce non publiée uniquement pour son `OWNER` ou un `ADMIN`. Une photo qui n'appartient pas à l'annonce du chemin renvoie `404 PHOTO_NOT_FOUND` pour ne pas révéler son existence. Les preuves de paiement ne sont pas concernées.
- Alternatives écartées :
  - Servir les fichiers par un handler statique public : aucun contrôle d'accès par annonce, contraire au besoin.
  - Conserver `path` dans les DTO (nom UUID sans répertoire) : choix validé par l'humain de retirer toute valeur de stockage des réponses, quitte à adapter le frontend ensuite.
- Impact :
  - Contrat d'API mis à jour (`API_ENDPOINTS.md`) : deux routes GET et renommage de champs dans la recherche et le détail d'annonce ; collection Postman complétée.
  - 6 tests ajoutés : suite complète à **163 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
  - Le frontend devra remplacer `photoPath` par `photoUrl` et charger les octets avec un `fetch` authentifié (`blob:`), car un `<img src>` ne transporte pas d'en-tête `Authorization`. Le stand-in Wikimedia est retiré dans une étape frontend dédiée, hors de ARR-04.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**.

---

## D-014 — Traitement admin des signalements et paiements en retard (ARR-05)

- Date : 2026-11-27
- Étape : arriéré backend ARR-05 — rendre la file d'administration traitable
- Décision (arbitrage humain) :
  - **Signalement « infondé / DISMISSED »** : réutiliser le statut existant `REJECTED` plutôt que d'ajouter une valeur `DISMISSED` à `ReportStatus`. Les deux routes `resolve` et `dismiss` produisent respectivement `RESOLVED` et `REJECTED`, tout en étant distinguées dans le journal par `REPORT_RESOLVED` et `REPORT_DISMISSED`. Aucune migration de base nécessaire.
  - **Paiements en retard** : ajouter deux statuts terminaux distincts `ARCHIVED` (dossier classé conservé sans suite) et `CLOSED` (décision finale) à `PaymentStatus`. La transition n'est autorisée que depuis `DECLARED` avec `declaredAt` antérieur à `now - 48h` — exactement le critère d'affichage dans la file — et exige un motif non vide (≤ 500 caractères) conservé dans l'audit. Chaque action écrit `PAYMENT_ARCHIVED` ou `PAYMENT_CLOSED`.
  - `ARCHIVED` et `CLOSED` sont des statuts terminaux : la confirmation du propriétaire est bloquée (`409 PAYMENT_STATUS_INVALID`) comme pour `CONFIRMED` et `BLOCKED`, et les éléments sortent de la file sans modifier son filtre.
  - Toutes les actions exigent le rôle `ADMIN`, vérifié à la fois par `SecurityConfig` (`/api/v1/admin/**`) et par le service (`ADMIN_ROLE_REQUIRED`).
- Alternatives écartées :
  - Ajouter `DISMISSED` à `ReportStatus` : deux statuts quasi équivalents à maintenir, sans bénéfice pour le contrat existant.
  - Un seul statut `CLOSED` pour « classé » et « clôturé » : la différence ne serait visible que dans le journal, pas dans le DTO renvoyé.
  - Réutiliser `BLOCKED` pour « clôturé » et ne rien changer pour « classé » : ce dernier resterait visible dans la file, contraire au besoin.
- Impact :
  - Quatre routes POST documentées dans `API_ENDPOINTS.md` et ajoutées à la collection Postman ; aucun contrat existant n'est cassé (seuls de nouveaux statuts et champs d'audit apparaissent).
  - 17 tests ajoutés (10 service, 6 contrôleur, 1 paiement) : suite complète à **180 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
  - Le frontend ajoutera les quatre actions dans `/admin/queue` dans une étape dédiée, après validation de cette étape backend.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**.

---

## D-015 — Ticket WebSocket à usage unique (ARR-06)

- Date : 2026-11-27
- Étape : arriéré backend ARR-06 — sécurité du handshake WebSocket + adaptation frontend immédiate
- Décision (arbitrage humain) :
  - Le client authentifié appelle `POST /api/v1/ws/ticket` avec l'access token en en-tête ; la réponse contient `{ticket, expiresAt}`. Le handshake `/ws/messages` n'accepte que `?ticket=<ticket>` : ni `?token=` ni Bearer. L'access token ne figure donc plus dans une URL, où il serait journalisé (problème soulevé en D-013 et D-014).
  - Le ticket est un JWT signé avec la clé `JWT_SECRET` existante, de type `ticket`, avec un `jti` unique et une durée de vie de 60 s (`app.websocket.ticket-ttl-seconds`). Aucun secret de signature supplémentaire n'est introduit. Le registre des `jti` est maintenu en mémoire et consommé atomiquement : un ticket ne peut ouvrir qu'une seule session ; redémarrage ou autre instance invalident les tickets en cours.
  - `MessagingWebSocketHandler` résout l'utilisateur `ACTIVE` après consommation ; la participation à la réservation reste vérifiée à la trame `SUBSCRIBE`, et la trame `MESSAGE` appelle toujours `MessagingService`. Session fermée `1008` avec `UNAUTHENTICATED` (ticket absent, `?token=` fourni) ou `INVALID_TICKET` (signature, expiration, réutilisation, compte inactif).
  - La suppression de `?token=` est immédiate, sans période de compatibilité : `messagesSocket.ts` demande un ticket avant d'ouvrir le socket, tout en conservant la signature `openMessagesSocket(bookingId, accessToken, callbacks)` et le repli REST `POST /api/v1/messages`.
- Alternatives écartées :
  - **Cookie HttpOnly** posé par l'endpoint ticket : éviterait le paramètre de requête mais ajouterait la gestion CSRF et un couplage au domaine/cookie, sans bénéfice pour le client React local.
  - **STOMP CONNECT** avec ticket dans la première trame : plus propre côté protocole, mais remettrait en cause le choix « WebSocket brut » de D-005 et imposerait une refonte du handler et du client.
  - **Conserver `?token=` en repli** : le JWT continuerait d'apparaître dans les URL et la dette resterait ouverte.
  - **Échanger le ticket contre un access token** : inutile ; le ticket ne sert qu'au handshake et aucun endpoint `/refresh` n'est ajouté.
- Impact :
  - Nouvelle route documentée dans `API_ENDPOINTS.md` et ajoutée à la collection Postman (40 requêtes) ; contrat WebSocket modifié de façon incompatible avec F7, mais backend et frontend livrés dans la même étape.
  - 9 tests backend ajoutés et 6 tests de handler réécrits : suite complète à **189 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
  - Frontend : **28 tests réussis sur 8 fichiers**, `npm run build` réussi ; les tests F5/F7 ont été adaptés au ticket.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**.

---

## D-016 — Échec explicite au démarrage sans `DB_PASSWORD`

- Date : 2026-11-27
- Étape : durcissement suite au diagnostic du lancement du 23:03 — aucun changement de route ni de contrat d'API
- Contexte : le lancement sans `DB_PASSWORD` produisait une pile Hibernate `The server requested SCRAM-based authentication, but no password was provided.`, sans indication de la variable manquante. Le `WARN app.jwt.secret est absent` émis juste avant est, lui, le comportement prévu par D-010 en développement.
- Décision :
  - `LogEtdApplication.main()` enregistre un `ApplicationContextInitializer` qui vérifie la propriété **résolue** `spring.datasource.password` avant la création des beans. Si elle est absente ou blanche, il lève `IllegalStateException` avec le message `DB_PASSWORD est absent : definir la variable d'environnement DB_PASSWORD (ou -Dspring.datasource.password / --spring.datasource.password=<valeur>) avant de demarrer l'application.`
  - Le contrôle porte sur la propriété résolue et non sur une seule variable : `DB_PASSWORD`, `SPRING_DATASOURCE_PASSWORD`, `-Dspring.datasource.password` et `--spring.datasource.password=<valeur>` restent tous acceptés. Aucune valeur réelle n'est ajoutée au dépôt.
  - Aucun secret n'est journalisé : le message ne contient que le nom des variables/propriétés.
- Alternatives écartées :
  - Ajouter un mot de passe de développement par défaut dans `application.properties` : réintroduirait un secret versionné, contrairement à D-010.
  - Un `ApplicationRunner` ou un `@PostConstruct` : s'exécutent trop tard, après la tentative de connexion Hibernate qui produit la pile peu lisible.
  - Vérifier uniquement `System.getenv("DB_PASSWORD")` dans `main()` : refuserait à tort les configurations fournies par argument JVM, argument de ligne de commande ou `SPRING_DATASOURCE_PASSWORD`.
- Impact :
  - Aucune route, aucun DTO, aucun statut ni format d'erreur HTTP modifié ; l'application ne démarre simplement pas sans configuration valide.
  - 3 tests unitaires ajoutés (`LogEtdApplicationStartupTest`) : **192 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27 (`.\mvnw.cmd -B clean test`).
  - Démarrage sans variable : message explicite immédiat, plus de pile `SCRAM`. Démarrage avec variable : `Tomcat started on port 8082`, puis arrêt du serveur.
- Validation : **acceptée par l'humain le 2026-11-27 sans mot-clé `passer`** (instruction explicite : ne plus demander d'acceptation, simplement signaler la fin).

---

## D-017 — Carte géographique réelle (backend)

- Date : 2026-11-28
- Étape : fonctionnalité CARTE, backend uniquement (frontend dans `frontendWeb/docs/FRONT_TASKS.md`)
- Contexte : l'humain demande une carte réelle visible à l'ouverture du site et pendant la recherche, avec des outils **gratuits** et backend modifiable. Une image de référence a été fournie mais n'est pas lisible par l'agent : aucun style visuel n'est inventé côté backend.
- Décision :
  - **Tuiles OpenStreetMap + Leaflet** (licence BSD-2) retenues côté frontend ; aucun service payant (Google Maps, Mapbox). Aucun géocodage serveur implémenté pour l'instant : le point est choisi manuellement sur la carte par le propriétaire.
  - Nouvelles colonnes optionnelles `latitude`/`longitude` (`DOUBLE PRECISION`) sur `listings`, avec index composite. La migration `V2__listing_coordinates.sql` utilise `ADD COLUMN IF NOT EXISTS` car Hibernate (`ddl-auto=update`) crée déjà les colonnes au démarrage : l'ordre des deux mécanismes est ainsi sans effet. **Aucune coordonnée n'est inventée** pour les annonces existantes.
  - `ListingRequest`/`ListingResponse` acceptent les coordonnées en optionnel ; elles doivent être **fournies ensemble** et dans les bornes `[-90,90]` / `[-180,180]`, sinon `400 INVALID_COORDINATES`. `ListingService` les enregistre à la création et à la mise à jour, sans déduction depuis `city`/`exactAddress`.
  - Précision exposée : **3 décimales (~100 m)** dans tous les DTO publics (`ListingSummaryDTO`, `ListingResponse` pour un tiers, `MapListingResponse`) via `Coordinates.roundPublic()`. Le propriétaire et l'ADMIN reçoivent les coordonnées **exactes** ; l'adresse exacte reste réservée au propriétaire/ADMIN comme précédemment.
  - Filtre géographique : **bbox** `minLat/maxLat/minLng/maxLng`, retenue contre un centre+rayon car elle correspond au déplacement de la carte et s'indexe simplement. Elle s'applique à `GET /api/v1/listings` **et** au nouveau `GET /api/v1/listings/map`, sans casser les filtres ni la pagination existants.
  - `GET /api/v1/listings/map` ne renvoie que les annonces `PUBLISHED` et localisées, avec une projection légère (`id`, `title`, coordonnées arrondies, `city`, `district`, `photoUrl`, prix), une limite `1..500` (défaut 500) et le format d'erreur standard. Réponse vide `[]` si aucune annonce n'est localisée.
  - Aucun Bearer n'est envoyé aux serveurs de tuiles : le front appelle uniquement le backend avec le JWT, puis charge les tuiles OSM anonymement.
- Alternatives écartées :
  - Géocodage Nominatim côté serveur : politique OSM (max 1 requête/s, attribution, pas d'usage bulk) et dépendance réseau ; reporté, le propriétaire positionne le point manuellement.
  - Coordonnées exactes dans les DTO publics : exposerait l'emplacement précis du logement.
  - Centre + rayon km : calcul de distance supplémentaire et bbox plus simple pour l'index composite.
  - Injecter un point par défaut (centre de Monastir) dans les annonces sans coordonnées : fausserait la carte.
- Impact :
  - 4 tests ajoutés (2 `ListingSearchServiceTest` : arrondi/prix et bbox inversée ; 2 `ListingServiceTest` : stockage exact et coordonnées incomplètes). **196 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-28 (`$env:DB_PASSWORD='admin'; .\mvnw.cmd -B clean test`).
  - Migration V2 appliquée dans le contexte de test (`Successfully applied 1 migration ... now at version v2`) sans erreur, malgré les colonnes déjà créées par Hibernate.
  - Aucun commit ni push ; la question du dépôt GitHub privé / purge de l'historique contenant d'anciens secrets (`e1ce879`) reste ouverte côté humain.

---

## D-018 — Aucune migration `V3` pour les tables de compte (2026-11-29)

- Date : 2026-11-29
- Étape : fonctionnalité compte — décision de schéma, aucun changement de route ni de contrat d'API
- Contexte : les entités `Favorite`, `SavedSearch` et `ContactRequest` (tables `favorites`, `saved_searches`, `contact_requests`) ont été ajoutées pour les favoris, les recherches sauvegardées et les demandes de contact de `/me`. La question d'une migration Flyway `V3` était restée ouverte.
- Décision :
  - **Aucune migration `V3` n'est ajoutée.** Comme pour `messages`, `reports` et `audit_logs` (D-007), ces tables sont créées et maintenues par `spring.jpa.hibernate.ddl-auto=update`. Flyway reste réservé à `V1` (contrainte d'exclusion PostgreSQL que Hibernate ne peut pas exprimer) et `V2` (index composite explicitement versionné des coordonnées).
  - Aucune contrainte PostgreSQL-specific n'est nécessaire sur ces trois tables : les clés étrangères, colonnes et valeurs non nulles sont portées par les annotations JPA, et l'unicité d'un favori est déjà vérifiée dans `AccountService` avant insertion via `FavoriteRepository.findByUserIdAndListingId`.
  - Ajouter un `CREATE TABLE IF NOT EXISTS` ou des `ADD COLUMN IF NOT EXISTS` dans `V3` dupliquerait le travail d'Hibernate sans garantie supplémentaire, et obligerait à maintenir deux définitions du même schéma.
- Alternatives écartées :
  - Migration `V3` idempotente reflétant les trois entités : redondante avec `ddl-auto=update`, utile seulement si le projet passait un jour à `ddl-auto=validate` avec un schéma versionné complet.
  - Contrainte `UNIQUE (user_id, listing_id)` sur `favorites` via Flyway : non demandée par le contrat et potentiellement bloquante sur une base existante contenant des doublons ; le contrôle applicatif existant suffit.
- Impact :
  - Aucun fichier Java, DTO, endpoint ni test modifié ; le contrat d'API et les 92 tests frontend / 26 tests backend unitaires restent inchangés.
  - Les tests `@SpringBootTest` qui vérifient réellement la création des tables nécessitent toujours une PostgreSQL locale et `DB_PASSWORD` ; cet environnement de vérification ne les fournit pas (voir `FRONT_TASKS.md`).

---

## D-019 — Assistant IA local Ollama : classification fermée puis génération ancrée (2026-11-29)

- Date : 2026-11-29
- Étape : fonctionnalité frontend, aucun changement de contrat d'API ni d'endpoint backend
- Contexte : l'humain dispose d'Ollama avec `llama3.2:latest` et demande un assistant utile aux routes et actions déjà livrées. Une première génération libre a été observée dans le navigateur : elle inventait des champs, un bouton et une notification qui n'existent pas dans l'application.
- Décision :
  - Le navigateur appelle directement `http://127.0.0.1:11434/api/chat` avec `model: "llama3.2"`, `stream: false`, `format: "json"`, `temperature: 0` et `num_predict: 80`. Aucun proxy backend ni endpoint `/api/v1/assistant/**` n'est ajouté, et aucun `Authorization` n'est envoyé à Ollama.
  - Le premier appel du modèle **classifie** une intention dans une liste fermée de treize valeurs. Le second appel **rédige** la réponse en français ou en arabe depuis un bloc `FAITS VÉRIFIÉS` : routes réelles, actions autorisées selon le rôle et seuls résultats de `GET /api/v1/listings?city=...&page=0&size=3` appelé sans jeton. Un garde-fou rejette tout prix, compte d'annonces, chemin ou élément non présent dans ces faits et revient aux modèles traduits fr/ar.
  - Un garde-fou local fr/ar corrige les intentions explicites. `llama3.2` avait en effet classé « Comment demander une visite ? » comme `search` malgré une liste fermée ; des exemples ont été ajoutés au prompt et le mot « visite » prime désormais sur « Comment ».
  - Les intentions privées demandent une session pour un visiteur public : la réponse oriente vers `/login` sans prétendre qu'une action a été exécutée. Pour un locataire, une visite part d'une annonce réelle, puis `/tenant/visits` ou `/tenant/visits/new?listingId=<id>` ; le formulaire ne demande qu'une date et une heure. Aucun champ, bouton, notification, avis ou témoignage non documenté n'est mentionné.
  - Le widget utilise les tokens de thème existants, les propriétés logiques pour `dir="rtl"` et `prefers-reduced-motion`. Les raccourcis dépendent du rôle réel issu de la session (`PUBLIC`, `TENANT`, `OWNER`, `ADMIN`).
- Alternatives écartées :
  - Génération libre sans garde-fou : production observée de boutons, champs et notifications imaginaires ; contraire à l'exigence « aucune donnée inventée ». La rédaction est conservée mais strictement limitée aux faits vérifiés, avec repli sûr.
  - Proxy backend vers Ollama : inutile ici car le POST JSON fonctionne depuis `http://localhost:5173/` ; si l'application change d'origine, configurer `OLLAMA_ORIGINS` plutôt qu'un endpoint applicatif.
  - Données d'annonces simulées dans le prompt : le message indique explicitement qu'aucune annonce réelle n'a pu être lue quand l'API échoue.
- Impact :
  - Huit tests frontend concernent l'assistant ; **101 tests réussis sur 17 fichiers** et build de production réussi.
  - Vérification navigateur : deux POST `/api/chat` 200 par question — classification JSON puis rédaction avec `FAITS VÉRIFIÉS` — sans `Authorization`, thèmes clair/sombre mesurés sur le panneau, `?lang=ar` en `dir="rtl"`, réponses générées ancrées en français et en arabe, zéro erreur console, aucun Bearer sur Ollama ni les fonds statiques. Les `500` éventuels viennent du backend local indisponible sur les listings.
  - Aucun commit ni push.

