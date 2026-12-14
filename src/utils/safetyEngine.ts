import type {
  Forecast24hSummary,
  HazardCategory,
  HourlyRiskPoint,
  LatLngPoint,
  LightingSegment,
  OfflineCorridorPack,
  PanicState,
  PredictiveRiskAlert,
  RegionPreset,
  RoadHazard,
  RoadSurfaceState,
  RouteOption,
  RoutePriority,
  SafetySummaryMetrics,
  TimeOfDay,
  TrustedContact,
  WeatherConditionKind,
  WeatherConditions,
  WeatherImpactBreakdown,
} from '../types/safety.ts';

export const SOUTH_AFRICA_CENTER: LatLngPoint = {
  lat: -28.4793,
  lng: 24.6727,
};

export const SOUTH_AFRICA_REGIONS: RegionPreset[] = [
  {
    id: 'sa-national',
    name: 'South Africa Overview',
    shortName: 'All SA',
    center: { lat: -28.4793, lng: 24.6727 },
    zoom: 6,
    avgSapsResponseMins: 18,
    sapsClusterLabel: 'National Metro Average',
  },
  {
    id: 'sa-jhb',
    name: 'Johannesburg Metro',
    shortName: 'Johannesburg',
    center: { lat: -26.2041, lng: 28.0473 },
    zoom: 12,
    avgSapsResponseMins: 14,
    sapsClusterLabel: 'Gauteng Flying Squad Cluster',
  },
  {
    id: 'sa-cpt',
    name: 'Cape Town Metro',
    shortName: 'Cape Town',
    center: { lat: -33.9249, lng: 18.4241 },
    zoom: 12,
    avgSapsResponseMins: 12,
    sapsClusterLabel: 'Western Cape Metro Police & SAPS',
  },
  {
    id: 'sa-pta',
    name: 'Pretoria / Tshwane',
    shortName: 'Pretoria',
    center: { lat: -25.7479, lng: 28.2293 },
    zoom: 12,
    avgSapsResponseMins: 15,
    sapsClusterLabel: 'Tshwane Central SAPS Sector',
  },
  {
    id: 'sa-dbn',
    name: 'Durban / eThekwini',
    shortName: 'Durban',
    center: { lat: -29.8587, lng: 31.0218 },
    zoom: 12,
    avgSapsResponseMins: 17,
    sapsClusterLabel: 'KZN Coastal SAPS Rapid Response',
  },
];

// Default active corridor center within South Africa (Johannesburg metro)
export const DEFAULT_CENTER: LatLngPoint = {
  lat: -26.2041,
  lng: 28.0473,
};

/**
 * Returns true if the given coordinate falls within South Africa's geographic bounds.
 */
export function isWithinSouthAfrica(pt: LatLngPoint): boolean {
  return pt.lat >= -35.2 && pt.lat <= -22.0 && pt.lng >= 16.3 && pt.lng <= 33.1;
}

/**
 * Haversine distance between two coordinates in kilometers.
 */
export function calculateDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const WEATHER_SCENARIO_PRESETS: Record<
  'clear' | 'rain' | 'fog' | 'storm',
  WeatherConditions
> = {
  clear: {
    condition: 'clear',
    label: 'Clear & Dry',
    temperatureC: 22,
    visibilityKm: 16,
    precipitationMm: 0,
    precipitationProbability: 5,
    windKph: 11,
    humidityPercent: 44,
    roadSurface: 'dry',
    source: 'override',
    observedAt: new Date().toISOString(),
  },
  rain: {
    condition: 'rain',
    label: 'Moderate Rain',
    temperatureC: 16,
    visibilityKm: 4.2,
    precipitationMm: 5.4,
    precipitationProbability: 85,
    windKph: 26,
    humidityPercent: 86,
    roadSurface: 'wet',
    source: 'override',
    observedAt: new Date().toISOString(),
  },
  fog: {
    condition: 'fog',
    label: 'Dense Coastal / Valley Fog',
    temperatureC: 13,
    visibilityKm: 0.6,
    precipitationMm: 0.2,
    precipitationProbability: 30,
    windKph: 9,
    humidityPercent: 97,
    roadSurface: 'low_visibility',
    source: 'override',
    observedAt: new Date().toISOString(),
  },
  storm: {
    condition: 'storm',
    label: 'Highveld Thunderstorm',
    temperatureC: 15,
    visibilityKm: 1.8,
    precipitationMm: 14.5,
    precipitationProbability: 96,
    windKph: 48,
    humidityPercent: 92,
    roadSurface: 'hydroplane_risk',
    source: 'override',
    observedAt: new Date().toISOString(),
  },
};

/**
 * Derive driving road surface condition from precipitation, condition type, and visibility.
 */
export function deriveRoadSurface(
  condition: WeatherConditionKind,
  precipitationMm: number,
  visibilityKm: number
): RoadSurfaceState {
  if (condition === 'storm' || condition === 'heavy_rain' || precipitationMm >= 8) {
    return 'hydroplane_risk';
  }
  if (condition === 'rain' || precipitationMm >= 1.2) {
    return 'wet';
  }
  if (condition === 'fog' || visibilityKm <= 1.5) {
    return 'low_visibility';
  }
  if (precipitationMm > 0) {
    return 'damp';
  }
  return 'dry';
}

