import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Info,
  PackageSearch,
  Pill,
  QrCode,
  Search,
  X,
} from "lucide-react";
import { errorMessage } from "../../lib/doctor.js";
import { medicineIdFromQrValue } from "../../lib/medicineQr.js";
import QrImageImporter from "../QrImageImporter.jsx";

export default function AddMedicationModal({
  patient,
  catalog = [],
  onClose,
  onSave,
}) {
  const [mode, setMode] = useState("catalog");
  const [picked, setPicked] = useState(null);
  const [times, setTimes] = useState([]);
  const [code, setCode] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const activeIds = patient.meds.map((medication) => medication.medicine_id);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, saving]);

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return catalog.filter(
      (medicine) =>
        !q ||
        medicine.name.toLowerCase().includes(q) ||
        (medicine.dosage || "").toLowerCase().includes(q)
    );
  }, [catalog, catalogQuery]);

  const findMedicine = (raw) => {
    const id = medicineIdFromQrValue(raw);
    return catalog.find((medicine) => String(medicine.id).toUpperCase() === id);
  };

  const choose = (medicine) => {
    if (activeIds.includes(medicine.id)) {
      setError(`${medicine.name} est déjà dans la liste de ${patient.full_name}.`);
      return;
    }
    setError("");
    setPicked(medicine);
    setTimes(medicine.default_times ?? medicine.times ?? []);
  };

  const readCode = (raw) => {
    setCode(raw);
    const medicine = findMedicine(raw);
    if (!medicine) {
      setError("QR code non reconnu. Vérifiez l’identifiant (ex. MED-004).");
      return;
    }
    choose(medicine);
  };

  const submitCode = (event) => {
    event.preventDefault();
    readCode(code);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(picked.id, [...times].sort());
    } catch (err) {
      setError(errorMessage(err, "Impossible d’ajouter ce médicament."));
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <div className="dd-overlay" onClick={close}>
      <div
        className="dd-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Ajouter un médicament"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dd-modal-head">
          <div>
            <h2>{picked ? "Régler les horaires" : "Ajouter un médicament"}</h2>
            <p>Pour {patient.full_name}</p>
          </div>
          <button
            type="button"
            className="dd-icon-btn"
            onClick={close}
            disabled={saving}
            aria-label="Fermer"
          >
            <X size={19} />
          </button>
        </div>

        {!picked && (
          <>
            <div className="dd-segmented dd-segmented--modal">
              <button
                type="button"
                className={mode === "scan" ? "is-active" : ""}
                onClick={() => {
                  setMode("scan");
                  setError("");
                }}
              >
                <QrCode size={15} /> Scanner
              </button>
              <button
                type="button"
                className={mode === "catalog" ? "is-active" : ""}
                onClick={() => {
                  setMode("catalog");
                  setError("");
                }}
              >
                <PackageSearch size={15} /> Catalogue
              </button>
            </div>

            {mode === "scan" ? (
              <>
                <QrImageImporter onCodeRead={readCode} />
                <form onSubmit={submitCode} className="dd-scan-form">
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="MED-004"
                    aria-label="Saisir l’identifiant du médicament"
                  />
                  <button className="dd-btn dd-btn--secondary" type="submit">
                    Rechercher l’identifiant
                  </button>
                </form>
              </>
            ) : (
              <>
                <label className="dd-search">
                  <Search size={16} />
                  <input
                    value={catalogQuery}
                    onChange={(event) => setCatalogQuery(event.target.value)}
                    placeholder="Rechercher dans le catalogue"
                    aria-label="Rechercher dans le catalogue"
                  />
                </label>
                <ul className="dd-catalog">
                  {filteredCatalog.map((medicine) => {
                    const alreadyActive = activeIds.includes(medicine.id);
                    return (
                      <li key={medicine.id}>
                        <button
                          type="button"
                          onClick={() => choose(medicine)}
                          disabled={alreadyActive}
                          title={
                            alreadyActive
                              ? "Déjà présent dans le traitement"
                              : undefined
                          }
                        >
                          <span className="dd-med-icon dd-med-icon--sm">
                            <Pill size={16} />
                          </span>
                          <span className="dd-catalog-main">
                            <strong>
                              {medicine.name} {medicine.dosage}
                            </strong>
                            <small>
                              {medicine.form} ·{" "}
                              {(medicine.default_times ?? medicine.times ?? []).length}{" "}
                              prise
                              {(medicine.default_times ?? medicine.times ?? []).length > 1
                                ? "s"
                                : ""}{" "}
                              / jour
                            </small>
                          </span>
                          {alreadyActive ? (
                            <span className="dd-badge dd-badge--neutral">
                              <Check size={13} /> Déjà actif
                            </span>
                          ) : (
                            <span className="dd-badge dd-badge--info">Ajouter</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                  {!filteredCatalog.length && (
                    <li className="dd-catalog-empty">Catalogue indisponible.</li>
                  )}
                </ul>
              </>
            )}
            {error && (
              <p className="dd-form-error" role="alert">
                {error}
              </p>
            )}
          </>
        )}

        {picked && (
          <>
            <div className="dd-med-top">
              <span className="dd-med-icon">
                <Pill size={19} />
              </span>
              <div>
                <h3>
                  {picked.name} {picked.dosage}
                </h3>
                <p>
                  {picked.form} · {times.length} prise
                  {times.length > 1 ? "s" : ""} par jour
                </p>
              </div>
            </div>

            <div className="dd-times">
              {times.map((time, index) => (
                <label key={index}>
                  <span>Prise {index + 1}</span>
                  <input
                    type="time"
                    value={time}
                    onChange={(event) =>
                      setTimes((current) =>
                        current.map((value, position) =>
                          position === index ? event.target.value : value
                        )
                      )
                    }
                    disabled={saving}
                  />
                </label>
              ))}
            </div>

            {error && (
              <p className="dd-form-error" role="alert">
                {error}
              </p>
            )}

            <div className="dd-modal-actions">
              <button
                type="button"
                className="dd-btn dd-btn--secondary"
                onClick={() => {
                  setPicked(null);
                  setError("");
                }}
                disabled={saving}
              >
                Retour
              </button>
              <button
                type="button"
                className="dd-btn dd-btn--primary"
                disabled={saving || times.some((time) => !time)}
                onClick={save}
              >
                {saving ? "Ajout…" : "Ajouter à la liste"}
              </button>
            </div>
          </>
        )}

        <p className="dd-modal-foot">
          <Info size={14} /> L’application accompagne le patient, elle ne décide
          jamais de son traitement.
        </p>
      </div>
    </div>
  );
}
