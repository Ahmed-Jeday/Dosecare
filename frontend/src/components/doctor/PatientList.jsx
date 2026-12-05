import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Search,
  Users,
  UserPlus,
} from "lucide-react";
import {
  adherenceOf,
  adherenceTone,
  patientMissed,
} from "../../lib/doctor.js";
import {
  Avatar,
  EmptyState,
  ProgressBar,
} from "./ui.jsx";

const FILTERS = [
  { id: "all", label: "Tous" },
  { id: "attention", label: "À surveiller" },
  { id: "gestion", label: "Gestion" },
  { id: "surveillance", label: "Surveillance" },
];

export default function PatientList({
  patients = [],
  selectedId,
  now,
  onSelect,
  onInvite,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients
      .map((patient) => ({
        patient,
        rate: adherenceOf(patient),
        missed: patientMissed(patient, now),
      }))
      .filter(({ patient, rate, missed }) => {
        const matches =
          !q ||
          patient.full_name.toLowerCase().includes(q) ||
          (patient.email || "").toLowerCase().includes(q);
        if (!matches) return false;
        if (filter === "attention") {
          return !patient.dataError && (missed > 0 || rate < 85);
        }
        if (filter === "gestion") return patient.access === "gestion";
        if (filter === "surveillance") return patient.access === "surveillance";
        return true;
      });
  }, [patients, query, filter, now]);

  const attentionCount = patients.filter(
    (patient) =>
      !patient.dataError &&
      (patientMissed(patient, now) > 0 || adherenceOf(patient) < 85)
  ).length;

  return (
    <section className="dd-card dd-patient-list-card">
      <div className="dd-list-head">
        <div>
          <h2 className="dd-card-title">Répertoire</h2>
          <p className="dd-card-sub">
            {patients.length} patient{patients.length > 1 ? "s" : ""} suivi
            {patients.length > 1 ? "s" : ""}
            {attentionCount > 0 ? ` · ${attentionCount} à surveiller` : ""}
          </p>
        </div>
        <button
          type="button"
          className="dd-icon-btn"
          onClick={onInvite}
          title="Inviter un patient"
          aria-label="Inviter un patient"
        >
          <UserPlus size={18} />
        </button>
      </div>

      <label className="dd-search">
        <Search size={17} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un patient"
          aria-label="Rechercher un patient"
        />
      </label>

      <div className="dd-filters" role="group" aria-label="Filtrer les patients">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dd-filter ${filter === item.id ? "is-active" : ""}`}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
            {item.id === "attention" && attentionCount > 0 && (
              <span>{attentionCount}</span>
            )}
          </button>
        ))}
      </div>

      {!rows.length ? (
        <EmptyState
          icon={Users}
          title={
            patients.length
              ? "Aucun patient ne correspond"
              : "Aucun patient suivi"
          }
          description={
            patients.length
              ? "Modifiez votre recherche ou choisissez un autre filtre."
              : "Invitez un patient qui possède déjà un compte DoseCare."
          }
          action={
            !patients.length ? (
              <button className="dd-btn dd-btn--primary dd-btn--small" onClick={onInvite}>
                <UserPlus size={15} /> Inviter un patient
              </button>
            ) : (
              <button
                className="dd-btn dd-btn--secondary dd-btn--small"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                Réinitialiser les filtres
              </button>
            )
          }
        />
      ) : (
        <ul className="dd-patient-rows">
          {rows.map(({ patient, rate, missed }) => (
            <li key={patient.id}>
              <button
                type="button"
                className={`dd-patient-row ${
                  patient.id === selectedId ? "is-active" : ""
                }`}
                onClick={() => onSelect(patient.id)}
                aria-current={patient.id === selectedId ? "true" : undefined}
              >
                <Avatar name={patient.full_name} size="md" />
                <span className="dd-patient-main">
                  <span className="dd-patient-name">{patient.full_name}</span>
                  <span className="dd-patient-meta">
                    {patient.email || "Sans e-mail"}
                    <i>·</i>
                    {patient.access === "gestion"
                      ? "Gestion"
                      : "Surveillance"}
                  </span>
                  <ProgressBar
                    value={patient.dataError ? 0 : rate}
                    label={`Observance de ${patient.full_name}`}
                  />
                </span>
                <span className="dd-patient-side">
                  <span
                    className={`dd-rate dd-rate--${
                      patient.dataError ? "muted" : adherenceTone(rate)
                    }`}
                  >
                    {patient.dataError ? "—" : `${rate}%`}
                  </span>
                  {patient.dataError ? (
                    <span className="dd-miss-flag dd-miss-flag--muted">
                      Données indisponibles
                    </span>
                  ) : missed > 0 ? (
                    <span className="dd-miss-flag">
                      <AlertTriangle size={12} /> {missed}
                    </span>
                  ) : (
                    <span className="dd-ok-flag">À jour</span>
                  )}
                </span>
                <ChevronRight size={16} className="dd-patient-chevron" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