/**
 * Compute how real-time visibility and road surface weather conditions adjust a route's safety score.
 * Poorly lit corridors suffer heavier visibility penalties in fog/rain; high-hazard (pothole/traffic)
 * routes suffer heavier surface penalties on wet or hydroplaning pavement.
 */
export function computeWeatherRouteImpact(
  weather: WeatherConditions | null | undefined,
  route: Pick<RouteOption, 'streetLightingPercent' | 'hazardCount' | 'hijackingRiskPercent'>,
  timeOfDay: TimeOfDay
): WeatherImpactBreakdown {
  if (!weather) {
    return {
      visibilityPenalty: 0,
      surfacePenalty: 0,
      totalScoreDelta: 0,
      hazardMultiplier: 1,
      advisory: null,
    };
  }

  // Visibility penalty from fog, mist, or heavy rain - compounded by dark corridors & night driving
  let baseVisPenalty = 0;
  if (weather.visibilityKm <= 0.8 || weather.condition === 'fog') {
    baseVisPenalty = 11;
  } else if (weather.visibilityKm <= 2.5) {
    baseVisPenalty = 7.5;
  } else if (weather.visibilityKm <= 5.5) {
    baseVisPenalty = 4;
  } else if (weather.visibilityKm <= 8.5) {
    baseVisPenalty = 1.5;
  }

  const darkFactor = 1 + (Math.max(0, 100 - route.streetLightingPercent) / 100) * 0.75;
  const nightFactor = timeOfDay === 'night' ? 1.25 : timeOfDay === 'dusk' ? 1.1 : 0.9;
  const visibilityPenalty = Math.round(
    Math.min(20, baseVisPenalty * darkFactor * nightFactor)
  );

  // Surface penalty from damp/wet/hydroplane conditions - compounded by potholes & road hazards
  let baseSurfacePenalty = 0;
  switch (weather.roadSurface) {
    case 'hydroplane_risk':
      baseSurfacePenalty = 9.5;
      break;
    case 'wet':
      baseSurfacePenalty = 5.5;
      break;
    case 'damp':
      baseSurfacePenalty = 2;
      break;
    case 'low_visibility':
      baseSurfacePenalty = 2.5;
      break;
    case 'dry':
      baseSurfacePenalty = 0;
      break;
  }

  // Strong crosswinds add minor vehicle stability penalty
  const windBonusPenalty = weather.windKph >= 45 ? 2.5 : weather.windKph >= 32 ? 1 : 0;
  const hazardAmplifier = 1 + Math.min(4, route.hazardCount) * 0.18;
  const surfacePenalty = Math.round(
    Math.min(18, (baseSurfacePenalty + windBonusPenalty) * hazardAmplifier)
  );

  const totalPenalty = Math.min(30, visibilityPenalty + surfacePenalty);
  const totalScoreDelta = totalPenalty > 0 ? -totalPenalty : 0;
  const hazardMultiplier = Number(
    (1 + totalPenalty / 55).toFixed(2)
  );

  let advisory: string | null = null;
  if (weather.roadSurface === 'hydroplane_risk') {
    advisory = `Storm hydroplaning risk (${weather.precipitationMm.toFixed(1)} mm/h, ${weather.visibilityKm.toFixed(1)} km vis): submerged potholes likely - increase following distance.`;
  } else if (weather.condition === 'fog' || weather.visibilityKm <= 1.5) {
    advisory = `Severe low visibility (${weather.visibilityKm.toFixed(1)} km fog): prefer well-lit LED corridors and avoid unlit off-ramps.`;
  } else if (weather.roadSurface === 'wet') {
    advisory = `Wet road surface (${weather.precipitationMm.toFixed(1)} mm/h rain): longer braking distances and higher roadside stop vulnerability.`;
  } else if (totalPenalty > 0) {
    advisory = `Reduced visibility (${weather.visibilityKm.toFixed(1)} km) or damp pavement: minor traction & sightline adjustment applied.`;
  }

  return {
    visibilityPenalty,
    surfacePenalty,
    totalScoreDelta,
    hazardMultiplier,
    advisory,
  };
}

/**
 * Deterministic safety score (0-100) factoring hijacking probability, crime stats,
 * street lighting (weighted more heavily at dusk/night), potholes/construction,
 * traffic bottlenecks, protective police presence, and real-time weather impact.
 */
