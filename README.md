# SafeCorridor Road Safety Navigation Engine (`stash/geospatial/safecorridor`)

South African corridor safety scoring, night street-lighting risk weighting, real-time weather surface impact modeling, 24-hour predictive hazard alerts, offline corridor pack sizing, trusted-circle SOS state transitions, and browser-guarded haptic feedback utilities.

## Component Inventory

| Path | Purpose | Runtime Scope |
|---|---|---|
| `index.ts` | Pure ESM barrel exporting types, ports, safety engine, and haptics | Universal |
| `src/types/safety.ts` | Domain types (`RoadHazard`, `LightingSegment`, `RouteOption`, `WeatherConditions`, `PredictiveRiskAlert`, `PanicState`, `OfflineCorridorPack`) | Universal |
| `src/ports/routeRiskPredictionPort.ts` | Provider-agnostic `RouteRiskPredictionPort` + offline deterministic `createDeterministicRouteRiskPredictor` replacing vendor AI `/api/ai/predict-route` | Universal |
| `src/utils/safetyEngine.ts` | SA regions/bounds, Haversine distance, route safety scorer, weather road-surface impact, 24h forecast, proximity & predictive alerts, panic state transitions | Universal |
| `src/utils/haptics.ts` | Browser-guarded Web Vibration API patterns (`panic`, `stand_down`, `hazard_critical`, `hazard_moderate`, `check_in`) | Universal / Browser |
| `src/utils/safetyEngine.test.ts` | 14 unit tests covering scoring, lighting penalties, SA bounds, weather impact, 24h forecast, predictive alerts, and panic state | Node Test |
| `src/utils/haptics.test.ts` | 3 unit tests covering vibration pattern dispatch, disabled guard, and unsupported host fallback | Node Test |
| `src/ports/routeRiskPredictionPort.test.ts` | 2 unit tests covering `RouteRiskPredictionPort` ranking and input validation | Node Test |

## Usage Example

```ts
import {
  DEFAULT_CENTER,
  WEATHER_SCENARIO_PRESETS,
  createDeterministicRouteRiskPredictor,
  generateCorridorTelemetry,
  summarizeSafetyMetrics,
} from './index.ts';

const { hazards, lightingSegments, routes } = generateCorridorTelemetry(DEFAULT_CENTER);
const metrics = summarizeSafetyMetrics(hazards, lightingSegments, 21);
const predictor = createDeterministicRouteRiskPredictor();

const evaluation = await predictor.predictRouteRisk({
  originLabel: 'Johannesburg CBD',
  destinationLabel: 'Sandton Central',
  timeOfDay: 'night',
  priority: 'safest',
  hazards,
  lightingSummary: { avgLightingPercent: metrics.avgLightingPercent },
  weather: WEATHER_SCENARIO_PRESETS.rain,
  candidateRoutes: routes,
});

console.log(evaluation.recommendedRouteId, evaluation.executiveSummary);
```

## Integration & Graduation Plan

- **Disposition**: `consolidate`
- **Target Repositories**:
  - `L3_ventures/tsumbora` (sovereign safety & travel intelligence corridors)
  - `L2_domain_engines/pc_geo_intel` (safety-weighted corridor routing namespace)
  - `L1_core_platform/pc_poi_map` (hazard & street-lighting overlay contracts)
  - `L1_core_platform/pc_offline_pack` (offline corridor pack manifest & sizing)
  - `L2_domain_engines/pc_safety_pulse` (panic state machine, trusted circle, and haptics)
- **AI Decoupling**: Implement `RouteRiskPredictionPort` via sovereign Litestar `:8096` / Ollama or deterministic baseline adapters.

## Constitutional Compliance

- **Typography (`[INV-TYPOGRAPHY]`)**: Zero `U+2014` em-dashes and zero `U+2013` en-dashes.
- **Sovereign AI**: Zero vendor GenAI SDK imports, zero cloud generative REST URLs, zero proprietary model literals.
- **License Posture**: `proprietary-commercial`.
- **Erasable TypeScript**: Explicit `.ts` relative imports, `import type`, zero `enum`.

## Verification

```bash
node --experimental-strip-types --test \
  stash/geospatial/safecorridor/src/utils/*.test.ts \
  stash/geospatial/safecorridor/src/ports/*.test.ts
node --experimental-strip-types -e "import('./stash/geospatial/safecorridor/index.ts').then(m => console.log(Object.keys(m).length))"
```
