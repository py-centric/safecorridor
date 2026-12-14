import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CENTER,
  INITIAL_OFFLINE_PACKS,
  INITIAL_TRUSTED_CONTACTS,
  SOUTH_AFRICA_CENTER,
  SOUTH_AFRICA_REGIONS,
  WEATHER_SCENARIO_PRESETS,
  buildActivatedPanicState,
  buildStandDownPanicState,
  calculateDistanceKm,
  calculateOfflineStorageMb,
  computeRouteSafetyScore,
  computeWeatherRouteImpact,
  deriveRoadSurface,
  evaluatePredictiveRiskAlerts,
  filterHazards,
  generate24HourForecast,
  generateCorridorTelemetry,
  isWithinSouthAfrica,
  rankProximityAlerts,
  summarizeSafetyMetrics,
} from './safetyEngine.ts';
import type { HazardCategory } from '../types/safety.ts';

test('computeRouteSafetyScore penalizes night lighting deficit and hijacking risk', () => {
  const safeScore = computeRouteSafetyScore({
    hijackingRiskPercent: 12,
    crimeIndex: 15,
    streetLightingPercent: 95,
    hazardCount: 1,
    policePresenceCount: 2,
    timeOfDay: 'night',
    priority: 'safest',
  });

  const riskyScore = computeRouteSafetyScore({
    hijackingRiskPercent: 78,
    crimeIndex: 70,
    streetLightingPercent: 20,
    hazardCount: 4,
    policePresenceCount: 0,
    timeOfDay: 'night',
    priority: 'safest',
  });

  assert.ok(safeScore >= 85, `Expected safeScore >= 85, got ${safeScore}`);
  assert.ok(riskyScore <= 40, `Expected riskyScore <= 40, got ${riskyScore}`);
  assert.ok(safeScore > riskyScore);
});

test('nighttime amplifies unlit street penalty compared to daytime', () => {
  const dayScore = computeRouteSafetyScore({
    hijackingRiskPercent: 20,
    crimeIndex: 20,
    streetLightingPercent: 15,
    hazardCount: 1,
    policePresenceCount: 0,
    timeOfDay: 'day',
    priority: 'well_lit',
  });

  const nightScore = computeRouteSafetyScore({
    hijackingRiskPercent: 20,
    crimeIndex: 20,
    streetLightingPercent: 15,
    hazardCount: 1,
    policePresenceCount: 0,
    timeOfDay: 'night',
    priority: 'well_lit',
  });

  assert.ok(dayScore > nightScore);
});

test('generateCorridorTelemetry anchors hazards around custom geolocation', () => {
  const capeTown = { lat: -33.9249, lng: 18.4241 };
  const { hazards, lightingSegments, routes } = generateCorridorTelemetry(capeTown);

  assert.ok(hazards.length >= 8);
  assert.ok(lightingSegments.length === 3);
  assert.ok(routes.length === 3);

  for (const h of hazards) {
    const dist = calculateDistanceKm(capeTown, h.position);
    assert.ok(dist < 10, `Expected hazard ${h.id} within 10km of user, got ${dist}`);
  }
});

test('filterHazards filters accurately by category and search query', () => {
  const { hazards } = generateCorridorTelemetry(DEFAULT_CENTER);
  const onlyHijacking: Record<HazardCategory, boolean> = {
    hijacking: true,
    crime: false,
    traffic: false,
    pothole: false,
    construction: false,
    police: false,
    lighting: false,
  };

  const filtered = filterHazards(hazards, onlyHijacking);
  assert.equal(filtered.length, 2);
  assert.ok(filtered.every((h) => h.category === 'hijacking'));

  const searchFiltered = filterHazards(hazards, onlyHijacking, 'bypass');
  assert.equal(searchFiltered.length, 1);
});

