/* ------------------------------------------------------------------
   Helpers partagés du portail médecin.
   Aucune donnée métier n’est inventée : tout est dérivé des réponses API
   (doses du jour, statistiques 7/30 jours, liens de soin).
------------------------------------------------------------------- */

export const WINDOW_MIN = 60; // fenêtre de confirmation (alignée sur le backend)

const WEEKDAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MONTHS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

export const toMin = (t) =>
  parseInt(String(t).slice(0, 2), 10) * 60 + parseInt(String(t).slice(3), 10);

export const fmtMinutes = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export const sum = (values) => values.reduce((total, value) => total + value, 0);

export const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export const errorMessage = (err, fallback) => {
  if (!err) return fallback;
  const details =
    err.details && typeof err.details === "object"
      ? Object.values(err.details)
          .flat()
          .filter((value) => typeof value === "string" && value)
          .join(" ")
      : "";
  const base = err.message || fallback;
  return details && !base.includes(details) ? `${base} ${details}` : base;
};

export function weekdayShort(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "" : WEEKDAYS[date.getDay()];
}

export function formatDayMonth(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatDateRange(from, to) {
  if (!from || !to) return "";
  return `${formatDayMonth(from)} – ${formatDayMonth(to)}`;
}

export function formatLongDate(date = new Date()) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

export function timeFromISO(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return fmtMinutes(date.getHours() * 60 + date.getMinutes());
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count > 1 ? plural : singular}`;
}

/**
 * Le serveur laisse les doses du jour en « pending » pour permettre au patient
 * de les déclarer. Passé la fenêtre de prise, on les affiche comme manquées.
 */
export function normalizeDoses(rawDoses, now) {
  return (rawDoses || [])
    .map((dose) => {
      const missedToday =
        dose.status === "pending" && now > toMin(dose.time) + WINDOW_MIN;
      return {
        key: dose.id,
        id: dose.id,
        time: dose.time,
        date: dose.date,
        med: dose.medicine || { name: "Médicament", dosage: "", form: "" },
        patientMedicationId: dose.patient_medication_id,
        at: timeFromISO(dose.confirmed_at),
        status: missedToday ? "missed" : dose.status,
        rawStatus: dose.status,
      };
    })
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function summarizeDoses(rawDoses, now) {
  const doses = normalizeDoses(rawDoses, now);
  const counts = { pending: 0, confirmed: 0, late: 0, missed: 0, total: doses.length };
  for (const dose of doses) {
    if (counts[dose.status] !== undefined) counts[dose.status] += 1;
  }
  return { doses, counts };
}

export const adherenceOf = (patient) => patient?.stats?.totals?.adherence ?? 0;

export function adherenceTone(value) {
  const rate = Number(value) || 0;
  if (rate >= 85) return "good";
  if (rate >= 60) return "mid";
  return "bad";
}

export function patientMissed(patient, now) {
  return summarizeDoses(patient.rawDoses, now).counts.missed;
}

export function patientCounts(patient, now) {
  return summarizeDoses(patient.rawDoses, now).counts;
}

export function needsAttention(patient, now) {
  if (patient.dataError) return false;
  return patientMissed(patient, now) > 0 || adherenceOf(patient) < 85;
}

/**
 * Agrège les statistiques de plusieurs patients sur une même période.
 * Les jours sont additionnés par date ; l’observance globale est recalculée
 * sur les doses dont l’issue est connue (confirmées + en retard + manquées).
 */
export function aggregateStats(statsList = []) {
  const byDate = new Map();

  for (const stats of statsList) {
    for (const day of stats?.days ?? []) {
      const bucket = byDate.get(day.date) ?? {
        date: day.date,
        confirmed: 0,
        late: 0,
        missed: 0,
        pending: 0,
        total: 0,
      };
      bucket.confirmed += day.confirmed ?? 0;
      bucket.late += day.late ?? 0;
      bucket.missed += day.missed ?? 0;
      bucket.pending += day.pending ?? 0;
      bucket.total += day.total ?? 0;
      byDate.set(day.date, bucket);
    }
  }

  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const totals = { confirmed: 0, late: 0, missed: 0, pending: 0, total: 0 };

  for (const day of days) {
    totals.confirmed += day.confirmed;
    totals.late += day.late;
    totals.missed += day.missed;
    totals.pending += day.pending;
    totals.total += day.total;
  }

  const settled = totals.confirmed + totals.late + totals.missed;
  totals.adherence = settled
    ? Math.round(((totals.confirmed + totals.late) / settled) * 100)
    : 0;

  return { days, totals };
}

export function averageAdherence(patients) {
  const values = patients
    .filter((patient) => {
      const totals = patient.stats?.totals;
      if (!totals) return false;
      return totals.confirmed + totals.late + totals.missed > 0;
    })
    .map((patient) => adherenceOf(patient));
  return values.length ? Math.round(sum(values) / values.length) : 0;
}