export function computeRouteSafetyScore(params: {
  hijackingRiskPercent: number;
  crimeIndex: number;
  streetLightingPercent: number;
  hazardCount: number;
  policePresenceCount: number;
  timeOfDay: TimeOfDay;
  priority: RoutePriority;
  weather?: WeatherConditions | null;
}): number {
  const {
    hijackingRiskPercent,
    crimeIndex,
    streetLightingPercent,
    hazardCount,
    policePresenceCount,
    timeOfDay,
    priority,
    weather,
  } = params;

  const nightLightingMultiplier =
    timeOfDay === 'night' ? 1.55 : timeOfDay === 'dusk' ? 1.25 : 0.6;
  const hijackWeight = priority === 'avoid_hijacking' ? 0.52 : 0.38;
  const lightingWeight = priority === 'well_lit' ? 0.36 : 0.22;
  const crimeWeight = priority === 'safest' ? 0.24 : 0.18;

  const lightingDeficit = Math.max(0, 100 - streetLightingPercent);
  const hijackPenalty = hijackingRiskPercent * hijackWeight;
  const crimePenalty = crimeIndex * crimeWeight;
  const lightingPenalty = lightingDeficit * lightingWeight * nightLightingMultiplier;
  const roadHazardPenalty = Math.min(20, hazardCount * 3.2);
  const policeBonus = Math.min(12, policePresenceCount * 3.5);

  const weatherImpact = computeWeatherRouteImpact(
    weather,
    { streetLightingPercent, hazardCount, hijackingRiskPercent },
    timeOfDay
  );

  const raw =
    100 -
    hijackPenalty -
    crimePenalty -
    lightingPenalty -
    roadHazardPenalty +
    policeBonus +
    weatherImpact.totalScoreDelta;

  return Math.round(Math.max(8, Math.min(99, raw)));
}

/**
 * Filter hazards by enabled categories and optional text query.
 */
export function filterHazards(
  hazards: RoadHazard[],
  activeCategories: Record<HazardCategory, boolean>,
  searchQuery = ''
): RoadHazard[] {
  const q = searchQuery.trim().toLowerCase();
  return hazards.filter((h) => {
    if (!activeCategories[h.category]) return false;
    if (!q) return true;
    return (
      h.title.toLowerCase().includes(q) ||
      h.corridorName.toLowerCase().includes(q) ||
      h.description.toLowerCase().includes(q) ||
      h.category.toLowerCase().includes(q)
    );
  });
}

/**
 * Rank nearby proximity alerts sorted by severity weight and distance from driver.
 */