test('rankProximityAlerts orders critical hazards before lower severities', () => {
  const { hazards } = generateCorridorTelemetry(DEFAULT_CENTER);
  const ranked = rankProximityAlerts(hazards, DEFAULT_CENTER, 15);
  assert.ok(ranked.length > 0);
  assert.equal(ranked[0].hazard.severity, 'critical');
});

test('summarizeSafetyMetrics calculates totals, lighting average, and SAPS response time', () => {
  const { hazards, lightingSegments } = generateCorridorTelemetry(DEFAULT_CENTER);
  const summary = summarizeSafetyMetrics(hazards, lightingSegments, 14);
  assert.equal(summary.activeHazards, hazards.length);
  assert.equal(summary.peakHijackingProbability, 76);
  assert.equal(summary.nearbyPoliceUnits, 2);
  assert.equal(summary.crimeIncidents24h, 13);
  assert.equal(summary.avgLightingPercent, Math.round((95 + 64 + 18) / 3));
  assert.equal(summary.avgSapsResponseMins, 12);
});

test('panic activation alerts enabled contacts and logs GPS coordinates, stand-down resets cleanly', () => {
  const now = '2026-12-02T22:00:00.000Z';
  const { panicState, updatedContacts } = buildActivatedPanicState(
    INITIAL_TRUSTED_CONTACTS,
    DEFAULT_CENTER,
    false,
    now
  );

  assert.equal(panicState.phase, 'active');
  assert.equal(panicState.alertedContactIds.length, 2);
  assert.equal(
    updatedContacts.filter((c) => c.status === 'alerted').length,
    2
  );
  assert.ok(panicState.logs.some((l) => l.message.includes('-26.20410')));

  const stoodDown = buildStandDownPanicState(updatedContacts, true, now);
  assert.equal(stoodDown.panicState.phase, 'idle');
  assert.equal(
    stoodDown.updatedContacts.filter((c) => c.status === 'tracking').length,
    2
  );
});

test('calculateOfflineStorageMb sums only downloaded corridor packs', () => {
  assert.equal(calculateOfflineStorageMb(INITIAL_OFFLINE_PACKS), 18.4);
  const allDownloaded = INITIAL_OFFLINE_PACKS.map((p) => ({
    ...p,
    downloaded: true,
  }));
  assert.equal(calculateOfflineStorageMb(allDownloaded), 86.4);
});

test('isWithinSouthAfrica validates South African vs international coordinates', () => {
  assert.equal(isWithinSouthAfrica(SOUTH_AFRICA_CENTER), true);
  assert.equal(isWithinSouthAfrica({ lat: -33.9249, lng: 18.4241 }), true);
  assert.equal(isWithinSouthAfrica({ lat: 37.7749, lng: -122.4194 }), false);
  assert.ok(SOUTH_AFRICA_REGIONS.every((r) => r.avgSapsResponseMins >= 10));
});

test('generate24HourForecast produces 24 hourly points with valid safest and peak windows', () => {
  const { hazards, lightingSegments } = generateCorridorTelemetry(DEFAULT_CENTER);
  const forecast = generate24HourForecast(hazards, lightingSegments, 6);
  assert.equal(forecast.points.length, 24);
  assert.ok(forecast.safestAvgRisk < forecast.peakRiskScore);
  assert.ok(forecast.safestWindowLabel.includes('-'));
  assert.ok(forecast.nightLowLightHours > 0);
});

test('deriveRoadSurface maps weather conditions to accurate surface states', () => {
  assert.equal(deriveRoadSurface('clear', 0, 16), 'dry');
  assert.equal(deriveRoadSurface('rain', 3.5, 5), 'wet');
  assert.equal(deriveRoadSurface('storm', 12, 2), 'hydroplane_risk');
  assert.equal(deriveRoadSurface('fog', 0, 0.7), 'low_visibility');
});

