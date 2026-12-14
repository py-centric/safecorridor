import { useEffect, useMemo, useState } from 'react';
import type { RoutePriority, TimeOfDay } from './types/safety.ts';
import {
  calculateOfflineStorageMb,
  computeRouteSafetyScore,
  generate24HourForecast,
  generateCorridorTelemetry,
  INITIAL_OFFLINE_PACKS,
  SOUTH_AFRICA_REGIONS,
  WEATHER_SCENARIO_PRESETS,
} from './utils/safetyEngine.ts';
import { trackCookielessEvent } from './utils/pcAnalytics.ts';

type ThemeMode = 'light' | 'dark' | 'contrast';
type WeatherKey = keyof typeof WEATHER_SCENARIO_PRESETS;

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('pycentric_calm_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [regionId, setRegionId] = useState<string>(SOUTH_AFRICA_REGIONS[0]?.id ?? 'gauteng-jhb');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [priority, setPriority] = useState<RoutePriority>('safest');
  const [weatherKey, setWeatherKey] = useState<WeatherKey>('clear');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.calm = calmMode ? 'true' : 'false';
    try {
      window.localStorage.setItem('pycentric_calm_mode', String(calmMode));
    } catch {
      // ignore storage errors
    }
  }, [calmMode]);

  const activeRegion = useMemo(
    () => SOUTH_AFRICA_REGIONS.find((r) => r.id === regionId) ?? SOUTH_AFRICA_REGIONS[0],
    [regionId],
  );

  const weather = WEATHER_SCENARIO_PRESETS[weatherKey];

  const telemetry = useMemo(
    () => generateCorridorTelemetry(activeRegion.center),
    [activeRegion],
  );

  const scoredRoutes = useMemo(
    () =>
      telemetry.routes
        .map((route) => ({
          route,
          liveScore: computeRouteSafetyScore({
            hijackingRiskPercent: route.hijackingRiskPercent,
            crimeIndex: route.crimeIndex,
            streetLightingPercent: route.streetLightingPercent,
            hazardCount: route.hazardCount,
            policePresenceCount: route.policePresenceCount,
            timeOfDay,
            priority,
            weather,
          }),
        }))
        .sort((a, b) => b.liveScore - a.liveScore),
    [telemetry.routes, timeOfDay, priority, weather],
  );

  const forecast = useMemo(
    () => generate24HourForecast(telemetry.hazards, telemetry.lightingSegments, 6),
    [telemetry],
  );

  const offlineMb = useMemo(() => calculateOfflineStorageMb(INITIAL_OFFLINE_PACKS), []);

  return (
    <>
      <header className="sc-header">
        <div className="sc-header-inner">
          <div className="sc-brand">
            <div className="sc-logo" aria-hidden="true">SC</div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem' }}>SafeCorridor SA</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
                South African Corridor Risk Scoring, Night Lighting, Weather Surface &amp; Offline Packs
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <select
              aria-label="South African region"
              className="sc-select"
              value={regionId}
              onChange={(e) => {
                setRegionId(e.target.value);
                trackCookielessEvent('safecorridor', 'select_region');
              }}
            >
              {SOUTH_AFRICA_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <select
              aria-label="Time of day"
              className="sc-select"
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
            >
              <option value="day">Daylight</option>
              <option value="dusk">Dusk / Load-Shedding</option>
              <option value="night">Night Driving</option>
            </select>
            <select
              aria-label="Weather condition"
              className="sc-select"
              value={weatherKey}
              onChange={(e) => setWeatherKey(e.target.value as WeatherKey)}
            >
              {Object.entries(WEATHER_SCENARIO_PRESETS).map(([k, w]) => (
                <option key={k} value={k}>{w.label}</option>
              ))}
            </select>
            <select
              aria-label="Theme mode"
              className="sc-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
              <option value="contrast">High-Glare Contrast</option>
            </select>
            <button
              type="button"
              className="sc-select"
              style={{ cursor: 'pointer', fontWeight: 600 }}
              onClick={() => setCalmMode((prev) => !prev)}
              aria-pressed={calmMode}
            >
              {calmMode ? 'Calm: On' : 'Calm'}
            </button>
          </div>
        </div>
      </header>

      <main className="sc-main">
        <section className="sc-kpis" aria-label="Corridor risk metrics">
          <div className="card">
            <div className="kpi-label">Safest Corridor Score</div>
            <div className="kpi-val">{scoredRoutes[0]?.liveScore ?? 0} / 100</div>
            <div className="kpi-sub">{scoredRoutes[0]?.route.name ?? 'No route'}</div>
          </div>
          <div className="card">
            <div className="kpi-label">Active Corridor Hazards</div>
            <div className="kpi-val">{telemetry.hazards.length}</div>
            <div className="kpi-sub">{activeRegion.name} ({activeRegion.sapsClusterLabel})</div>
          </div>
          <div className="card">
            <div className="kpi-label">Safest Departure Window</div>
            <div className="kpi-val">{forecast.safestWindowLabel}</div>
            <div className="kpi-sub">Peak risk window: {forecast.peakRiskLabel}</div>
          </div>
          <div className="card">
            <div className="kpi-label">Offline Corridor Packs</div>
            <div className="kpi-val">{offlineMb.toFixed(1)} MB</div>
            <div className="kpi-sub">{INITIAL_OFFLINE_PACKS.length} cached SA corridor packs</div>
          </div>
        </section>

        <section className="sc-grid">
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>Scored Corridor Routes</h2>
              <select
                aria-label="Routing priority"
                className="sc-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as RoutePriority)}
              >
                <option value="safest">Priority: Safest Corridor</option>
                <option value="balanced">Priority: Balanced</option>
                <option value="fastest">Priority: Fastest ETA</option>
              </select>
            </div>
            <div className="sc-list">
              {scoredRoutes.map(({ route, liveScore }) => (
                <article key={route.id} className="sc-route">
                  <div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                      <strong>{route.name}</strong>
                      <span className="sc-badge">{route.distanceKm.toFixed(1)} km | {route.durationMins} min</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                      Lighting: {route.streetLightingPercent}% | Hijack risk: {route.hijackingRiskPercent}% | Patrols: {route.policePresenceCount}
                    </div>
                  </div>
                  <div className={liveScore >= 75 ? 'sc-score-hi' : liveScore >= 55 ? 'sc-score-md' : 'sc-score-lo'}>
                    {liveScore}/100
                  </div>
                </article>
              ))}
            </div>
          </div>

          <aside className="card">
            <h2 style={{ marginTop: 0 }}>Active Hazards &amp; Alerts</h2>
            <div className="sc-list">
              {telemetry.hazards.map((h) => (
                <div key={h.id} style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <strong>{h.title}</strong>
                    <span className="sc-badge">{h.severity}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                    {h.description}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </section>
      </main>
    </>
  );
}
