# logEtd — Backend

API REST pour la plateforme de location étudiante à Monastir.

## Stack

- Java 17, Spring Boot **4.2.0**
- Spring WebMVC, Spring Security (JWT), Bean Validation
- Spring Data JPA + Hibernate, PostgreSQL, Flyway
- WebSocket brut JSON, AOP/AspectJ pour l'audit
- jjwt 0.12.6, Lombok
- JUnit / MockMvc / tests d'intégration

Le modèle de données, les statuts et les règles métier sont décrits dans `../../docs/` (spécifications communes) et dans `docs/` (contrat API, décisions, journal). Les montants sont stockés en **millimes** (`Long`).

## Configuration

Fichier : `src/main/resources/application.properties`. **Aucun secret n'est versionné** : les valeurs sensibles sont lues depuis l'environnement (ARR-01, D-010).

| Variable d'environnement | Propriété | Défaut |
|---|---|---|
| `DB_URL` | `spring.datasource.url` | `jdbc:postgresql://localhost:5432/logetd` |
| `DB_USERNAME` | `spring.datasource.username` | `postgres` |
| `DB_PASSWORD` | `spring.datasource.password` | **(requise)** |
| `JWT_SECRET` | `app.jwt.secret` | *(vide : clé JWT éphémère, développement uniquement)* |
| `ADMIN_BOOTSTRAP_ENABLED` | `app.admin.bootstrap.enabled` | `false` |
| `ADMIN_PHONE` | `app.admin.bootstrap.phone` | *(vide)* |
| `ADMIN_EMAIL` | `app.admin.bootstrap.email` | *(vide)* |
| `ADMIN_PASSWORD` | `app.admin.bootstrap.password` | *(vide)* |
| `ADMIN_FULL_NAME` | `app.admin.bootstrap.fullName` | `Administrateur` |

Les autres propriétés restent dans le fichier : `server.port=8082`, `app.jwt.access-token-ttl-seconds=900` (15 min), `app.jwt.refresh-token-ttl-seconds=604800` (7 jours), `app.storage.photos-dir=uploads/photos`, `app.storage.payment-proofs-dir=uploads/payment-proofs`, `app.websocket.ticket-ttl-seconds=60` (durée de vie du ticket de handshake WebSocket).