export function rankProximityAlerts(
  hazards: RoadHazard[],
  driverPosition: LatLngPoint,
  maxDistanceKm = 12
): Array<{ hazard: RoadHazard; distanceKm: number }> {
  const severityWeight: Record<RoadHazard['severity'], number> = {
    critical: 4,
    high: 3,
    moderate: 2,
    advisory: 1,
  };

  return hazards
    .map((hazard) => ({
      hazard,
      distanceKm: calculateDistanceKm(driverPosition, hazard.position),
    }))
    .filter((entry) => entry.distanceKm <= maxDistanceKm)
    .sort((a, b) => {
      const sevDiff =
        severityWeight[b.hazard.severity] - severityWeight[a.hazard.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.distanceKm - b.distanceKm;
    });
}

/**
 * Compute dashboard summary metrics from hazards, lighting segments, and regional SAPS response time.
 */
export function summarizeSafetyMetrics(
  hazards: RoadHazard[],
  lightingSegments: LightingSegment[],
  baseSapsResponseMins = 14
): SafetySummaryMetrics {
  const activeHazards = hazards.length;
  const criticalAlerts = hazards.filter(
    (h) => h.severity === 'critical' || h.severity === 'high'
  ).length;
  const avgLightingPercent =
    lightingSegments.length > 0
      ? Math.round(
          lightingSegments.reduce((sum, s) => sum + s.coveragePercent, 0) /
            lightingSegments.length
        )
      : 0;
  const peakHijackingProbability = hazards.reduce(
    (max, h) => Math.max(max, h.hijackingProbability ?? 0),
    0
  );
  const nearbyPoliceUnits = hazards.filter((h) => h.category === 'police').length;
  const crimeIncidents24h = hazards.reduce(
    (sum, h) => sum + (h.crimeIncidents24h ?? 0),
    0
  );

  // Nearby active police patrol units reduce effective SAPS arrival time slightly
  const avgSapsResponseMins = Math.max(
    7,
    Math.round(baseSapsResponseMins - Math.min(3, nearbyPoliceUnits))
  );

  return {
    activeHazards,
    criticalAlerts,
    avgLightingPercent,
    peakHijackingProbability,
    nearbyPoliceUnits,
    crimeIncidents24h,
    avgSapsResponseMins,
  };
}

/**
 * Generate a 24-hour predictive crime, hijacking, road-hazard, and street-lighting forecast
 * starting from `startHour` (0-23) based on active corridor telemetry.
 */
export function generate24HourForecast(
  hazards: RoadHazard[],
  lightingSegments: LightingSegment[],
  startHour = 6
): Forecast24hSummary {
  const peakHijack = hazards.reduce(
    (m, h) => Math.max(m, h.hijackingProbability ?? 0),
    45
  );
  const crimeCount = hazards.reduce(
    (s, h) => s + (h.crimeIncidents24h ?? 0),
    0
  );
  const avgCorridorNightLighting =
    lightingSegments.length > 0
      ? Math.round(
          lightingSegments.reduce((sum, seg) => sum + seg.coveragePercent, 0) /
            lightingSegments.length
        )
      : 55;

  // Normalized baseline multipliers from live area telemetry
  const crimeBaseScale = Math.min(1.25, Math.max(0.7, peakHijack / 68 + crimeCount / 90));
  const roadHazardBase = Math.min(82, 28 + hazards.length * 4);

  // Diurnal South African metro crime & hijacking curve (00:00..23:00)
  const crimeCurve = [
    58, 52, 48, 46, 54, 62, // 00-05: late night & pre-dawn dark commute
    50, 44, 34, 24, 20, 19, // 06-11: sunrise & morning commercial activity
    21, 22, 25, 32, 46, 62, // 12-17: midday low rising into afternoon rush
    74, 82, 79, 73, 66, 61, // 18-23: dusk & evening hijacking/smash-and-grab peak
  ];

  // Diurnal road hazard & traffic congestion curve (00:00..23:00)
  const hazardCurve = [
    24, 20, 18, 20, 28, 46, // 00-05
    72, 86, 78, 52, 40, 38, // 06-11: morning rush traffic + pothole visibility
    42, 44, 48, 62, 82, 88, // 12-17: afternoon peak congestion
    76, 58, 44, 36, 30, 26, // 18-23
  ];

  const points: HourlyRiskPoint[] = [];
  for (let offset = 0; offset < 24; offset++) {
    const hour24 = (Math.floor(startHour) + offset + 24) % 24;
    const isDaylight = hour24 >= 6 && hour24 <= 17;
    const isDuskOrDawn = hour24 === 5 || hour24 === 18 || hour24 === 19;
    const timeOfDay: TimeOfDay = isDaylight
      ? 'day'
      : isDuskOrDawn
        ? 'dusk'
        : 'night';

    const crimeHijackRisk = Math.round(
      Math.max(12, Math.min(96, crimeCurve[hour24] * crimeBaseScale))
    );
    const roadHazardRisk = Math.round(
      Math.max(14, Math.min(94, (hazardCurve[hour24] * roadHazardBase) / 56))
    );
    const lightingCoverage = isDaylight
      ? 100
      : isDuskOrDawn
        ? Math.min(95, Math.round(avgCorridorNightLighting + 18))
        : avgCorridorNightLighting;

    const combinedRisk = Math.round(
      crimeHijackRisk * 0.62 +
        roadHazardRisk * 0.26 +
        (100 - lightingCoverage) * 0.12
    );

    const commuteAdvice: HourlyRiskPoint['commuteAdvice'] =
      combinedRisk <= 36
        ? 'Safe Window'
        : combinedRisk <= 60
          ? 'Use Caution'
          : 'High Risk';

    points.push({
      hourOffset: offset,
      hour24,
      label: `${String(hour24).padStart(2, '0')}:00`,
      crimeHijackRisk,
      roadHazardRisk,
      lightingCoverage,
      combinedRisk,
      timeOfDay,
      commuteAdvice,
    });
  }

  // Find safest 2-hour consecutive commute window
  let bestIdx = 0;
  let bestAvg = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const pairAvg = (points[i].combinedRisk + points[i + 1].combinedRisk) / 2;
    if (pairAvg < bestAvg) {
      bestAvg = pairAvg;
      bestIdx = i;
    }
  }

  // Find peak crime/hazard hour
  let peakPt = points[0];
  for (const pt of points) {
    if (pt.combinedRisk > peakPt.combinedRisk) {
      peakPt = pt;
    }
  }

  const endHour = (points[bestIdx].hour24 + 2) % 24;
  const safestWindowLabel = `${points[bestIdx].label}-${String(endHour).padStart(2, '0')}:00`;

  return {
    points,
    safestWindowLabel,
    safestAvgRisk: Math.round(bestAvg),
    peakRiskLabel: peakPt.label,
    peakRiskScore: peakPt.combinedRisk,
    nightLowLightHours: points.filter((p) => p.lightingCoverage < 65).length,
  };
}

/**
 * Proactively evaluates nearby hazard zones against the current and upcoming 24-hour trend
 * to warn drivers when they are entering or approaching a zone statistically likely to be
 * high-risk for the current hour of the day.
 */
