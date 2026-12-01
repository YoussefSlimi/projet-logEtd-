# Données de démonstration — 4 logements Monastir

Créé le 2026-11-28 dans la base locale `logetd`. Aucun commit ni push ; aucun secret n'est versionné ici.

## Propriétaires de démonstration

| Email | Téléphone | Rôle | Annonces |
|---|---|---|---|
| `demo.owner1@logetd.test` | `+21600000101` | `OWNER` | 100, 102 |
| `demo.owner2@logetd.test` | `+21600000102` | `OWNER` | 101, 103 |

Le mot de passe de ces comptes de démonstration a été défini via `POST /api/v1/auth/register` pendant la session ; il n'est pas écrit dans le dépôt. Deux comptes sont nécessaires car `ListingService.MAX_LISTINGS_PER_OWNER = 3`.

## Annonces

| id | Source photos | Titre | Quartier | Loyer (millimes) | Charges (millimes) | Lat / Lng arrondies | Photos |
|---:|---|---|---|---:|---:|---|---:|
| 100 | `imagesForHouses/house1` | Studio meublé proche campus – Sidi El Hani | Sidi El Hani | 420000 | 60000 | 35.786 / 10.812 | 5 |
| 101 | `imagesForHouses/house2` | Appartement deux chambres – Monastir Centre | Monastir Centre | 610000 | 85000 | 35.779 / 10.823 | 3 |
| 102 | `imagesForHouses/house3` | Maison familiale à Sahline | Sahline | 730000 | 0 | 35.761 / 10.783 | 5 |
| 103 | `imagesForHouses/house4` | Chambre étudiante meublée – Jnah | Jnah | 390000 | 55000 | 35.774 / 10.836 | 6 |

Toutes sont `PUBLISHED`, avec un `place` et au moins une photo `exterior`. Aucune adresse exacte n'est remplie : seule la ville `Monastir` et le quartier sont publics. Les coordonnées déclarées sont déjà à 3 décimales ; le backend les arrondit à nouveau dans `GET /api/v1/listings/map`.

## Photos

Les 19 fichiers source sont en `.avif`, extension refusée par le validateur backend (`jpg`, `jpeg`, `png`, `webp` uniquement). Ils ont été convertis en `.jpg` (1600 px max, qualité 86) avant upload. Le backend les a enregistrés dans `uploads/photos` sous des noms UUID ; seuls ces noms sont en base. Il n'existe pas d'URL statique : les octets sont servis par `GET /api/v1/listings/{listingId}/photos/{photoId}` avec `Authorization: Bearer …`.

Vérification après insertion : `GET /api/v1/listings/map?city=Monastir` renvoie **4 points** (ids 100 à 103).

## Publication

Les annonces ont été créées via l'API puis publiées par une mise à jour SQL directe de `listings.status` vers `PUBLISHED` avec `last_confirmed_at = NOW()`, car le bootstrap ADMIN n'est pas activé dans cet environnement. Pour une publication normale, utiliser `POST /api/v1/admin/listings/{id}/validate` avec un compte ADMIN afin de conserver l'audit.

## Comment un propriétaire publie une maison avec photos

1. `POST /api/v1/auth/register` avec `role: "OWNER"`, puis `POST /api/v1/auth/login` pour obtenir le `Bearer`.
2. `POST /api/v1/listings` avec le JSON du logement (`title`, `city`, `district`, `genderRule`, `furnished`, `chargesIncluded`, `internetIncluded`, `latitude`/`longitude` en paire) → réponse `201`, statut `DRAFT`.
3. `POST /api/v1/listings/{id}/photos` en `multipart/form-data` :
   - plusieurs parties nommées **`files`** (3 à 15 photos au total, au moins une `exterior`, 5 MiB max par fichier) ;
   - un paramètre répété **`exterior`** (`true`/`false`) dans le même ordre que les fichiers ; absence = `false`.
4. `POST /api/v1/listings/{id}/places` avec `label`, `monthlyRentMillimes`, `chargesMillimes`, `estimationsMillimes` : l'annonce passe alors `PENDING`.
5. Un ADMIN valide avec `POST /api/v1/admin/listings/{id}/validate` : l'annonce devient `PUBLISHED` et apparaît sur la carte.

Dans le frontend, ces trois étapes correspondent au parcours `/owner/listings/new` → `/owner/listings/{id}/photos` → `/owner/listings/{id}/place`. Le composant `ProtectedPhoto` récupère ensuite les octets avec l'en-tête Bearer ; aucune balise `<img src>` nue n'est utilisée pour les photos privées.