⚠️ Définir `DB_PASSWORD` pour tout démarrage. Sans `DB_PASSWORD`, l'application s'arrête immédiatement avec un message explicite (`DB_PASSWORD est absent : ...`) avant l'ouverture des connexions JDBC ; la pile Hibernate `SCRAM-based authentication, but no password was provided` n'apparaît plus. En production, définir aussi `JWT_SECRET` (base64 d'au moins 32 octets) : sans lui, une clé aléatoire est générée au démarrage et les jetons sont invalidés à chaque redémarrage. Le compte ADMIN n'est créé que si `ADMIN_BOOTSTRAP_ENABLED=true` **et** `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` renseignés.

Flyway s'exécute après Hibernate via un `ApplicationRunner` et la migration `V1__exclusion_constraint.sql` ajoute la contrainte PostgreSQL anti-chevauchement sur les réservations actives.

## Lancer le projet

### IntelliJ (recommandé)

1. Ouvrir le dossier `backendWeb/logEtd`.
2. Project SDK = **Java 17**.
3. Vérifier que PostgreSQL est démarré et que la base `logetd` existe.
4. Lancer la classe `org.logetd.LogEtdApplication`.

Console attendue : `Tomcat started on port(s): 8082`.

### Ligne de commande

`mvn` n'est pas sur le PATH de la machine ; utiliser le wrapper. Depuis PowerShell, fournir les variables locales (valeurs non versionnées) :

```powershell
$env:DB_PASSWORD = '<mot-de-passe-postgresql-local>'
$env:JWT_SECRET  = '<secret-base64-d-au-moins-32-octets>'
.\mvnw.cmd -B clean test
.\mvnw.cmd spring-boot:run
```

Le plugin Surefire limite la taille des pools Hikari pendant les tests : plusieurs contextes Spring sont chargés et la valeur par défaut peut épuiser les connexions de PostgreSQL en local.

Les tests : **192 tests, 0 échec, 0 erreur** (dernière exécution : 2026-11-27, ARR-01 à ARR-06 inclus + 3 tests du durcissement D-016).

## Au premier démarrage

Aucune donnée n'est créée automatiquement : le bootstrap ADMIN est désactivé par défaut. Pour l'activer en local, positionner `ADMIN_BOOTSTRAP_ENABLED=true` et fournir `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` avant le démarrage. Le compte est alors créé uniquement si l'email et le téléphone sont libres. Aucune annonce, réservation ou paiement de test n'est inséré automatiquement.

Endpoints disponibles avec un compte ADMIN :

```http
POST /api/v1/auth/login   {"identifier":"<email-admin>","password":"<mot-de-passe-admin>"}
GET  /api/v1/admin/queue
GET  /api/v1/admin/listings
GET  /api/v1/admin/audit?page=0&size=20
GET  /api/v1/listings
```

Avec un compte OWNER, `GET /api/v1/listings/mine` renvoie toutes ses annonces, quel que soit leur statut.

## API

Préfixe : `/api/v1`. Contrat complet : `docs/05-api/API_ENDPOINTS.md`.

Collection Postman prête à importer : `docs/postman/logEtd.postman_collection.json` (baseUrl `http://localhost:8082`, 40 requêtes, scripts pour stocker les tokens).

Groupes :

- Authentification : `register`, `login`, `logout`
- Annonces : recherche, fiche, création, modification, photos, places
- Réservations : création + transitions `accept`, `deposit-pending`, `confirm`
- Visites : demande, confirmation avec `proofCode`, preuve
- Paiements : déclaration multipart + `Idempotency-Key`, confirmation, historique
- Messagerie : `POST /ws/ticket` (ticket court à usage unique), REST + WebSocket `/ws/messages?ticket=...`
- Signalements : `POST /reports`
- Administration : `queue`, `validate`, `refuse`, `audit`

Format d'erreur standard : `{ code, message, details, timestamp }`.

Règles clés :

- Une annonce passe `DRAFT → PENDING` automatiquement dès 3 photos (dont 1 extérieure) et 1 place, puis `PENDING → PUBLISHED` uniquement par décision admin.
- La recherche publique ne renvoie que les annonces `PUBLISHED`.
- Les téléphones sont masqués en `+216******` dans les messages.
- 3 signalants distincts suspendent une annonce.
- Les paiements exigent un `Idempotency-Key` à la déclaration et à la confirmation.

## Structure du code

```
src/main/java/org/logetd/
├── config/        sécurité, Flyway, bootstrap admin, gestion des erreurs
├── controller/    endpoints REST
├── domain/        entités JPA et repositories
├── dto/           objets de transfert (aucune entité exposée directement)
├── job/           alerte des paiements déclarés depuis plus de 48 h
├── security/      JWT
├── service/       logique métier
├── shared/        enums et erreurs API
└── websocket/     handler et diffusion des messages
```

## Documentation

| Fichier | Contenu |
|---|---|
| `docs/00-context/` | contexte initial (valeurs historiques) |
| `../../docs/` | spécifications Phase 1 / Phase 2 retenues (commun backend + frontend, source de vérité) |
| `../../docs/archive/` | versions antérieures des spécifications (non implémentées) |
| `docs/03-tasks/TASKS.md` | étapes 1 à 7, journal de validation |
| `docs/04-conventions/` | conventions |
| `docs/05-api/API_ENDPOINTS.md` | contrat API |
| `docs/06-decisions/DECISIONS.md` | décisions D-001 à D-007 |
| `docs/postman/` | collection Postman |
| `docs/AGENT_1_PROMPT.md` | prompt ayant servi à générer le backend |

> L'ancien dossier `docs/01-specs/` a été supprimé après déplacement des specs vers `../../docs/`. Les règles générales de l'ancien `02-architecture/API_CONTRACT.md` ont été fusionnées dans `API_ENDPOINTS.md` (voir D-009). Le contrat d'API est désormais le seul fichier de référence.

Ces fichiers sont versionnés volontairement : ils servent de contrat pour le frontend, les agents et les tests.

## État

Étapes 1 à 7 **terminées et validées** par l'humain (dernière validation le 2026-11-24). Aucun blocage en cours.
