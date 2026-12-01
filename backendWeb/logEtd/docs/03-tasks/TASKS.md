# Suivi des tâches — Agent 1 (Backend Spring Boot)

## Règle de travail
L'agent réalise UNE étape à la fois. Il s'arrête à la fin de chaque étape et demande validation humaine. L'agent ne passe JAMAIS à l'étape suivante sans validation explicite.

## Légende
- [ ] À faire
- [~] En cours
- [x] Terminé et validé par l'humain
- [!] Bloqué

---

## ÉTAPE 1 — Initialisation (TERMINÉE — validée par l'humain)

### Configuration
- [x] Vérifier `src/main/resources/application.properties` (connexion PostgreSQL + `ddl-auto=update`)
- [x] Ajouter les dépendances manquantes dans `pom.xml` (si besoin)

### Énumérations (créer dans `src/main/java/org/logetd/shared/`)
- [x] `Role.java` (TENANT, OWNER, ADMIN)
- [x] `UserStatus.java` (ACTIVE, SUSPENDED, BANNED)
- [x] `ListingStatus.java` (DRAFT, PENDING, PUBLISHED, REFUSED, SUSPENDED, TO_RECONFIRM)
- [x] `GenderRule.java` (MALE_ONLY, FEMALE_ONLY, MIXED)
- [x] `BookingStatus.java` (REQUESTED, ACCEPTED, DEPOSIT_PENDING, CONFIRMED, IN_PROGRESS, CLOSED, REFUSED, EXPIRED, CANCELLED)
- [x] `PaymentType.java` (DEPOSIT, RENT, CAUTION)
- [x] `PaymentMethod.java` (D17, BANK_TRANSFER, CASH)
- [x] `PaymentStatus.java` (PENDING, DECLARED, CONFIRMED, BLOCKED)
- [x] `VisitStatus.java` (REQUESTED, CONFIRMED, CANCELLED, EXPIRED, PROVEN)

### Entités JPA (créer dans `src/main/java/org/logetd/domain/...`)
- [x] `org.logetd.domain.user.User` (table `users`)
- [x] `org.logetd.domain.listing.Listing` (table `listings`)
- [x] `org.logetd.domain.listing.Place` (table `places`)
- [x] `org.logetd.domain.booking.Booking` (table `bookings`)
- [x] `org.logetd.domain.booking.Visit` (table `visits`)
- [x] `org.logetd.domain.payment.Payment` (table `payments`)

### Vérification
- [x] L'application démarre sans erreur (`mvn spring-boot:run` — validé via `mvn test` / `@SpringBootTest`)
- [x] Les tables sont créées dans PostgreSQL (vérifiable dans pgAdmin)
- [x] `DECISIONS.md` mis à jour

---

## ÉTAPE 2 — Auth (TERMINÉE — validée par l'humain)
- [x] `POST /api/v1/auth/register` (TENANT, OWNER)
- [x] `POST /api/v1/auth/login` (JWT)
- [x] `POST /api/v1/auth/logout`
- [x] BCrypt coût 12
- [x] Tests unitaires et MockMvc

### Détails de l'Étape 2
- Sécurité stateless (Spring Security) : session `STATELESS`, CSRF désactivé, filtre JWT propriétaire.
- Access token JWT (TTL 900 s) et refresh token JWT (TTL 604800 s) : seul le hash SHA-256 du refresh token est stocké en base (`refresh_tokens`).
- Réponses via DTO (`RegisterRequest`, `LoginRequest`, `UserResponse`, `TokenResponse`) : aucune entité JPA n'est exposée.
- Format d'erreur standard `{code, message, details, timestamp}` via `GlobalExceptionHandler` (validation, erreurs métier, 401/403).
- Vérification : `mvn test` → **15 tests, 0 échec, 0 erreur** (`AuthServiceTest` 8 tests unitaires, `AuthControllerTest` 6 tests MockMvc + 1 test de sécurité existant).

---


## ÉTAPE 3 — Annonces & Places (TERMINÉE — validée par l'humain)

### Objectif
Un propriétaire peut publier un logement avec ses places et ses photos.

### Tâches
- [x] `ListingRepository`, `PlaceRepository`, `ListingPhotoRepository`
- [x] `FileStorageService.java` (stockage local des photos)
- [x] `ListingService.java` (règles métier : plafond 3 annonces, statuts)
- [x] `ListingController.java` :
    - [x] `POST /api/v1/listings` (OWNER)
    - [x] `GET /api/v1/listings/{id}`
    - [x] `PUT /api/v1/listings/{id}` (OWNER)
    - [x] `POST /api/v1/listings/{id}/photos` (multipart, min 3, max 15, dont 1 extérieure)
    - [x] `POST /api/v1/listings/{id}/places` (OWNER)
- [x] DTOs : `ListingRequest`, `ListingResponse`, `PlaceRequest`, `PlaceResponse` (+ `PhotoResponse` imbriqué)
- [x] Validation : 3 photos min, 1 extérieure, plafond 3 logements (`LISTING_LIMIT_REACHED`)
- [x] Masquage de l'adresse exacte pour les visiteurs non autorisés
- [x] Tests : `ListingServiceTest`, `ListingControllerTest`
- [x] Documentation mise à jour (`API_ENDPOINTS.md`, `DECISIONS.md`)

### Détails de l'Étape 3
- Nouvelle entité `ListingPhoto` (table `listing_photos`) : chemin relatif, drapeau `exterior`, ordre, horodatage. Le binaire reste sur le disque (`uploads/photos`), seule la référence est en base.
- Statuts : création en `DRAFT`, passage automatique en `PENDING` dès que l'annonce a ≥ 3 photos dont 1 extérieure **et** ≥ 1 place (la publication `PUBLISHED` reste à l'Étape 7, validation admin).
- Contrôle d'accès en deux niveaux : `hasRole("OWNER")` dans `SecurityConfig` + vérification de propriété dans `ListingService` (`LISTING_NOT_OWNED`).
- Adresse exacte masquée (`null`) dans `GET /listings/{id}` pour tout utilisateur autre que le propriétaire ou un `ADMIN`.

### Critères d'acceptation
- [x] `mvn clean compile` sans erreur
- [x] `mvn test` passe (tous les tests, y compris ceux des Étapes 1 et 2) — **31 tests, 0 échec, 0 erreur**
- [x] Un propriétaire peut créer une annonce → 201 Created
- [x] Upload de 3 photos → 200 OK
- [x] Créer une place → 201 Created
- [x] 4ème annonce → 400 `LISTING_LIMIT_REACHED`
- [x] Un étudiant ne peut pas créer d'annonce → 403 Forbidden

---

## ÉTAPE 4 — Recherche & Filtres (TERMINÉE — validée par l'humain)