test('computeWeatherRouteImpact penalizes fog & storm more severely on unlit and high-hazard routes', () => {
  const litSmooth = { streetLightingPercent: 95, hazardCount: 1, hijackingRiskPercent: 14 };
  const darkPothole = { streetLightingPercent: 25, hazardCount: 4, hijackingRiskPercent: 70 };

  const clearImpact = computeWeatherRouteImpact(WEATHER_SCENARIO_PRESETS.clear, darkPothole, 'night');
  assert.equal(clearImpact.totalScoreDelta, 0);
  assert.equal(clearImpact.advisory, null);

  const fogLit = computeWeatherRouteImpact(WEATHER_SCENARIO_PRESETS.fog, litSmooth, 'night');
  const fogDark = computeWeatherRouteImpact(WEATHER_SCENARIO_PRESETS.fog, darkPothole, 'night');
  assert.ok(fogLit.totalScoreDelta < 0);
  assert.ok(fogDark.totalScoreDelta < fogLit.totalScoreDelta);

  const stormDark = computeWeatherRouteImpact(WEATHER_SCENARIO_PRESETS.storm, darkPothole, 'night');
  assert.ok(stormDark.surfacePenalty > fogDark.surfacePenalty);
  assert.ok(stormDark.hazardMultiplier > 1.2);
});

test('computeRouteSafetyScore adjusts downward when adverse weather is active', () => {
  const baseParams = {
    hijackingRiskPercent: 22,
    crimeIndex: 24,
    streetLightingPercent: 75,
    hazardCount: 2,
    policePresenceCount: 1,
    timeOfDay: 'night' as const,
    priority: 'safest' as const,
  };
  const clearScore = computeRouteSafetyScore({
    ...baseParams,
    weather: WEATHER_SCENARIO_PRESETS.clear,
  });
  const rainScore = computeRouteSafetyScore({
    ...baseParams,
    weather: WEATHER_SCENARIO_PRESETS.rain,
  });
  const stormScore = computeRouteSafetyScore({
    ...baseParams,
    weather: WEATHER_SCENARIO_PRESETS.storm,
  });

  assert.ok(clearScore > rainScore, `Expected clear (${clearScore}) > rain (${rainScore})`);
  assert.ok(rainScore > stormScore, `Expected rain (${rainScore}) > storm (${stormScore})`);
});

test('evaluatePredictiveRiskAlerts flags nearby escalating and peak-risk zones from 24h trends', () => {
  const { hazards, lightingSegments, routes } = generateCorridorTelemetry(DEFAULT_CENTER);

  // Evening rush hour (19:00) -> peak_active critical alert near Junction 14
  const eveningForecast = generate24HourForecast(hazards, lightingSegments, 19);
  const eveningAlerts = evaluatePredictiveRiskAlerts({
    userLocation: DEFAULT_CENTER,
    hazards,
    forecast: eveningForecast,
    activeRoute: routes[2],
    weather: WEATHER_SCENARIO_PRESETS.rain,
  });

  assert.ok(eveningAlerts.length > 0);
  assert.equal(eveningAlerts[0].severity, 'critical');
  assert.equal(eveningAlerts[0].trendDirection, 'peak_active');
  assert.ok(eveningAlerts[0].currentZoneRisk >= 70);

  // Late afternoon (16:00) -> risk escalating toward 18:00-19:00
  const afternoonForecast = generate24HourForecast(hazards, lightingSegments, 16);
  const afternoonAlerts = evaluatePredictiveRiskAlerts({
    userLocation: DEFAULT_CENTER,
    hazards,
    forecast: afternoonForecast,
  });
  assert.ok(afternoonAlerts.length > 0);
  assert.ok(afternoonAlerts[0].predictedPeakRisk > afternoonAlerts[0].currentZoneRisk);

  // Far away driver outside geofence receives no alerts
  const farAlerts = evaluatePredictiveRiskAlerts({
    userLocation: { lat: -33.9249, lng: 18.4241 },
    hazards,
    forecast: eveningForecast,
    geofenceRadiusKm: 3.5,
  });
  assert.equal(farAlerts.length, 0);
});

