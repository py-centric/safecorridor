import React from 'react';
import {
  LampFloor,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Vibrate,
} from 'lucide-react';
import type {
  HazardCategory,
  LatLngPoint,
  LightingSegment,
  RegionPreset,
  RoadHazard,
  SafetySummaryMetrics,
} from '../types/safety';
import {
  CATEGORY_ORDER,
  HAZARD_CATEGORIES,
  SEVERITY_LABEL,
  SEVERITY_TEXT_CLASS,
} from './HazardBadgeMeta';
import { calculateDistanceKm } from '../utils/safetyEngine';

interface LiveHazardsPanelProps {
  hazards: RoadHazard[];
  lightingSegments: LightingSegment[];
  metrics: SafetySummaryMetrics;
  userLocation: LatLngPoint;
  regions: RegionPreset[];
  activeRegion: RegionPreset;
  hapticsEnabled: boolean;
  activeCategories: Record<HazardCategory, boolean>;
  searchQuery: string;
  selectedHazardId: string | null;
  showLightingOverlay: boolean;
  onSelectRegion: (regionId: string) => void;
  onToggleHaptics: () => void;
  onToggleCategory: (category: HazardCategory) => void;
  onToggleAllCategories: (enableAll: boolean) => void;
  onSearchChange: (value: string) => void;
  onSelectHazard: (hazard: RoadHazard) => void;
  onToggleLightingOverlay: () => void;
}

