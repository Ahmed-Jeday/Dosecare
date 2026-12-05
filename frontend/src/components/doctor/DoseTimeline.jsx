import { ChevronRight, ListChecks } from "lucide-react";
import { fmtMinutes } from "../../lib/doctor.js";
import { DoseBadge, EmptyState } from "./ui.jsx";

export default function DoseTimeline({
  doses = [],
  now,
  compact = false,
  onSeeAll,
}) {
  if (!doses.length) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Aucune dose planifiée aujourd’hui"
        description="Les prises du jour apparaîtront ici dès qu’un traitement actif sera en place."
      />
    );
  }

  const displayed = compact ? doses.slice(0, 4) : doses;

  return (
    <div className="dd-timeline-wrap">
      <p className="dd-timeline-note">
        État à {fmtMinutes(now)} · seul le patient peut déclarer une prise.
      </p>
      <ul className="dd-timeline">
        {displayed.map((dose) => (
          <li
            key={dose.key}
            className={`dd-timeline-item dd-timeline-item--${dose.status}`}
          >
            <span className="dd-timeline-time">{dose.time}</span>
            <span className="dd-timeline-marker" aria-hidden="true" />
            <div className="dd-timeline-content">
              <div className="dd-timeline-text">
                <strong>{dose.med.name}</strong>
                {dose.med.dosage && <span>{dose.med.dosage}</span>}
              </div>
              <DoseBadge status={dose.status} at={dose.at} />
            </div>
          </li>
        ))}
      </ul>
      {compact && doses.length > displayed.length && onSeeAll && (
        <button type="button" className="dd-link-btn dd-timeline-more" onClick={onSeeAll}>
          Voir les {doses.length} doses du jour <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}
