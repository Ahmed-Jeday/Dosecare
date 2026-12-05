export default function StatsCard({
  icon: Icon,
  label,
  value,
  suffix,
  hint,
  tone = "teal",
  loading = false,
}) {
  return (
    <article className={`dd-stat-card dd-stat-card--${tone}`}>
      <span className="dd-stat-icon">
        <Icon size={21} strokeWidth={2.1} />
      </span>
      <div className="dd-stat-body">
        <span className="dd-stat-label">{label}</span>
        {loading ? (
          <span className="dd-skeleton dd-skeleton--value" aria-hidden="true" />
        ) : (
          <strong className="dd-stat-value">
            {value}
            {suffix && <small>{suffix}</small>}
          </strong>
        )}
        {hint && <span className="dd-stat-hint">{hint}</span>}
      </div>
    </article>
  );
}
