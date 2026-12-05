import { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  HeartPulse,
  Mail,
  Pill,
  UserPlus,
  UsersRound,
} from "lucide-react";
import {
  adherenceOf,
  adherenceTone,
  aggregateStats,
  averageAdherence,
  formatDateRange,
  formatLongDate,
  greeting,
  normalizeDoses,
  pluralize,
  sum,
  toMin,
} from "../../lib/doctor.js";
import AdherenceChart from "./AdherenceChart.jsx";
import RecentActivity from "./RecentActivity.jsx";
import StatsCard from "./StatsCard.jsx";
import { Avatar, ProgressBar } from "./ui.jsx";

export default function DashboardOverview({
  user,
  patients,
  links,
  now,
  onOpenPatient,
  onViewPatients,
  onInvite,
  onOpenInvitations,
}) {
  const patientMeta = useMemo(
    () =>
      patients.map((patient) => {
        const doses = normalizeDoses(patient.rawDoses, now);
        const counts = { confirmed: 0, late: 0, missed: 0, pending: 0, total: doses.length };
        for (const dose of doses) {
          if (counts[dose.status] !== undefined) counts[dose.status] += 1;
        }
        return {
          patient,
          doses,
          counts,
          rate: adherenceOf(patient),
          missed: counts.missed,
        };
      }),
    [patients, now]
  );

  const statsList = patients.map((patient) => patient.stats).filter(Boolean);
  const aggregate = aggregateStats(statsList);
  const average = averageAdherence(patients);
  const evaluatedCount = patients.filter((patient) => {
    const totals = patient.stats?.totals;
    return totals && totals.confirmed + totals.late + totals.missed > 0;
  }).length;
  const attention = patientMeta
    .filter(
      ({ patient, missed, rate }) =>
        !patient.dataError && (missed > 0 || rate < 85)
    )
    .sort((a, b) => b.missed - a.missed || a.rate - b.rate);

  const missedToday = sum(patientMeta.map((item) => item.missed));
  const dosesToday = sum(patientMeta.map((item) => item.counts.total));
  const takenToday = sum(
    patientMeta.map((item) => item.counts.confirmed + item.counts.late)
  );
  const activeTreatments = sum(patients.map((patient) => patient.meds.length));
  const withMeds = patients.filter((patient) => patient.meds.length > 0).length;
  const gestionCount = patients.filter(
    (patient) => patient.access === "gestion"
  ).length;
  const surveillanceCount = patients.length - gestionCount;

  const activity = patientMeta
    .flatMap(({ patient, doses }) =>
      doses
        .filter((dose) => dose.status !== "pending")
        .map((dose) => ({
          key: `${patient.id}-${dose.id}`,
          patientId: patient.id,
          patientName: patient.full_name,
          medicine: dose.med.name,
          time: dose.time,
          at: dose.at,
          status: dose.status,
          sortTime: dose.at ? toMin(dose.at) : toMin(dose.time),
        }))
    )
    .sort((a, b) => b.sortTime - a.sortTime)
    .slice(0, 6);

  const pendingIn = links.filter(
    (link) => link.direction === "in" && link.status === "pending"
  ).length;
  const pendingOut = links.filter(
    (link) => link.direction === "out" && link.status === "pending"
  ).length;
  const acceptedLinks = links.filter((link) => link.status === "accepted").length;
  const displayName = user?.full_name || "Docteur";

  const summary = !patients.length
    ? "Votre espace est prêt. Invitez votre premier patient pour commencer le suivi."
    : attention.length
      ? `${pluralize(attention.length, "patient")} nécessite${attention.length > 1 ? "nt" : ""} votre attention aujourd’hui.`
      : "Tous vos patients sont à jour. Aucune alerte particulière aujourd’hui.";

  return (
    <>
      <section className="dd-welcome">
        <div className="dd-welcome-copy">
          <span className="dd-welcome-eyebrow">
            <CalendarDays size={15} /> {formatLongDate()}
          </span>
          <h2 className="dd-welcome-title">
            {greeting()}, {displayName}
          </h2>
          <p className="dd-welcome-sub">{summary}</p>
          <div className="dd-welcome-actions">
            <button
              type="button"
              className="dd-btn dd-btn--primary"
              onClick={onViewPatients}
            >
              <UsersRound size={17} /> Voir mes patients
            </button>
            <button
              type="button"
              className="dd-btn dd-btn--secondary"
              onClick={onInvite}
            >
              <UserPlus size={17} /> Inviter un patient
            </button>
          </div>
        </div>

        <div className="dd-welcome-art" aria-hidden="true">
          <span className="dd-welcome-ring dd-welcome-ring--one" />
          <span className="dd-welcome-ring dd-welcome-ring--two" />
          <span className="dd-welcome-orb">
            <HeartPulse size={30} />
          </span>
          <div className="dd-welcome-float">
            <span>
              <Activity size={15} /> Aujourd’hui
            </span>
            <strong>
              {takenToday}/{dosesToday}
            </strong>
            <small>prises déclarées</small>
          </div>
        </div>
      </section>

      <div className="dd-stats-grid">
        <StatsCard
          icon={UsersRound}
          label="Patients suivis"
          value={patients.length}
          hint={`${gestionCount} en gestion · ${surveillanceCount} en surveillance`}
          tone="teal"
        />
        <StatsCard
          icon={Activity}
          label="Observance moyenne"
          value={evaluatedCount ? `${average}%` : "—"}
          hint={
            evaluatedCount
              ? `Sur ${pluralize(evaluatedCount, "patient")} · 7 derniers jours`
              : "Données indisponibles"
          }
          tone="green"
        />
        <StatsCard
          icon={AlertTriangle}
          label="Prises manquées"
          value={missedToday}
          hint={`Aujourd’hui · ${pluralize(dosesToday, "prise")} planifiée${dosesToday > 1 ? "s" : ""}`}
          tone={missedToday ? "red" : "slate"}
        />
        <StatsCard
          icon={Pill}
          label="Traitements actifs"
          value={activeTreatments}
          hint={`Chez ${pluralize(withMeds, "patient")}`}
          tone="violet"
        />
      </div>

      {!patients.length ? (
        <div className="dd-empty-overview-grid">
          <section className="dd-card dd-onboarding">
            <span className="dd-onboarding-icon">
              <UserPlus size={24} />
            </span>
            <h2>Commencez votre suivi patient</h2>
            <p>
              DoseCare relie votre espace médecin aux comptes patients via des
              invitations sécurisées. Voici comment démarrer :
            </p>
            <ol className="dd-onboarding-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Invitez un patient</strong>
                  <small>Choisissez un accès surveillance ou gestion.</small>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Le patient accepte</strong>
                  <small>Le lien est activé après sa confirmation.</small>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Suivez l’observance</strong>
                  <small>Médicaments, prises et statistiques apparaissent ici.</small>
                </div>
              </li>
            </ol>
            <button
              type="button"
              className="dd-btn dd-btn--primary"
              onClick={onInvite}
            >
              <Mail size={17} /> Envoyer une invitation
            </button>
          </section>

          <InvitationsCard
            pendingIn={pendingIn}
            pendingOut={pendingOut}
            accepted={acceptedLinks}
            onOpen={onOpenInvitations}
          />
        </div>
      ) : (
        <>
          <div className="dd-overview-grid">
            <AdherenceChart
              days={aggregate.days}
              totals={aggregate.totals}
              title="Observance sur 7 jours"
              subtitle={
                aggregate.days.length
                  ? `${formatDateRange(
                      aggregate.days[0].date,
                      aggregate.days[aggregate.days.length - 1].date
                    )} · tous vos patients`
                  : "Tous vos patients"
              }
            />
            <RecentActivity
              items={activity}
              onOpenPatient={onOpenPatient}
              onViewAll={onViewPatients}
            />
          </div>

          <div className="dd-overview-bottom">
            <section className="dd-card dd-attention-card">
              <div className="dd-card-head">
                <div>
                  <h2 className="dd-card-title">Patients à surveiller</h2>
                  <p className="dd-card-sub">
                    Prises manquées ou observance inférieure à 85 %
                  </p>
                </div>
                <button className="dd-link-btn" onClick={onViewPatients}>
                  Tous les patients <ChevronRight size={15} />
                </button>
              </div>

              {!attention.length ? (
                <div className="dd-positive">
                  <span>
                    <CheckCircle2 size={22} />
                  </span>
                  <div>
                    <strong>Tout est à jour</strong>
                    <p>
                      Aucun patient ne présente d’alerte d’observance
                      aujourd’hui.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="dd-attention-list">
                  {attention.slice(0, 5).map(({ patient, rate, missed }) => (
                    <li key={patient.id}>
                      <button
                        type="button"
                        className="dd-attention-row"
                        onClick={() => onOpenPatient(patient.id)}
                      >
                        <Avatar name={patient.full_name} size="md" />
                        <span className="dd-attention-main">
                          <span className="dd-attention-name">
                            {patient.full_name}
                          </span>
                          <span className="dd-attention-meta">
                            {patient.email || "Sans e-mail"}
                          </span>
                          <ProgressBar
                            value={rate}
                            label={`Observance de ${patient.full_name}`}
                          />
                        </span>
                        <span className="dd-attention-side">
                          <strong className={`dd-rate dd-rate--${adherenceTone(rate)}`}>
                            {rate}%
                          </strong>
                          {missed > 0 ? (
                            <span className="dd-miss-flag">
                              <AlertTriangle size={12} /> {missed} manquée
                              {missed > 1 ? "s" : ""}
                            </span>
                          ) : (
                            <span className="dd-watch-flag">À surveiller</span>
                          )}
                        </span>
                        <ChevronRight size={16} className="dd-patient-chevron" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <InvitationsCard
              pendingIn={pendingIn}
              pendingOut={pendingOut}
              accepted={acceptedLinks}
              onOpen={onOpenInvitations}
            />
          </div>
        </>
      )}
    </>
  );
}

function InvitationsCard({ pendingIn, pendingOut, accepted, onOpen }) {
  return (
    <section className="dd-card dd-side-card">
      <div className="dd-card-head">
        <div>
          <h2 className="dd-card-title">Invitations</h2>
          <p className="dd-card-sub">Accès et demandes en cours</p>
        </div>
        <span className="dd-side-card-icon">
          <Mail size={18} />
        </span>
      </div>
      <div className="dd-side-stats">
        <div>
          <span>À accepter</span>
          <strong className={pendingIn ? "is-warning" : ""}>{pendingIn}</strong>
        </div>
        <div>
          <span>En attente</span>
          <strong>{pendingOut}</strong>
        </div>
        <div>
          <span>Actifs</span>
          <strong className="is-good">{accepted}</strong>
        </div>
      </div>
      <button
        type="button"
        className="dd-btn dd-btn--secondary dd-btn--block"
        onClick={onOpen}
      >
        Gérer les invitations <ArrowRight size={16} />
      </button>
    </section>
  );
}
