import type {
  RoadHazard,
  RouteOption,
  RoutePriority,
  TimeOfDay,
  WeatherConditions,
} from '../types/safety.ts';
import {
  computeRouteSafetyScore,
  computeWeatherRouteImpact,
} from '../utils/safetyEngine.ts';

export interface CorridorLightingSummary {
  avgLightingPercent: number;
  darkCorridorCount?: number;
}

export interface RouteRiskPredictionRequest {
  originLabel: string;
  destinationLabel: string;
  timeOfDay: TimeOfDay;
  priority: RoutePriority;
  hazards: ReadonlyArray<RoadHazard>;
  lightingSummary: CorridorLightingSummary;
  weather?: WeatherConditions;
  candidateRoutes: ReadonlyArray<RouteOption>;
}

export interface RouteRiskEvaluation {
  routeId: string;
  safetyScore: number;
  reasoning: string;
  advisories: string[];
}

export interface RouteRiskPredictionResult {
  providerId: string;
  generatedAt: string;
  recommendedRouteId: string;
  executiveSummary: string;
  nightVisibilityNote: string;
  routeEvaluations: RouteRiskEvaluation[];
}

/**
 * Provider-agnostic hexagonal port replacing vendor-coupled /api/ai/predict-route
 * LLM calls with sovereign LLM, rule-based, or local ONNX route-risk predictors.
 */
export interface RouteRiskPredictionPort {
  predictRouteRisk(
    request: RouteRiskPredictionRequest
  ): Promise<RouteRiskPredictionResult>;
}

/**
 * Deterministic offline route-risk predictor grounded in SafeCorridor's local
 * telemetry, street-lighting, and weather-impact scoring engine.
 */
export function createDeterministicRouteRiskPredictor(
  nowIso: () => string = () => new Date().toISOString()
): RouteRiskPredictionPort {
  return {
    async predictRouteRisk(
      request: RouteRiskPredictionRequest
    ): Promise<RouteRiskPredictionResult> {
      const origin = request.originLabel.trim();
      const destination = request.destinationLabel.trim();
      if (!origin || !destination) {
        throw new Error('Both originLabel and destinationLabel are required for route prediction.');
      }
      if (request.candidateRoutes.length === 0) {
        throw new Error('At least one candidate route is required for route prediction.');
      }

      const evaluations: RouteRiskEvaluation[] = request.candidateRoutes.map((route) => {
        const safetyScore = computeRouteSafetyScore({
          hijackingRiskPercent: route.hijackingRiskPercent,
          crimeIndex: route.crimeIndex,
          streetLightingPercent: route.streetLightingPercent,
          hazardCount: route.hazardCount,
          policePresenceCount: route.policePresenceCount,
          timeOfDay: request.timeOfDay,
          priority: request.priority,
          weather: request.weather,
        });

        const advisories: string[] = [];
        if (route.hijackingRiskPercent >= 50) {
          advisories.push(
            `Elevated hijacking corridor risk (${route.hijackingRiskPercent}%): keep doors locked and maintain rolling clearance at junctions.`
          );
        }
        if (request.timeOfDay !== 'day' && route.streetLightingPercent < 60) {
          advisories.push(
            `Low street lighting coverage (${route.streetLightingPercent}%): rely on high-beam discipline where safe and monitor dark intersections.`
          );
        }
        if (request.weather) {
          const impact = computeWeatherRouteImpact(
            request.weather,
            {
              streetLightingPercent: route.streetLightingPercent,
              hazardCount: route.hazardCount,
              hijackingRiskPercent: route.hijackingRiskPercent,
            },
            request.timeOfDay
          );
          if (impact.advisory) {
            advisories.push(impact.advisory);
          }
        }
        if (advisories.length === 0) {
          advisories.push(
            'Maintain standard corridor vigilance and active trusted-circle telemetry sharing.'
          );
        }

        return {
          routeId: route.id,
          safetyScore,
          reasoning: `${route.name} scores ${safetyScore}/100 under ${request.timeOfDay} conditions (${route.streetLightingPercent}% lit, ${route.hijackingRiskPercent}% hijack risk, ${route.policePresenceCount} patrol units).`,
          advisories,
        };
      });

      const ranked = [...evaluations].sort((a, b) => b.safetyScore - a.safetyScore);
      const best = ranked[0];
      const bestRoute =
        request.candidateRoutes.find((r) => r.id === best.routeId) ??
        request.candidateRoutes[0];

      return {
        providerId: 'safecorridor-deterministic-v1',
        generatedAt: nowIso(),
        recommendedRouteId: best.routeId,
        executiveSummary: `${bestRoute.name} is the safest corridor from ${origin} to ${destination} with a ${best.safetyScore}/100 composite safety score. It balances ${bestRoute.streetLightingPercent}% street lighting with ${bestRoute.policePresenceCount} active patrol units.`,
        nightVisibilityNote: `Average corridor street lighting is ${Math.round(request.lightingSummary.avgLightingPercent)}% across ${request.hazards.length} active telemetry hazards.`,
        routeEvaluations: evaluations,
      };
    },
  };
}
