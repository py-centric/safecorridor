import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Minus,
  Plus,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  LatLngPoint,
  LightingSegment,
  RoadHazard,
  RouteOption,
} from '../types/safety';
import { HAZARD_CATEGORIES, SEVERITY_LABEL } from './HazardBadgeMeta';

interface OfflineVectorMapProps {
  userLocation: LatLngPoint;
  hazards: RoadHazard[];
  lightingSegments: LightingSegment[];
  activeRoute: RouteOption | null;
  showLightingOverlay: boolean;
  selectedHazardId: string | null;
  panicActive: boolean;
  syncedPackCount: number;
  onSelectHazard: (hazard: RoadHazard | null) => void;
}

export const OfflineVectorMap: React.FC<OfflineVectorMapProps> = ({
  userLocation,
  hazards,
  lightingSegments,
  activeRoute,
  showLightingOverlay,
  selectedHazardId,
  panicActive,
  syncedPackCount,
  onSelectHazard,
}) => {
  const [zoom, setZoom] = useState(1);

  const project = useMemo(() => {
    const scale = 9200 * zoom;
    return (pt: LatLngPoint) => ({
      x: 500 + (pt.lng - userLocation.lng) * scale,
      y: 340 - (pt.lat - userLocation.lat) * scale,
    });
  }, [userLocation, zoom]);

  const selectedHazard =
    hazards.find((h) => h.id === selectedHazardId) ?? null;

  const toPolylinePoints = (pts: LatLngPoint[]) =>
    pts
      .map((p) => {
        const xy = project(p);
        return `${xy.x.toFixed(1)},${xy.y.toFixed(1)}`;
      })
      .join(' ');

  const userPt = project(userLocation);

  return (
    <div
      className="relative w-full h-full min-h-[210px] lg:min-h-[420px] bg-[#0A101F] overflow-hidden select-none"
      data-testid="offline-vector-map"
    >
      {/* Offline mode indicator header strip */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-2 rounded-lg bg-[#111827]/95 border border-amber-500/40 text-xs text-amber-200">
        <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
        <span className="font-medium whitespace-nowrap">
          Offline Tactical Vector Map
        </span>
        <span aria-hidden="true" className="text-slate-500">
          ·
        </span>
        <span className="font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
          {syncedPackCount} corridor {syncedPackCount === 1 ? 'pack' : 'packs'} cached
        </span>
      </div>

      {/* Zoom controls */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-1 bg-[#111827]/95 border border-slate-700 rounded-lg p-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
          aria-label="Zoom in offline map"
          className="p-2 rounded text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.25).toFixed(2))))}
          aria-label="Zoom out offline map"
          className="p-2 rounded text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          aria-label="Reset offline map zoom"
          className="p-2 rounded text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <svg
        viewBox="0 0 1000 680"
        className="w-full h-full"
        role="img"
        aria-label="Offline cached road safety corridor map showing hazard zones, street lighting coverage, and active route"
      >
        <defs>
          <pattern
            id="offline-grid"
            width="50"
            height="50"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 50 0 L 0 0 0 50"
              fill="none"
              stroke="#17223B"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="1000" height="680" fill="url(#offline-grid)" />

        {/* Cached vector road network skeleton */}
        <g stroke="#243350" strokeLinecap="round" fill="none">
          <path d="M 60 560 Q 320 420 500 340 T 930 110" strokeWidth="10" />
          <path d="M 120 130 Q 440 240 500 340 T 880 570" strokeWidth="8" />
          <path d="M 500 30 L 500 650" strokeWidth="6" />
          <path d="M 40 340 L 960 340" strokeWidth="6" />
          <path d="M 210 620 L 790 80" strokeWidth="4" strokeDasharray="8 6" />
        </g>

        {/* Street lighting corridors */}
        {showLightingOverlay &&
          lightingSegments.map((seg) => {
            const strokeColor =
              seg.status === 'well_lit'
                ? '#10B981'
                : seg.status === 'partial'
                  ? '#F59E0B'
                  : '#EF4444';
            return (
              <polyline
                key={seg.id}
                points={toPolylinePoints(seg.path)}
                fill="none"
                stroke={strokeColor}
                strokeWidth={seg.status === 'outage' ? 6 : 5}
                strokeOpacity={0.85}
                strokeDasharray={seg.status === 'outage' ? '10 6' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

        {/* Active safest route path */}
        {activeRoute && (
          <polyline
            points={toPolylinePoints(activeRoute.waypoints)}
            fill="none"
            stroke={
              activeRoute.safetyScore >= 75
                ? '#38BDF8'
                : activeRoute.safetyScore >= 55
                  ? '#F59E0B'
                  : '#DC2626'
            }
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Hijacking & crime probability radius circles */}
        {hazards.map((hazard) => {
          if (!hazard.radiusMeters) return null;
          const xy = project(hazard.position);
          const meta = HAZARD_CATEGORIES[hazard.category];
          const r = Math.max(24, (hazard.radiusMeters / 16) * zoom);
          return (
            <circle
              key={`zone-${hazard.id}`}
              cx={xy.x}
              cy={xy.y}
              r={r}
              fill={meta.hex}
              fillOpacity={hazard.category === 'hijacking' ? 0.22 : 0.14}
              stroke={meta.hex}
              strokeWidth="1.5"
              strokeOpacity="0.8"
            />
          );
        })}

        {/* Cached hazard markers */}
        {hazards.map((hazard) => {
          const xy = project(hazard.position);
          const meta = HAZARD_CATEGORIES[hazard.category];
          const isSelected = hazard.id === selectedHazardId;
          return (
            <g
              key={hazard.id}
              transform={`translate(${xy.x}, ${xy.y})`}
              className="cursor-pointer"
              onClick={() => onSelectHazard(hazard)}
              role="button"
              tabIndex={0}
              aria-label={`Inspect offline hazard: ${hazard.title}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectHazard(hazard);
                }
              }}
            >
              <circle
                r={isSelected ? 14 : 10}
                fill={meta.hex}
                stroke={isSelected ? '#FFFFFF' : '#0B1120'}
                strokeWidth="2.5"
              />
              <text
                y="24"
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="11"
                fontFamily="DM Sans, sans-serif"
                fontWeight="500"
              >
                {meta.shortLabel}
              </text>
            </g>
          );
        })}

        {/* Driver live GPS position */}
        <g transform={`translate(${userPt.x}, ${userPt.y})`}>
          {panicActive && (
            <circle
              r="28"
              fill="#DC2626"
              fillOpacity="0.28"
              stroke="#EF4444"
              strokeWidth="2"
            />
          )}
          <circle
            r="11"
            fill={panicActive ? '#DC2626' : '#0EA5E9'}
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          <text
            y="-18"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
          >
            YOU ({userLocation.lat.toFixed(3)}, {userLocation.lng.toFixed(3)})
          </text>
        </g>
      </svg>

      {/* Selected offline hazard detail drawer */}
      {selectedHazard && (
        <div className="absolute top-16 left-4 right-4 sm:right-auto sm:w-96 z-20 bg-[#111827]/95 border border-slate-700 rounded-xl p-4 shadow-xl backdrop-blur-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-slate-400">
                {HAZARD_CATEGORIES[selectedHazard.category].label} ·{' '}
                {SEVERITY_LABEL[selectedHazard.severity]} · Cached Offline
              </div>
              <h4 className="text-sm font-semibold text-white mt-0.5">
                {selectedHazard.title}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onSelectHazard(null)}
              aria-label="Close offline hazard details"
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
            {selectedHazard.description}
          </p>
          <div className="mt-2.5 pt-2 border-t border-slate-800 flex flex-wrap gap-3 text-xs font-mono text-slate-300 tabular-nums">
            {typeof selectedHazard.hijackingProbability === 'number' && (
              <span>Hijacking: {selectedHazard.hijackingProbability}%</span>
            )}
            {typeof selectedHazard.lightingPercent === 'number' && (
              <span>Lighting: {selectedHazard.lightingPercent}%</span>
            )}
            {typeof selectedHazard.crimeIncidents24h === 'number' && (
              <span>24h Crime: {selectedHazard.crimeIncidents24h}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