export function evaluatePredictiveRiskAlerts(params: {
  userLocation: LatLngPoint;
  hazards: RoadHazard[];
  forecast: Forecast24hSummary;
  activeRoute?: RouteOption | null;
  weather?: WeatherConditions | null;
  geofenceRadiusKm?: number;
}): PredictiveRiskAlert[] {
  const {
    userLocation,
    hazards,
    forecast,
    activeRoute = null,
    weather = null,
    geofenceRadiusKm = 3.8,
  } = params;

  const currentPt = forecast.points[0];
  const nextPt1 = forecast.points[1] ?? currentPt;
  const nextPt2 = forecast.points[2] ?? nextPt1;
  if (!currentPt) return [];

  const weatherBoost =
    weather && weather.roadSurface !== 'dry'
      ? weather.roadSurface === 'hydroplane_risk' || weather.condition === 'fog'
        ? 8
        : 4
      : 0;

  const alerts: PredictiveRiskAlert[] = [];

  for (const hazard of hazards) {
    if (
      hazard.category !== 'hijacking' &&
      hazard.category !== 'crime' &&
      hazard.category !== 'lighting'
    ) {
      continue;
    }

    const directDistKm = calculateDistanceKm(userLocation, hazard.position);
    let minRouteDistKm = directDistKm;
    if (activeRoute && activeRoute.waypoints.length > 0) {
      for (const wp of activeRoute.waypoints) {
        const d = calculateDistanceKm(wp, hazard.position);
        if (d < minRouteDistKm) minRouteDistKm = d;
      }
    }

    const zoneRadiusKm = (hazard.radiusMeters ?? 500) / 1000;
    const effectiveTriggerRadius = Math.max(geofenceRadiusKm, zoneRadiusKm + 1.5);
    if (directDistKm > effectiveTriggerRadius && minRouteDistKm > zoneRadiusKm + 0.8) {
      continue;
    }

    // Zone baseline statistical propensity (0..100)
    const zoneBase =
      typeof hazard.hijackingProbability === 'number'
        ? hazard.hijackingProbability
        : typeof hazard.lightingPercent === 'number'
          ? 100 - hazard.lightingPercent
          : hazard.severity === 'critical'
            ? 74
            : 58;

    // Combine zone propensity with current hour & upcoming 2h forecast curve
    const currentZoneRisk = Math.round(
      Math.max(
        15,
        Math.min(98, zoneBase * 0.56 + currentPt.crimeHijackRisk * 0.44 + weatherBoost)
      )
    );
    const upcomingTrendPeak = Math.max(
      nextPt1.crimeHijackRisk,
      nextPt2.crimeHijackRisk
    );
    const upcomingLabel =
      nextPt2.crimeHijackRisk >= nextPt1.crimeHijackRisk
        ? nextPt2.label
        : nextPt1.label;
    const predictedPeakRisk = Math.round(
      Math.max(
        currentZoneRisk,
        Math.min(98, zoneBase * 0.54 + upcomingTrendPeak * 0.46 + weatherBoost)
      )
    );

    const riskJump = predictedPeakRisk - currentZoneRisk;
    const isPeakActive = currentZoneRisk >= 66;
    const isEscalating = riskJump >= 5 && predictedPeakRisk >= 58;
    const isElevatedEntry = currentZoneRisk >= 52;

    if (!isPeakActive && !isEscalating && !isElevatedEntry) {
      continue;
    }

    const trendDirection: PredictiveRiskAlert['trendDirection'] = isPeakActive
      ? 'peak_active'
      : isEscalating
        ? 'escalating'
        : 'elevated';

    const severity: PredictiveRiskAlert['severity'] =
      predictedPeakRisk >= 74 || currentZoneRisk >= 72
        ? 'critical'
        : predictedPeakRisk >= 60
          ? 'high'
          : 'moderate';

    const headline =
      trendDirection === 'peak_active'
        ? `Entering Peak-Risk Window (${currentPt.label})`
        : trendDirection === 'escalating'
          ? `Zone Risk Escalating by ${upcomingLabel}`
          : `Approaching Elevated Statistical Risk Zone`;

    const weatherNote =
      weatherBoost > 0 && weather
        ? ` ${weather.label} further reduces corridor visibility.`
        : '';

    const recommendation =
      trendDirection === 'escalating'
        ? `${hazard.corridorName} rises from ${currentZoneRisk}% to ${predictedPeakRisk}% statistical risk by ${upcomingLabel}.${weatherNote} Reroute via an illuminated corridor or travel during ${forecast.safestWindowLabel}.`
        : `${hazard.corridorName} is in a ${currentZoneRisk}% statistical risk window for ${currentPt.label}.${weatherNote} Stay on lit arterial lanes with active SAPS patrols.`;

    alerts.push({
      id: `pred-${hazard.id}-${currentPt.hour24}`,
      hazardId: hazard.id,
      zoneName: hazard.title,
      corridorName: hazard.corridorName,
      distanceKm: Number(directDistKm.toFixed(1)),
      currentHourLabel: currentPt.label,
      nextHourLabel: upcomingLabel,
      currentZoneRisk,
      predictedPeakRisk,
      trendDirection,
      severity,
      headline,
      recommendation,
      saferDepartureWindow: forecast.safestWindowLabel,
      position: hazard.position,
    });
  }

  const sevRank: Record<PredictiveRiskAlert['severity'], number> = {
    critical: 3,
    high: 2,
    moderate: 1,
  };

  return alerts.sort((a, b) => {
    const sDiff = sevRank[b.severity] - sevRank[a.severity];
    if (sDiff !== 0) return sDiff;
    const rDiff = b.predictedPeakRisk - a.predictedPeakRisk;
    if (rDiff !== 0) return rDiff;
    return a.distanceKm - b.distanceKm;
  });
}

/**
 * Pure panic activation helper: activates emergency state and alerts all enabled contacts
 * (or all contacts if none were pre-enabled, because safety overrides preference in a panic).
 */
