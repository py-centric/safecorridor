import React from 'react';
import {
  AlertTriangle,
  Clock,
  Navigation,
  Route as RouteIcon,
  TrendingUp,
  X,
} from 'lucide-react';
import type { PredictiveRiskAlert } from '../types/safety';

interface PredictiveRiskAlertBannerProps {
  alert: PredictiveRiskAlert;
  onInspectZone: (hazardId: string) => void;
  onSwitchToSafeRoutes: () => void;
  onOpenTrends: () => void;
  onDismiss: (alertId: string) => void;
}

export const PredictiveRiskAlertBanner: React.FC<PredictiveRiskAlertBannerProps> = ({
  alert,
  onInspectZone,
  onSwitchToSafeRoutes,
  onOpenTrends,
  onDismiss,
}) => {
  const isCritical = alert.severity === 'critical';
  const borderClass = isCritical
    ? 'border-red-400/55'
    : 'border-amber-300/55';
  const accentText = isCritical ? 'text-red-300' : 'text-amber-300';
  const iconBg = isCritical
    ? 'bg-red-500/20 text-red-300 border border-red-400/35'
    : 'bg-amber-500/20 text-amber-200 border border-amber-300/35';

  return (
    <aside
      role="status"
      aria-live="polite"
      data-testid="predictive-risk-alert"
      className={`absolute top-2.5 left-2.5 right-32 sm:right-auto sm:max-w-[320px] lg:max-w-md z-20 m3-glass-hud border ${borderClass} p-3 sm:p-3.5 lg:p-4 text-left`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <div
          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 shadow-inner ${iconBg}`}
          aria-hidden="true"
        >
          {alert.trendDirection === 'escalating' ? (
            <TrendingUp className="w-4 h-4" />
          ) : (
            <AlertTriangle className="w-4 h-4" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className={`text-[10px] sm:text-[11px] font-semibold tracking-wide truncate ${accentText}`}>
                Predictive Risk Alert · {alert.headline}
              </div>
              <div className="text-xs font-semibold text-white truncate mt-0.5">
                {alert.corridorName}{' '}
                <span className="font-mono font-normal text-slate-300/80 tabular-nums">
                  ({alert.distanceKm.toFixed(1)} km)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(alert.id)}
              aria-label="Dismiss predictive risk alert"
              className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-200">
            <span>
              Now ({alert.currentHourLabel}):{' '}
              <strong className={accentText}>{alert.currentZoneRisk}%</strong>
            </span>
            {alert.predictedPeakRisk > alert.currentZoneRisk && (
              <span>
                By {alert.nextHourLabel}:{' '}
                <strong className="text-red-300">{alert.predictedPeakRisk}%</strong>
              </span>
            )}
            <span className="text-emerald-300 hidden lg:inline">
              Safer: {alert.saferDepartureWindow}
            </span>
          </div>

          <p className="hidden lg:block text-xs text-slate-200/90 leading-relaxed">
            {alert.recommendation}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onInspectZone(alert.hazardId)}
              className="m3-tonal-btn inline-flex items-center gap-1 px-2.5 py-1 lg:px-3 lg:py-1.5 text-[10px] lg:text-[11px] font-medium text-white whitespace-nowrap cursor-pointer"
            >
              <Navigation className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-amber-300" aria-hidden="true" />
              <span>Inspect</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToSafeRoutes}
              className="m3-expressive-btn inline-flex items-center gap-1 px-2.5 py-1 lg:px-3 lg:py-1.5 text-[10px] lg:text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <RouteIcon className="w-2.5 h-2.5 lg:w-3 lg:h-3" aria-hidden="true" />
              <span>Safer Route</span>
            </button>
            <button
              type="button"
              onClick={onOpenTrends}
              className="m3-tonal-btn inline-flex items-center gap-1 px-2.5 py-1 lg:px-3 lg:py-1.5 text-[10px] lg:text-[11px] font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Clock className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-sky-300" aria-hidden="true" />
              <span>24h Trends</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