export const LiveHazardsPanel: React.FC<LiveHazardsPanelProps> = ({
  hazards,
  lightingSegments,
  metrics,
  userLocation,
  regions,
  activeRegion,
  hapticsEnabled,
  activeCategories,
  searchQuery,
  selectedHazardId,
  showLightingOverlay,
  onSelectRegion,
  onToggleHaptics,
  onToggleCategory,
  onToggleAllCategories,
  onSearchChange,
  onSelectHazard,
  onToggleLightingOverlay,
}) => {
  const allEnabled = CATEGORY_ORDER.every((c) => activeCategories[c]);

  return (
    <div className="space-y-4">
      {/* South Africa Region Focus Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-100 inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>South Africa Focus</span>
          </span>
          <button
            type="button"
            onClick={onToggleHaptics}
            aria-pressed={hapticsEnabled}
            aria-label="Toggle haptic feedback for Panic button and hazard alerts"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              hapticsEnabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                : 'm3-tonal-btn text-slate-300 hover:text-white'
            }`}
          >
            <Vibrate className="w-3 h-3" aria-hidden="true" />
            <span>{hapticsEnabled ? 'Haptics On' : 'Haptics Off'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {regions.map((region) => {
            const isSelected = region.id === activeRegion.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => onSelectRegion(region.id)}
                aria-pressed={isSelected}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'm3-tonal-btn-active font-semibold'
                    : 'm3-tonal-btn text-slate-300 hover:text-white'
                }`}
              >
                {region.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Safety Summary Grid + Average SAPS Response Time (Liquid Glass Contoured Card) */}
      <div className="m3-glass-card overflow-hidden divide-y divide-white/10">
        <div className="grid grid-cols-2 divide-x divide-white/10">
          <div className="p-3.5">
            <div className="text-[11px] text-slate-300/80">Peak Hijacking Risk</div>
            <div className="text-lg font-mono font-semibold text-red-400 tabular-nums mt-0.5">
              {metrics.peakHijackingProbability}%
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-slate-300/80">Street Lighting</div>
            <div className="text-lg font-mono font-semibold text-amber-300 tabular-nums mt-0.5">
              {metrics.avgLightingPercent}%
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-white/10">
          <div className="p-3.5">
            <div className="text-[11px] text-slate-300/80">24h Crime Reports</div>
            <div className="text-lg font-mono font-semibold text-orange-300 tabular-nums mt-0.5">
              {metrics.crimeIncidents24h}
            </div>
          </div>
          <div className="p-3.5">
            <div className="text-[11px] text-slate-300/80">Active Police Units</div>
            <div className="text-lg font-mono font-semibold text-emerald-400 tabular-nums mt-0.5">
              {metrics.nearbyPoliceUnits}
            </div>
          </div>
        </div>
        <div
          data-testid="saps-response-card"
          className="px-3.5 py-3 flex items-center justify-between gap-2 bg-white/[0.02]"
        >
          <div className="min-w-0">
            <div className="text-[11px] text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span>Average SAPS Response Time</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {activeRegion.name} · {activeRegion.sapsClusterLabel}
            </div>
          </div>
          <div className="text-base font-mono font-semibold text-sky-300 tabular-nums shrink-0">
            {metrics.avgSapsResponseMins} min
          </div>
        </div>
      </div>

      {/* Street Lighting Availability Monitor */}
      <div className="p-4 m3-glass-card space-y-2.5 mb-20 sm:mb-0">
        <div className="flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <LampFloor className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>Corridor Street Lighting</span>
          </div>
          <button
            type="button"
            onClick={onToggleLightingOverlay}
            aria-pressed={showLightingOverlay}
            className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer shrink-0 ${
              showLightingOverlay
                ? 'm3-tonal-btn-active'
                : 'm3-tonal-btn text-slate-300 hover:text-white'
            }`}
          >
            {showLightingOverlay ? 'Overlay On' : 'Overlay Off'}
          </button>
        </div>

        <div className="space-y-2">
          {lightingSegments.map((seg) => {
            const barColor =
              seg.status === 'well_lit'
                ? 'bg-emerald-400'
                : seg.status === 'partial'
                  ? 'bg-amber-400'
                  : 'bg-red-500';
            return (
              <div key={seg.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-slate-200 truncate">{seg.name}</span>
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                    {seg.coveragePercent}% · {seg.averageLux} lux
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-950/60 overflow-hidden border border-white/5">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${seg.coveragePercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Layer Filter Controls */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-100">
            Hazard Layers
          </span>
          <button
            type="button"
            onClick={() => onToggleAllCategories(!allEnabled)}
            className="text-xs text-amber-300 hover:text-amber-200 cursor-pointer"
          >
            {allEnabled ? 'Clear All' : 'Show All'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_ORDER.map((category) => {
            const meta = HAZARD_CATEGORIES[category];
            const active = activeCategories[category];
            return (
              <button
                key={category}
                type="button"
                onClick={() => onToggleCategory(category)}
                aria-pressed={active}
                className={`px-2.5 py-1.5 rounded-2xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? `${meta.bgClass} ${meta.borderClass} ${meta.textClass} shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)]`
                    : 'm3-tonal-btn text-slate-400 hover:text-slate-200'
                }`}
              >
                {meta.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Live Search Filter */}
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Filter road safety alerts"
            placeholder="Filter corridors or hazards..."
            className="w-full m3-glass-input pl-9 pr-3.5 py-2.5 text-xs text-white placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Live Proximity Hazard Feed */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-300/80">
          <span>Active Corridor Alerts</span>
          <span className="font-mono tabular-nums">{hazards.length} visible</span>
        </div>

        {hazards.length === 0 ? (
          <div className="p-5 m3-glass-card text-center space-y-2">
            <ShieldAlert className="w-5 h-5 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-xs text-slate-300">
              No hazards match the selected layers or search filter.
            </p>
            <button
              type="button"
              onClick={() => {
                onToggleAllCategories(true);
                onSearchChange('');
              }}
              className="text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="space-y-2.5" data-testid="hazard-feed-list">
            {hazards.map((hazard) => {
              const meta = HAZARD_CATEGORIES[hazard.category];
              const isSelected = hazard.id === selectedHazardId;
              const distKm = calculateDistanceKm(userLocation, hazard.position);

              return (
                <button
                  key={hazard.id}
                  type="button"
                  onClick={() => onSelectHazard(hazard)}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-4 cursor-pointer ${
                    isSelected
                      ? 'm3-glass-card-active'
                      : 'm3-glass-card m3-glass-card-interactive'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-medium ${meta.textClass}`}>
                      {meta.label} ·{' '}
                      <span className={SEVERITY_TEXT_CLASS[hazard.severity]}>
                        {SEVERITY_LABEL[hazard.severity]}
                      </span>
                    </span>
                    <span className="font-mono text-slate-300/80 tabular-nums shrink-0">
                      {distKm.toFixed(1)} km · {hazard.reportedAt}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-white mt-1 leading-snug">
                    {hazard.title}
                  </div>
                  <div className="text-xs text-slate-300/80 mt-0.5">
                    {hazard.corridorName}
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-slate-200 tabular-nums">
                    {typeof hazard.hijackingProbability === 'number' && (
                      <span className="text-red-300">
                        Hijack Prob: {hazard.hijackingProbability}%
                      </span>
                    )}
                    {typeof hazard.lightingPercent === 'number' && (
                      <span className="text-amber-200">
                        Lit: {hazard.lightingPercent}%
                      </span>
                    )}
                    {typeof hazard.crimeIncidents24h === 'number' && (
                      <span className="text-orange-200">
                        24h Crime: {hazard.crimeIncidents24h}
                      </span>
                    )}
                    {typeof hazard.trafficDelayMins === 'number' && (
                      <span className="text-yellow-200">
                        Delay: +{hazard.trafficDelayMins}m
                      </span>
                    )}
                    <span className="text-slate-400 ml-auto">
                      {hazard.verifiedCount} verified
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
