import {
  AlertTriangle,
  UserPlus,
  Users,
} from "lucide-react";
import {
  adherenceOf,
  patientMissed,
} from "../../lib/doctor.js";
import PatientList from "./PatientList.jsx";
import PatientProfile from "./PatientProfile.jsx";
import { EmptyState } from "./ui.jsx";

export default function PatientsView({
  patients,
  selected,
  tab,
  now,
  busy,
  onSelect,
  onTabChange,
  onAdd,
  onStop,
  onRetry,
  onInvite,
}) {
  const attentionCount = patients.filter(
    (patient) =>
      !patient.dataError &&
      (patientMissed(patient, now) > 0 || adherenceOf(patient) < 85)
  ).length;

  return (
    <>
      <div className="dd-view-toolbar">
        <div className="dd-toolbar-summary">
          <span className="dd-toolbar-icon">
            <Users size={20} />
          </span>
          <div>
            <strong>
              {patients.length} patient{patients.length > 1 ? "s" : ""} suivi
              {patients.length > 1 ? "s" : ""}
            </strong>
            <p>
              {attentionCount > 0 ? (
                <>
                  <AlertTriangle size={14} /> {attentionCount} dossier
                  {attentionCount > 1 ? "s" : ""} nécessite
                  {attentionCount > 1 ? "nt" : ""} votre attention.
                </>
              ) : (
                "Tous les suivis sont à jour."
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="dd-btn dd-btn--primary"
          onClick={onInvite}
        >
          <UserPlus size={17} /> Inviter un patient
        </button>
      </div>

      <div className="dd-patients-layout">
        <PatientList
          patients={patients}
          selectedId={selected?.id}
          now={now}
          onSelect={onSelect}
          onInvite={onInvite}
        />

        {selected ? (
          <PatientProfile
            key={selected.id}
            patient={selected}
            tab={tab}
            onTabChange={onTabChange}
            now={now}
            busy={busy}
            onAdd={onAdd}
            onStop={onStop}
            onRetry={onRetry}
          />
        ) : (
          <section className="dd-card dd-profile-empty">
            <EmptyState
              icon={Users}
              title="Sélectionnez un patient"
              description="Choisissez un dossier dans la liste pour consulter ses médicaments, ses prises et ses statistiques."
            />
          </section>
        )}
      </div>
    </>
  );
}
