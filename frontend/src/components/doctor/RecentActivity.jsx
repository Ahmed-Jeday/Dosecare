import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock3,
} from "lucide-react";
import { EmptyState } from "./ui.jsx";

const STATUS_META = {
  confirmed: {
    icon: CheckCircle2,
    label: "a déclaré la prise",
    tone: "success",
  },
  late: {
    icon: Clock3,
    label: "a déclaré la prise en retard",
    tone: "warning",
  },
  missed: {
    icon: AlertTriangle,
    label: "prise manquée",
    tone: "danger",
  },
};

export default function RecentActivity({
  items = [],
  onOpenPatient,
  onViewAll,
}) {
  return (
    <section className="dd-card dd-activity-card">
      <div className="dd-card-head">
        <div>
          <h2 className="dd-card-title">Activité récente</h2>
          <p className="dd-card-sub">Déclarations et alertes du jour</p>
        </div>
        {onViewAll && (
          <button className="dd-link-btn" onClick={onViewAll}>
            Tout voir <ChevronRight size={15} />
          </button>
        )}
      </div>

      {!items.length ? (
        <EmptyState
          icon={Activity}
          title="Aucune activité aujourd’hui"
          description="Les prises déclarées et les alertes apparaîtront ici au fil de la journée."
        />
      ) : (
        <ul className="dd-activity-list">
          {items.map((item) => {
            const meta = STATUS_META[item.status] || STATUS_META.confirmed;
            const StatusIcon = meta.icon;
            const content = (
              <>
                <span
                  className={`dd-activity-icon dd-activity-icon--${meta.tone}`}
                >
                  <StatusIcon size={15} />
                </span>
                <span className="dd-activity-body">
                  <span className="dd-activity-title">
                    <strong>{item.patientName}</strong> · {item.medicine}
                  </span>
                  <span className="dd-activity-meta">
                    <b>{item.patientName}</b> {meta.label}
                    {item.at ? ` à ${item.at}` : ""} · prévu {item.time}
                  </span>
                </span>
                <span className="dd-activity-time">{item.time}</span>
              </>
            );

            return (
              <li key={item.key}>
                {onOpenPatient ? (
                  <button
                    type="button"
                    className="dd-activity-item"
                    onClick={() => onOpenPatient(item.patientId)}
                  >
                    {content}
                  </button>
                ) : (
                  <div className="dd-activity-item">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
