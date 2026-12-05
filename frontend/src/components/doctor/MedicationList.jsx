import { useState } from "react";
import { Check, Clock3, Pill, Plus, Trash2, X } from "lucide-react";
import { pluralize } from "../../lib/doctor.js";
import { EmptyState } from "./ui.jsx";

export default function MedicationList({
  meds = [],
  canManage,
  busy,
  onStop,
  onAdd,
  compact = false,
}) {
  const [confirmId, setConfirmId] = useState(null);

  if (!meds.length) {
    return (
      <EmptyState
        icon={Pill}
        title="Aucun médicament actif"
        description={
          canManage
            ? "Ajoutez un médicament au traitement de ce patient pour planifier ses prises."
            : "Ce patient n’a aucun médicament actif pour le moment."
        }
        action={
          canManage && onAdd ? (
            <button className="dd-btn dd-btn--primary dd-btn--small" onClick={onAdd}>
              <Plus size={15} /> Ajouter un médicament
            </button>
          ) : null
        }
      />
    );
  }

  const displayed = compact ? meds.slice(0, 3) : meds;

  return (
    <div className="dd-med-list">
      {displayed.map((medication) => {
        const medicine = medication.medicine || {
          name: "Médicament",
          dosage: "",
          form: "",
        };
        const isConfirming = confirmId === medication.id;

        return (
          <article className="dd-med-item" key={medication.id}>
            <span className="dd-med-icon">
              <Pill size={19} />
            </span>
            <div className="dd-med-main">
              <div className="dd-med-title">
                <strong>{medicine.name}</strong>
                {medicine.dosage && <span>{medicine.dosage}</span>}
              </div>
              <p className="dd-med-meta">
                {medicine.form || "Forme non renseignée"} ·{" "}
                {pluralize(medication.times.length, "prise")} / jour
              </p>
              <div className="dd-chips">
                {medication.times.map((time) => (
                  <span className="dd-chip" key={time}>
                    <Clock3 size={12} /> {time}
                  </span>
                ))}
              </div>
            </div>

            {canManage && !compact && (
              <div className="dd-med-actions">
                {isConfirming ? (
                  <>
                    <button
                      type="button"
                      className="dd-btn dd-btn--danger dd-btn--small"
                      onClick={async () => {
                        await onStop(medication.id);
                        setConfirmId(null);
                      }}
                      disabled={busy}
                    >
                      <Check size={14} />
                      {busy ? "Retrait…" : "Confirmer"}
                    </button>
                    <button
                      type="button"
                      className="dd-btn dd-btn--ghost dd-btn--small"
                      onClick={() => setConfirmId(null)}
                      disabled={busy}
                    >
                      <X size={14} /> Annuler
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="dd-btn dd-btn--ghost dd-btn--small dd-btn--danger-text"
                    onClick={() => setConfirmId(medication.id)}
                    disabled={busy}
                  >
                    <Trash2 size={14} /> Retirer
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}
      {compact && meds.length > displayed.length && (
        <p className="dd-more">
          +{meds.length - displayed.length} autre
          {meds.length - displayed.length > 1 ? "s" : ""} médicament
          {meds.length - displayed.length > 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}
