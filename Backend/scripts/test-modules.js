// scripts/test-modules.js
// Test de bout en bout des modules Care Links, Patient Medications,
// Dose Management et Statistics.
// Usage : npm run test:modules   (le serveur doit tourner sur http://localhost:3000)
//
// Variables optionnelles :
//   API_URL=http://localhost:3000

const BASE_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const PASSWORD = 'Password123!';
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emails = {
  patient: `mods-patient-${runId}@example.com`,
  doctor: `mods-doctor-${runId}@example.com`,
  family: `mods-family-${runId}@example.com`,
  stranger: `mods-stranger-${runId}@example.com`,
};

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

function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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

async function register(fullName, email, role) {
  const res = await request('POST', '/api/auth/register', {
    body: { full_name: fullName, email, password: PASSWORD, role },
  });
  return {
    status: res.status,
    token: res.data?.token,
    id: res.data?.user?.id,
    user: res.data?.user,
  };
}

async function main() {
  console.log(`\nDoseCare — tests modules 3 à 6 (${BASE_URL})\n`);

  // --- Comptes ---
  const patient = await register('Patient Modules', emails.patient, 'patient');
  const doctor = await register('Dr Modules', emails.doctor, 'doctor');
  const family = await register('Famille Modules', emails.family, 'patient');
  const stranger = await register('Inconnu Modules', emails.stranger, 'patient');

  check('inscription patient', patient.status === 201 && Boolean(patient.token));
  check('inscription médecin', doctor.status === 201 && Boolean(doctor.token));
  check('inscription famille (rôle patient)', family.status === 201 && Boolean(family.token));
  check('inscription étranger', stranger.status === 201 && Boolean(stranger.token));

  if (!patient.token || !doctor.token || !family.token || !stranger.token) {
    console.log('\nImpossible de poursuivre sans les 4 comptes.');
    process.exit(1);
  }

  // --- 1. Médecin invite un patient en gestion ---
  let res = await request('POST', '/api/links', {
    token: doctor.token,
    body: { email: emails.patient, side: 'monitor', type: 'gestion' },
  });
  check('POST /api/links (médecin -> patient, gestion) -> 201', res.status === 201, `reçu ${res.status}`);
  check('lien en attente', res.data?.link?.status === 'pending');
  check('type gestion conservé pour un médecin', res.data?.link?.type === 'gestion');
  check('side=monitor pour le médecin', res.data?.link?.side === 'monitor');
  check('direction=out pour l’expéditeur', res.data?.link?.direction === 'out');

  const doctorPatientLinkId = res.data?.link?.id;

  // --- 2. Duplication interdite ---
  res = await request('POST', '/api/links', {
    token: doctor.token,
    body: { email: emails.patient, side: 'monitor', type: 'gestion' },
  });
  check('invitation dupliquée -> 409', res.status === 409, `reçu ${res.status}`);
  check('code LINK_ALREADY_PENDING', res.data?.code === 'LINK_ALREADY_PENDING');

  // --- 3. Consultation des invitations ---
  res = await request('GET', '/api/links', { token: patient.token });
  check('GET /api/links (patient) -> 200', res.status === 200, `reçu ${res.status}`);
  const received = (res.data?.links || []).find((l) => l.id === doctorPatientLinkId);
  check('le patient voit l’invitation reçue', Boolean(received));
  check('direction=in pour le destinataire', received?.direction === 'in');
  check('side=patient pour le patient', received?.side === 'patient');

  res = await request('GET', '/api/links');
  check('GET /api/links sans token -> 401', res.status === 401, `reçu ${res.status}`);

  // --- 4. Un étranger ne peut pas accepter ---
  res = await request('PATCH', `/api/links/${doctorPatientLinkId}`, {
    token: stranger.token,
    body: { action: 'accept' },
  });
  check('étranger PATCH accept -> 403', res.status === 403, `reçu ${res.status}`);
  check('code FORBIDDEN', res.data?.code === 'FORBIDDEN');

  // --- 5. Le patient accepte ---
  res = await request('PATCH', `/api/links/${doctorPatientLinkId}`, {
    token: patient.token,
    body: { action: 'accept' },
  });
  check('patient PATCH accept -> 200', res.status === 200, `reçu ${res.status}`);
  check('lien accepté', res.data?.link?.status === 'accepted');

  // --- 6. Tentative de modification du type d'un lien accepté ---
  res = await request('PATCH', `/api/links/${doctorPatientLinkId}`, {
    token: doctor.token,
    body: { action: 'accept', type: 'surveillance' },
  });
  check('changer le type d’un lien accepté -> 400', res.status === 400, `reçu ${res.status}`);
  check('code VALIDATION_ERROR', res.data?.code === 'VALIDATION_ERROR');

  // --- 7. Patient invite un membre de famille (type forcé) ---
  res = await request('POST', '/api/links', {
    token: patient.token,
    body: { email: emails.family, side: 'patient', type: 'gestion' },
  });
  check('POST /api/links (patient -> famille) -> 201', res.status === 201, `reçu ${res.status}`);
  check('type surveillance imposé', res.data?.link?.type === 'surveillance');
  check('side=patient pour l’expéditeur', res.data?.link?.side === 'patient');

  const familyLinkId = res.data?.link?.id;

  // --- 8. Famille accepte ---
  res = await request('PATCH', `/api/links/${familyLinkId}`, {
    token: family.token,
    body: { action: 'accept' },
  });
  check('famille PATCH accept -> 200', res.status === 200, `reçu ${res.status}`);
  check('lien famille accepté', res.data?.link?.status === 'accepted');

  // --- 9. Accès aux médicaments ---
  res = await request('GET', `/api/patients/${patient.id}/medications`, {
    token: doctor.token,
  });
  check('médecin gestion GET medications -> 200', res.status === 200, `reçu ${res.status}`);
  check('liste initialement vide', res.data?.total === 0);

  res = await request('POST', `/api/patients/${patient.id}/medications`, {
    token: family.token,
    body: { medicine_id: 'MED-001', times: ['08:00', '14:00', '20:00'] },
  });
  check('surveillance ne peut pas ajouter de médicament -> 403', res.status === 403, `reçu ${res.status}`);
  check('code MANAGEMENT_REQUIRED', res.data?.code === 'MANAGEMENT_REQUIRED');

  res = await request('POST', `/api/patients/${patient.id}/medications`, {
    token: stranger.token,
    body: { medicine_id: 'MED-001' },
  });
  check('étranger ne peut pas ajouter de médicament -> 403', res.status === 403, `reçu ${res.status}`);

  res = await request('POST', `/api/patients/${patient.id}/medications`, {
    token: doctor.token,
    body: { medicine_id: 'dosecare://med/MED-001', times: ['08:00', '14:00', '20:00'] },
  });
  check('médecin gestion ajoute MED-001 -> 201', res.status === 201, `reçu ${res.status}`);
  check('3 prises par jour', res.data?.medication?.doses_per_day === 3);
  check('horaires enregistrés', JSON.stringify(res.data?.medication?.times) === JSON.stringify(['08:00', '14:00', '20:00']));
  check('médicament enrichi', res.data?.medication?.medicine?.id === 'MED-001');

  const medicationId = res.data?.medication?.id;

  res = await request('POST', `/api/patients/${patient.id}/medications`, {
    token: doctor.token,
    body: { medicine_id: 'MED-001', times: ['08:00'] },
  });
  check('doublon de médicament actif -> 409', res.status === 409, `reçu ${res.status}`);
  check('code MEDICATION_ALREADY_ACTIVE', res.data?.code === 'MEDICATION_ALREADY_ACTIVE');

  res = await request('POST', `/api/patients/${patient.id}/medications`, {
    token: doctor.token,
    body: { medicine_id: 'MED-002', times: ['08:00', '20:00'], doses_per_day: 3 },
  });
  check('incohérence doses_per_day / horaires -> 400', res.status === 400, `reçu ${res.status}`);
  check('code DOSES_TIMES_MISMATCH', res.data?.code === 'DOSES_TIMES_MISMATCH');

  res = await request('GET', `/api/patients/${patient.id}/medications`, {
    token: patient.token,
  });
  check('patient GET medications -> 200', res.status === 200, `reçu ${res.status}`);
  check('1 médicament dans la liste', res.data?.total === 1);

  // --- 10. Doses du jour ---
  const date = today();

  res = await request('GET', `/api/patients/${patient.id}/doses?date=${date}`, {
    token: patient.token,
  });
  check('GET doses du jour -> 200', res.status === 200, `reçu ${res.status}`);
  check('3 doses générées', res.data?.doses?.length === 3, `reçu ${res.data?.doses?.length}`);
  check('doses pending', res.data?.counts?.pending === 3);

  const firstDose = res.data?.doses?.[0];

  res = await request('GET', `/api/patients/${patient.id}/doses?date=${date}`, {
    token: family.token,
  });
  check('famille (surveillance) consulte les doses -> 200', res.status === 200, `reçu ${res.status}`);

  // --- 11. Confirmation d'une prise ---
  res = await request('POST', `/api/doses/${firstDose.id}/confirm`, {
    token: family.token,
  });
  check('surveillance ne peut pas confirmer -> 403', res.status === 403, `reçu ${res.status}`);
  check('code PATIENT_ONLY', res.data?.code === 'PATIENT_ONLY');

  res = await request('POST', `/api/doses/${firstDose.id}/confirm`, {
    token: patient.token,
  });
  check('patient confirme une dose -> 200', res.status === 200, `reçu ${res.status}`);
  check(
    'statut confirmé ou en retard',
    res.data?.dose?.status === 'confirmed' || res.data?.dose?.status === 'late',
    res.data?.dose?.status
  );
  check('confirmed_at renseigné', Boolean(res.data?.dose?.confirmed_at));

  res = await request('POST', `/api/doses/${firstDose.id}/confirm`, {
    token: patient.token,
  });
  check('double confirmation idempotente -> 200', res.status === 200, `reçu ${res.status}`);
  check('already_confirmed=true', res.data?.already_confirmed === true);

  // --- 12. Statistiques ---
  res = await request('GET', `/api/patients/${patient.id}/stats?period=week`, {
    token: doctor.token,
  });
  check('médecin GET stats -> 200', res.status === 200, `reçu ${res.status}`);
  check('7 jours renvoyés', res.data?.days?.length === 7, `reçu ${res.data?.days?.length}`);
  check('3 doses au total', res.data?.totals?.total === 3, `reçu ${res.data?.totals?.total}`);
  check(
    'observance entre 0 et 100',
    typeof res.data?.totals?.adherence === 'number' &&
      res.data.totals.adherence >= 0 &&
      res.data.totals.adherence <= 100
  );

  res = await request('GET', `/api/patients/${patient.id}/stats?period=week`, {
    token: family.token,
  });
  check('famille (surveillance) consulte les stats -> 200', res.status === 200, `reçu ${res.status}`);

  res = await request('GET', `/api/patients/${patient.id}/stats?period=week`, {
    token: stranger.token,
  });
  check('étranger GET stats -> 403', res.status === 403, `reçu ${res.status}`);

  res = await request('GET', `/api/patients/${patient.id}/stats?from=${date}`, {
    token: patient.token,
  });
  check('stats avec from seul -> 400', res.status === 400, `reçu ${res.status}`);

  // --- 13. Arrêt d'un médicament ---
  res = await request('PATCH', `/api/patients/${patient.id}/medications/${medicationId}`, {
    token: doctor.token,
    body: { action: 'stop' },
  });
  check('médecin gestion arrête le médicament -> 200', res.status === 200, `reçu ${res.status}`);
  check('statut stopped', res.data?.medication?.status === 'stopped');
  check('end_date renseignée', Boolean(res.data?.medication?.end_date));

  res = await request('PATCH', `/api/patients/${patient.id}/medications/${medicationId}`, {
    token: patient.token,
    body: { action: 'stop' },
  });
  check('arrêt idempotent -> 200', res.status === 200, `reçu ${res.status}`);
  check('already_stopped=true', res.data?.already_stopped === true);

  // --- 14. Refus d'une invitation ---
  res = await request('POST', '/api/links', {
    token: stranger.token,
    body: { email: emails.patient, side: 'monitor' },
  });
  check('invitation d’un patient par un autre patient -> 201', res.status === 201, `reçu ${res.status}`);
  check('type surveillance imposé (non-médecin)', res.data?.link?.type === 'surveillance');

  const refusedLinkId = res.data?.link?.id;

  res = await request('PATCH', `/api/links/${refusedLinkId}`, {
    token: patient.token,
    body: { action: 'refuse' },
  });
  check('patient refuse l’invitation -> 200', res.status === 200, `reçu ${res.status}`);
  check('statut refused', res.data?.link?.status === 'refused');

  res = await request('PATCH', `/api/links/${refusedLinkId}`, {
    token: patient.token,
    body: { action: 'accept' },
  });
  check('accepter une invitation refusée -> 409', res.status === 409, `reçu ${res.status}`);
  check('code LINK_NOT_PENDING', res.data?.code === 'LINK_NOT_PENDING');

  res = await request('GET', '/api/links?status=refused', { token: patient.token });
  check('filtre status=refused -> 200', res.status === 200, `reçu ${res.status}`);
  check('le lien refusé est listé', (res.data?.links || []).some((l) => l.id === refusedLinkId));

  // --- 15. Révocation ---
  res = await request('PATCH', `/api/links/${familyLinkId}`, {
    token: patient.token,
    body: { action: 'revoke' },
  });
  check('patient révoque le lien famille -> 200', res.status === 200, `reçu ${res.status}`);
  check('statut revoked', res.data?.link?.status === 'revoked');

  res = await request('GET', `/api/patients/${patient.id}/medications`, {
    token: family.token,
  });
  check('accès famille coupé après révocation -> 403', res.status === 403, `reçu ${res.status}`);

  res = await request('PATCH', `/api/links/${doctorPatientLinkId}`, {
    token: doctor.token,
    body: { action: 'revoke' },
  });
  check('médecin révoque son lien -> 200', res.status === 200, `reçu ${res.status}`);
  check('statut revoked', res.data?.link?.status === 'revoked');

  res = await request('GET', `/api/patients/${patient.id}/doses?date=${date}`, {
    token: doctor.token,
  });
  check('accès médecin coupé après révocation -> 403', res.status === 403, `reçu ${res.status}`);

  console.log(`\nRésultat : ${passed} réussi(s), ${failed} échoué(s)`);
  if (failed === 0) {
    console.log(`Comptes de test : ${Object.values(emails).join(' / ')}\n`);
  }
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nErreur pendant les tests :', err.message);
  process.exit(1);
});
