import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CENTER,
  WEATHER_SCENARIO_PRESETS,
  generateCorridorTelemetry,
  summarizeSafetyMetrics,
} from '../utils/safetyEngine.ts';
import {
  createDeterministicRouteRiskPredictor,
  type RouteRiskPredictionPort,
} from './routeRiskPredictionPort.ts';

test('RouteRiskPredictionPort ranks safest corridor without vendor AI coupling', async () => {
  const predictor: RouteRiskPredictionPort = createDeterministicRouteRiskPredictor(
    () => '2026-12-06T08:00:00.000Z'
  );
  const { hazards, lightingSegments, routes } = generateCorridorTelemetry(DEFAULT_CENTER);
  const metrics = summarizeSafetyMetrics(hazards, lightingSegments, 21);

  const result = await predictor.predictRouteRisk({
    originLabel: 'Johannesburg CBD',
    destinationLabel: 'Sandton Central',
    timeOfDay: 'night',
    priority: 'safest',
    hazards,
    lightingSummary: {
      avgLightingPercent: metrics.avgLightingPercent,
      darkCorridorCount: lightingSegments.filter((s) => s.status === 'outage').length,
    },
    weather: WEATHER_SCENARIO_PRESETS.rain,
    candidateRoutes: routes,
  });

  assert.equal(result.providerId, 'safecorridor-deterministic-v1');
  assert.equal(result.generatedAt, '2026-12-06T08:00:00.000Z');
  assert.equal(result.routeEvaluations.length, routes.length);
  const recommendedEval = result.routeEvaluations.find(
    (e) => e.routeId === result.recommendedRouteId
  );
  assert.ok(recommendedEval);
  const maxScore = Math.max(...result.routeEvaluations.map((e) => e.safetyScore));
  assert.equal(recommendedEval.safetyScore, maxScore);
  assert.ok(result.executiveSummary.includes('Johannesburg CBD'));
  assert.ok(result.nightVisibilityNote.includes('%'));
});

test('RouteRiskPredictionPort validates required origin/destination and routes', async () => {
  const predictor = createDeterministicRouteRiskPredictor();
  await assert.rejects(
    () =>
      predictor.predictRouteRisk({
        originLabel: '  ',
        destinationLabel: 'Sandton',
        timeOfDay: 'day',
        priority: 'balanced',
        hazards: [],
        lightingSummary: { avgLightingPercent: 80 },
        candidateRoutes: [],
      }),
    /required/
  );
});
