import React, { useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Eye,
  LampFloor,
  Loader2,
  RefreshCw,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import type {
  LightingSegment,
  RoadHazard,
  RoadSurfaceState,
  RouteOption,
  RoutePriority,
  TimeOfDay,
  WeatherConditionKind,
  WeatherConditions,
} from '../types/safety';
import { createDeterministicRouteRiskPredictor } from '../ports/routeRiskPredictionPort';

export type WeatherModeOption = 'live' | 'clear' | 'rain' | 'fog' | 'storm';

interface AiPredictionSummary {
  executiveSummary: string;
  nightVisibilityNote: string;
  generatedAt: string;
}

interface SafeRoutesPanelProps {
  routes: RouteOption[];
  selectedRouteId: string;
  hazards: RoadHazard[];
  lightingSegments: LightingSegment[];
  weather: WeatherConditions | null;
  weatherLoading: boolean;
  weatherMode: WeatherModeOption;
  regionName: string;
  timeOfDay: TimeOfDay;
  priority: RoutePriority;
  isOffline: boolean;
  onChangeWeatherMode: (mode: WeatherModeOption) => void;
  onRefreshWeather: () => void;
  onChangeTimeOfDay: (value: TimeOfDay) => void;
  onChangePriority: (value: RoutePriority) => void;
  onSelectRoute: (routeId: string) => void;
  onApplyAiEvaluation: (updatedRoutes: RouteOption[]) => void;
}

function renderWeatherIcon(condition: WeatherConditionKind) {
  const cls = 'w-5 h-5 shrink-0';
  switch (condition) {
    case 'clear':
      return <Sun className={`${cls} text-amber-300`} aria-hidden="true" />;
    case 'cloudy':
      return <Cloud className={`${cls} text-slate-300`} aria-hidden="true" />;
    case 'rain':
    case 'heavy_rain':
      return <CloudRain className={`${cls} text-sky-400`} aria-hidden="true" />;
    case 'fog':
      return <CloudFog className={`${cls} text-slate-300`} aria-hidden="true" />;
    case 'storm':
      return <CloudLightning className={`${cls} text-amber-400`} aria-hidden="true" />;
  }
}

const ROAD_SURFACE_LABEL: Record<RoadSurfaceState, string> = {
  dry: 'Dry Pavement',
  damp: 'Damp Surface',
  wet: 'Wet Surface',
  hydroplane_risk: 'Hydroplane Risk',
  low_visibility: 'Low Visibility',
};

const ROAD_SURFACE_TEXT_CLASS: Record<RoadSurfaceState, string> = {
  dry: 'text-emerald-400',
  damp: 'text-sky-300',
  wet: 'text-amber-300',
  hydroplane_risk: 'text-red-400',
  low_visibility: 'text-amber-300',
};

export const SafeRoutesPanel: React.FC<SafeRoutesPanelProps> = ({
  routes,
  selectedRouteId,
  hazards,
  lightingSegments,
  weather,
  weatherLoading,
  weatherMode,
  regionName,
  timeOfDay,
  priority,
  isOffline,
  onChangeWeatherMode,
  onRefreshWeather,
  onChangeTimeOfDay,
  onChangePriority,
  onSelectRoute,
  onApplyAiEvaluation,
}) => {
  const [originInput, setOriginInput] = useState('Current GPS Location');
  const [destinationInput, setDestinationInput] = useState(
    'North Metro Safe Destination'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<AiPredictionSummary | null>(null);

  const handleAnalyzeRoutes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!originInput.trim() || !destinationInput.trim()) {
      setError('Enter both an origin and destination to predict safest routes.');
      return;
    }

    if (isOffline) {
      setError(
        'Offline Mode is active. Using cached corridor safety rankings until connectivity returns.'
      );
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const avgLighting =
        lightingSegments.length > 0
          ? Math.round(
              lightingSegments.reduce((s, l) => s + l.coveragePercent, 0) /
                lightingSegments.length
            )
          : 0;

      const predictor = createDeterministicRouteRiskPredictor();
      const prediction = await predictor.predictRouteRisk({
        originLabel: originInput.trim(),
        destinationLabel: destinationInput.trim(),
        timeOfDay,
        priority,
        hazards,
        lightingSummary: {
          averageCorridorIlluminationPercent: avgLighting,
          outageSegments: lightingSegments.filter((l) => l.status === 'outage')
            .length,
        },
        weather: weather
          ? {
              condition: weather.condition,
              label: weather.label,
              temperatureC: weather.temperatureC,
              visibilityKm: weather.visibilityKm,
              precipitationMm: weather.precipitationMm,
              windKph: weather.windKph,
              roadSurface: weather.roadSurface,
            }
          : null,
        candidateRoutes: routes,
      });

      const evalByRouteId: Record<
        string,
        { safetyScore: number; reasoning: string; advisories: string[] }
      > = {};
      for (const item of prediction.routeEvaluations) {
        evalByRouteId[item.routeId] = {
          safetyScore: item.safetyScore,
          reasoning: item.reasoning,
          advisories: item.advisories,
        };
      }

      const recommendedId = String(
        prediction.recommendedRouteId || routes[0]?.id || ''
      );

      const updated = routes
        .map((route) => {
          const ev = evalByRouteId[route.id];
          return {
            ...route,
            originLabel: originInput.trim(),
            destinationLabel: destinationInput.trim(),
            recommended: route.id === recommendedId,
            safetyScore:
              ev && Number.isFinite(ev.safetyScore)
                ? Math.max(5, Math.min(99, Math.round(ev.safetyScore)))
                : route.safetyScore,
            aiReasoning: ev?.reasoning || route.summary,
            aiAdvisories:
              ev && ev.advisories.length > 0
                ? ev.advisories
                : route.aiAdvisories,
          };
        })
        .sort((a, b) => Number(b.recommended) - Number(a.recommended));

      onApplyAiEvaluation(updated);
      if (recommendedId) {
        onSelectRoute(recommendedId);
      }
      setAiSummary({
        executiveSummary: prediction.executiveSummary,
        nightVisibilityNote: prediction.nightVisibilityNote,
        generatedAt: prediction.generatedAt,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to analyze safest routes.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-white">
          Predictive AI Safest Routes
        </h2>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          Evaluates real-time hijacking probability, crime density, street lighting,
          weather visibility, road surface conditions, and police patrols.
        </p>
      </div>

      {/* Real-Time Weather & Road Surface Impact Card */}
      <div
        data-testid="safe-routes-weather-card"
        className="p-3.5 rounded-xl bg-[#0D1526] border border-slate-800 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {weather ? (
              renderWeatherIcon(weather.condition)
            ) : (
              <Cloud className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {weather
                  ? `${weather.label} · ${weather.temperatureC}°C`
                  : weatherLoading
                    ? 'Fetching live weather...'
                    : 'Weather unavailable'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {regionName} ·{' '}
                {weatherMode === 'live'
                  ? weather?.source === 'google_weather'
                    ? 'Google Weather Live'
                    : 'Live Meteo Feed'
                  : 'Weather Impact Preview'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefreshWeather}
            disabled={weatherLoading || isOffline}
            aria-label="Refresh real-time corridor weather"
            className="p-1.5 rounded-md bg-[#0B1120] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {weather && (
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2 rounded-lg bg-[#0B1120] border border-slate-800/80">
              <div className="text-[10px] font-sans text-slate-400">Visibility</div>
              <div className="text-xs font-semibold text-white mt-0.5 flex items-center gap-1">
                <Eye className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
                <span>{weather.visibilityKm.toFixed(1)} km</span>
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[#0B1120] border border-slate-800/80">
              <div className="text-[10px] font-sans text-slate-400">Surface</div>
              <div
                className={`text-xs font-semibold mt-0.5 truncate ${ROAD_SURFACE_TEXT_CLASS[weather.roadSurface]}`}
                title={ROAD_SURFACE_LABEL[weather.roadSurface]}
              >
                {ROAD_SURFACE_LABEL[weather.roadSurface]}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[#0B1120] border border-slate-800/80">
              <div className="text-[10px] font-sans text-slate-400">Wind / Rain</div>
              <div className="text-xs font-semibold text-slate-200 mt-0.5 flex items-center gap-1">
                <Wind className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  {weather.precipitationMm > 0
                    ? `${weather.precipitationMm}mm`
                    : `${weather.windKph}kph`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Live vs Weather Scenario Selector */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-slate-400">Condition Mode</span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'live', label: 'Live' },
                { id: 'rain', label: 'Rain' },
                { id: 'fog', label: 'Fog' },
                { id: 'storm', label: 'Storm' },
              ] as const
            ).map((opt) => {
              const active = weatherMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeWeatherMode(opt.id)}
                  aria-pressed={active}
                  className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                      : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleAnalyzeRoutes}
        className="space-y-3 pb-4 border-b border-slate-800"
      >
        <div>
          <label
            htmlFor="route-origin"
            className="block text-xs font-medium text-slate-300 mb-1"
          >
            Origin
          </label>
          <input
            id="route-origin"
            type="text"
            value={originInput}
            onChange={(e) => setOriginInput(e.target.value)}
            className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="route-destination"
            className="block text-xs font-medium text-slate-300 mb-1"
          >
            Destination
          </label>
          <input
            id="route-destination"
            type="text"
            value={destinationInput}
            onChange={(e) => setDestinationInput(e.target.value)}
            className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="travel-time-window"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Lighting Window
            </label>
            <select
              id="travel-time-window"
              value={timeOfDay}
              onChange={(e) => onChangeTimeOfDay(e.target.value as TimeOfDay)}
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="day">Daylight</option>
              <option value="dusk">Dusk / Twilight</option>
              <option value="night">Night (High Weight)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="safety-priority"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Priority Profile
            </label>
            <select
              id="safety-priority"
              value={priority}
              onChange={(e) =>
                onChangePriority(e.target.value as RoutePriority)
              }
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="safest">Safest Overall</option>
              <option value="well_lit">Maximum Lighting</option>
              <option value="avoid_hijacking">Avoid Hijacking Zones</option>
              <option value="balanced">Balanced ETA & Safety</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Analyzing Corridor Risk...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Predict Safest Route</span>
            </>
          )}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200 leading-relaxed"
        >
          {error}
        </div>
      )}

      {aiSummary && (
        <div
          data-testid="ai-prediction-summary"
          className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 space-y-1.5"
        >
          <div className="text-xs font-semibold text-emerald-300">
            AI Route Assessment
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            {aiSummary.executiveSummary}
          </p>
          <p className="text-xs text-amber-200/90 leading-relaxed">
            {aiSummary.nightVisibilityNote}
          </p>
        </div>
      )}

      {/* Candidate Route Comparison List */}
      <div className="space-y-2.5">
        {routes.map((route) => {
          const isSelected = route.id === selectedRouteId;
          const scoreColor =
            route.safetyScore >= 75
              ? 'text-emerald-400'
              : route.safetyScore >= 55
                ? 'text-amber-300'
                : 'text-red-400';

          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onSelectRoute(route.id)}
              aria-pressed={isSelected}
              className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#162136] border-amber-400/70'
                  : 'bg-[#0D1526] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">
                    {route.recommended ? 'Safest Recommended' : 'Alternative Corridor'}{' '}
                    · <span className="font-mono tabular-nums">{route.durationMins} min</span> ·{' '}
                    <span className="font-mono tabular-nums">{route.distanceKm} km</span>
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5 flex items-center gap-1.5">
                    <RouteIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{route.name}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    data-testid={`route-score-${route.id}`}
                    className={`text-lg font-mono font-semibold tabular-nums leading-none ${scoreColor}`}
                  >
                    {route.safetyScore}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Safety</div>
                  {typeof route.weatherScoreDelta === 'number' &&
                    route.weatherScoreDelta < 0 && (
                      <div
                        data-testid={`route-weather-delta-${route.id}`}
                        className="text-[10px] font-mono text-sky-300 tabular-nums mt-0.5"
                      >
                        {route.weatherScoreDelta} weather
                      </div>
                    )}
                </div>
              </div>

              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                {route.aiReasoning || route.summary}
              </p>

              {route.weatherAdvisory && (
                <p className="text-[11px] text-sky-200/90 mt-1.5 leading-relaxed">
                  {route.weatherAdvisory}
                </p>
              )}

              <div className="mt-3 pt-2.5 border-t border-slate-800/80 grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                <div className="flex items-center gap-1 text-slate-300">
                  <ShieldAlert className="w-3 h-3 text-red-400 shrink-0" aria-hidden="true" />
                  <span>Hijack {route.hijackingRiskPercent}%</span>
                </div>
                <div className="flex items-center gap-1 text-slate-300">
                  <LampFloor className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Lit {route.streetLightingPercent}%</span>
                </div>
                <div className="flex items-center gap-1 text-slate-300">
                  <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{route.policePresenceCount} Patrols</span>
                </div>
              </div>

              {isSelected && route.aiAdvisories.length > 0 && (
                <ul className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1 text-xs text-slate-300">
                  {route.aiAdvisories.map((adv, idx) => (
                    <li key={idx} className="leading-relaxed">
                      · {adv}
                    </li>
                  ))}
                </ul>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
