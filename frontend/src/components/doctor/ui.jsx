import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Info,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { adherenceTone, initials } from "../../lib/doctor.js";

/* ------------------------------------------------------------------
   Petits composants visuels partagés du portail médecin.
------------------------------------------------------------------- */

export function Avatar({ name, size = "md", className = "", title }) {
  return (
    <span
      className={`dd-avatar dd-avatar--${size} ${className}`.trim()}
      title={title || name}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function Badge({ tone = "neutral", children, className = "" }) {
  return (
    <span className={`dd-badge dd-badge--${tone} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function AccessBadge({ manage }) {
  return (
    <Badge tone={manage ? "success" : "warning"}>
      {manage ? <ShieldCheck size={13} /> : <LockKeyhole size={13} />}
      {manage ? "Gestion" : "Lecture seule"}
    </Badge>
  );
}

export function DoseBadge({ status, at, compact = false }) {
  const map = {
    pending: {
      tone: "info",
      icon: <Clock3 size={13} />,
      label: "En attente",
    },
    confirmed: {
      tone: "success",
      icon: <CheckCircle2 size={13} />,
      label: compact ? "Déclarée" : `Déclarée${at ? ` à ${at}` : ""}`,
    },
    late: {
      tone: "warning",
      icon: <Clock3 size={13} />,
      label: compact ? "En retard" : `En retard${at ? ` (${at})` : ""}`,
    },
    missed: {
      tone: "danger",
      icon: <AlertTriangle size={13} />,
      label: "Manquée",
    },
  };
  const meta = map[status] || map.pending;
  return (
    <Badge tone={meta.tone}>
      {meta.icon}
      {meta.label}
    </Badge>
  );
}

export function ProgressBar({ value, tone, label }) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <span
      className="dd-progress"
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || "Observance"}
    >
      <span
        className={`dd-progress-bar dd-progress-bar--${tone || adherenceTone(safe)}`}
        style={{ width: `${safe}%` }}
      />
    </span>
  );
}

export function CircleGauge({
  value,
  size = 136,
  stroke = 11,
  label = "Observance",
}) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div
      className="dd-gauge"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label} : ${safe}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          className="dd-gauge-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className={`dd-gauge-value dd-gauge-value--${adherenceTone(safe)}`}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="dd-gauge-center">
        <strong>{safe}%</strong>
        <small>{label}</small>
      </span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, description, action }) {
  return (
    <div className="dd-empty">
      <span className="dd-empty-icon">
        <Icon size={22} />
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action && <div className="dd-empty-action">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <span className={`dd-skeleton ${className}`.trim()} aria-hidden="true" />;
}

export function DashboardSkeleton() {
  return (
    <div className="dd-skeleton-page" aria-label="Chargement du tableau de bord">
      <div className="dd-skeleton-welcome">
        <Skeleton className="dd-skeleton--title" />
        <Skeleton className="dd-skeleton--line" />
        <Skeleton className="dd-skeleton--line short" />
      </div>
      <div className="dd-stats-grid">
        {[0, 1, 2, 3].map((item) => (
          <div className="dd-card dd-skeleton-card" key={item}>
            <Skeleton className="dd-skeleton--icon" />
            <Skeleton className="dd-skeleton--line" />
            <Skeleton className="dd-skeleton--value" />
          </div>
        ))}
      </div>
      <div className="dd-overview-grid">
        <div className="dd-card dd-skeleton-chart">
          <Skeleton className="dd-skeleton--line" />
          <Skeleton className="dd-skeleton--chart" />
        </div>
        <div className="dd-card dd-skeleton-chart">
          <Skeleton className="dd-skeleton--line" />
          {[0, 1, 2, 3].map((item) => (
            <Skeleton className="dd-skeleton--row" key={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
