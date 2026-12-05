# DoseCare — Authentification (API + Postman)

Deux modes d'authentification coexistent :

| Mode | Création de compte | Connexion | JWT |
| --- | --- | --- | --- |
| **Local** (Postman, démo) | `POST /api/auth/register` avec `email` + `password` | `POST /api/auth/login` | Signé par l'API (HS256) |
| **Supabase** (SDK Flutter/React) | `supabase.auth.signUp()` puis `POST /api/auth/register` avec le JWT Supabase | `supabase.auth.signInWithPassword()` | Émis par Supabase (ES256/JWKS) |

Le mode local permet de tester immédiatement sans dépendre de la confirmation d'e-mail Supabase.

## 1. Démarrer

```bash
# À la racine de dosecare-backend
docker compose up -d          # MongoDB
npm install
npm run db:sync-indexes       # une fois (ou après un changement de schéma)
npm run dev                   # API sur http://localhost:3000
```

Vérifier :

```bash
curl http://localhost:3000/api/health
```

## 2. Tester avec Postman

1. Importer `postman/DoseCare-Auth.postman_collection.json`.
2. Importer `postman/DoseCare-Auth.postman_environment.json` et le sélectionner.
3. Lancer **Run collection** (ou exécuter les requêtes dans l'ordre).

La collection crée automatiquement des e-mails uniques à chaque exécution, enregistre le token dans `{{token}}` et vérifie :

- santé de l'API ;
- inscription patient (201) ;
- doublon (409) ;
- validation (400) ;
- mauvais mot de passe (401) ;
- connexion (200) ;
- `GET /api/me` avec et sans token ;
- inscription et connexion d'un médecin.

Ligne de commande équivalente (sans interface) :

```bash
npx newman run postman/DoseCare-Auth.postman_collection.json -e postman/DoseCare-Auth.postman_environment.json
```

Ou directement le test Node fourni :

```bash
npm run test:auth
```

## 3. Routes

### `POST /api/auth/register`

Inscription locale (aucun token requis) :

```json
{
  "full_name": "Salma Patient",
  "email": "salma@example.com",
  "password": "Password123!",
  "role": "patient",
  "age": 72
}
```

Réponse `201` :

```json
{
  "user": {
    "id": "6650...",
    "email": "salma@example.com",
    "full_name": "Salma Patient",
    "role": "patient",
    "age": 72,
    "auth_provider": "local",
    "created_at": "2026-..."
  },
  "token": "eyJ...",
  "token_type": "Bearer",
  "expires_in": 604800
}
```

Création du profil MongoDB d'un utilisateur Supabase (JWT requis) :

```http
POST /api/auth/register
Authorization: Bearer <jwt_supabase>
Content-Type: application/json

{ "full_name": "Dr Sami", "role": "doctor" }
```

### `POST /api/auth/login`

```json
{ "email": "salma@example.com", "password": "Password123!" }
```

Réponse `200` : même forme que l'inscription (`user`, `token`, `token_type`, `expires_in`).

Erreurs : `401` identifiants invalides, `400` validation.

### `GET /api/me`

```http
GET /api/me
Authorization: Bearer <token>
```

Réponse `200` : `{ "user": {...}, "links": [...] }`.

## 4. Utiliser le token

```http
Authorization: Bearer eyJ...
```

Le middleware accepte les JWT émis par l'API **et** par Supabase. Pour un JWT Supabase, le profil est cherché via `supabase_uid` ; s'il n'existe pas, `GET /api/me` renvoie `403 PROFILE_NOT_FOUND` et il faut appeler `POST /api/auth/register` avec le JWT.

## 5. Variables d'environnement

```env
JWT_SECRET=<chaîne aléatoire de 32+ caractères>
JWT_EXPIRES_IN=7d

# Optionnel (SDK Supabase)
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=sb_publishable_...
# Projet Supabase ancien (HS256), sinon JWKS automatique :
# SUPABASE_JWT_SECRET=...
```

Générer un secret :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 6. Dépannage

- **`409` à la deuxième inscription locale** : un ancien index MongoDB non `sparse` existe sur `supabase_uid`. Lancer `npm run db:sync-indexes`.
- **`401 INVALID_TOKEN`** : le token est expiré (`JWT_EXPIRES_IN`) ou `JWT_SECRET` a changé ; se reconnecter.
- **`401 SUPABASE_NOT_CONFIGURED`** : le token n'est pas un JWT de l'API et aucune clé Supabase n'est configurée.
- **`ECONNREFUSED`** : MongoDB n'est pas démarré (`docker compose up -d`).