### Objectif
Les étudiants peuvent chercher avec des critères, paginer, et voir le coût réel mensuel.

### Tâches
- [x] `ListingSearchService.java` (JPA Specification, critères dynamiques)
- [x] Endpoint `GET /api/v1/listings` avec filtres :
    - [x] `city`, `district`, `budgetMin`, `budgetMax`
    - [x] `genderRule`, `furnished`, `chargesIncluded`, `internetIncluded`
    - [x] `page`, `size` (max 50)
- [x] Projection DTO (`ListingSummaryDTO`) pour éviter le N+1
- [x] Exclusion des places déjà réservées sur la période demandée
- [x] Calcul du coût réel mensuel (loyer + charges + estimations)
- [x] Tests : `ListingSearchServiceTest`, `ListingSearchControllerTest`
- [x] Documentation mise à jour (`API_ENDPOINTS.md`, `DECISIONS.md`)

### Détails de l'Étape 4
- Nouveaux champs filtrables sur `Listing` : `district`, `furnished`, `chargesIncluded`, `internetIncluded` (booléens `false` par défaut, colonnes `NOT NULL`) ; sur `Place` : `estimationsMillimes` (Long, défaut 0) pour chiffrer le coût réel. Les constructeurs DTO de l'Étape 3 sont conservés pour compatibilité.
- `ListingRepository` étend `JpaSpecificationExecutor<Listing>` : les filtres dynamiques sont composés dans une `Specification` (ville en égalité insensible à la casse, quartier en `LIKE`, budget sur le loyer des places avec `distinct`).
- **Projection sans N+1** : 1 page d'annonces + 1 requête groupée pour les places + 1 pour les photos + 1 pour les places réservées, puis assemblage en mémoire. `ListingSummaryDTO` n'expose ni adresse exacte ni entité JPA.
- **Coût réel mensuel** = `monthlyRentMillimes + chargesMillimes + estimationsMillimes` (millimes) ; `monthlyCostFromMillimes` est le minimum des places disponibles d'une annonce.
- **Exclusion des réservations** : si `startDate`/`endDate` sont fournis, les places avec une réservation active (`ACCEPTED`, `DEPOSIT_PENDING`, `CONFIRMED`, `IN_PROGRESS`) chevauchant la période sont retirées (`startDate <= endDate` ET `endDate >= startDate`, bornes inclusives alignées sur `daterange(..., '[]')` — voir D-005) ; une annonce dont toutes les places sont indisponibles est masquée. `BookingRepository` est créé ici et sera réutilisé à l'Étape 5.
- Visibilité : `PUBLISHED` **et** `PENDING` tant que la validation admin de l'Étape 7 n'existe pas. Pagination par défaut `page=0`, `size=20`, tri par `id` croissant, `size` max 50.

### Critères d'acceptation
- [x] `GET /listings?city=Monastir&budgetMax=600000` → résultats filtrés
- [x] `GET /listings?page=0&size=100` → 400 BAD_REQUEST (`PAGE_SIZE_TOO_LARGE`)
- [x] Les places déjà réservées sur la période n'apparaissent pas dans les résultats
- [x] Le coût réel mensuel est affiché dans la réponse (`realMonthlyCostMillimes`, `monthlyCostFromMillimes`)
- [x] `mvn test` passe : **41 tests, 0 échec, 0 erreur** (Étapes 1 à 4)

---

## ÉTAPE 5 — Visites & Réservations (CRITIQUE) (TERMINÉE — validée par l'humain le 2026-11-24)

### Objectif
Un étudiant visite, puis réserve. **La contrainte anti-chevauchement doit être testée.**

