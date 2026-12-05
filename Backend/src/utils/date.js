// src/utils/date.js
// Helpers de dates/heures locales (pas de dépendance externe).
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function pad(value) {
  return String(value).padStart(2, '0');
}

function isValidDateOnly(value) {
  return typeof value === 'string' && DATE_ONLY_RE.test(value) && parseDateOnly(value) !== null;
}

/** "2026-12-03" -> Date à minuit (heure locale), ou null si invalide. */
function parseDateOnly(value) {
  if (typeof value !== 'string' || !DATE_ONLY_RE.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Date -> "YYYY-MM-DD" (heure locale). */
function formatDateOnly(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Date -> "HH:MM" (heure locale). */
function formatTime(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function isValidTime(value) {
  return typeof value === 'string' && TIME_RE.test(value);
}

/** Construit la Date d'une prise pour un jour et une heure "HH:MM". */
function scheduledAt(day, time) {
  const [hours, minutes] = time.split(':').map(Number);
  const d = startOfDay(day);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

/** Nombre de jours calendaires entre deux dates (from <= to). */
function countDays(from, to) {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / 86400000);
}

module.exports = {
  DATE_ONLY_RE,
  TIME_RE,
  isValidDateOnly,
  isValidTime,
  parseDateOnly,
  formatDateOnly,
  formatTime,
  startOfDay,
  endOfDay,
  addDays,
  scheduledAt,
  countDays,
};
