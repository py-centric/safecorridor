export type HazardCategory =
  | 'hijacking'
  | 'crime'
  | 'traffic'
  | 'pothole'
  | 'construction'
  | 'police'
  | 'lighting';

export type HazardSeverity = 'critical' | 'high' | 'moderate' | 'advisory';

export type TimeOfDay = 'day' | 'dusk' | 'night';

export type RoutePriority = 'safest' | 'well_lit' | 'avoid_hijacking' | 'balanced';

export type ActiveTab = 'map' | 'routes' | 'trends' | 'circle' | 'offline';

export interface HourlyRiskPoint {
  hourOffset: number; // 0..23
  hour24: number; // 0..23
  label: string; // e.g. "18:00"
  crimeHijackRisk: number; // 0..100
  roadHazardRisk: number; // 0..100
  lightingCoverage: number; // 0..100
  combinedRisk: number; // 0..100
  timeOfDay: TimeOfDay;
  commuteAdvice: 'Safe Window' | 'Use Caution' | 'High Risk';
}

export interface Forecast24hSummary {
  points: HourlyRiskPoint[];
  safestWindowLabel: string;
  safestAvgRisk: number;
  peakRiskLabel: string;
  peakRiskScore: number;
  nightLowLightHours: number;
}

export interface RegionPreset {
  id: string;
  name: string;
  shortName: string;
  center: LatLngPoint;
  zoom: number;
  avgSapsResponseMins: number;
  sapsClusterLabel: string;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface RoadHazard {
  id: string;
  category: HazardCategory;
  severity: HazardSeverity;
  title: string;
  corridorName: string;
  description: string;
  position: LatLngPoint;
  radiusMeters?: number;
  hijackingProbability?: number; // 0-100
  crimeIncidents24h?: number;
  lightingPercent?: number; // 0-100
  lightingLux?: number;
  trafficDelayMins?: number;
  reportedAt: string;
  verifiedCount: number;
  source: 'telemetry' | 'police_feed' | 'driver_report';
}

export interface LightingSegment {
  id: string;
  name: string;
  path: LatLngPoint[];
  coveragePercent: number; // 0-100
  averageLux: number;
  status: 'well_lit' | 'partial' | 'outage';
  outageCause?: string;
}

export type WeatherConditionKind =
  | 'clear'
  | 'cloudy'
  | 'rain'
  | 'heavy_rain'
  | 'fog'
  | 'storm';

export type RoadSurfaceState =
  | 'dry'
  | 'damp'
  | 'wet'
  | 'hydroplane_risk'
  | 'low_visibility';

export interface WeatherConditions {
  condition: WeatherConditionKind;
  label: string;
  temperatureC: number;
  visibilityKm: number;
  precipitationMm: number;
  precipitationProbability: number;
  windKph: number;
  humidityPercent: number;
  roadSurface: RoadSurfaceState;
  source: 'google_weather' | 'open_meteo' | 'override';
  observedAt: string;
}

export interface WeatherImpactBreakdown {
  visibilityPenalty: number;
  surfacePenalty: number;
  totalScoreDelta: number; // <= 0
  hazardMultiplier: number; // >= 1.0
  advisory: string | null;
}

export interface PredictiveRiskAlert {
  id: string;
  hazardId: string;
  zoneName: string;
  corridorName: string;
  distanceKm: number;
  currentHourLabel: string;
  nextHourLabel: string;
  currentZoneRisk: number; // 0..100
  predictedPeakRisk: number; // 0..100
  trendDirection: 'escalating' | 'peak_active' | 'elevated';
  severity: 'critical' | 'high' | 'moderate';
  headline: string;
  recommendation: string;
  saferDepartureWindow: string;
  position: LatLngPoint;
}

export interface RouteOption {
  id: string;
  name: string;
  summary: string;
  originLabel: string;
  destinationLabel: string;
  origin: LatLngPoint;
  destination: LatLngPoint;
  waypoints: LatLngPoint[];
  distanceKm: number;
  durationMins: number;
  safetyScore: number; // 0-100
  baseSafetyScore?: number; // pre-weather score
  weatherScoreDelta?: number; // negative or 0 adjustment from weather
  weatherAdvisory?: string | null;
  hijackingRiskPercent: number; // 0-100
  crimeIndex: number; // 0-100 (lower is safer)
  streetLightingPercent: number; // 0-100
  hazardCount: number;
  policePresenceCount: number;
  recommended: boolean;
  aiAdvisories: string[];
  aiReasoning?: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  shareEnabled: boolean;
  status: 'standby' | 'tracking' | 'alerted';
  lastNotifiedAt?: string;
}

export interface PanicEventLog {
  id: string;
  timestamp: string;
  message: string;
  type: 'dispatch' | 'location' | 'contact' | 'stand_down';
}

export interface PanicState {
  phase: 'idle' | 'countdown' | 'active';
  silentMode: boolean;
  activatedAt: string | null;
  countdownSeconds: number;
  alertedContactIds: string[];
  logs: PanicEventLog[];
}

export interface OfflineCorridorPack {
  id: string;
  name: string;
  regionLabel: string;
  coverageRadiusKm: number;
  sizeMb: number;
  hazardSnapshotCount: number;
  lightingSegmentsCount: number;
  safeHavensCount: number;
  downloaded: boolean;
  lastSyncedAt: string | null;
}

export interface SafetySummaryMetrics {
  activeHazards: number;
  criticalAlerts: number;
  avgLightingPercent: number;
  peakHijackingProbability: number;
  nearbyPoliceUnits: number;
  crimeIncidents24h: number;
  avgSapsResponseMins: number;
}