export function buildActivatedPanicState(
  contacts: TrustedContact[],
  position: LatLngPoint,
  silentMode: boolean,
  nowIso: string
): { panicState: PanicState; updatedContacts: TrustedContact[] } {
  const targetContacts = contacts.some((c) => c.shareEnabled)
    ? contacts.filter((c) => c.shareEnabled)
    : contacts;
  const targetIds = new Set(targetContacts.map((c) => c.id));

  const updatedContacts: TrustedContact[] = contacts.map((contact) =>
    targetIds.has(contact.id)
      ? {
          ...contact,
          shareEnabled: true,
          status: 'alerted',
          lastNotifiedAt: nowIso,
        }
      : contact
  );

  const coordText = `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`;
  const logs: PanicState['logs'] = [
    {
      id: `log-dispatch-${nowIso}`,
      timestamp: nowIso,
      type: 'dispatch',
      message: silentMode
        ? 'Silent SOS alert activated - audible siren suppressed.'
        : 'Emergency SOS alert activated - priority beacon broadcasting.',
    },
    {
      id: `log-loc-${nowIso}`,
      timestamp: nowIso,
      type: 'location',
      message: `Live GPS coordinates locked at ${coordText} (5s telemetry interval).`,
    },
    ...targetContacts.map((c) => ({
      id: `log-contact-${c.id}-${nowIso}`,
      timestamp: nowIso,
      type: 'contact' as const,
      message: `Emergency link & live location sent to ${c.name} (${c.relationship}).`,
    })),
  ];

  return {
    panicState: {
      phase: 'active',
      silentMode,
      activatedAt: nowIso,
      countdownSeconds: 0,
      alertedContactIds: Array.from(targetIds),
      logs,
    },
    updatedContacts,
  };
}

/**
 * Pure panic stand-down helper: resets emergency state and moves contacts back to active tracking or standby.
 */
export function buildStandDownPanicState(
  contacts: TrustedContact[],
  keepSharingActive: boolean,
  nowIso: string
): { panicState: PanicState; updatedContacts: TrustedContact[] } {
  const updatedContacts: TrustedContact[] = contacts.map((c) => ({
    ...c,
    status: keepSharingActive && c.shareEnabled ? 'tracking' : 'standby',
  }));

  return {
    panicState: {
      phase: 'idle',
      silentMode: false,
      activatedAt: null,
      countdownSeconds: 3,
      alertedContactIds: [],
      logs: [
        {
          id: `log-standdown-${nowIso}`,
          timestamp: nowIso,
          type: 'stand_down',
          message: 'Driver confirmed safe - emergency alert stood down.',
        },
      ],
    },
    updatedContacts,
  };
}

/**
 * Compute total offline cache footprint in MB for downloaded corridor packs.
 */
export function calculateOfflineStorageMb(packs: OfflineCorridorPack[]): number {
  return Number(
    packs
      .filter((p) => p.downloaded)
      .reduce((sum, p) => sum + p.sizeMb, 0)
      .toFixed(1)
  );
}

/**
 * Generate spatially anchored corridor safety telemetry around any resolved center
 * so the map always provides relevant road safety overlays around the user's real geolocation.
 */