### Tâches
- [x] `VisitRepository`, `BookingRepository` (ce dernier créé à l'Étape 4, étendu ici)
- [x] `VisitService.java` (demande, confirmation, code à usage unique)
- [x] `BookingService.java` (demande, acceptation, gestion statuts)
- [x] `VisitController.java` :
    - [x] `POST /api/v1/visits`
    - [x] `POST /api/v1/visits/{id}/confirm` (OWNER, génère `proofCode`)
    - [x] `POST /api/v1/visits/{id}/proof` (TENANT, saisie code + position)
- [x] `BookingController.java` :
    - [x] `POST /api/v1/bookings`
    - [x] `POST /api/v1/bookings/{id}/accept`
    - [x] `POST /api/v1/bookings/{id}/deposit-pending` (OWNER, transition supplémentaire)
    - [x] `POST /api/v1/bookings/{id}/confirm` (OWNER, transition supplémentaire)
- [x] **Gestion de la contrainte** : `@ExceptionHandler` qui attrape `DataIntegrityViolationException` et `CannotAcquireLockException` → `409 BOOKING_DATES_UNAVAILABLE` (jamais 500)
- [x] **Test critique** : deux threads simultanés → 1 succès, 1 erreur 409 (à la création **et** à l'acceptation)
- [x] Tests : `BookingServiceTest` (12), `VisitServiceTest` (11), `BookingControllerTest` (6), `VisitControllerTest` (6), `BookingConcurrencyTest` (2)
- [x] Documentation mise à jour (`API_ENDPOINTS.md`, `DECISIONS.md`)

### Détails de l'Étape 5
- **Visites** : `POST /visits` crée une visite `REQUESTED` (annonce `PUBLISHED` ou `PENDING`, date future obligatoire). Seul le propriétaire peut confirmer : il reçoit alors un `proofCode` à 6 chiffres généré par `SecureRandom`. Ce code est comparé en temps constant (`MessageDigest.isEqual`) lors de `POST /visits/{id}/proof`, puis **effacé** : il est à usage unique. La position (`latitude`/`longitude`) transmise avec la preuve est facultative et stockée sur la visite. Les visiteurs ne voient jamais le code.
- **Anti-chevauchement à deux niveaux** : (1) verrou pessimiste `Place.findByIdForUpdate` + pré-contrôle `existsOverlapping` sur les statuts bloquants (`REQUESTED`, `ACCEPTED`, `DEPOSIT_PENDING`, `CONFIRMED`, `IN_PROGRESS`) à la création → 409 immédiat et sérialisation des demandes concurrentes ; (2) `saveAndFlush` aux transitions de statut pour que la contrainte PostgreSQL `no_overlap_active_booking` joue aussi en cas de course entre deux acceptations.
- **Concurrence réelle** : `BookingConcurrencyTest` utilise deux vrais threads et la vraie base PostgreSQL. Il a mis en évidence un deadlock (`SQLSTATE 40P01`, `CannotAcquireLockException`) puis une violation d'exclusion (`SQLSTATE 23P01`) ; les deux sont désormais traduits en `409 BOOKING_DATES_UNAVAILABLE`. Aucun `500` n'est toléré par le test.
- **Chaîne de statuts** : `REQUESTED → ACCEPTED → DEPOSIT_PENDING → CONFIRMED`. Les transitions sont exposées séparément (`/accept`, `/deposit-pending`, `/confirm`) pour rendre la séquence testable ; la confirmation effective du dépôt (paiement, double validation) reste à l'Étape 6. `depositMillimes` est facultatif et vaut `0` par défaut.
- **Sécurité** : règles `hasRole` dans `SecurityConfig` (TENANT pour demander visite/réservation et prouver une visite, OWNER pour confirmer une visite et gérer les réservations) + contrôle de propriété dans les services (`VISIT_NOT_OWNED`, `VISIT_NOT_FOR_TENANT`, `BOOKING_NOT_OWNED`). Aucune entité JPA n'est exposée : DTO `VisitResponse`, `BookingResponse` etc.

### Critères d'acceptation
- [x] Créer une visite → 201 (code non exposé)
- [x] Confirmer une visite (OWNER) → reçoit `proofCode`
- [x] Valider une visite avec le code → 200, code effacé ensuite (2ᵉ usage → 409 `VISIT_NOT_CONFIRMED`)
- [x] **CRITIQUE** : deux réservations concurrentes sur les mêmes dates → 1× 201, 1× 409, **jamais 500** (vérifié pour la création et l'acceptation)
- [x] Le statut de la réservation évolue : `REQUESTED` → `ACCEPTED` → `DEPOSIT_PENDING` → `CONFIRMED`
- [x] `mvn clean test` passe (Étapes 1 à 5) : **78 tests, 0 échec, 0 erreur**, BUILD SUCCESS — dont `BookingConcurrencyTest` (2 tests) sur la vraie base PostgreSQL

---

## ÉTAPE 6 — Paiements (TERMINÉE — validée par l'humain le 2026-11-24)

### Objectif
Acompte / loyer / caution avec double confirmation (étudiant déclare, propriétaire confirme).

### Tâches
- [x] `PaymentRepository` (verrou pessimiste, recherches par hash d'idempotence, liste paginée, paiements en retard)
- [x] `Payment` étendu : `proofPath`, `declaredAt`, `confirmedAt`, hashes d'idempotence uniques
- [x] `PaymentProofStorageService.java` (preuves locales, 5 Mo max, jpg/jpeg/png/webp/pdf)
- [x] `PaymentService.java` (déclaration, confirmation, double validation, idempotence, contrôles de partie prenante)
- [x] `PaymentController.java` :
    - [x] `POST /api/v1/payments` (multipart + upload de preuve, TENANT)
    - [x] `POST /api/v1/payments/{id}/confirm` (OWNER)
    - [x] `GET /api/v1/payments/booking/{bookingId}` (pagé, parties prenantes ou ADMIN)
- [x] DTOs : `PaymentDeclaration`, `PaymentResponse`, `PaymentPageResponse` (aucune entité JPA exposée)
- [x] Règle métier : `status = CONFIRMED` **uniquement si** `tenantDeclared && ownerConfirmed`
- [x] Transition réservation : `ACCEPTED → DEPOSIT_PENDING` à la déclaration, `DEPOSIT_PENDING → CONFIRMED` à la confirmation
- [x] Job `@Scheduled` (`PaymentAlertScheduler`) : log `ALERTE_ADMIN PAYMENT_UNCONFIRMED_48H` chaque heure si non confirmé depuis 48 h
- [x] `Idempotency-Key` obligatoire sur les deux endpoints d'écriture (hash SHA-256 unique par portée)
- [x] Sécurité : règles `hasRole` + vérification de la relation réservation/annonce dans le service
- [x] `GlobalExceptionHandler` : paramètres multipart/requête manquants ou invalides → `400 VALIDATION_ERROR` (jamais 500)
- [x] Tests : `PaymentServiceTest` (15), `PaymentControllerTest` (7), `PaymentAlertSchedulerTest` (2), `PaymentIdempotencyTest` (3, vraie base + concurrence)
- [x] Documentation mise à jour (`API_ENDPOINTS.md`, `DECISIONS.md`)

### Détails de l'Étape 6
- **Déclaration** : l'étudiant envoie `bookingId`, `paymentType`, `paymentMethod`, `amountMillimes` et une preuve (`proof`) avec un `Idempotency-Key`. Le paiement est créé en `DECLARED` avec `tenantDeclared=true`, `ownerConfirmed=false`, `declaredAt` renseigné et `confirmedAt=null`. Seul le nom de fichier généré est persisté dans `proofPath`.
- **Double validation** : la confirmation propriétaire pose `ownerConfirmed=true` et `confirmedAt` ; le statut passe en `CONFIRMED` seulement si `tenantDeclared && ownerConfirmed`. Sans déclaration préalable, la confirmation est refusée (`409 PAYMENT_NOT_DECLARED`).
- **Statut d'attente** : interprétation retenue de « le statut reste PENDING tant que le propriétaire n'a pas confirmé » — le **paiement** reste `DECLARED` et la **réservation** reste `DEPOSIT_PENDING` ; `PaymentStatus.PENDING` désigne un paiement non déclaré et n'est pas produit par le flux normal (voir D-006).
- **Idempotence** : SHA-256 de `scope|targetId|clé`, avec `scope=declaration` + `bookingId` et `scope=confirmation` + `paymentId`. Les hashes sont stockés dans des colonnes uniques ; un verrou pessimiste sur la réservation (déclaration) et sur le paiement (confirmation) sérialise les appels concurrents. Un même couple clé/cible renvoie toujours la même réponse, sans doublon ni second effet de bord.
- **Preuves** : stockage local dans `uploads/payment-proofs`, extensions `jpg/jpeg/png/webp/pdf`, 5 Mo maximum, nom UUID, contrôle anti path traversal ; le fichier est supprimé de façon best-effort si la transaction échoue après écriture.
- **Alerte 48 h** : `@EnableScheduling` + `@Scheduled(fixedDelayString=...)` toutes les heures ; les paiements `DECLARED` dont `declaredAt` est antérieur à `now - 48h` produisent un log `ALERTE_ADMIN PAYMENT_UNCONFIRMED_48H paymentId=… bookingId=…`, sans donnée personnelle. Aucune notification admin réelle avant l'Étape 7.
- **Sécurité** : `TENANT` pour déclarer, `OWNER` pour confirmer, avec vérification métier de l'appartenance de la réservation/annonce ; la lecture paginée est limitée au locataire, au propriétaire ou à un `ADMIN`.

### Critères d'acceptation
- [x] Déclarer un paiement → `201 Created`, statut `DECLARED`, `tenantDeclared=true`, `ownerConfirmed=false`
- [x] Le statut d'attente est maintenu tant que le propriétaire n'a pas confirmé : paiement `DECLARED` et réservation `DEPOSIT_PENDING` (interprétation explicite, voir D-006)
- [x] Confirmer (OWNER) → `200 OK`, statut `CONFIRMED` (uniquement si `tenantDeclared && ownerConfirmed`) et réservation `CONFIRMED`
- [x] Deux appels avec la même `Idempotency-Key` → pas de doublon, y compris en concurrence sur la vraie base PostgreSQL
- [x] `mvn clean test` passe (Étapes 1 à 6) : **105 tests, 0 échec, 0 erreur**, BUILD SUCCESS — dont 27 tests dédiés à l'Étape 6

---

## ÉTAPE 7 — Messagerie & Admin (TERMINÉE — validée par l'humain le 2026-11-24)

### Objectif
Communication temps réel, signalements, et back-office administrateur complet.

### Tâches
- [x] `MessageRepository`, `ReportRepository`, `AuditLogRepository` + entités `Message`, `Report`, `AuditLog`
- [x] Nouveaux enums `ReportReason`, `ReportStatus`, `AuditAction`
- [x] `MessagingController.java` :
    - [x] WebSocket brut `/ws/messages` (JWT au handshake, trames `SUBSCRIBE` / `MESSAGE`)
    - [x] Repli REST `POST /api/v1/messages` + `GET /api/v1/messages/booking/{bookingId}`
    - [x] Filtre des numéros de téléphone (regex) avant persistance **et** diffusion
- [x] `ReportController.java` :
    - [x] `POST /api/v1/reports` (motifs prédéfinis)
    - [x] Auto-masquage d'une annonce après 3 signalements **distincts** → `SUSPENDED`
- [x] `AdminController.java` (ROLE_ADMIN) :
    - [x] `GET /api/v1/admin/queue` (annonces `PENDING`, signalements `OPEN`, paiements déclarés depuis > 48 h)
    - [x] `POST /api/v1/admin/listings/{id}/validate` → `PUBLISHED`
    - [x] `POST /api/v1/admin/listings/{id}/refuse` (motif obligatoire) → `REFUSED`
    - [x] `GET /api/v1/admin/audit` (pagé, tri décroissant)
- [x] Journal d'audit automatique : AOP `@Audited` + `AuditAspect` + `AuditService`
- [x] Compte ADMIN initial bootstrapé par configuration (aucune inscription publique ADMIN)
- [x] Recherche publique limitée au statut `PUBLISHED` (visible par test sur la vraie base)
- [x] Tests : `MessagingServiceTest`, `ReportServiceTest`, `AdminServiceTest`, `AdminControllerTest`,
      `PhoneMaskingServiceTest`, `MessagingWebSocketHandlerTest`, `AuditAspectTest`, `ListingVisibilityTest`
- [x] Documentation mise à jour (`API_ENDPOINTS.md`, `DECISIONS.md`)

### Détails de l'Étape 7
- **WebSocket** : `/ws/messages` est un WebSocket brut JSON. Le handshake est autorisé par Spring Security puis le `MessagingWebSocketHandler` vérifie le JWT (query `token` ou en-tête `Authorization: Bearer`), charge l'utilisateur `ACTIVE` et ferme la session sinon (`1008`). `SUBSCRIBE` abonne une session à une réservation après contrôle de participation ; `MESSAGE` appelle le même `MessagingService` que le REST, puis le `MessageBroadcaster` diffuse à tous les abonnés de la réservation. **Le handshake a depuis été remplacé par un ticket court à usage unique (ARR-06 / D-015) : voir le compte rendu ARR-06 ci-dessous pour le contrat courant.**
- **Téléphones** : `PhoneMaskingService` remplace les formats `+216…`, `216…`, `00216…` et les numéros locaux à 8 chiffres par `+216******`, avant `save` et avant diffusion. Le masquage s'applique donc aussi au repli REST.
- **Signalements** : motifs `FAKE_LISTING`, `INAPPROPRIATE_PHOTO`, `SCAM`, `OTHER`. Un signalement sur sa propre annonce est refusé. Le décompte porte sur les **signalants distincts** (`count(distinct reporter_id)`) : au seuil 3, l'annonce passe en `SUSPENDED` et une entrée d'audit système (acteur `null`) est écrite. Les doublons d'un même utilisateur ne comptent qu'une fois.
- **Back-office** : la file réunit les annonces `PENDING`, les signalements `OPEN` et les paiements `DECLARED` plus vieux que 48 h (même fenêtre que l'alerte de l'Étape 6). Validation/refus ne s'appliquent qu'à une annonce `PENDING` (`409 LISTING_STATUS_INVALID` sinon) ; le motif de refus est obligatoire et conservé dans les détails de l'audit.
- **Audit** : l'annotation `@Audited` (action, type de cible, expressions SpEL pour la cible et les détails) est interceptée par `AuditAspect`, qui journalise après le succès de la méthode avec l'acteur issu du `SecurityContext`. Les entrées contiennent date, acteur (ou `null` pour une action système), action, type/cible et détails. Aucune entité JPA n'est exposée : DTO dédiés partout.
- **Sécurité** : `/ws/messages` est permis au niveau HTTP pour le handshake uniquement ; `/api/v1/admin/**` exige `ROLE_ADMIN`, complété par un contrôle `ADMIN_ROLE_REQUIRED` dans `AdminService`. Le compte admin initial est créé au démarrage uniquement si `app.admin.bootstrap.enabled=true` et si l'email/le téléphone fournis par l'environnement sont libres (voir **D-010** pour les noms de variables ; le bootstrap est désormais désactivé par défaut).

### Critères d'acceptation
- [x] Envoi message WebSocket → reçu en temps réel par les sessions abonnées (même service que le REST)
- [x] Message avec numéro de téléphone → filtré (`+216******`)
- [x] 3 signalements distincts sur une annonce → `SUSPENDED` automatique
- [x] Admin valide une annonce → `PUBLISHED`
- [x] Le journal d'audit contient les actions (date, acteur, action, cible)
- [x] `mvn clean test` passe (Étapes 1 à 7) : **145 tests, 0 échec, 0 erreur**, BUILD SUCCESS — dont 40 tests dédiés à l'Étape 7

---

## 🎯 Blocages en cours

| Étape | Raison | Décision attendue |
|---|---|---|
| (vide) | | |

---

## 📊 Journal de progression

| Étape | Date de début | Date de validation | Validé par |
|---|---|---|---|
| 1 | 2026-11-23 | 2026-11-23 | Humain |
| 2 | 2026-11-23 | 2026-11-23 | Humain |
| 3 | 2026-11-23 | 2026-11-23 | Humain |
| 4 | 2026-11-23 | 2026-11-23 | Humain |
| 5 | 2026-11-23 | 2026-11-24 | Humain |
| 6 | 2026-11-24 | 2026-11-24 | Humain (« passer ») |
| 7 | 2026-11-24 | 2026-11-24 | Humain (« passer ») |
| ARR-01 | 2026-11-27 | 2026-11-27 | Humain (« passer ») |
| ARR-02 | 2026-11-27 | 2026-11-27 | Humain (« passer ») |
| ARR-03 | 2026-11-27 | 2026-11-27 | Humain (« passer ») |
| ARR-04 | 2026-11-27 | 2026-11-27 | Humain (« passer ») |
| ARR-05 | 2026-11-27 | 2026-11-27 | Humain (« passer ») |

### Opération transverse — organisation de la documentation (2026-11-24)

- [x] Créer `docs/` à la racine du dépôt avec les 5 documents communs Phase 1 / Phase 2.
- [x] Supprimer les 3 copies backend de `docs/01-specs/` après vérification de leur empreinte SHA-256.
- [x] Mettre à jour les trois README et ajouter les aiguillages dans `AGENT_1_PROMPT.md` et `00-context/PROJECT.md` ; décision enregistrée en **D-008**.
- Aucun code, aucune route et aucun test modifiés : la suite reste à **145 tests réussis**.

### Nettoyage des docs (D-009)

- [x] Fusionner `API_CONTRACT.md` dans `API_ENDPOINTS.md` et corriger le bloc `markdown` non fermé en tête de fichier.
- [x] Archiver les 3 versions antérieures dans `docs/archive/` avec un index des versions retenues.
- [x] Supprimer `docs/01-specs/` et `docs/02-architecture/` devenus vides ; ajouter les bandeaux « document historique ».

---

## 🔎 Arriéré identifié lors de l'audit post-F7 (ARR-01 à ARR-06 implémentés et validés)

Contexte : revue du frontend après livraison F1–F7 (2026-11-27). Les points ci-dessous sont des **tâches à cadrer**. **ARR-01 à ARR-06 ont été implémentés et validés le 2026-11-27** (comptes rendus ci-dessous). Chaque élément a suivi la règle de travail (une étape à la fois, arrêt et validation humaine) et entraîné, au moment de son implémentation, la mise à jour de `05-api/API_ENDPOINTS.md`, de `06-decisions/DECISIONS.md` et de la collection Postman.

| ID | Priorité | Tâche backend | Effet frontend attendu |
|---|---|---|---|
| ARR-01 | Haute | ✅ Implémenté — externalisation de la configuration sensible et bootstrap admin désactivé | Supprime le risque lié au repo public |
| ARR-02 | Haute | ✅ Implémenté et validé — `GET /api/v1/bookings` paginé, filtré par rôle | Remplacera `logetd.tenant-bookings.*` côté frontend |
| ARR-03 | Haute | ✅ Implémenté et validé — `GET /api/v1/visits` paginé, filtré par rôle | Remplacera `logetd.tenant-visits.*` et `logetd.owner-listings.*` |
| ARR-04 | Haute | ✅ Implémenté — lecture protégée des photos + URLs dans les DTO | Remplacera la photo illustrative unique de `ListingsPages.tsx:144` |
| ARR-05 | Moyenne | ✅ Implémenté — actions admin sur signalements et paiements en retard | Rend la file traitable au lieu d'être consultative |
| ARR-06 | Basse | ✅ Implémenté — `POST /api/v1/ws/ticket` + handshake `?ticket=` à usage unique | Dette de sécurité F7 soldée : `messagesSocket.ts` adapté |

### ARR-01 — Configuration sensible (IMPLÉMENTÉ — VALIDÉ)

- [x] Remplacer les valeurs versionnées de `src/main/resources/application.properties` (`spring.datasource.password`, `app.jwt.secret`, `app.admin.bootstrap.phone/email/password`) par des variables d'environnement avec valeurs par défaut sûres.
- [x] Poser `app.admin.bootstrap.enabled=false` par défaut ; l'activation reste explicite en développement.
- [x] Documenter les noms de variables dans le README backend **sans valeurs réelles**.
- [ ] **Décision humaine toujours ouverte** : rendre le repo GitHub privé ou purger l'historique Git (les valeurs sont déjà présentes dans le commit `e1ce879` ; ARR-01 ne réécrit pas l'historique).
- [x] Aucune route modifiée ; suite de tests vérifiée (résultat détaillé ci-dessous).

#### Compte rendu d'implémentation (2026-11-27)

- `application.properties` : `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (sans défaut), `JWT_SECRET` (défaut vide), `ADMIN_BOOTSTRAP_ENABLED=false`, `ADMIN_PHONE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`.
- `JwtService.java` : secret absent → clé HMAC-SHA256 aléatoire générée au démarrage avec avertissement `log.warn` ; aucun secret codé en dur. Un secret fourni est toujours décodé en base64 et validé par `Keys.hmacShaKeyFor` (le test WebSocket existant continue de construire le service avec son secret de fixture).
- `AdminBootstrap.java` inchangé : ses `@Value` ont déjà des défauts vides et `run()` refuse de créer le compte si une valeur manque. La désactivation vient donc de la configuration, pas du code.
- `pom.xml` : le plugin Surefire fixe `spring.datasource.hikari.maximum-pool-size=2` et `minimum-idle=0` pour les tests. Avant ARR-01, un lancement local échouait déjà avec `FATAL: trop de clients sont déjà connectés` (9 contextes Spring × pool de 10 + sessions pgAdmin). Ce réglage supprime l'épuisement des connexions sans toucher aux valeurs de production.
- `README.md` backend : tableau des variables, commandes avec `DB_PASSWORD` fourni par l'environnement, plus aucun identifiant réel.
- `05-api/API_ENDPOINTS.md` : note explicite « aucun changement de route ». Décision enregistrée en **D-010**.
- Vérification 1 : `.\mvnw.cmd -B clean test` avec `DB_PASSWORD` fourni par l'environnement et **sans `JWT_SECRET`** (chemin de la clé éphémère effectivement exercé) → **145 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27. Le warning `app.jwt.secret est absent` apparaît bien au démarrage du contexte.
- Vérification 2 : `.\mvnw.cmd -B test` avec `DB_PASSWORD` **et `JWT_SECRET`** fournis (chemin explicite, après remplacement du secret de fixture de test) → **145 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
- Nettoyage des documents : identifiants retirés du README racine, du README frontend, de l'API, des décisions D-007, du journal Étape 7 et de la collection Postman (variables `adminEmail`/`adminPassword` vides). Les seules occurrences restantes sont des données de fixture dans les tests frontend, sans mot de passe associé.
- Arrêt après ARR-01 demandé puis validation humaine reçue (`passer`) le 2026-11-27 : passage à ARR-02. ARR-03 à ARR-06 et F8 restent hors périmètre.

### ARR-02 — `GET /api/v1/bookings` (IMPLÉMENTÉ — VALIDÉ)

- [x] Endpoint paginé `page`/`size` (max 50) renvoyant des DTO (`BookingPageResponse` contenant des `BookingResponse`), jamais d'entité JPA.
- [x] Périmètre cadré par l'humain : TENANT → ses réservations ; OWNER → celles de ses annonces ; **ADMIN → toutes les réservations** (décision D-011).
- [x] Format d'erreur standard `{code, message, details, timestamp}` ; statuts traduits par enum.
- [x] Mettre à jour `API_ENDPOINTS.md` et la collection Postman.
- [ ] Côté frontend (hors périmètre de cette étape) : supprimer les registres `localStorage` `logetd.tenant-bookings.*` et les notes `bookingRegistryNote` / `ownerBookingIdNote` lors d'une étape dédiée.

#### Compte rendu d'implémentation (2026-11-27)

- `BookingController` : `GET /api/v1/bookings?page=0&size=20`, accessible à tout rôle authentifié ; l'utilisateur courant est issu du `SecurityContext`.
- `BookingService.list(User,int,int)` : validation de la pagination (`INVALID_PAGE`, `INVALID_PAGE_SIZE`, `PAGE_SIZE_TOO_LARGE`), tri par `id` croissant et `switch` sur le rôle ; accès `readOnly`.
- `BookingRepository` : `findByTenantIdOrderByIdAsc`, `findByListingOwnerIdOrderByIdAsc` (jointure sur `place.listing.owner.id`) et `findAll(Pageable)` pour ADMIN.
- Nouveaux tests : 4 dans `BookingServiceTest` (périmètre TENANT/OWNER/ADMIN, pagination invalide) et 2 dans `BookingControllerTest` (réponse paginée JSON, erreur 400) — **151 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**. Passage à ARR-03 ; ARR-04 à ARR-06 et F8 restent hors périmètre.

### ARR-03 — `GET /api/v1/visits` (IMPLÉMENTÉ — VALIDÉ)

- [x] Même contrat que ARR-02 : `page`/`size` (max 50), DTO paginé, filtrage TENANT → ses visites, OWNER → celles de ses annonces, ADMIN → toutes (D-012).
- [x] `status`, `scheduledAt` et `provenAt` inclus dans `VisitResponse` ; `proofCode` **jamais exposé** par cette route — la règle existante (code révélé une seule fois au propriétaire par `POST /visits/{id}/confirm`, puis effacé) reste inchangée.
- [x] Format d'erreur standard `{code, message, details, timestamp}`.
- [x] Mettre à jour `API_ENDPOINTS.md` et la collection Postman.
- [ ] Côté frontend (hors périmètre de cette étape) : supprimer `visitRegistryNote` / `ownerVisitIdNote` et l'ids-registry `logetd.owner-listings.*` lors d'une étape dédiée.

#### Compte rendu d'implémentation (2026-11-27)

- `VisitController` : `GET /api/v1/visits?page=0&size=20`, authentifié pour tous les rôles (aucune règle `hasRole` ajoutée dans `SecurityConfig`).
- `VisitService.list(User,int,int)` : mêmes validations de pagination que ARR-02 (`INVALID_PAGE`, `INVALID_PAGE_SIZE`, `PAGE_SIZE_TOO_LARGE`), tri par `id` croissant ; chaque élément est construit avec `VisitResponse.from(visit, false)`.
- `VisitRepository` : `findByTenantIdOrderByIdAsc`, `findByListingOwnerIdOrderByIdAsc` (jointure sur `listing.owner.id`) et `findAll(Pageable)` pour ADMIN.
- Nouveaux tests : 4 dans `VisitServiceTest` (périmètre TENANT/OWNER/ADMIN, masquage du code, pagination invalide) et 2 dans `VisitControllerTest` (réponse paginée sans `proofCode`, erreur 400) — **157 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**. Passage à ARR-04 ; ARR-05, ARR-06 et F8 restent hors périmètre.

### ARR-04 — Lecture des photos (IMPLÉMENTÉ — VALIDÉ)

- [x] Décision préalable arbitrée par l'humain (D-013) : **endpoint protégé** `GET /api/v1/listings/{id}/photos/{photoId}` (JWT + visibilité) plutôt que des URL signées ; `GET /api/v1/listings/{id}/photos` renvoie les URLs relatives. Le chemin disque (`app.storage.photos-dir`) n'est jamais exposé.
- [x] Contrôle d'accès : annonce `PUBLISHED` pour tous les rôles authentifiés, sinon propriétaire ou `ADMIN` ; photo rattachée à l'annonce du chemin. Les preuves de paiement (`app.storage.payment-proofs-dir`) restent hors de ces routes.
- [x] `PhotoResponse.path` → `url` et `ListingSummaryDTO.photoPath` → `photoUrl` : plus aucun nom de fichier dans les réponses JSON.
- [x] Mettre à jour `API_ENDPOINTS.md`, `DECISIONS.md` et la collection Postman.
- [ ] Côté frontend (hors périmètre de cette étape) : retirer le stand-in Wikimedia et charger les photos via un `fetch` authentifié (URL `blob:`), car `<img src>` n'envoie pas de JWT.

#### Compte rendu d'implémentation (2026-11-27)

- `ListingController` : `GET /api/v1/listings/{id}/photos` (liste d'URLs) et `GET /api/v1/listings/{listingId}/photos/{photoId}` (octets, `Content-Type` image, `Cache-Control: no-store`). Aucune règle `hasRole` ajoutée : tous les rôles authentifiés sont éligibles au contrôle métier.
- `ListingService` : `readableListing()` applique la visibilité (`PUBLISHED` ou propriétaire/ADMIN) ; `photoFile()` vérifie l'appartenance de la photo à l'annonce avant lecture, puis délègue à `FileStorageService.read()`.
- `FileStorageService.read()` : réutilise la validation anti-`path traversal` de `resolve()`, renvoie `404 PHOTO_NOT_FOUND` si le fichier manque et un type MIME dérivé de l'extension autorisée.
- 6 tests ajoutés (service listings, recherche, contrôleur listings) — **163 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**. Passage à ARR-05 ; ARR-06 et F8 restent hors périmètre.

### ARR-05 — Traitement admin des signalements et paiements en retard (IMPLÉMENTÉ — VALIDÉ)

- [x] Transitions arbitrées par l'humain (D-014) : signalements `OPEN → RESOLVED` (fondé) ou `OPEN → REJECTED` (infondé, ex-« DISMISSED ») ; paiements en retard `DECLARED → ARCHIVED` (classé) ou `DECLARED → CLOSED` (clôturé), deux statuts terminaux distincts.
- [x] Routes dédiées avec corps validé (`AdminActionRequest.reason` non vide, ≤ 500 caractères) et entrée d'audit pour chaque action (`REPORT_RESOLVED`, `REPORT_DISMISSED`, `PAYMENT_ARCHIVED`, `PAYMENT_CLOSED`, motif conservé dans `details`).
- [x] Mettre à jour `API_ENDPOINTS.md`, `DECISIONS.md` et la collection Postman.
- [ ] Côté frontend (hors périmètre de cette étape) : ajouter les actions dans `/admin/queue` après livraison backend.

#### Compte rendu d'implémentation (2026-11-27)

- `AdminService` : `resolveReport`, `dismissReport`, `archivePayment`, `closePayment`. Chaque méthode exige le rôle `ADMIN`, un motif non vide, et une transition valide. Les signalements doivent être `OPEN` ; les paiements doivent être `DECLARED` avec `declaredAt` antérieur à `now - 48h` (le critère exact de la file). Erreurs : `REPORT_REASON_REQUIRED`, `REPORT_STATUS_INVALID`, `REPORT_NOT_FOUND`, `PAYMENT_REASON_REQUIRED`, `PAYMENT_STATUS_INVALID`, `PAYMENT_NOT_LATE_YET`, `PAYMENT_NOT_FOUND`.
- `@Audited` sur les quatre méthodes : cible = signalement ou paiement, acteur = administrateur, détails = motif fourni. Aucune règle `hasRole` supplémentaire : `/api/v1/admin/**` est déjà protégé par `ROLE_ADMIN` dans `SecurityConfig`.
- `PaymentService.confirm()` : `ARCHIVED` et `CLOSED` ajoutés aux statuts terminaux qui bloquent la confirmation (avec `CONFIRMED` et `BLOCKED`).
- File admin inchangée : les nouveaux statuts font sortir les éléments traités des listes `openReports` et `latePayments`.
- 17 tests ajoutés (10 `AdminServiceTest`, 6 `AdminControllerTest`, 1 `PaymentServiceTest`) — **180 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27.
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**. Passage à ARR-06 ; F8 et l'étape frontend des photos restent hors périmètre.

### ARR-06 — Sécurité WebSocket (IMPLÉMENTÉ — VALIDÉ)

- [x] Décision préalable arbitrée par l'humain (D-015) : **ticket REST à usage unique** délivré par `POST /api/v1/ws/ticket`, handshake WebSocket uniquement avec `?ticket=`, suppression immédiate de `?token=` et adaptation frontend dans la même étape.
- [x] `JwtService` : nouveau type de jeton `ticket` signé avec la clé JWT existante (`jti` unique, TTL court) ; aucun secret supplémentaire.
- [x] `WebSocketTicketService` : registre des `jti` consommés atomiquement en mémoire, résolution d'un utilisateur `ACTIVE`, erreur `INVALID_TICKET` ; `app.websocket.ticket-ttl-seconds=60`.
- [x] `MessagingWebSocketHandler` : plus aucun JWT ni en-tête Bearer au handshake ; `?token=` est refusé (`1008 UNAUTHENTICATED`), le ticket manquant/invalide est refusé (`1008 INVALID_TICKET`).
- [x] Frontend : `socketApi.ticket()` récupère le ticket avec l'access token en en-tête, `messagesSocket.ts` ouvre `?ticket=` ; la signature de `openMessagesSocket` et le repli REST sont inchangés.
- [x] Mettre à jour `API_ENDPOINTS.md`, `DECISIONS.md`, la collection Postman et les README.

#### Compte rendu d'implémentation (2026-11-27)

- Arbitrage humain : ticket REST à usage unique retenu contre un cookie HttpOnly (CSRF/domaine) et STOMP CONNECT (refonte du protocole D-005). Compatibilité `?token=` volontairement supprimée : dette soldée dans la même étape.
- `WebSocketTicketResponse` expose uniquement `ticket` et `expiresAt` ; `POST /api/v1/ws/ticket` renvoie `401 UNAUTHENTICATED` sans token et `403 USER_NOT_ACTIVE` pour un compte inactif. Aucune entité JPA n'est sérialisée.
- Le registre des tickets consommés est en mémoire : redémarrage ou déploiement multi-instance invalide les tickets en cours, accepté pour le fonctionnement local monoinstance et documenté dans le contrat d'API.
- Tests backend ajoutés : `WebSocketTicketServiceTest` (6), `WebSocketTicketControllerTest` (2), `MessagingWebSocketHandlerTest` réécrit (6) — **189 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27 (`.\mvnw.cmd -B clean test`).
- Tests frontend : `messagesSocket.test.ts` réécrit (3 tests : ticket en en-tête, URL sans JWT, pannes) ; `MessagesLive.test.tsx` et `OperationsPages.test.tsx` adaptés au ticket — **28 tests réussis sur 8 fichiers** ; `npm run build` réussi (avertissements Rollup non bloquants).
- Validation : **validée le 2026-11-27 par l'humain (« passer »)**. Passage à F8 ; l'étape frontend des photos et celle des actions admin restent hors périmètre.

### Durcissement — échec explicite si `DB_PASSWORD` est absent (IMPLÉMENTÉ — EN ATTENTE DE VALIDATION)

- [x] Contrôle au démarrage via un `ApplicationContextInitializer` : la propriété résolue `spring.datasource.password` est vérifiée avant la création des beans. Si elle est vide, `IllegalStateException` avec le message `DB_PASSWORD est absent : ...`.
- [x] Aucune valeur sensible ajoutée : le contrôle porte sur la propriété résolue, donc accepte `DB_PASSWORD`, `SPRING_DATASOURCE_PASSWORD`, `-Dspring.datasource.password` et `--spring.datasource.password=<valeur>`.
- [x] 3 tests unitaires (`LogEtdApplicationStartupTest`) : mot de passe absent, vide/blanc, fourni.
- [x] Mettre à jour `README.md` backend, `API_ENDPOINTS.md` (aucun changement de route) et `DECISIONS.md` (D-016).

#### Compte rendu d'implémentation (2026-11-27)

- Contexte : lancement du 2026-11-27 à 23:03 sans `DB_PASSWORD` → `The server requested SCRAM-based authentication, but no password was provided.` et échec du contexte Spring. Le `WARN app.jwt.secret est absent` est, lui, attendu en local (D-010) et n'est pas la cause de l'échec.
- `LogEtdApplication.java` : `SpringApplication.addInitializers(...)` appelle `requireDatabasePassword(context.getEnvironment())`. Le contrôle intervient après résolution de l'environnement (variables, arguments, fichiers de configuration) mais avant l'instanciation des beans : la pile Hibernate n'est plus produite dans ce cas.
- Aucune route, aucun DTO, aucun statut ni format d'erreur HTTP modifié : l'application ne démarre simplement pas sans configuration valide.
- Vérification 1 : `.\mvnw.cmd -B clean test` avec `DB_PASSWORD` fourni par l'environnement → **192 tests, 0 échec, 0 erreur, BUILD SUCCESS** le 2026-11-27 (189 tests existants + 3 nouveaux).
- Vérification 2 : démarrage sans `DB_PASSWORD` → `java.lang.IllegalStateException: DB_PASSWORD est absent : definir la variable d'environnement DB_PASSWORD ...` et `BUILD FAILURE`, sans pile Hibernate `SCRAM` ni ouverture de connexion JDBC.
- Vérification 3 : démarrage avec `DB_PASSWORD` → `Tomcat started on port 8082` et `Started LogEtdApplication in 4.65 seconds` ; serveur arrêté ensuite, ports 8082/8083 libres.
- Validation : **acceptée par l'humain le 2026-11-27 sans mot-clé `passer`** (instruction explicite : ne plus demander d'acceptation, simplement signaler la fin).

### Non retenu lors de l'audit

- **Ouvrir `GET /api/v1/listings` au public** : le recentrage Phase 1 et le contrat actuel imposent l'authentification. Une landing statique côté frontend suffit pour l'entrée publique.
- Serveur de fichiers externe, récupération de mot de passe, vérification téléphone et pages d'aide/CGU : hors périmètre Phase 1. La carte interactive, initialement écartée, est **réouverte le 2026-11-28** et détaillée dans la section `CARTE` ci-dessous.

---

## CARTE — Carte géographique réelle (backend TERMINÉ, frontend en attente)

Date : 2026-11-28. Fonctionnalité demandée par l'humain : une carte réelle affichée à l'ouverture du site et pendant la recherche, avec des outils gratuits, backend modifiable. Image de référence fournie (`image.png`) mais non lisible par l'agent : le style exact sera confirmé visuellement lors de l'étape frontend ; aucune couleur ni position d'annonce n'est inventée dans le code. Voir D-017.

### Décisions arbitrées

- [x] Sources libres retenues : tuiles **OpenStreetMap** et **Leaflet** (BSD-2) côté frontend ; aucun service payant (Google Maps, Mapbox). Pas de géocodage : le point est choisi manuellement sur la carte par le propriétaire.
- [x] Précision exposée publiquement : coordonnées arrondies (3 décimales, ~100 m) dans les DTO publics ; coordonnées exactes réservées au propriétaire et à l'ADMIN. L'adresse exacte reste inchangée.
- [x] Filtre géographique : bbox `minLat/maxLat/minLng/maxLng` (centre + rayon écarté).

### Tâches backend

- [x] Migration Flyway `V2__listing_coordinates.sql` : colonnes `latitude DOUBLE PRECISION` et `longitude DOUBLE PRECISION` sur `listings`, index composite `(latitude, longitude)`. Colonnes nullables : aucune coordonnée n'est inventée pour les annonces existantes. `ADD COLUMN IF NOT EXISTS` car Hibernate crée déjà les colonnes.
- [x] Entité `Listing` : ajout des deux champs. `ListingRequest` les accepte en optionnel ; validation `latitude ∈ [-90, 90]`, `longitude ∈ [-180, 180]`, les deux présentes ou les deux absentes (`INVALID_COORDINATES`).
- [x] DTO : `latitude`/`longitude` dans `ListingResponse` (exactes pour le propriétaire, arrondies pour un tiers via `ListingService`), `ListingSummaryDTO` (arrondies), `AdminListingResponse` (exactes). L'administration conserve l'adresse exacte.
- [x] `ListingService` : enregistre les coordonnées à la création et à la mise à jour ; aucune déduction depuis `city`/`exactAddress`.
- [x] Nouveau endpoint `GET /api/v1/listings/map` : même authentification que la recherche, uniquement `PUBLISHED`, réponse légère `MapListingResponse`, filtre bbox, `limit` 1..500, format d'erreur standard. Constructeur historique de `AdminListingResponse` conservé pour compatibilité des tests.
- [x] `ListingSearchController`, `ListingSearchCriteria`, `ListingSearchService` : même filtre bbox sur `GET /api/v1/listings` sans casser ville, quartier, budget, genre, dates ni pagination (constructeur historique conservé).
- [x] Géocodage : non retenu pour l'instant (aucun appel navigateur transportant le Bearer vers un service externe).
- [x] Documentation : `API_ENDPOINTS.md`, `DECISIONS.md` (D-017), collection Postman. Aucune position n'est inventée pour une annonce sans coordonnées.
- [x] Tests : 4 tests ajoutés — arrondi/prix carte, bbox inversée, stockage exact, coordonnées incomplètes. Migration V2 exécutée dans le contexte de test.

### Vérification effectuée

- `$env:DB_PASSWORD = 'admin'; .\mvnw.cmd -B clean test` → **196 tests, 0 échec, 0 erreur, BUILD SUCCESS** (2026-11-28). Migration `now at version v2` appliquée sans erreur.
- Aucun commit ni push.

### Reste à faire (frontend)

- Voir `frontendWeb/docs/FRONT_TASKS.md` : dépendance Leaflet, `src/map/ListingsMap.tsx`, `listingsApi.map`, carte sur `/`, liste + carte sur `/listings`, carte compacte en fiche, sélecteur de position, i18n fr/ar RTL, sweeps Hallmark.


## CARTE — filtres synchronisés avec la recherche (2026-11-28)

- [x] Étendre GET /api/v1/listings/map aux critères ville, quartier, budget, genre, équipements et dates, en gardant le DTO léger et l'arrondi public.
- [x] Valider les bornes de budget et la paire/l'ordre des dates ; exclure les annonces dont toutes les places sont réservées pendant la période demandée.
- [x] Documenter le contrat étendu dans docs/05-api/API_ENDPOINTS.md.
- [x] Rejouer la suite backend après intégration : 197 tests réussis, zéro échec/erreur.

Le filtrage reste côté base de données ; aucune adresse exacte, coordonnée précise, clé cartographique ou service tiers n'est ajouté.

### Vérification backend

- [x] `DB_PASSWORD=admin .\mvnw.cmd -B -o test` : 197 tests réussis, zéro échec/erreur.

