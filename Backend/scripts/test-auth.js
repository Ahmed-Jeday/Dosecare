// scripts/test-auth.js
// Test de bout en bout des routes d'authentification, sans dépendance externe.
// Usage : npm run test:auth   (le serveur doit tourner sur http://localhost:3000)
//
// Variables optionnelles :
//   API_URL=http://localhost:3000

const BASE_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const PASSWORD = 'Password123!';
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const patientEmail = `postman-patient-${runId}@example.com`;
const doctorEmail = `postman-doctor-${runId}@example.com`;

let passed = 0;
let failed = 0;

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function request(method, path, { body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { status: response.status, data };
}

function noPasswordLeak(data) {
  if (!data || typeof data !== 'object') return true;
  const serialized = JSON.stringify(data);
  return !serialized.includes('password_hash');
}

async function main() {
  console.log(`\nDoseCare — tests auth (${BASE_URL})\n`);

  // 1. Santé
  let res = await request('GET', '/api/health');
  check('GET /api/health -> 200', res.status === 200, `reçu ${res.status}`);
  check('health.ok === true', res.data?.ok === true);

  // 2. Inscription patient
  res = await request('POST', '/api/auth/register', {
    body: {
      full_name: 'Postman Patient',
      email: patientEmail,
      password: PASSWORD,
      role: 'patient',
      age: 72,
    },
  });
  check('POST /api/auth/register (patient) -> 201', res.status === 201, `reçu ${res.status}`);
  check('register renvoie un token', typeof res.data?.token === 'string' && res.data.token.length > 20);
  check('register renvoie role=patient', res.data?.user?.role === 'patient');
  check('register renvoie le bon email', res.data?.user?.email === patientEmail);
  check('register ne fuit pas password_hash', noPasswordLeak(res.data));

  const patientToken = res.data?.token;
  const patientId = res.data?.user?.id;

  // 3. Doublon
  res = await request('POST', '/api/auth/register', {
    body: {
      full_name: 'Postman Patient',
      email: patientEmail,
      password: PASSWORD,
      role: 'patient',
    },
  });
  check('register doublon -> 409', res.status === 409, `reçu ${res.status}`);
  check('code EMAIL_ALREADY_USED', res.data?.code === 'EMAIL_ALREADY_USED');

  // 4. Validation
  res = await request('POST', '/api/auth/register', {
    body: { full_name: 'X', email: 'pas-un-email', password: '123', role: 'admin' },
  });
  check('register invalide -> 400', res.status === 400, `reçu ${res.status}`);
  check('détails de validation présents', Boolean(res.data?.details));

  // 5. Mauvais mot de passe
  res = await request('POST', '/api/auth/login', {
    body: { email: patientEmail, password: 'MauvaisMotDePasse!' },
  });
  check('login mauvais mot de passe -> 401', res.status === 401, `reçu ${res.status}`);
  check('code INVALID_CREDENTIALS', res.data?.code === 'INVALID_CREDENTIALS');

  // 6. Connexion correcte
  res = await request('POST', '/api/auth/login', {
    body: { email: patientEmail, password: PASSWORD },
  });
  check('POST /api/auth/login -> 200', res.status === 200, `reçu ${res.status}`);
  check('login renvoie un token', typeof res.data?.token === 'string' && res.data.token.length > 20);
  check('login renvoie role=patient', res.data?.user?.role === 'patient');
  check('login ne fuit pas password_hash', noPasswordLeak(res.data));

  const loginToken = res.data?.token || patientToken;

  // 7. /api/me avec token
  res = await request('GET', '/api/me', { token: loginToken });
  check('GET /api/me -> 200', res.status === 200, `reçu ${res.status}`);
  check('me renvoie le bon utilisateur', res.data?.user?.id === patientId);
  check('me renvoie le bon email', res.data?.user?.email === patientEmail);

  // 8. /api/me sans token
  res = await request('GET', '/api/me');
  check('GET /api/me sans token -> 401', res.status === 401, `reçu ${res.status}`);

  // 9. Inscription médecin
  res = await request('POST', '/api/auth/register', {
    body: {
      full_name: 'Postman Docteur',
      email: doctorEmail,
      password: PASSWORD,
      role: 'doctor',
    },
  });
  check('register (doctor) -> 201', res.status === 201, `reçu ${res.status}`);
  check('register doctor role=doctor', res.data?.user?.role === 'doctor');

  // 10. /api/me avec le token médecin
  if (res.data?.token) {
    const me = await request('GET', '/api/me', { token: res.data.token });
    check('GET /api/me (doctor) -> 200', me.status === 200, `reçu ${me.status}`);
    check('me doctor role=doctor', me.data?.user?.role === 'doctor');
  }

  console.log(`\nRésultat : ${passed} réussi(s), ${failed} échoué(s)`);
  if (failed === 0) {
    console.log(`Comptes de test créés : ${patientEmail} / ${doctorEmail}\n`);
  }
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nErreur pendant les tests :', err.message);
  process.exit(1);
});