export function generateCorridorTelemetry(center: LatLngPoint): {
  hazards: RoadHazard[];
  lightingSegments: LightingSegment[];
  routes: RouteOption[];
} {
  const offset = (dLat: number, dLng: number): LatLngPoint => ({
    lat: Number((center.lat + dLat).toFixed(5)),
    lng: Number((center.lng + dLng).toFixed(5)),
  });

  const hazards: RoadHazard[] = [
    {
      id: 'haz-hijack-1',
      category: 'hijacking',
      severity: 'critical',
      title: 'High Hijacking Probability - Off-Ramp Interchange',
      corridorName: 'Northbound Bypass Junction 14',
      description:
        '76% historical hijacking risk after 19:00 due to slow-moving merge queue and broken floodlights. Keep windows up and maintain 1-car escape gap.',
      position: offset(0.018, 0.022),
      radiusMeters: 720,
      hijackingProbability: 76,
      crimeIncidents24h: 4,
      lightingPercent: 22,
      lightingLux: 4,
      reportedAt: '4m ago',
      verifiedCount: 19,
      source: 'telemetry',
    },
    {
      id: 'haz-hijack-2',
      category: 'hijacking',
      severity: 'high',
      title: 'Elevated Hijacking Risk - Industrial Feeder',
      corridorName: 'East Freight Connector Rd',
      description:
        '61% evening risk profile near unlit four-way stop. Predictive model recommends staying on the central lit expressway.',
      position: offset(-0.016, 0.026),
      radiusMeters: 620,
      hijackingProbability: 61,
      crimeIncidents24h: 3,
      lightingPercent: 34,
      lightingLux: 7,
      reportedAt: '11m ago',
      verifiedCount: 11,
      source: 'telemetry',
    },
    {
      id: 'haz-crime-1',
      category: 'crime',
      severity: 'high',
      title: 'Smash-and-Grab Cluster at Signalized Intersection',
      corridorName: 'Central Arterial & 8th Crossing',
      description:
        '6 near real-time crime reports in past 24 hours during red-light queues. Stow valuables out of sight.',
      position: offset(0.008, -0.014),
      radiusMeters: 480,
      hijackingProbability: 32,
      crimeIncidents24h: 6,
      lightingPercent: 58,
      lightingLux: 14,
      reportedAt: '7m ago',
      verifiedCount: 14,
      source: 'driver_report',
    },
    {
      id: 'haz-lighting-1',
      category: 'lighting',
      severity: 'high',
      title: 'Streetlight Outage - 2.4 km Dark Corridor',
      corridorName: 'West Ridge Service Road',
      description:
        'Substation fault reduced illumination to 14% (2 lux). High pedestrian & stalled-vehicle visibility hazard.',
      position: offset(-0.012, -0.024),
      radiusMeters: 550,
      lightingPercent: 14,
      lightingLux: 2,
      reportedAt: '15m ago',
      verifiedCount: 23,
      source: 'telemetry',
    },
    {
      id: 'haz-pothole-1',
      category: 'pothole',
      severity: 'moderate',
      title: 'Deep Left-Lane Pothole Cluster',
      corridorName: 'Outer Ring Southbound km 6',
      description:
        'Three water-filled craters (~18 cm deep) spanning outer lane after rainfall. Multiple tire blowout reports.',
      position: offset(-0.006, 0.011),
      reportedAt: '9m ago',
      verifiedCount: 17,
      source: 'driver_report',
    },
    {
      id: 'haz-traffic-1',
      category: 'traffic',
      severity: 'moderate',
      title: 'Heavy Stop-and-Go Congestion (+18 min)',
      corridorName: 'Expressway Northbound Merge',
      description:
        'Disabled freight vehicle blocking right shoulder. Slow traffic increases roadside vulnerability.',
      position: offset(0.013, 0.005),
      trafficDelayMins: 18,
      reportedAt: '3m ago',
      verifiedCount: 31,
      source: 'telemetry',
    },
    {
      id: 'haz-construction-1',
      category: 'construction',
      severity: 'moderate',
      title: 'Night Resurfacing & Single-Lane Narrowing',
      corridorName: 'Civic Viaduct Overpass',
      description:
        'Active barrier cones narrowing 3 lanes to 1. Flag crews on site; expect 8-minute slowdown.',
      position: offset(0.022, -0.009),
      trafficDelayMins: 8,
      reportedAt: '28m ago',
      verifiedCount: 9,
      source: 'telemetry',
    },
    {
      id: 'haz-police-1',
      category: 'police',
      severity: 'advisory',
      title: 'Active Metro Police Patrol & High-Visibility Unit',
      corridorName: 'Main Commercial Boulevard',
      description:
        'Two patrol vehicles stationed at illuminated interchange. Rapid response perimeter active.',
      position: offset(0.004, 0.016),
      lightingPercent: 94,
      lightingLux: 38,
      reportedAt: '2m ago',
      verifiedCount: 26,
      source: 'police_feed',
    },
    {
      id: 'haz-police-2',
      category: 'police',
      severity: 'advisory',
      title: 'Mobile Safety Checkpoint & Emergency Bay',
      corridorName: 'South Patrol Plaza',
      description:
        'Verified police checkpoint with 24/7 lighting and emergency refuge pull-off.',
      position: offset(-0.019, -0.005),
      lightingPercent: 96,
      lightingLux: 42,
      reportedAt: '6m ago',
      verifiedCount: 18,
      source: 'police_feed',
    },
  ];

  const lightingSegments: LightingSegment[] = [
    {
      id: 'light-seg-1',
      name: 'Main Commercial Boulevard (LED Corridor)',
      coveragePercent: 95,
      averageLux: 36,
      status: 'well_lit',
      path: [
        offset(-0.018, -0.008),
        offset(-0.005, 0.002),
        offset(0.006, 0.015),
        offset(0.021, 0.004),
      ],
    },
    {
      id: 'light-seg-2',
      name: 'Central Arterial Connector',
      coveragePercent: 64,
      averageLux: 17,
      status: 'partial',
      outageCause: 'Intermittent pole faults between junctions 4 and 6',
      path: [
        offset(-0.009, -0.018),
        offset(0.004, -0.006),
        offset(0.014, 0.006),
      ],
    },
    {
      id: 'light-seg-3',
      name: 'West Ridge & Bypass Dark Zone',
      coveragePercent: 18,
      averageLux: 3,
      status: 'outage',
      outageCause: 'Grid feeder outage - unlit road surface',
      path: [
        offset(-0.022, -0.026),
        offset(-0.012, -0.024),
        offset(0.003, -0.021),
        offset(0.018, 0.022),
      ],
    },
  ];

  const dest = offset(0.032, 0.028);

  const routes: RouteOption[] = [
    {
      id: 'route-safest',
      name: 'Illuminated Patrol Corridor',
      summary:
        'Bypasses Junction 14 hijacking zone and stays on 94%-lit main boulevard with 2 active police patrol units.',
      originLabel: 'Current Location',
      destinationLabel: 'North Metro Safe Destination',
      origin: center,
      destination: dest,
      waypoints: [
        center,
        offset(0.004, 0.015),
        offset(0.014, 0.014),
        offset(0.024, 0.017),
        dest,
      ],
      distanceKm: 7.4,
      durationMins: 16,
      safetyScore: computeRouteSafetyScore({
        hijackingRiskPercent: 14,
        crimeIndex: 18,
        streetLightingPercent: 94,
        hazardCount: 1,
        policePresenceCount: 2,
        timeOfDay: 'night',
        priority: 'safest',
      }),
      hijackingRiskPercent: 14,
      crimeIndex: 18,
      streetLightingPercent: 94,
      hazardCount: 1,
      policePresenceCount: 2,
      recommended: true,
      aiAdvisories: [
        'Avoids 76% hijacking probability hotspot at Bypass Junction 14.',
        '94% continuous LED street lighting coverage (36 lux average).',
        'Passes two active police patrol bays with 24/7 safe pull-offs.',
      ],
    },
    {
      id: 'route-lit',
      name: 'Maximum Visibility Arterial',
      summary:
        'Slightly longer urban arterial route prioritizing uninterrupted street lighting and smooth resurfaced pavement.',
      originLabel: 'Current Location',
      destinationLabel: 'North Metro Safe Destination',
      origin: center,
      destination: dest,
      waypoints: [
        center,
        offset(0.008, -0.003),
        offset(0.018, 0.002),
        offset(0.028, 0.012),
        dest,
      ],
      distanceKm: 8.6,
      durationMins: 19,
      safetyScore: computeRouteSafetyScore({
        hijackingRiskPercent: 21,
        crimeIndex: 27,
        streetLightingPercent: 91,
        hazardCount: 2,
        policePresenceCount: 1,
        timeOfDay: 'night',
        priority: 'well_lit',
      }),
      hijackingRiskPercent: 21,
      crimeIndex: 27,
      streetLightingPercent: 91,
      hazardCount: 2,
      policePresenceCount: 1,
      recommended: false,
      aiAdvisories: [
        'Minor construction narrowing near Civic Viaduct (+4 min).',
        'High street lighting consistency (91%) across entire corridor.',
        'Avoids deep left-lane pothole cluster on Outer Ring.',
      ],
    },
    {
      id: 'route-fastest',
      name: 'Direct Bypass (High Risk)',
      summary:
        'Shortest distance by 1.3 km, but cuts directly through the unlit Bypass Junction 14 hijacking hotspot and heavy congestion.',
      originLabel: 'Current Location',
      destinationLabel: 'North Metro Safe Destination',
      origin: center,
      destination: dest,
      waypoints: [
        center,
        offset(-0.005, 0.012),
        offset(0.009, 0.022),
        offset(0.019, 0.024),
        dest,
      ],
      distanceKm: 6.1,
      durationMins: 14,
      safetyScore: computeRouteSafetyScore({
        hijackingRiskPercent: 76,
        crimeIndex: 68,
        streetLightingPercent: 31,
        hazardCount: 4,
        policePresenceCount: 0,
        timeOfDay: 'night',
        priority: 'balanced',
      }),
      hijackingRiskPercent: 76,
      crimeIndex: 68,
      streetLightingPercent: 31,
      hazardCount: 4,
      policePresenceCount: 0,
      recommended: false,
      aiAdvisories: [
        'Warning: Traverses 76% hijacking risk interchange with slow merge queue.',
        'Severe lighting deficit (31% lit) along eastern approach.',
        'Contains deep left-lane pothole cluster and stalled-freight traffic.',
      ],
    },
  ];

  return { hazards, lightingSegments, routes };
}

