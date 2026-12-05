import { useMemo } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Clock3,
  LockKeyhole,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  adherenceOf,
  adherenceTone,
  formatDateRange,
  pluralize,
  summarizeDoses,
} from "../../lib/doctor.js";
import AdherenceChart from "./AdherenceChart.jsx";
import DoseTimeline from "./DoseTimeline.jsx";
import MedicationList from "./MedicationList.jsx";
import {
  AccessBadge,
  Avatar,
  CircleGauge,
  EmptyState,
} from "./ui.jsx";

export default function PatientProfile({
  patient,
  tab,
  onTabChange,
  now,
  busy,
  onAdd,
  onStop,
  onRetry,
}) {
  const { doses, counts } = useMemo(
    () => summarizeDoses(patient.rawDoses, now),
    [patient.rawDoses, now]
  );

  const canManage = patient.access === "gestion";
  const rate = adherenceOf(patient);
  const stats = patient.stats;
  const settled = stats?.totals
    ? stats.totals.confirmed + stats.totals.late + stats.totals.missed
    : 0;
  const range = formatDateRange(stats?.from, stats?.to);

  const tabs = [
    { id: "overview", label: "Aperçu" },
    { id: "meds", label: `Médicaments${patient.meds.length ? ` (${patient.meds.length})` : ""}` },
    { id: "doses", label: `Doses du jour${doses.length ? ` (${doses.length})` : ""}` },
    { id: "stats", label: "Statistiques" },
  ];

  return (
    <section className="dd-card dd-profile">
      <header className="dd-profile-head">
        <Avatar name={patient.full_name} size="xl" />
        <div className="dd-profile-id">
          <h2>{patient.full_name}</h2>
          <p>{patient.email || "Aucune adresse e-mail"}</p>
          <div className="dd-profile-badges">
            <AccessBadge manage={canManage} />
            {patient.dataError ? (
              <span className="dd-badge dd-badge--danger">
                <AlertTriangle size={13} /> Données indisponibles
              </span>
            ) : (
              <span
                className={`dd-badge dd-badge--${adherenceTone(rate)}`}
              >
                <CalendarDays size={13} /> Observance {rate}%
              </span>
            )}
          </div>
        </div>
        <div className="dd-profile-actions">
          <button
            type="button"
            className="dd-icon-btn"
            onClick={() => onRetry(patient.id)}
            disabled={busy}
            title="Actualiser ce patient"
            aria-label="Actualiser ce patient"
          >
            <RefreshCw size={18} />
          </button>
          {canManage && !patient.dataError && (
            <button
              type="button"
              className="dd-btn dd-btn--primary dd-btn--small"
              onClick={onAdd}
              disabled={busy}
            >
              <Plus size={16} /> Ajouter un médicament
            </button>
          )}
        </div>
      </header>

      {patient.dataError ? (
        <div className="dd-alert dd-alert--danger">
          <AlertTriangle size={18} />
          <div>
            <strong>Impossible de charger le dossier</strong>
            <p>{patient.dataError}</p>
            <button
              className="dd-btn dd-btn--secondary dd-btn--small"
              onClick={() => onRetry(patient.id)}
              disabled={busy}
            >
              <RefreshCw size={14} /> Réessayer
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="dd-profile-tabs" role="tablist" aria-label="Dossier patient">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={`dd-tab ${tab === item.id ? "is-active" : ""}`}
                onClick={() => onTabChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="dd-profile-body">
              {counts.missed > 0 && (
                <div className="dd-alert dd-alert--danger">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>
                      {pluralize(counts.missed, "prise")} non déclarée
                      {counts.missed > 1 ? "s" : ""} aujourd’hui
                    </strong>
                    <p>
                      Une prise est déclarée par le patient. Contactez-le pour
                      vérifier la situation.
                    </p>
                  </div>
                </div>
              )}

              <div className="dd-kpi-strip">
                <div className="dd-kpi">
                  <span>Déclarées</span>
                  <strong>
                    {counts.confirmed + counts.late}
                    <small>/{counts.total}</small>
                  </strong>
                </div>
                <div className="dd-kpi">
                  <span>En attente</span>
                  <strong>{counts.pending}</strong>
                </div>
                <div className={`dd-kpi ${counts.late ? "is-warning" : ""}`}>
                  <span>En retard</span>
                  <strong>{counts.late}</strong>
                </div>
                <div className={`dd-kpi ${counts.missed ? "is-danger" : ""}`}>
                  <span>Manquées</span>
                  <strong>{counts.missed}</strong>
                </div>
              </div>

              <div className="dd-profile-grid">
                <section className="dd-card dd-gauge-card">
                  <div className="dd-card-head">
                    <div>
                      <h3 className="dd-card-title">Observance</h3>
                      <p className="dd-card-sub">
                        {range || "7 derniers jours"}
                      </p>
                    </div>
                    <span
                      className={`dd-badge dd-badge--${adherenceTone(rate)}`}
                    >
                      {rate >= 85
                        ? "Bonne"
                        : rate >= 60
                          ? "À surveiller"
                          : "Critique"}
                    </span>
                  </div>
                  <div className="dd-gauge-layout">
                    <CircleGauge value={rate} label="Observance" />
                    <div className="dd-gauge-meta">
                      <div>
                        <span>Prises évaluées</span>
                        <strong>{settled}</strong>
                      </div>
                      <div>
                        <span>Traitements actifs</span>
                        <strong>{patient.meds.length}</strong>
                      </div>
                      <div>
                        <span>À l’heure</span>
                        <strong className="is-good">
                          {stats?.totals?.confirmed ?? 0}
                        </strong>
                      </div>
                      <div>
                        <span>Manquées</span>
                        <strong className={stats?.totals?.missed ? "is-bad" : ""}>
                          {stats?.totals?.missed ?? 0}
                        </strong>
                      </div>
                    </div>
                  </div>
                </section>

                <AdherenceChart
                  days={stats?.days ?? []}
                  totals={stats?.totals}
                  title="Prises sur 7 jours"
                  subtitle={range}
                  height={238}
                />
              </div>

              <div className="dd-profile-split">
                <section className="dd-card dd-mini-section">
                  <div className="dd-card-head">
                    <div>
                      <h3 className="dd-card-title">Traitements actifs</h3>
                      <p className="dd-card-sub">
                        {pluralize(patient.meds.length, "médicament")} en cours
                      </p>
                    </div>
                    {patient.meds.length > 0 && (
                      <button
                        type="button"
                        className="dd-link-btn"
                        onClick={() => onTabChange("meds")}
                      >
                        Tout voir
                      </button>
                    )}
                  </div>
                  <MedicationList
                    meds={patient.meds}
                    canManage={canManage}
                    busy={busy}
                    onStop={onStop}
                    onAdd={onAdd}
                    compact
                  />
                </section>

                <section className="dd-card dd-mini-section">
                  <div className="dd-card-head">
                    <div>
                      <h3 className="dd-card-title">Prises du jour</h3>
                      <p className="dd-card-sub">
                        {counts.total
                          ? `${counts.total} prise${counts.total > 1 ? "s" : ""} planifiée${counts.total > 1 ? "s" : ""}`
                          : "Aucune prise planifiée"}
                      </p>
                    </div>
                    {doses.length > 0 && (
                      <button
                        type="button"
                        className="dd-link-btn"
                        onClick={() => onTabChange("doses")}
                      >
                        Tout voir
                      </button>
                    )}
                  </div>
                  <DoseTimeline
                    doses={doses}
                    now={now}
                    compact
                    onSeeAll={() => onTabChange("doses")}
                  />
                </section>
              </div>
            </div>
          )}

          {tab === "meds" && (
            <div className="dd-profile-body">
              <div className="dd-section-note">
                {canManage ? (
                  <>
                    <ShieldCheck size={17} />
                    <p>
                      Votre lien est en <strong>gestion</strong> : vous pouvez
                      ajouter ou retirer des médicaments pour ce patient.
                    </p>
                  </>
                ) : (
                  <>
                    <LockKeyhole size={17} />
                    <p>
                      Votre lien est en <strong>surveillance</strong> : la liste
                      est en lecture seule.
                    </p>
                  </>
                )}
              </div>
              <MedicationList
                meds={patient.meds}
                canManage={canManage}
                busy={busy}
                onStop={onStop}
                onAdd={onAdd}
              />
            </div>
          )}

          {tab === "doses" && (
            <div className="dd-profile-body">
              <DoseTimeline doses={doses} now={now} />
            </div>
          )}

          {tab === "stats" && (
            <div className="dd-profile-body">
              {stats?.days?.length ? (
                <>
                  <div className="dd-kpi-strip">
                    <div className="dd-kpi">
                      <span>Observance</span>
                      <strong className={adherenceTone(rate)}>{rate}%</strong>
                    </div>
                    <div className="dd-kpi">
                      <span>À l’heure</span>
                      <strong>{stats.totals?.confirmed ?? 0}</strong>
                    </div>
                    <div className="dd-kpi">
                      <span>En retard</span>
                      <strong>{stats.totals?.late ?? 0}</strong>
                    </div>
                    <div className="dd-kpi">
                      <span>Manquées</span>
                      <strong className={stats.totals?.missed ? "bad" : ""}>
                        {stats.totals?.missed ?? 0}
                      </strong>
                    </div>
                  </div>
                  <AdherenceChart
                    days={stats.days}
                    totals={stats.totals}
                    title="Détail des prises sur 7 jours"
                    subtitle={range}
                    detailed
                    height={300}
                  />
                </>
              ) : (
                <EmptyState
                  icon={Clock3}
                  title="Aucune statistique disponible"
                  description="Les statistiques apparaîtront après les premières prises planifiées."
                />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
