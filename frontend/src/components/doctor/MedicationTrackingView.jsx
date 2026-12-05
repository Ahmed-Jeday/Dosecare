import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Pill,
  Search,
  Timer,
  Users,
} from "lucide-react";
import {
  normalizeDoses,
  pluralize,
  sum,
} from "../../lib/doctor.js";
import StatsCard from "./StatsCard.jsx";
import { Avatar, EmptyState } from "./ui.jsx";

const FILTERS = [
  { id: "all", label: "Tous" },
  { id: "attention", label: "À surveiller" },
  { id: "pending", label: "En attente" },
];

export default function MedicationTrackingView({
  patients,
  now,
  onOpenPatient,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const rows = useMemo(() => {
    return patients.flatMap((patient) => {
      const doses = normalizeDoses(patient.rawDoses, now);
      return patient.meds.map((medication) => {
        const medDoses = doses.filter(
          (dose) => dose.patientMedicationId === medication.id
        );
        const counts = { pending: 0, confirmed: 0, late: 0, missed: 0 };
        for (const dose of medDoses) {
          if (counts[dose.status] !== undefined) counts[dose.status] += 1;
        }
        return {
          key: `${patient.id}-${medication.id}`,
          patient,
          medication,
          medicine: medication.medicine || {
            name: "Médicament",
            dosage: "",
            form: "",
          },
          doses: medDoses,
          counts,
        };
      });
    });
  }, [patients, now]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matches =
        !q ||
        row.patient.full_name.toLowerCase().includes(q) ||
        row.medicine.name.toLowerCase().includes(q);
      if (!matches) return false;
      if (filter === "attention") {
        return !row.patient.dataError && row.counts.missed > 0;
      }
      if (filter === "pending") return row.counts.pending > 0;
      return true;
    });
  }, [rows, query, filter]);

  const totalDoses = sum(rows.map((row) => row.doses.length));
  const taken = sum(rows.map((row) => row.counts.confirmed + row.counts.late));
  const missed = sum(rows.map((row) => row.counts.missed));
  const patientsWithMeds = new Set(rows.map((row) => row.patient.id)).size;

  return (
    <>
      <div className="dd-view-toolbar">
        <div className="dd-toolbar-summary">
          <span className="dd-toolbar-icon">
            <Pill size={20} />
          </span>
          <div>
            <strong>Suivi des traitements</strong>
            <p>
              Tous les traitements actifs et l’état des prises du jour, patient
              par patient.
            </p>
          </div>
        </div>
        <label className="dd-search dd-search--toolbar">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Patient ou médicament"
            aria-label="Rechercher un patient ou un médicament"
          />
        </label>
      </div>

      <div className="dd-stats-grid">
        <StatsCard
          icon={Pill}
          label="Traitements actifs"
          value={rows.length}
          hint={`Chez ${pluralize(patientsWithMeds, "patient")}`}
          tone="teal"
        />
        <StatsCard
          icon={Timer}
          label="Prises planifiées"
          value={totalDoses}
          hint="Aujourd’hui"
          tone="violet"
        />
        <StatsCard
          icon={CheckCircle2}
          label="Prises déclarées"
          value={taken}
          hint={totalDoses ? `${Math.round((taken / totalDoses) * 100)} % du total` : "Aucune prise"}
          tone="green"
        />
        <StatsCard
          icon={AlertTriangle}
          label="Prises manquées"
          value={missed}
          hint="Aujourd’hui"
          tone={missed ? "red" : "slate"}
        />
      </div>

      <section className="dd-card dd-tracking-card">
        <div className="dd-card-head dd-tracking-head">
          <div>
            <h2 className="dd-card-title">Traitements en cours</h2>
            <p className="dd-card-sub">
              {filtered.length} ligne{filtered.length > 1 ? "s" : ""} affichée
              {filtered.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="dd-filters">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dd-filter ${filter === item.id ? "is-active" : ""}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {!filtered.length ? (
          <EmptyState
            icon={Pill}
            title={rows.length ? "Aucun traitement ne correspond" : "Aucun traitement actif"}
            description={
              rows.length
                ? "Modifiez la recherche ou choisissez un autre filtre."
                : "Ajoutez des médicaments depuis la fiche d’un patient en accès gestion."
            }
            action={
              rows.length ? (
                <button
                  className="dd-btn dd-btn--secondary dd-btn--small"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Réinitialiser
                </button>
              ) : null
            }
          />
        ) : (
          <ul className="dd-tracking-list">
            {filtered.map((row) => (
              <li key={row.key} className="dd-tracking-row">
                <button
                  type="button"
                  className="dd-tracking-patient"
                  onClick={() => onOpenPatient(row.patient.id, "meds")}
                  title={`Ouvrir le dossier de ${row.patient.full_name}`}
                >
                  <Avatar name={row.patient.full_name} size="sm" />
                  <span>
                    <strong>{row.patient.full_name}</strong>
                    <small>
                      {row.patient.access === "gestion"
                        ? "Gestion"
                        : "Surveillance"}
                    </small>
                  </span>
                </button>

                <div className="dd-tracking-med">
                  <span className="dd-med-icon dd-med-icon--sm">
                    <Pill size={16} />
                  </span>
                  <div>
                    <strong>
                      {row.medicine.name}
                      {row.medicine.dosage && (
                        <span> {row.medicine.dosage}</span>
                      )}
                    </strong>
                    <small>
                      {row.medicine.form || "Forme non renseignée"} ·{" "}
                      {pluralize(row.medication.times.length, "prise")} / jour
                    </small>
                  </div>
                </div>

                <div className="dd-tracking-times">
                  {row.medication.times.map((time) => (
                    <span className="dd-chip" key={time}>
                      <Clock3 size={12} /> {time}
                    </span>
                  ))}
                </div>

                <div className="dd-tracking-status">
                  {row.patient.dataError ? (
                    <span className="dd-miss-flag dd-miss-flag--muted">
                      Données indisponibles
                    </span>
                  ) : row.doses.length ? (
                    <div className="dd-dose-dots" aria-label="État des prises du jour">
                      {row.doses.map((dose) => (
                        <span
                          key={dose.id}
                          className={`dd-dose-dot dd-dose-dot--${dose.status}`}
                          title={`${dose.time} · ${
                            dose.status === "confirmed"
                              ? "déclarée"
                              : dose.status === "late"
                                ? "en retard"
                                : dose.status === "missed"
                                  ? "manquée"
                                  : "en attente"
                          }`}
                        >
                          {dose.time}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="dd-tracking-none">Aucune prise aujourd’hui</span>
                  )}
                  {row.counts.missed > 0 && (
                    <span className="dd-miss-flag">
                      <AlertTriangle size={12} /> {row.counts.missed}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="dd-btn dd-btn--ghost dd-btn--small"
                  onClick={() => onOpenPatient(row.patient.id, "meds")}
                >
                  Ouvrir <ChevronRight size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {!patients.length && (
          <p className="dd-tracking-hint">
            <Users size={15} /> Invitez un patient pour commencer le suivi des
            traitements.
          </p>
        )}
      </section>
    </>
  );
}