export const INITIAL_TRUSTED_CONTACTS: TrustedContact[] = [
  {
    id: 'contact-1',
    name: 'Naledi Mokoena',
    relationship: 'Spouse',
    phone: '+27 82 555 0148',
    shareEnabled: true,
    status: 'tracking',
    lastNotifiedAt: 'Active trip beacon',
  },
  {
    id: 'contact-2',
    name: 'David Khumalo',
    relationship: 'Brother',
    phone: '+27 83 555 0192',
    shareEnabled: true,
    status: 'tracking',
    lastNotifiedAt: 'Active trip beacon',
  },
  {
    id: 'contact-3',
    name: 'Priya Naidoo',
    relationship: 'Emergency Contact',
    phone: '+27 71 555 0174',
    shareEnabled: false,
    status: 'standby',
  },
];

export const INITIAL_OFFLINE_PACKS: OfflineCorridorPack[] = [
  {
    id: 'pack-metro-core',
    name: 'Active Metro Safety Corridor',
    regionLabel: 'Current GPS 25 km Radius',
    coverageRadiusKm: 25,
    sizeMb: 18.4,
    hazardSnapshotCount: 9,
    lightingSegmentsCount: 14,
    safeHavensCount: 11,
    downloaded: true,
    lastSyncedAt: 'Synced 6m ago',
  },
  {
    id: 'pack-airport-express',
    name: 'Airport & Eastern Freight Ring',
    regionLabel: 'Expressway R24 / N12 Belt',
    coverageRadiusKm: 40,
    sizeMb: 26.8,
    hazardSnapshotCount: 16,
    lightingSegmentsCount: 22,
    safeHavensCount: 14,
    downloaded: false,
    lastSyncedAt: null,
  },
  {
    id: 'pack-rural-north',
    name: 'Northern Low-Signal Highway Pack',
    regionLabel: 'Low-Connectivity Intercity Corridor',
    coverageRadiusKm: 85,
    sizeMb: 41.2,
    hazardSnapshotCount: 24,
    lightingSegmentsCount: 19,
    safeHavensCount: 9,
    downloaded: false,
    lastSyncedAt: null,
  },
];
