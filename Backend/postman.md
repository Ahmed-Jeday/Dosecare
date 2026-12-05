# Guide de test Postman — DoseCare API (6 Modules)

Ce guide permet de tester les **6 modules** de l'API DoseCare dans Postman, dans l'ordre logique d'un scénario complet.

---

## 0. Prérequis & Configuration Postman

### Démarrer le serveur et la base de données
```bash
# 1. Alimenter le catalogue des médicaments (MED-001, MED-002, ...)
npm run db:seed:medicines

# 2. Lancer l'API (port par défaut : 3000)
npm run dev
```

### Variables d'environnement Postman recommandées
Créez un environnement Postman avec les variables suivantes :
- `baseUrl` : `http://localhost:3000/api`
- `patientToken` : *(rempli après login/register du patient)*
- `doctorToken` : *(rempli après login/register du médecin)*
- `patientId` : *(id du patient)*
- `linkId` : *(id du lien créé)*
- `medicationId` : *(id du médicament ajouté au patient)*
- `doseId` : *(id d'une dose du jour)*

### Vérification rapide (Health Check)
- **Méthode & URL** : `GET {{baseUrl}}/health`
- **Headers** : Aucun
- **Résultat attendu (`200 OK`)** :
```json
{
  "ok": true,
  "service": "dosecare-api",
  "timestamp": "2026-12-03T11:45:00.000Z"
}
```

---

## Module 1 — Auth (`/api/auth/*`, `/api/me`)

### 1.1 Inscription d'un Patient
- **Méthode & URL** : `POST {{baseUrl}}/auth/register`
- **Headers** : `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "full_name": "Sara Benali",
  "email": "sara.patient@test.com",
  "password": "Password123!",
  "role": "patient",
  "age": 34
}
```
- **Résultat attendu (`201 Created`)** :
```json
{
  "user": {
    "id": "674f1a2b3c4d5e6f7a8b9c01",
    "email": "sara.patient@test.com",
    "full_name": "Sara Benali",
    "role": "patient",
    "age": 34,
    "auth_provider": "local"
  },
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "Bearer",
  "expires_in": 604800
}
```
> Copiez `user.id` dans `{{patientId}}` et `token` dans `{{patientToken}}`.

### 1.2 Inscription d'un Médecin
- **Méthode & URL** : `POST {{baseUrl}}/auth/register`
- **Headers** : `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "full_name": "Dr. Karim Mansour",
  "email": "karim.doctor@test.com",
  "password": "Password123!",
  "role": "doctor"
}
```
- **Résultat attendu (`201 Created`)** : même format avec `"role": "doctor"` et `"age": null`.
> Copiez `token` dans `{{doctorToken}}`.

### 1.3 Connexion (Login)
- **Méthode & URL** : `POST {{baseUrl}}/auth/login`
- **Headers** : `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "email": "sara.patient@test.com",
  "password": "Password123!"
}
```
- **Résultat attendu (`200 OK`)** :
```json
{
  "user": {
    "id": "674f1a2b3c4d5e6f7a8b9c01",
    "email": "sara.patient@test.com",
    "full_name": "Sara Benali",
    "role": "patient",
    "age": 34,
    "auth_provider": "local"
  },
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "Bearer",
  "expires_in": 604800
}
```
- **Erreur possible (`401 Unauthorized`)** : `code: "INVALID_CREDENTIALS"` si e-mail ou mot de passe incorrect.

### 1.4 Profil connecté & Liens actifs/en attente
- **Méthode & URL** : `GET {{baseUrl}}/me`
- **Headers** : `Authorization: Bearer {{patientToken}}`
- **Résultat attendu (`200 OK`)** :
```json
{
  "user": {
    "id": "674f1a2b3c4d5e6f7a8b9c01",
    "email": "sara.patient@test.com",
    "full_name": "Sara Benali",
    "role": "patient",
    "age": 34,
    "auth_provider": "local"
  },
  "links": []
}
```

---

## Module 2 — Care Links (`/api/links`)

### 2.1 Créer une invitation (Médecin -> Patient en mode `gestion`)
- **Méthode & URL** : `POST {{baseUrl}}/links`
- **Headers** :
  - `Authorization: Bearer {{doctorToken}}`
  - `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "email": "sara.patient@test.com",
  "side": "monitor",
  "type": "gestion"
}
```
> Notes :
> - `side: "monitor"` = l'expéditeur suit le patient ciblé (`email`).
> - `side: "patient"` = un patient invite un surveillant (`type` est alors forcé à `"surveillance"`).
> - Pour un médecin (`role: "doctor"`), `type` (`"surveillance"` ou `"gestion"`) est obligatoire.
- **Résultat attendu (`201 Created`)** :
```json
{
  "link": {
    "id": "674f1b003c4d5e6f7a8b9c10",
    "type": "gestion",
    "status": "pending",
    "side": "monitor",
    "direction": "out",
    "patient": {
      "id": "674f1a2b3c4d5e6f7a8b9c01",
      "full_name": "Sara Benali",
      "email": "sara.patient@test.com",
      "role": "patient"
    },
    "monitor": {
      "id": "674f1a2b3c4d5e6f7a8b9c02",
      "full_name": "Dr. Karim Mansour",
      "email": "karim.doctor@test.com",
      "role": "doctor"
    },
    "invited_by": {
      "id": "674f1a2b3c4d5e6f7a8b9c02",
      "full_name": "Dr. Karim Mansour",
      "email": "karim.doctor@test.com",
      "role": "doctor"
    },
    "created_at": "2026-12-03T11:46:00.000Z",
    "updated_at": "2026-12-03T11:46:00.000Z"
  }
}
```
> Copiez `link.id` dans `{{linkId}}`.

### 2.2 Lister ses liens (avec filtre optionnel)
- **Méthode & URL** : `GET {{baseUrl}}/links` *(ou `GET {{baseUrl}}/links?status=pending` — valeurs : `pending`, `accepted`, `refused`, `revoked`)*
- **Headers** : `Authorization: Bearer {{patientToken}}`
- **Résultat attendu (`200 OK`)** :
```json
{
  "links": [
    {
      "id": "674f1b003c4d5e6f7a8b9c10",
      "type": "gestion",
      "status": "pending",
      "side": "patient",
      "direction": "in",
      "patient": { "...": "..." },
      "monitor": { "...": "..." },
      "invited_by": { "...": "..." },
      "created_at": "2026-12-03T11:46:00.000Z",
      "updated_at": "2026-12-03T11:46:00.000Z"
    }
  ],
  "total": 1
}
```

### 2.3 Accepter / Refuser / Révoquer un lien
- **Méthode & URL** : `PATCH {{baseUrl}}/links/{{linkId}}`
- **Headers** :
  - `Authorization: Bearer {{patientToken}}` *(seul le destinataire peut `accept` ou `refuse` ; les deux peuvent `revoke` un lien `accepted`)*
  - `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "action": "accept"
}
```
*(Valeurs autorisées : `"accept"`, `"refuse"`, `"revoke"`)*
- **Résultat attendu (`200 OK`)** :
```json
{
  "link": {
    "id": "674f1b003c4d5e6f7a8b9c10",
    "type": "gestion",
    "status": "accepted",
    "side": "patient",
    "direction": "in",
    "patient": { "...": "..." },
    "monitor": { "...": "..." },
    "invited_by": { "...": "..." },
    "created_at": "2026-12-03T11:46:00.000Z",
    "updated_at": "2026-12-03T11:47:00.000Z"
  }
}
```

---

## Module 3 — Medicines (`/api/medicines`)

> Routes publiques (aucun token requis).

### 3.1 Lister le catalogue (avec recherche optionnelle)
- **Méthode & URL** : `GET {{baseUrl}}/medicines` *(ou `GET {{baseUrl}}/medicines?search=para`)*
- **Headers** : Aucun
- **Résultat attendu (`200 OK`)** :
```json
{
  "medicines": [
    {
      "id": "MED-001",
      "name": "Paracetamol",
      "dosage": "500 mg",
      "form": "comprimé",
      "doses_per_day": 3,
      "default_times": ["08:00", "14:00", "20:00"],
      "qr_payload": "dosecare://med/MED-001"
    }
  ],
  "total": 1
}
```

### 3.2 Détail d'un médicament (ou scan QR)
- **Méthode & URL** : `GET {{baseUrl}}/medicines/MED-001`
  *(Accepte aussi `med-001` ou le QR encodé `dosecare%3A%2F%2Fmed%2FMED-001`)*
- **Headers** : Aucun
- **Résultat attendu (`200 OK`)** :
```json
{
  "medicine": {
    "id": "MED-001",
    "name": "Paracetamol",
    "dosage": "500 mg",
    "form": "comprimé",
    "doses_per_day": 3,
    "default_times": ["08:00", "14:00", "20:00"],
    "qr_payload": "dosecare://med/MED-001"
  }
}
```
- **Erreur possible (`404 Not Found`)** : `code: "MEDICINE_NOT_FOUND"`.

---

## Module 4 — Patient Medications (`/api/patients/:id/medications`)

> Accessible au patient lui-même (`{{patientToken}}`) ou à un surveillant ayant un lien `accepted` (pour ajouter/arrêter, le lien doit être de type `"gestion"`).

### 4.1 Ajouter un médicament au patient
- **Méthode & URL** : `POST {{baseUrl}}/patients/{{patientId}}/medications`
- **Headers** :
  - `Authorization: Bearer {{doctorToken}}` *(ou `{{patientToken}}`)*
  - `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "medicine_id": "MED-001",
  "doses_per_day": 2,
  "times": ["08:00", "20:00"],
  "start_date": "2026-12-03",
  "end_date": "2026-12-10"
}
```
> Notes :
> - `doses_per_day`, `times`, `start_date`, `end_date` sont optionnels.
> - Si `times` est omis, `default_times` du médicament est utilisé.
> - Si `doses_per_day` est fourni, il doit correspondre à `times.length` (1 à 3 prises/jour).
- **Résultat attendu (`201 Created`)** :
```json
{
  "medication": {
    "id": "674f1c003c4d5e6f7a8b9c20",
    "medicine_id": "MED-001",
    "medicine": {
      "id": "MED-001",
      "name": "Paracetamol",
      "dosage": "500 mg",
      "form": "comprimé",
      "default_times": ["08:00", "14:00", "20:00"],
      "qr_payload": "dosecare://med/MED-001"
    },
    "doses_per_day": 2,
    "times": ["08:00", "20:00"],
    "start_date": "2026-12-03T00:00:00.000Z",
    "end_date": "2026-12-10T23:59:59.999Z",
    "status": "active",
    "added_by": {
      "id": "674f1a2b3c4d5e6f7a8b9c02",
      "full_name": "Dr. Karim Mansour",
      "email": "karim.doctor@test.com",
      "role": "doctor"
    },
    "created_at": "2026-12-03T11:48:00.000Z",
    "updated_at": "2026-12-03T11:48:00.000Z"
  }
}
```
> Copiez `medication.id` dans `{{medicationId}}`.
- **Erreurs possibles** :
  - `409 Conflict` (`MEDICATION_ALREADY_ACTIVE`) si déjà actif pour ce patient.
  - `403 Forbidden` (`MANAGEMENT_REQUIRED`) si un surveillant avec lien `"surveillance"` essaie d'ajouter.

### 4.2 Lister les médicaments d'un patient
- **Méthode & URL** : `GET {{baseUrl}}/patients/{{patientId}}/medications` *(ou `?status=active` / `?status=stopped`)*
- **Headers** : `Authorization: Bearer {{patientToken}}` *(ou `{{doctorToken}}`)*
- **Résultat attendu (`200 OK`)** :
```json
{
  "medications": [
    {
      "id": "674f1c003c4d5e6f7a8b9c20",
      "medicine_id": "MED-001",
      "medicine": { "...": "..." },
      "doses_per_day": 2,
      "times": ["08:00", "20:00"],
      "start_date": "2026-12-03T00:00:00.000Z",
      "end_date": "2026-12-10T23:59:59.999Z",
      "status": "active",
      "added_by": { "...": "..." },
      "created_at": "2026-12-03T11:48:00.000Z",
      "updated_at": "2026-12-03T11:48:00.000Z"
    }
  ],
  "total": 1
}
```

### 4.3 Arrêter un médicament du patient
- **Méthode & URL** : `PATCH {{baseUrl}}/patients/{{patientId}}/medications/{{medicationId}}`
- **Headers** :
  - `Authorization: Bearer {{doctorToken}}` *(ou `{{patientToken}}`)*
  - `Content-Type: application/json`
- **Body (`raw` JSON)** :
```json
{
  "action": "stop",
  "end_date": "2026-12-05"
}
```
> `end_date` est optionnel (par défaut : date/heure actuelle). Les doses futures encore `pending` après `end_date` sont supprimées.
- **Résultat attendu (`200 OK`)** :
```json
{
  "medication": {
    "id": "674f1c003c4d5e6f7a8b9c20",
    "medicine_id": "MED-001",
    "status": "stopped",
    "end_date": "2026-12-05T23:59:59.999Z",
    "...": "..."
  }
}
```
*(Si déjà arrêté : renvoie `200 OK` avec `"already_stopped": true`.)*

---

## Module 5 — Dose Management (`/api/patients/:id/doses`, `/api/doses/:id/confirm`)

### 5.1 Générer et lister les doses du jour
- **Méthode & URL** : `GET {{baseUrl}}/patients/{{patientId}}/doses` *(ou `GET {{baseUrl}}/patients/{{patientId}}/doses?date=2026-12-03`)*
- **Headers** : `Authorization: Bearer {{patientToken}}` *(ou `{{doctorToken}}` si lien accepté)*
- **Résultat attendu (`200 OK`)** :
```json
{
  "date": "2026-12-03",
  "doses": [
    {
      "id": "674f1d003c4d5e6f7a8b9c30",
      "patient_medication_id": "674f1c003c4d5e6f7a8b9c20",
      "medicine": {
        "id": "MED-001",
        "name": "Paracetamol",
        "dosage": "500 mg",
        "form": "comprimé"
      },
      "date": "2026-12-03",
      "time": "08:00",
      "scheduled_at": "2026-12-03T08:00:00.000Z",
      "confirmed_at": null,
      "status": "pending"
    }
  ],
  "counts": {
    "pending": 1,
    "confirmed": 0,
    "late": 0,
    "missed": 0,
    "total": 1
  }
}
```
> Copiez un `doses[0].id` dans `{{doseId}}` (assurez-vous que le médicament est encore `active` pour le tester).

### 5.2 Confirmer une prise de dose
- **Méthode & URL** : `POST {{baseUrl}}/doses/{{doseId}}/confirm`
- **Headers** : `Authorization: Bearer {{patientToken}}` *(obligatoirement le patient lui-même)*
- **Body** : Aucun
- **Résultat attendu (`200 OK`)** :
  - Si confirmée dans la fenêtre (`DOSE_CONFIRMATION_WINDOW_MINUTES`, 60 min par défaut) → `status: "confirmed"`.
  - Si confirmée après la fenêtre → `status: "late"`.
```json
{
  "dose": {
    "id": "674f1d003c4d5e6f7a8b9c30",
    "patient_medication_id": "674f1c003c4d5e6f7a8b9c20",
    "medicine": {
      "id": "MED-001",
      "name": "Paracetamol",
      "dosage": "500 mg",
      "form": "comprimé"
    },
    "date": "2026-12-03",
    "time": "08:00",
    "scheduled_at": "2026-12-03T08:00:00.000Z",
    "confirmed_at": "2026-12-03T11:50:00.000Z",
    "status": "late"
  }
}
```
- **Erreurs possibles** :
  - `403 Forbidden` (`PATIENT_ONLY`) si appelé avec `{{doctorToken}}`.
  - Si déjà confirmée : `200 OK` avec `"already_confirmed": true`.

---

## Module 6 — Statistics (`/api/patients/:id/stats`)

### 6.1 Statistiques d'observance sur une période
- **Méthode & URL** :
  - Par période prédéfinie : `GET {{baseUrl}}/patients/{{patientId}}/stats?period=week` *(ou `period=month` ; défaut = `week`, 7 jours)*
  - Ou par plage personnalisée (max 92 jours) : `GET {{baseUrl}}/patients/{{patientId}}/stats?from=2026-12-01&to=2026-12-03`
- **Headers** : `Authorization: Bearer {{patientToken}}` *(ou `{{doctorToken}}`)*
- **Résultat attendu (`200 OK`)** :
```json
{
  "patient_id": "674f1a2b3c4d5e6f7a8b9c01",
  "from": "2026-12-01",
  "to": "2026-12-03",
  "days": [
    {
      "date": "2026-12-01",
      "confirmed": 0,
      "late": 0,
      "missed": 0,
      "pending": 0,
      "total": 0
    },
    {
      "date": "2026-12-02",
      "confirmed": 0,
      "late": 0,
      "missed": 0,
      "pending": 0,
      "total": 0
    },
    {
      "date": "2026-12-03",
      "confirmed": 0,
      "late": 1,
      "missed": 0,
      "pending": 1,
      "total": 2
    }
  ],
  "totals": {
    "confirmed": 0,
    "late": 1,
    "missed": 0,
    "pending": 1,
    "total": 2,
    "adherence": 100
  }
}
```
> Calcul de `adherence` : `Math.round(((confirmed + late) / (confirmed + late + missed)) * 100)` (les doses `pending` sont exclues du calcul).
