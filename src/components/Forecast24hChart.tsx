import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  LampFloor,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { Forecast24hSummary, TimeOfDay } from '../types/safety';

interface Forecast24hChartProps {
  forecast: Forecast24hSummary;
  regionName: string;
  avgSapsResponseMins: number;
  sapsClusterLabel: string;
  onPlanForWindow: (timeOfDay: TimeOfDay) => void;
}

export const Forecast24hChart: React.FC<Forecast24hChartProps> = ({
  forecast,
  regionName,
  avgSapsResponseMins,
  sapsClusterLabel,
  onPlanForWindow,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    const peakIdx = forecast.points.findIndex(
      (p) => p.label === forecast.peakRiskLabel
    );
    return peakIdx >= 0 ? peakIdx : 0;
  });

  const selected = forecast.points[selectedIndex] ?? forecast.points[0];

  // SVG chart geometry
  const width = 376;
  const height = 176;
  const padLeft = 28;
  const padRight = 10;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xFor = (i: number) =>
    padLeft + (i / Math.max(1, forecast.points.length - 1)) * plotW;
  const yFor = (val: number) =>
    padTop + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  const crimePath = forecast.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.crimeHijackRisk).toFixed(1)}`)
    .join(' ');

  const crimeAreaPath = `${crimePath} L ${xFor(forecast.points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const hazardPath = forecast.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.roadHazardRisk).toFixed(1)}`)
    .join(' ');

  const colWidth = plotW / forecast.points.length;

  const adviceColor =
    selected.commuteAdvice === 'Safe Window'
      ? 'text-emerald-400'
      : selected.commuteAdvice === 'Use Caution'
        ? 'text-amber-300'
        : 'text-red-400';

  return (
    <div className="space-y-4" data-testid="forecast-24h-panel">
      <div>
        <h2 className="text-base font-semibold text-white">
          24-Hour Crime & Hazard Forecast
        </h2>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          Hourly hijacking, roadside crime, and traffic hazard predictions for{' '}
          {regionName} to time your commute safely.
        </p>
      </div>

      {/* Key Commute Planning Metrics + Regional SAPS Response Time */}
      <div className="grid grid-cols-3 gap-px bg-slate-800 border border-slate-800 rounded-xl overflow-hidden">
        <div className="bg-[#0D1526] p-3">
          <div className="text-[11px] text-slate-400">Safest Window</div>
          <div className="text-xs font-mono font-semibold text-emerald-400 tabular-nums mt-1">
            {forecast.safestWindowLabel}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Risk {forecast.safestAvgRisk}%
          </div>
        </div>
        <div className="bg-[#0D1526] p-3">
          <div className="text-[11px] text-slate-400">Peak Risk Hour</div>
          <div className="text-xs font-mono font-semibold text-red-400 tabular-nums mt-1">
            {forecast.peakRiskLabel}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Risk {forecast.peakRiskScore}%
          </div>
        </div>
        <div className="bg-[#0D1526] p-3">
          <div className="text-[11px] text-slate-400">Avg SAPS ETA</div>
          <div className="text-xs font-mono font-semibold text-sky-300 tabular-nums mt-1">
            {avgSapsResponseMins} min
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={sapsClusterLabel}>
            Area average
          </div>
        </div>
      </div>

      {/* Interactive 24-Hour Trend Chart */}
      <div className="p-3.5 rounded-xl bg-[#0D1526] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-200">Next 24 Hours (%)</span>
          <div className="flex items-center gap-3 text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-red-500 inline-block" aria-hidden="true" />
              <span>Crime & Hijack</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-amber-400 inline-block" aria-hidden="true" />
              <span>Road Hazards</span>
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={`24-hour predicted crime and road hazard trends for ${regionName}`}
        >
          <defs>
            <linearGradient id="crime-risk-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DC2626" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Subtle dark-hours shading (nighttime low lighting windows) */}
          {forecast.points.map((pt, i) =>
            pt.timeOfDay === 'night' ? (
              <rect
                key={`night-${i}`}
                x={Math.max(padLeft, xFor(i) - colWidth / 2)}
                y={padTop}
                width={colWidth}
                height={plotH}
                fill="#1E293B"
                fillOpacity="0.45"
              />
            ) : null
          )}

          {/* Horizontal percentage gridlines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#1E293B"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Crime & Hijacking area + curve */}
          <path d={crimeAreaPath} fill="url(#crime-risk-fill)" />
          <path
            d={crimePath}
            fill="none"
            stroke="#EF4444"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Road Hazard & Traffic curve */}
          <path
            d={hazardPath}
            fill="none"
            stroke="#F59E0B"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />

          {/* Selected hour vertical rule & point markers */}
          <line
            x1={xFor(selectedIndex)}
            y1={padTop}
            x2={xFor(selectedIndex)}
            y2={padTop + plotH}
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <circle
            cx={xFor(selectedIndex)}
            cy={yFor(selected.crimeHijackRisk)}
            r="4"
            fill="#EF4444"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          <circle
            cx={xFor(selectedIndex)}
            cy={yFor(selected.roadHazardRisk)}
            r="3.5"
            fill="#F59E0B"
            stroke="#0B1120"
            strokeWidth="1.5"
          />

          {/* X-axis hour labels every 4 hours */}
          {forecast.points.map((pt, i) =>
            i % 4 === 0 || i === forecast.points.length - 1 ? (
              <text
                key={`lbl-${i}`}
                x={xFor(i)}
                y={height - 6}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {pt.label}
              </text>
            ) : null
          )}
        </svg>

        {/* Interactive Hour Selector Strip */}
        <div>
          <div className="text-[11px] text-slate-400 mb-1.5">
            Select departure hour to inspect risk
          </div>
          <div className="grid grid-cols-6 gap-1">
            {forecast.points
              .filter((_, idx) => idx % 2 === 0)
              .map((pt) => {
                const isSelected = pt.hourOffset === selectedIndex;
                return (
                  <button
                    key={pt.hourOffset}
                    type="button"
                    onClick={() => setSelectedIndex(pt.hourOffset)}
                    aria-pressed={isSelected}
                    aria-label={`Inspect ${pt.label} forecast: ${pt.commuteAdvice}`}
                    className={`py-1.5 rounded text-[11px] font-mono tabular-nums border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {pt.label}
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      {/* Selected Hour Detailed Breakdown */}
      <div
        data-testid="selected-hour-detail"
        className="p-4 rounded-xl bg-[#0D1526] border border-slate-800 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-white font-mono tabular-nums">
            <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <span>{selected.label} Departure</span>
          </div>
          <span className={`text-xs font-semibold ${adviceColor}`}>
            {selected.commuteAdvice}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
          <div className="p-2.5 rounded-lg bg-[#0B1120] border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-sans">
              Crime / Hijack
            </div>
            <div className="text-sm font-semibold text-red-400 mt-0.5 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{selected.crimeHijackRisk}%</span>
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0B1120] border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-sans">
              Road Hazards
            </div>
            <div className="text-sm font-semibold text-amber-300 mt-0.5">
              {selected.roadHazardRisk}%
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0B1120] border border-slate-800/80">
            <div className="text-[11px] text-slate-400 font-sans">
              Visibility
            </div>
            <div className="text-sm font-semibold text-emerald-300 mt-0.5 flex items-center gap-1">
              <LampFloor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{selected.lightingCoverage}%</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-slate-300 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>
              SAPS Avg Response ({sapsClusterLabel}):{' '}
              <strong className="font-mono text-white tabular-nums">
                {avgSapsResponseMins} min
              </strong>
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onPlanForWindow(selected.timeOfDay)}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
        >
          <span>Plan Safest Route for {selected.label}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
