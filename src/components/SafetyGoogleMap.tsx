import React from 'react';
import type {
  LatLngPoint,
  LightingSegment,
  RoadHazard,
  RouteOption,
} from '../types/safety';
import { OfflineVectorMap } from './OfflineVectorMap';

interface SafetyGoogleMapProps {
  apiKey: string;
  mapCenter: LatLngPoint;
  mapZoom: number;
  userLocation: LatLngPoint;
  focusTarget: { position: LatLngPoint; zoom?: number } | null;
  hazards: RoadHazard[];
  lightingSegments: LightingSegment[];
  activeRoute: RouteOption | null;
  showLightingOverlay: boolean;
  showTrafficLayer: boolean;
  selectedHazardId: string | null;
  panicActive: boolean;
  onSelectHazard: (hazard: RoadHazard | null) => void;
  onRecenter: () => void;
  onRouteComputed?: (routeId: string, distanceKm: number, durationMins: number) => void;
}

/**
 * Sovereign offline-first corridor canvas delegating cleanly to OfflineVectorMap
 * without external Google Maps SDK or cloud API keys.
 */
export const SafetyGoogleMap: React.FC<SafetyGoogleMapProps> = ({
  userLocation,
  hazards,
  lightingSegments,
  activeRoute,
  showLightingOverlay,
  selectedHazardId,
  panicActive,
  onSelectHazard,
}) => {
  return (
    <OfflineVectorMap
      userLocation={userLocation}
      hazards={hazards}
      lightingSegments={lightingSegments}
      activeRoute={activeRoute}
      showLightingOverlay={showLightingOverlay}
      selectedHazardId={selectedHazardId}
      panicActive={panicActive}
      syncedPackCount={1}
      onSelectHazard={onSelectHazard}
    />
  );
};
