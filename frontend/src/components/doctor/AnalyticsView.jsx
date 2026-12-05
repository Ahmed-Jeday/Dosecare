import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Users,
} from "lucide-react";
import { getPatientStats } from "../../services/patient.js";
import {
  adherenceTone,
  aggregateStats,
  errorMessage,
  formatDateRange,
  patientMissed,
  sum,
} from "../../lib/doctor.js";
import AdherenceChart from "./AdherenceChart.jsx";
import StatsCard from "./StatsCard.jsx";
import {
  Avatar,
  EmptyState,
  ProgressBar,
  Skeleton,
} from "./ui.jsx";

const PERIODS = [
  { id: "week", label: "7 jours" },
  { id: "month", label: "30 jours" },
];

export default function AnalyticsView({
  patients,
  now,
  onOpenPatient,
  onRefresh,
}) {
  const [period, setPeriod] = useState("week");
  const [monthStats, setMonthStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const idsKey = patients.map((patient) => patient.id).join("|");

  useEffect(() => {
    if (period !== "month" || !patients.length) return undefined;

    let active = true;
    setLoading(true);
    setError("");

    Promise.allSettled(
      patients.map((patient) =>
        getPatientStats(patient.id, { period: "month" })
      )
    )
      .then((results) => {
        if (!active) return;
        const next = {};
        let failures = 0;
        results.forEach((result, index) => {
          if (result.status === "fulfilled") {
            next[patients[index].id] = result.value;
          } else {
            failures += 1;
          }
        });
        setMonthStats(next);
        if (failures) {
          setError(
            `${failures} patient${failures > 1 ? "s" : ""} n’a pas pu être chargé${failures > 1 ? "s" : ""} sur 30 jours.`
          );
        }
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, "Statistiques indisponibles."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // idsKey représente la liste des patients ; on évite de refetcher à chaque
    // rafraîchissement des doses du jour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, idsKey, reloadKey]);

  const statsLoading = period === "month" && loading;

  const rows = useMemo(() => {
    return patients
      .map((patient) => {
        const stats = period === "week" ? patient.stats : monthStats[patient.id];
        const settled = stats?.totals
          ? stats.totals.confirmed + stats.totals.late + stats.totals.missed
          : 0;
        return {
          patient,
          stats,
          rate: settled ? stats.totals.adherence : null,
          missedToday: patientMissed(patient, now),
        };
      })
      .sort((a, b) => {
        if (a.rate === null) return 1;
        if (b.rate === null) return -1;
        return a.rate - b.rate;
      });
  }, [patients, period, monthStats, now]);

  const statsList = rows.map((row) => row.stats).filter(Boolean);
  const aggregate = aggregateStats(statsList);
  const totals = aggregate.totals;
  const settled = totals.confirmed + totals.late + totals.missed;
  const rated = rows.filter((row) => row.rate !== null);
  const average = rated.length
    ? Math.round(sum(rated.map((row) => row.rate)) / rated.length)
    : 0;
  const buckets = [
    {
      id: "good",
      label: "Bonne observance",
      range: "≥ 85 %",
      count: rated.filter((row) => row.rate >= 85).length,
    },
    {
      id: "mid",
      label: "À surveiller",
      range: "60 – 84 %",
      count: rated.filter((row) => row.rate >= 60 && row.rate < 85).length,
    },
    {
      id: "bad",
      label: "Critique",
      range: "< 60 %",
      count: rated.filter((row) => row.rate < 60).length,
    },
  ];

  if (!patients.length) {
    return (
      <>
        <div className="dd-view-toolbar">
          <div className="dd-toolbar-summary">
            <span className="dd-toolbar-icon">
              <BarChart3 size={20} />
            </span>
            <div>
              <strong>Analyses</strong>
              <p>Comparez l’observance de vos patients sur 7 ou 30 jours.</p>
            </div>
          </div>
        </div>
        <section className="dd-card dd-profile-empty">
          <EmptyState
            icon={BarChart3}
            title="Pas encore de données"
            description="Invitez un patient et attendez les premières prises pour voir apparaître les analyses."
          />
        </section>
      </>
    );
  }

  return (
    <>
      <div className="dd-view-toolbar">
        <div className="dd-toolbar-summary">
          <span className="dd-toolbar-icon">
            <BarChart3 size={20} />
          </span>
          <div>
            <strong>Analyse de l’observance</strong>
            <p>
              Statistiques agrégées de tous vos patients, calculées sur les
              prises dont l’issue est connue.
            </p>
          </div>
        </div>
        <div className="dd-toolbar-actions">
          <div className="dd-segmented" role="group" aria-label="Période d’analyse">
            {PERIODS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={period === item.id ? "is-active" : ""}
                onClick={() => setPeriod(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="dd-icon-btn"
            onClick={() => {
              setReloadKey((value) => value + 1);
              if (onRefresh) onRefresh();
            }}
            disabled={loading}
            title="Actualiser les analyses"
            aria-label="Actualiser les analyses"
          >
            <RefreshCw size={18} className={loading ? "dd-spin" : ""} />
          </button>
        </div>
      </div>

      {period === "month" && loading && (
        <p className="dd-inline-loading">
          <RefreshCw size={15} className="dd-spin" /> Chargement des statistiques
          sur 30 jours…
        </p>
      )}
      {error && (
        <p className="dd-form-error" role="alert">
          {error}
        </p>
      )}

      <div className="dd-stats-grid">
        <StatsCard
          icon={Activity}
          label="Observance moyenne"
          value={rated.length ? `${average}%` : "—"}
          hint={`${rated.length} patient${rated.length > 1 ? "s" : ""} évalué${rated.length > 1 ? "s" : ""} sur ${patients.length}`}
          tone="green"
          loading={statsLoading}
        />
        <StatsCard
          icon={BarChart3}
          label="Prises évaluées"
          value={settled}
          hint={period === "week" ? "7 derniers jours" : "30 derniers jours"}
          tone="teal"
          loading={statsLoading}
        />
        <StatsCard
          icon={CheckCircle2}
          label="Prises à l’heure"
          value={totals.confirmed}
          hint={
            settled
              ? `${Math.round((totals.confirmed / settled) * 100)} % des prises évaluées`
              : "Aucune prise évaluée"
          }
          tone="green"
          loading={statsLoading}
        />
        <StatsCard
          icon={AlertTriangle}
          label="Prises manquées"
          value={totals.missed}
          hint={period === "week" ? "7 derniers jours" : "30 derniers jours"}
          tone={totals.missed ? "red" : "slate"}
          loading={statsLoading}
        />
      </div>

      <div className="dd-analytics-grid">
        {statsLoading ? (
          <section className="dd-card dd-loading-card" aria-label="Chargement du graphique">
            <Skeleton className="dd-skeleton--line" />
            <Skeleton className="dd-skeleton--chart" />
          </section>
        ) : (
          <AdherenceChart
            days={aggregate.days}
            totals={aggregate.totals}
            title="Observance globale"
            subtitle={
              aggregate.days.length
                ? `${formatDateRange(
                    aggregate.days[0].date,
                    aggregate.days[aggregate.days.length - 1].date
                  )} · ${statsList.length} patient${statsList.length > 1 ? "s" : ""}`
                : "Aucune donnée sur la période"
            }
            detailed
            height={300}
          />
        )}

        <section className="dd-card dd-distribution-card">
          <div className="dd-card-head">
            <div>
              <h2 className="dd-card-title">Répartition</h2>
              <p className="dd-card-sub">Niveau d’observance par patient</p>
            </div>
          </div>
          {statsLoading ? (
            <div className="dd-loading-rows">
              <Skeleton className="dd-skeleton--row" />
              <Skeleton className="dd-skeleton--row" />
              <Skeleton className="dd-skeleton--row" />
            </div>
          ) : (
            <>
              <ul className="dd-distribution">
                {buckets.map((bucket) => {
                  const percent = rated.length
                    ? Math.round((bucket.count / rated.length) * 100)
                    : 0;
                  return (
                    <li key={bucket.id}>
                      <div className="dd-dist-head">
                        <span>
                          <strong>{bucket.label}</strong>
                          <small>{bucket.range}</small>
                        </span>
                        <b>
                          {bucket.count}
                          <small> / {rated.length}</small>
                        </b>
                      </div>
                      <ProgressBar value={percent} tone={bucket.id} />
                    </li>
                  );
                })}
              </ul>
              <div className="dd-dist-note">
                <Users size={16} />
                <p>
                  {rated.length
                    ? `${rated.length} patient${rated.length > 1 ? "s" : ""} disposant de statistiques sur la période.`
                    : "Aucun patient ne dispose encore de statistiques sur cette période."}
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="dd-card dd-analytics-table-card">
        <div className="dd-card-head">
          <div>
            <h2 className="dd-card-title">Comparaison par patient</h2>
            <p className="dd-card-sub">
              Triée par observance croissante · {period === "week" ? "7 derniers jours" : "30 derniers jours"}
            </p>
          </div>
        </div>

        <div className="dd-table-wrap">
          <table className="dd-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Observance</th>
                <th>À l’heure</th>
                <th>En retard</th>
                <th>Manquées</th>
                <th>Manquées aujourd’hui</th>
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {statsLoading
                ? [0, 1, 2, 3].map((row) => (
                    <tr key={row}>
                      <td colSpan={7}>
                        <Skeleton className="dd-skeleton--row" />
                      </td>
                    </tr>
                  ))
                : rows.map(({ patient, stats, rate, missedToday }) => (
                    <tr key={patient.id}>
                      <td>
                        <div className="dd-table-patient">
                          <Avatar name={patient.full_name} size="sm" />
                          <div>
                            <strong>{patient.full_name}</strong>
                            <small>{patient.email || "Sans e-mail"}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {rate === null ? (
                          <span className="dd-muted">—</span>
                        ) : (
                          <div className="dd-table-rate">
                            <strong className={`dd-rate dd-rate--${adherenceTone(rate)}`}>
                              {rate}%
                            </strong>
                            <ProgressBar
                              value={rate}
                              label={`Observance de ${patient.full_name}`}
                            />
                          </div>
                        )}
                      </td>
                      <td>{stats?.totals?.confirmed ?? "—"}</td>
                      <td>{stats?.totals?.late ?? "—"}</td>
                      <td>{stats?.totals?.missed ?? "—"}</td>
                      <td>
                        {missedToday > 0 ? (
                          <span className="dd-miss-flag">
                            <AlertTriangle size={12} /> {missedToday}
                          </span>
                        ) : (
                          <span className="dd-ok-flag">0</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="dd-btn dd-btn--ghost dd-btn--small"
                          onClick={() => onOpenPatient(patient.id)}
                        >
                          Dossier <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
