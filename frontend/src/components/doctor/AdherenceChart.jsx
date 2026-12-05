import { useState } from "react";
import {
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import {
  formatDateRange,
  formatDayMonth,
  weekdayShort,
} from "../../lib/doctor.js";
import { EmptyState } from "./ui.jsx";

const CHART_WIDTH = 760;
const BASE_HEIGHT = 250;

export default function AdherenceChart({
  days = [],
  totals,
  title = "Observance sur 7 jours",
  subtitle,
  detailed = false,
  height = BASE_HEIGHT,
  className = "",
}) {
  const [hover, setHover] = useState(null);
  const chartDays = days || [];

  if (!chartDays.length) {
    return (
      <section className={`dd-card dd-chart-card ${className}`.trim()}>
        <div className="dd-card-head">
          <div>
            <h2 className="dd-card-title">{title}</h2>
            {subtitle && <p className="dd-card-sub">{subtitle}</p>}
          </div>
        </div>
        <EmptyState
          icon={BarChart3}
          title="Aucune statistique disponible"
          description="Les données apparaîtront dès que des prises auront été planifiées et déclarées."
        />
      </section>
    );
  }

  const width = CHART_WIDTH;
  const padding = {
    top: detailed ? 26 : 18,
    right: 10,
    bottom: detailed ? 42 : 34,
    left: detailed ? 38 : 10,
  };
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;
  const max = Math.max(
    1,
    ...chartDays.map(
      (day) => (day.confirmed || 0) + (day.late || 0) + (day.missed || 0)
    )
  );
  const slot = plotW / chartDays.length;
  const barW = Math.min(44, Math.max(12, slot * 0.52));
  const baseline = padding.top + plotH;
  const labelEvery =
    chartDays.length > 18 ? 5 : chartDays.length > 9 ? 3 : 1;
  const safeTotals = totals || chartDays.reduce(
    (acc, day) => {
      acc.confirmed += day.confirmed || 0;
      acc.late += day.late || 0;
      acc.missed += day.missed || 0;
      return acc;
    },
    { confirmed: 0, late: 0, missed: 0 }
  );

  const range = formatDateRange(chartDays[0]?.date, chartDays[chartDays.length - 1]?.date);
  const ariaLabel = `${title}. ${range}. ${safeTotals.confirmed} prises à l’heure, ${safeTotals.late} en retard, ${safeTotals.missed} manquées.`;

  return (
    <section className={`dd-card dd-chart-card ${className}`.trim()}>
      <div className="dd-card-head dd-chart-head">
        <div>
          <h2 className="dd-card-title">{title}</h2>
          <p className="dd-card-sub">{subtitle || range}</p>
        </div>
        <ul className="dd-legend" aria-label="Légende">
          <li>
            <i className="dd-legend-dot dd-legend-dot--confirmed" />
            À l’heure <b>{safeTotals.confirmed ?? 0}</b>
          </li>
          <li>
            <i className="dd-legend-dot dd-legend-dot--late" />
            En retard <b>{safeTotals.late ?? 0}</b>
          </li>
          <li>
            <i className="dd-legend-dot dd-legend-dot--missed" />
            Manquées <b>{safeTotals.missed ?? 0}</b>
          </li>
        </ul>
      </div>

      <div
        className="dd-chart-wrap"
        onMouseLeave={() => setHover(null)}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <svg
          className="dd-chart-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padding.top + plotH * ratio;
            return (
              <g key={ratio}>
                <line
                  className="dd-chart-grid-line"
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                />
                {detailed && ratio < 1 && (
                  <text
                    className="dd-chart-axis-label"
                    x={padding.left - 8}
                    y={y + 4}
                    textAnchor="end"
                  >
                    {Math.round(max * (1 - ratio))}
                  </text>
                )}
              </g>
            );
          })}

          {chartDays.map((day, index) => {
            const confirmed = day.confirmed || 0;
            const late = day.late || 0;
            const missed = day.missed || 0;
            const total = confirmed + late + missed;
            const x = padding.left + slot * index + (slot - barW) / 2;

            let cursor = baseline;
            const segments = [
              { key: "confirmed", value: confirmed },
              { key: "late", value: late },
              { key: "missed", value: missed },
            ].filter((segment) => segment.value > 0);

            return (
              <g
                key={day.date}
                onMouseEnter={() => setHover(index)}
                onFocus={() => setHover(index)}
                tabIndex={0}
                aria-label={`${formatDayMonth(day.date)} : ${confirmed} à l’heure, ${late} en retard, ${missed} manquées`}
              >
                <rect
                  className="dd-chart-hit"
                  x={padding.left + slot * index}
                  y={padding.top}
                  width={slot}
                  height={plotH}
                />
                {total === 0 ? (
                  <rect
                    className="dd-chart-empty-bar"
                    x={x}
                    y={baseline - 3}
                    width={barW}
                    height={3}
                    rx={1.5}
                  />
                ) : (
                  segments.map((segment, segmentIndex) => {
                    const segmentH = (segment.value / max) * plotH;
                    cursor -= segmentH;
                    return (
                      <rect
                        key={segment.key}
                        className={`dd-chart-bar dd-chart-bar--${segment.key}`}
                        x={x}
                        y={cursor + (segmentIndex > 0 ? 1.5 : 0)}
                        width={barW}
                        height={Math.max(1.5, segmentH - (segmentIndex > 0 ? 1.5 : 0))}
                        rx={Math.min(5, segmentH / 2)}
                      />
                    );
                  })
                )}
                {detailed && total > 0 && chartDays.length <= 12 && (
                  <text
                    className="dd-chart-value-label"
                    x={x + barW / 2}
                    y={Math.max(
                      padding.top + 8,
                      baseline - (total / max) * plotH - 7
                    )}
                    textAnchor="middle"
                  >
                    {total}
                  </text>
                )}
                {(index % labelEvery === 0 || index === chartDays.length - 1) && (
                  <text
                    className="dd-chart-label"
                    x={x + barW / 2}
                    y={height - 10}
                    textAnchor="middle"
                  >
                    {chartDays.length > 9
                      ? formatDayMonth(day.date)
                      : weekdayShort(day.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hover !== null && chartDays[hover] && (
          <div
            className="dd-chart-tooltip"
            style={{
              left: `${Math.min(
                88,
                Math.max(12, ((hover + 0.5) / chartDays.length) * 100)
              )}%`,
            }}
            role="status"
          >
            <strong>{formatDayMonth(chartDays[hover].date)}</strong>
            <span>
              <i className="dd-legend-dot dd-legend-dot--confirmed" />
              À l’heure <b>{chartDays[hover].confirmed || 0}</b>
            </span>
            <span>
              <i className="dd-legend-dot dd-legend-dot--late" />
              En retard <b>{chartDays[hover].late || 0}</b>
            </span>
            <span>
              <i className="dd-legend-dot dd-legend-dot--missed" />
              Manquées <b>{chartDays[hover].missed || 0}</b>
            </span>
          </div>
        )}
      </div>

      <div className="dd-chart-foot">
        <span>
          <CheckCircle2 size={14} /> {safeTotals.confirmed ?? 0} prises à l’heure
        </span>
        <span>
          <Clock3 size={14} /> {safeTotals.late ?? 0} en retard
        </span>
        <span>
          <AlertTriangle size={14} /> {safeTotals.missed ?? 0} manquées
        </span>
      </div>
    </section>
  );
}
