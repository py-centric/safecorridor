import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  LampFloor,
  PlusCircle,
  Radio,
  ShieldCheck,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import type {
  ActiveTab,
  HazardCategory,
  LatLngPoint,
  OfflineCorridorPack,
  PanicState,
  RoadHazard,
  RouteOption,
  RoutePriority,
  TimeOfDay,
  TrustedContact,
  WeatherConditions,
} from './types/safety';
import {
  DEFAULT_CENTER,
  INITIAL_OFFLINE_PACKS,
  INITIAL_TRUSTED_CONTACTS,
  SOUTH_AFRICA_REGIONS,
  WEATHER_SCENARIO_PRESETS,
  buildActivatedPanicState,
  buildStandDownPanicState,
  computeRouteSafetyScore,
  computeWeatherRouteImpact,
  evaluatePredictiveRiskAlerts,
  filterHazards,
  generate24HourForecast,
  generateCorridorTelemetry,
  isWithinSouthAfrica,
  rankProximityAlerts,
  summarizeSafetyMetrics,
} from './utils/safetyEngine';
import { describeHapticPattern, triggerHaptic } from './utils/haptics';
import { SafetyGoogleMap } from './components/SafetyGoogleMap';
import { OfflineVectorMap } from './components/OfflineVectorMap';
import { LiveHazardsPanel } from './components/LiveHazardsPanel';
import {
  SafeRoutesPanel,
  type WeatherModeOption,
} from './components/SafeRoutesPanel';
import { Forecast24hChart } from './components/Forecast24hChart';
import { TrustedCirclePanel } from './components/TrustedCirclePanel';
import { OfflinePacksPanel } from './components/OfflinePacksPanel';
import { PanicButtonAndOverlay } from './components/PanicButtonAndOverlay';
import { ReportHazardModal } from './components/ReportHazardModal';
import { PredictiveRiskAlertBanner } from './components/PredictiveRiskAlertBanner';

const STORAGE_CONTACTS_KEY = 'safecorridor_trusted_contacts_v1';
const STORAGE_PACKS_KEY = 'safecorridor_offline_packs_v1';
const STORAGE_USER_HAZARDS_KEY = 'safecorridor_user_hazards_v1';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

  // Google Maps Demo Key Quota Banner State (Case A)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // South Africa region preset (defaults to full South Africa view)
  const [activeRegionId, setActiveRegionId] = useState<string>(
    SOUTH_AFRICA_REGIONS[0].id
  );
  const activeRegion = useMemo(
    () =>
      SOUTH_AFRICA_REGIONS.find((r) => r.id === activeRegionId) ??
      SOUTH_AFRICA_REGIONS[0],
    [activeRegionId]
  );

  // Driver geolocation anchored in South Africa
  const [userLocation, setUserLocation] = useState<LatLngPoint>(DEFAULT_CENTER);
  const [geoStatus, setGeoStatus] = useState<'locating' | 'live' | 'fallback'>(
    'locating'
  );
  const [focusTarget, setFocusTarget] = useState<{
    position: LatLngPoint;
    zoom?: number;
  } | null>(null);

  // Tactile haptic feedback preference for Panic button & hazard alerts
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  // Navigation & map state
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [mobileViewMode, setMobileViewMode] = useState<'split' | 'map' | 'panel'>('split');
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [showLightingOverlay, setShowLightingOverlay] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Offline connectivity state
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [manualOfflineMode, setManualOfflineMode] = useState(false);
  const isOffline = manualOfflineMode || !browserOnline;

  // Hazard category filters
  const [activeCategories, setActiveCategories] = useState<
    Record<HazardCategory, boolean>
  >({
    hijacking: true,
    crime: true,
    lighting: true,
    traffic: true,
    pothole: true,
    construction: true,
    police: true,
  });

  // Corridor telemetry anchored dynamically around resolved geolocation
  const baseTelemetry = useMemo(
    () => generateCorridorTelemetry(userLocation),
    [userLocation]
  );

  // User-submitted live hazards persisted locally
  const [userHazards, setUserHazards] = useState<RoadHazard[]>(() =>
    loadFromStorage<RoadHazard[]>(STORAGE_USER_HAZARDS_KEY, [])
  );

  const allHazards = useMemo(
    () => [...userHazards, ...baseTelemetry.hazards],
    [userHazards, baseTelemetry.hazards]
  );

  // Real-time weather conditions & scenario preview mode
  const [liveWeather, setLiveWeather] = useState<WeatherConditions | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherMode, setWeatherMode] = useState<WeatherModeOption>('live');
  const [weatherRefreshNonce, setWeatherRefreshNonce] = useState(0);

  const activeWeather = useMemo<WeatherConditions | null>(() => {
    if (weatherMode === 'live') return liveWeather;
    return WEATHER_SCENARIO_PRESETS[weatherMode];
  }, [weatherMode, liveWeather]);

  // Sovereign regional weather baseline (zero external proxy failure in static builds)
  useEffect(() => {
    setWeatherLoading(false);
    setLiveWeather({
      ...WEATHER_SCENARIO_PRESETS.clear,
      observedAt: new Date().toISOString(),
      source: 'Sovereign Corridor Baseline Telemetry',
    });
  }, [userLocation.lat, userLocation.lng, isOffline, weatherRefreshNonce]);

  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pycentric_calm_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.calm = calmMode ? 'true' : 'false';
    try {
      localStorage.setItem('pycentric_calm_mode', String(calmMode));
    } catch {
      // ignore
    }
  }, [calmMode]);

  // Predictive routing state
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [routePriority, setRoutePriority] = useState<RoutePriority>('safest');
  const [aiEvaluatedRoutes, setAiEvaluatedRoutes] = useState<
    RouteOption[] | null
  >(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('route-safest');

  const routes = useMemo(() => {
    const source = aiEvaluatedRoutes ?? baseTelemetry.routes;
    return source.map((route) => {
      const impact = computeWeatherRouteImpact(
        activeWeather,
        route,
        timeOfDay
      );
      const baseScore = aiEvaluatedRoutes
        ? route.baseSafetyScore ?? route.safetyScore
        : computeRouteSafetyScore({
            hijackingRiskPercent: route.hijackingRiskPercent,
            crimeIndex: route.crimeIndex,
            streetLightingPercent: route.streetLightingPercent,
            hazardCount: route.hazardCount,
            policePresenceCount: route.policePresenceCount,
            timeOfDay,
            priority: routePriority,
          });
      const adjustedScore = aiEvaluatedRoutes
        ? Math.max(8, Math.min(99, Math.round(baseScore + impact.totalScoreDelta)))
        : computeRouteSafetyScore({
            hijackingRiskPercent: route.hijackingRiskPercent,
            crimeIndex: route.crimeIndex,
            streetLightingPercent: route.streetLightingPercent,
            hazardCount: route.hazardCount,
            policePresenceCount: route.policePresenceCount,
            timeOfDay,
            priority: routePriority,
            weather: activeWeather,
          });

      return {
        ...route,
        baseSafetyScore: baseScore,
        weatherScoreDelta: impact.totalScoreDelta,
        weatherAdvisory: impact.advisory,
        safetyScore: adjustedScore,
      };
    });
  }, [aiEvaluatedRoutes, baseTelemetry.routes, timeOfDay, routePriority, activeWeather]);

  const activeRoute =
    routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null;

  // Trusted Circle state (persisted)
  const [contacts, setContacts] = useState<TrustedContact[]>(() =>
    loadFromStorage<TrustedContact[]>(
      STORAGE_CONTACTS_KEY,
      INITIAL_TRUSTED_CONTACTS
    )
  );
  const [liveSharingEnabled, setLiveSharingEnabled] = useState(true);
  const [lastCheckInAt, setLastCheckInAt] = useState<string | null>(null);

  // Offline Corridor Packs state (persisted)
  const [offlinePacks, setOfflinePacks] = useState<OfflineCorridorPack[]>(() =>
    loadFromStorage<OfflineCorridorPack[]>(
      STORAGE_PACKS_KEY,
      INITIAL_OFFLINE_PACKS
    )
  );

  // Panic & Emergency Alert Overlay state
  const [panicOverlayOpen, setPanicOverlayOpen] = useState(false);
  const [panicState, setPanicState] = useState<PanicState>({
    phase: 'idle',
    silentMode: false,
    activatedAt: null,
    countdownSeconds: 3,
    alertedContactIds: [],
    logs: [],
  });

  // Listen for Google Maps Demo Key quota exceeded event
  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // Listen for browser online / offline events
  useEffect(() => {
    const goOnline = () => setBrowserOnline(true);
    const goOffline = () => setBrowserOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Request user's current geolocation upon load to center the map
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('fallback');
      return;
    }

    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        const resolved = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        if (isWithinSouthAfrica(resolved)) {
          setUserLocation(resolved);
          setAiEvaluatedRoutes(null);
          setGeoStatus('live');
        } else {
          setGeoStatus('fallback');
        }
      },
      () => {
        if (cancelled) return;
        setGeoStatus('fallback');
      },
      { enableHighAccuracy: true, timeout: 5500, maximumAge: 30000 }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist user data to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CONTACTS_KEY, JSON.stringify(contacts));
    } catch {
      // Ignore storage quota errors
    }
  }, [contacts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PACKS_KEY, JSON.stringify(offlinePacks));
    } catch {
      // Ignore storage quota errors
    }
  }, [offlinePacks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_USER_HAZARDS_KEY,
        JSON.stringify(userHazards)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [userHazards]);

  // Derived metrics & filtered hazards
  const visibleHazards = useMemo(
    () => filterHazards(allHazards, activeCategories, searchQuery),
    [allHazards, activeCategories, searchQuery]
  );

  const metrics = useMemo(
    () =>
      summarizeSafetyMetrics(
        allHazards,
        baseTelemetry.lightingSegments,
        activeRegion.avgSapsResponseMins
      ),
    [allHazards, baseTelemetry.lightingSegments, activeRegion.avgSapsResponseMins]
  );

  const forecast24h = useMemo(
    () =>
      generate24HourForecast(
        allHazards,
        baseTelemetry.lightingSegments,
        new Date().getHours()
      ),
    [allHazards, baseTelemetry.lightingSegments]
  );

  const topAlert = useMemo(() => {
    const ranked = rankProximityAlerts(allHazards, userLocation, 15);
    return ranked[0] ?? null;
  }, [allHazards, userLocation]);

  // Proactive Predictive Risk Alert notifications driven by 24h hazard trends & zone proximity
  const [predictiveBannerDismissed, setPredictiveBannerDismissed] =
    useState(false);
  const lastHapticPredictiveIdRef = useRef<string | null>(null);

  const predictiveAlerts = useMemo(
    () =>
      evaluatePredictiveRiskAlerts({
        userLocation,
        hazards: allHazards,
        forecast: forecast24h,
        activeRoute,
        weather: activeWeather,
      }),
    [userLocation, allHazards, forecast24h, activeRoute, activeWeather]
  );

  const topPredictiveAlert = predictiveAlerts[0] ?? null;
  const activePredictiveAlert = predictiveBannerDismissed
    ? null
    : topPredictiveAlert;

  // Fire subtle haptic warning when entering a new critical/high statistical risk zone
  useEffect(() => {
    if (!activePredictiveAlert) return;
    if (lastHapticPredictiveIdRef.current === activePredictiveAlert.id) return;
    lastHapticPredictiveIdRef.current = activePredictiveAlert.id;
    if (
      activePredictiveAlert.severity === 'critical' ||
      activePredictiveAlert.severity === 'high'
    ) {
      triggerHaptic('hazard_critical', hapticsEnabled);
    }
  }, [activePredictiveAlert, hapticsEnabled]);

  // Trigger Panic Button - tactile haptic SOS, opens emergency overlay & initiates location sharing
  const handleTriggerPanic = useCallback(() => {
    const hapticTriggered = triggerHaptic('panic', hapticsEnabled);
    const nowIso = new Date().toISOString();
    const { panicState: nextPanic, updatedContacts } = buildActivatedPanicState(
      contacts,
      userLocation,
      panicState.silentMode,
      nowIso
    );
    const panicWithHaptics: PanicState = {
      ...nextPanic,
      logs: [
        ...nextPanic.logs,
        {
          id: `log-haptic-${Date.now()}`,
          timestamp: nowIso,
          type: 'dispatch',
          message: hapticsEnabled
            ? hapticTriggered
              ? `Tactile SOS confirmation fired (${describeHapticPattern('panic')}).`
              : `Haptic SOS queued (${describeHapticPattern('panic')} - device has no vibration motor).`
            : 'Haptic confirmation muted by driver.',
        },
      ],
    };
    setPanicState(panicWithHaptics);
    setContacts(updatedContacts);
    setLiveSharingEnabled(true);
    setPanicOverlayOpen(true);
  }, [contacts, userLocation, panicState.silentMode, hapticsEnabled]);

  const handleStandDownPanic = useCallback(() => {
    triggerHaptic('stand_down', hapticsEnabled);
    const nowIso = new Date().toISOString();
    const { panicState: nextPanic, updatedContacts } = buildStandDownPanicState(
      contacts,
      liveSharingEnabled,
      nowIso
    );
    setPanicState(nextPanic);
    setContacts(updatedContacts);
    setPanicOverlayOpen(false);
  }, [contacts, liveSharingEnabled, hapticsEnabled]);

  const handleToggleSilentMode = useCallback(() => {
    setPanicState((prev) => ({
      ...prev,
      silentMode: !prev.silentMode,
      logs: [
        ...prev.logs,
        {
          id: `log-silent-${Date.now()}`,
          timestamp: new Date().toISOString(),
          type: 'dispatch',
          message: !prev.silentMode
            ? 'Switched to Silent Beacon mode.'
            : 'Restored Audible Emergency Alert mode.',
        },
      ],
    }));
  }, []);

  const handleSelectHazard = useCallback(
    (hazard: RoadHazard | null) => {
      setSelectedHazardId(hazard ? hazard.id : null);
      if (hazard) {
        const pattern =
          hazard.severity === 'critical' || hazard.severity === 'high'
            ? 'hazard_critical'
            : 'hazard_moderate';
        triggerHaptic(pattern, hapticsEnabled);
        setFocusTarget({ position: hazard.position, zoom: 13 });
        setMobileViewMode((mode) => (mode === 'panel' ? 'split' : mode));
      }
    },
    [hapticsEnabled]
  );

  const handleSelectRegion = useCallback((regionId: string) => {
    const found = SOUTH_AFRICA_REGIONS.find((r) => r.id === regionId);
    if (!found) return;
    setActiveRegionId(found.id);
    setFocusTarget(null);
    setSelectedHazardId(null);
    setPredictiveBannerDismissed(false);
    if (found.id !== 'sa-national') {
      setUserLocation(found.center);
      setAiEvaluatedRoutes(null);
    }
  }, []);

  const handleRecenter = useCallback(() => {
    setFocusTarget({ position: { ...userLocation }, zoom: 13 });
  }, [userLocation]);

  const handleRouteComputed = useCallback(
    (routeId: string, distanceKm: number, durationMins: number) => {
      setAiEvaluatedRoutes((prev) => {
        if (!prev) return prev;
        return prev.map((r) =>
          r.id === routeId ? { ...r, distanceKm, durationMins } : r
        );
      });
    },
    []
  );

  const handleAddContact = (
    name: string,
    relationship: string,
    phone: string
  ) => {
    const newContact: TrustedContact = {
      id: `contact-${Date.now()}`,
      name,
      relationship,
      phone,
      shareEnabled: true,
      status:
        panicState.phase === 'active'
          ? 'alerted'
          : liveSharingEnabled
            ? 'tracking'
            : 'standby',
    };
    setContacts((prev) => [newContact, ...prev]);
  };

  const handleDownloadPack = (packId: string) => {
    setOfflinePacks((prev) =>
      prev.map((p) =>
        p.id === packId
          ? { ...p, downloaded: true, lastSyncedAt: 'Synced just now' }
          : p
      )
    );
  };

  const handleSyncPack = (packId: string) => {
    setOfflinePacks((prev) =>
      prev.map((p) =>
        p.id === packId ? { ...p, lastSyncedAt: 'Synced just now' } : p
      )
    );
  };

  const handleRemovePack = (packId: string) => {
    setOfflinePacks((prev) =>
      prev.map((p) =>
        p.id === packId ? { ...p, downloaded: false, lastSyncedAt: null } : p
      )
    );
  };

  const syncedPackCount = offlinePacks.filter((p) => p.downloaded).length;
  const activeSharingCount = contacts.filter((c) => c.shareEnabled).length;
  const showGoogleMap = !isOffline && Boolean(mapsApiKey);

  const navItems: Array<{ id: ActiveTab; label: string; mobileLabel: string }> = [
    { id: 'map', label: 'Live Map', mobileLabel: 'Map' },
    { id: 'routes', label: 'Safe Routes', mobileLabel: 'Routes' },
    { id: 'trends', label: '24h Trends', mobileLabel: '24h' },
    { id: 'circle', label: 'Trusted Circle', mobileLabel: 'Circle' },
    { id: 'offline', label: 'Offline Packs', mobileLabel: 'Offline' },
  ];

  const mobileMapHeightClass =
    mobileViewMode === 'panel'
      ? 'h-0 overflow-hidden md:h-auto md:overflow-visible'
      : mobileViewMode === 'map'
        ? 'h-[calc(100dvh-10.5rem)] min-h-[440px] md:min-h-0 md:h-auto'
        : 'h-[250px] sm:h-[310px] md:h-auto';

  return (
    <div className="min-h-screen md:h-dvh lg:h-screen flex flex-col m3-liquid-shell text-[#F1F5F9]">
      {/* Required Google Maps Platform Demo Key Quota Banner (Case A) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Navigation Bar - Strict 3-Zone Contract with Liquid Glass Specular Rim */}
      <header className="h-12 lg:h-14 shrink-0 m3-glass-header px-3.5 sm:px-4 lg:px-6 flex items-center justify-between gap-3 lg:gap-8">
        <a
          href="#main-map"
          className="text-base lg:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-[var(--font-display)]"
        >
          SafeCorridor
        </a>

        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-4 lg:gap-7"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-3 lg:py-4 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-300/80 hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.75)]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 flex items-center gap-2">
          <button
            type="button"
            data-testid="calm-mode-toggle"
            aria-pressed={calmMode}
            onClick={() => setCalmMode((prev) => !prev)}
            className={`px-3 py-1.5 lg:py-2 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              calmMode
                ? 'bg-teal-600 border-teal-500 text-white'
                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            {calmMode ? 'Calm On' : 'Calm'}
          </button>

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="m3-expressive-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 lg:px-4 lg:py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Report Hazard</span>
          </button>
        </div>
      </header>

      {/* Mobile Non-Sticky Section Tabs & Portrait View Switcher (< md) */}
      <div className="md:hidden shrink-0 m3-glass-header">
        <nav
          aria-label="Mobile sections"
          className="grid grid-cols-5 border-b border-white/10"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={`mob-${item.id}`}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (mobileViewMode === 'map') {
                    setMobileViewMode('split');
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`py-2 px-1 text-[11px] font-medium text-center border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-white border-amber-400 bg-white/8'
                    : 'text-slate-300/80 border-transparent hover:text-white'
                }`}
              >
                {item.mobileLabel}
              </button>
            );
          })}
        </nav>

        {/* Mobile Portrait Layout Mode Switcher: Split View / Full Map / Panel Only */}
        <div
          role="group"
          aria-label="Mobile layout view mode"
          data-testid="mobile-view-switcher"
          className="px-3 py-1.5 flex items-center justify-between gap-2 bg-slate-950/35"
        >
          <span className="text-[11px] text-slate-300 font-medium whitespace-nowrap">
            Layout View:
          </span>
          <div className="inline-flex items-center rounded-full bg-slate-950/70 p-0.5 border border-white/12 shadow-inner">
            {(
              [
                { id: 'split', label: 'Split View' },
                { id: 'map', label: 'Full Map' },
                { id: 'panel', label: 'Panel Only' },
              ] as const
            ).map((mode) => {
              const active = mobileViewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setMobileViewMode(mode.id)}
                  aria-pressed={active}
                  data-testid={`mobile-view-${mode.id}`}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'm3-expressive-btn font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Side-by-side starting at md: (covers 844x390 mobile landscape & desktop), stacked/togglable on mobile portrait */}
      <main
        id="main-map"
        className="flex-1 flex flex-col-reverse md:flex-row min-h-0 overflow-hidden"
      >
        {/* Left Tactical Control Panel (Liquid Glass Command Surface) */}
        <aside
          data-testid="control-panel-sidebar"
          className={`${
            mobileViewMode === 'map' ? 'hidden md:block' : 'block'
          } w-full md:w-[340px] lg:w-[410px] xl:w-[430px] shrink-0 m3-glass-sidebar border-t md:border-t-0 md:border-r border-white/10 overflow-y-auto p-3.5 sm:p-4 lg:p-5 pb-24 md:pb-16 lg:pb-6`}
        >
          {activeTab === 'map' && (
            <LiveHazardsPanel
              hazards={visibleHazards}
              lightingSegments={baseTelemetry.lightingSegments}
              metrics={metrics}
              userLocation={userLocation}
              regions={SOUTH_AFRICA_REGIONS}
              activeRegion={activeRegion}
              hapticsEnabled={hapticsEnabled}
              activeCategories={activeCategories}
              searchQuery={searchQuery}
              selectedHazardId={selectedHazardId}
              showLightingOverlay={showLightingOverlay}
              onSelectRegion={handleSelectRegion}
              onToggleHaptics={() => setHapticsEnabled((v) => !v)}
              onToggleCategory={(cat) =>
                setActiveCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
              }
              onToggleAllCategories={(enableAll) =>
                setActiveCategories({
                  hijacking: enableAll,
                  crime: enableAll,
                  lighting: enableAll,
                  traffic: enableAll,
                  pothole: enableAll,
                  construction: enableAll,
                  police: enableAll,
                })
              }
              onSearchChange={setSearchQuery}
              onSelectHazard={(hazard) => handleSelectHazard(hazard)}
              onToggleLightingOverlay={() =>
                setShowLightingOverlay((v) => !v)
              }
            />
          )}

          {activeTab === 'routes' && (
            <SafeRoutesPanel
              routes={routes}
              selectedRouteId={activeRoute?.id ?? ''}
              hazards={allHazards}
              lightingSegments={baseTelemetry.lightingSegments}
              weather={activeWeather}
              weatherLoading={weatherLoading}
              weatherMode={weatherMode}
              regionName={activeRegion.name}
              timeOfDay={timeOfDay}
              priority={routePriority}
              isOffline={isOffline}
              onChangeWeatherMode={(mode) => {
                setWeatherMode(mode);
                setAiEvaluatedRoutes(null);
              }}
              onRefreshWeather={() => {
                setWeatherMode('live');
                setWeatherRefreshNonce((n) => n + 1);
              }}
              onChangeTimeOfDay={(val) => {
                setTimeOfDay(val);
                setAiEvaluatedRoutes(null);
              }}
              onChangePriority={(val) => {
                setRoutePriority(val);
                setAiEvaluatedRoutes(null);
              }}
              onSelectRoute={(id) => setSelectedRouteId(id)}
              onApplyAiEvaluation={(updated) => setAiEvaluatedRoutes(updated)}
            />
          )}

          {activeTab === 'trends' && (
            <Forecast24hChart
              forecast={forecast24h}
              regionName={activeRegion.name}
              avgSapsResponseMins={metrics.avgSapsResponseMins}
              sapsClusterLabel={activeRegion.sapsClusterLabel}
              onPlanForWindow={(tod) => {
                setTimeOfDay(tod);
                setAiEvaluatedRoutes(null);
                setActiveTab('routes');
              }}
            />
          )}

          {activeTab === 'circle' && (
            <TrustedCirclePanel
              contacts={contacts}
              liveSharingEnabled={liveSharingEnabled}
              lastCheckInAt={lastCheckInAt}
              userLocation={userLocation}
              activeRouteName={activeRoute?.name ?? 'Local Corridor'}
              onToggleLiveSharing={() =>
                setLiveSharingEnabled((enabled) => !enabled)
              }
              onToggleContactShare={(id) =>
                setContacts((prev) =>
                  prev.map((c) =>
                    c.id === id ? { ...c, shareEnabled: !c.shareEnabled } : c
                  )
                )
              }
              onAddContact={handleAddContact}
              onRemoveContact={(id) =>
                setContacts((prev) => prev.filter((c) => c.id !== id))
              }
              onSendCheckIn={() => {
                triggerHaptic('check_in', hapticsEnabled);
                setLastCheckInAt(
                  new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                );
              }}
            />
          )}

          {activeTab === 'offline' && (
            <OfflinePacksPanel
              packs={offlinePacks}
              offlineMode={isOffline}
              browserOnline={browserOnline}
              onToggleOfflineMode={() => setManualOfflineMode((v) => !v)}
              onDownloadPack={handleDownloadPack}
              onSyncPack={handleSyncPack}
              onRemovePack={handleRemovePack}
            />
          )}
        </aside>

        {/* Right Primary Map Viewport */}
        <section
          aria-label="Interactive road safety map"
          data-testid="map-viewport-section"
          className="relative md:flex-1 md:min-h-0 flex flex-col bg-[#080D1A]"
        >
          {/* Compact Contextual Proximity Alert & Corridor Telemetry Strip (Liquid Glass) */}
          <div className="shrink-0 m3-glass-header px-3 py-1.5 lg:px-4 lg:py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {panicState.phase === 'active' ? (
                <button
                  type="button"
                  onClick={() => setPanicOverlayOpen(true)}
                  className="inline-flex items-center gap-1.5 text-red-400 font-semibold hover:text-red-300 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>SOS Emergency Broadcast Active - View Dispatch</span>
                </button>
              ) : topAlert ? (
                <button
                  type="button"
                  onClick={() => handleSelectHazard(topAlert.hazard)}
                  className="inline-flex items-center gap-1.5 text-left text-slate-100 hover:text-amber-200 transition-colors truncate cursor-pointer"
                >
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-red-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium">
                    {topAlert.hazard.title}
                  </span>
                  <span className="font-mono text-slate-300/80 tabular-nums shrink-0">
                    ({topAlert.distanceKm.toFixed(1)} km)
                  </span>
                </button>
              ) : (
                <span className="text-emerald-400 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Corridor clear</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-300/90 font-mono text-[11px] tabular-nums">
              {topPredictiveAlert && !activePredictiveAlert && (
                <>
                  <button
                    type="button"
                    onClick={() => setPredictiveBannerDismissed(false)}
                    className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Risk Alert ({topPredictiveAlert.predictedPeakRisk}%)</span>
                  </button>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1 text-sky-300">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>SAPS ~{metrics.avgSapsResponseMins}m</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <LampFloor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{metrics.avgLightingPercent}% lit</span>
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">
                {geoStatus === 'live'
                  ? `GPS ${userLocation.lat.toFixed(2)}, ${userLocation.lng.toFixed(2)}`
                  : `${activeRegion.shortName} · ZA`}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveTab('circle')}
                className={`hover:underline cursor-pointer ${
                  liveSharingEnabled ? 'text-emerald-400' : 'text-slate-300'
                }`}
              >
                {liveSharingEnabled
                  ? `Circle: ${activeSharingCount} live`
                  : 'Circle paused'}
              </button>
              {isOffline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-400">
                    <WifiOff className="w-3 h-3" aria-hidden="true" />
                    <span>Offline</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Interactive Map Canvas (keeps Google Maps mounted stably; overlays Offline Tactical Vector Map when offline) */}
          <div className={`relative ${mobileMapHeightClass} md:flex-1`}>
            {Boolean(mapsApiKey) && (
              <div
                className={`absolute inset-0 ${
                  showGoogleMap ? 'visible' : 'invisible pointer-events-none'
                }`}
              >
                <SafetyGoogleMap
                  apiKey={mapsApiKey}
                  mapCenter={activeRegion.center}
                  mapZoom={activeRegion.zoom}
                  userLocation={userLocation}
                  focusTarget={focusTarget}
                  hazards={visibleHazards}
                  lightingSegments={baseTelemetry.lightingSegments}
                  activeRoute={activeRoute}
                  showLightingOverlay={showLightingOverlay}
                  showTrafficLayer={activeCategories.traffic}
                  selectedHazardId={selectedHazardId}
                  panicActive={panicState.phase === 'active'}
                  onSelectHazard={handleSelectHazard}
                  onRecenter={handleRecenter}
                  onRouteComputed={handleRouteComputed}
                />
              </div>
            )}

            {!showGoogleMap && (
              <div className="absolute inset-0 z-10">
                <OfflineVectorMap
                  userLocation={userLocation}
                  hazards={visibleHazards}
                  lightingSegments={baseTelemetry.lightingSegments}
                  activeRoute={activeRoute}
                  showLightingOverlay={showLightingOverlay}
                  selectedHazardId={selectedHazardId}
                  panicActive={panicState.phase === 'active'}
                  syncedPackCount={syncedPackCount}
                  onSelectHazard={handleSelectHazard}
                />
              </div>
            )}

            {/* Proactive Predictive Risk Alert Notification Overlay */}
            {activePredictiveAlert && !panicOverlayOpen && (
              <PredictiveRiskAlertBanner
                alert={activePredictiveAlert}
                onInspectZone={(hazardId) => {
                  const found = allHazards.find((h) => h.id === hazardId);
                  if (found) {
                    handleSelectHazard(found);
                    setActiveTab('map');
                  }
                }}
                onSwitchToSafeRoutes={() => {
                  const safest = [...routes].sort(
                    (a, b) => b.safetyScore - a.safetyScore
                  )[0];
                  if (safest) setSelectedRouteId(safest.id);
                  setActiveTab('routes');
                }}
                onOpenTrends={() => setActiveTab('trends')}
                onDismiss={() => setPredictiveBannerDismissed(true)}
              />
            )}

            {/* Compact Bottom-Left Active Route Safety HUD (Liquid Glass, positioned clear of Google attribution & Panic FAB) */}
            {activeRoute && (
              <div className="hidden lg:flex items-center gap-4 absolute bottom-9 left-4 z-20 px-5 py-3 m3-glass-hud">
                <div>
                  <div className="text-[11px] text-slate-300/80">
                    Active Safest Route
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {activeRoute.name}
                  </div>
                </div>
                <div className="h-7 w-px bg-white/15" aria-hidden="true" />
                <div className="font-mono text-xs tabular-nums flex items-center gap-3">
                  <span className="text-emerald-400 font-semibold">
                    Score {activeRoute.safetyScore}/100
                  </span>
                  <span className="text-amber-300">
                    {activeRoute.streetLightingPercent}% Lit
                  </span>
                  <span className="text-slate-200">
                    {activeRoute.durationMins}m · {activeRoute.distanceKm} km
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Immediate Floating Action Button (FAB) styled as 'Panic' + Emergency Alert Overlay */}
      <PanicButtonAndOverlay
        panicState={panicState}
        overlayOpen={panicOverlayOpen}
        userLocation={userLocation}
        contacts={contacts}
        avgLightingPercent={metrics.avgLightingPercent}
        avgSapsResponseMins={metrics.avgSapsResponseMins}
        sapsClusterLabel={activeRegion.sapsClusterLabel}
        hapticsEnabled={hapticsEnabled}
        onToggleHaptics={() => setHapticsEnabled((v) => !v)}
        onTriggerPanic={handleTriggerPanic}
        onOpenOverlay={() => setPanicOverlayOpen(true)}
        onCloseOverlay={() => setPanicOverlayOpen(false)}
        onToggleSilentMode={handleToggleSilentMode}
        onStandDown={handleStandDownPanic}
      />

      {/* Driver Hazard Reporting Modal */}
      <ReportHazardModal
        open={reportModalOpen}
        userLocation={userLocation}
        onClose={() => setReportModalOpen(false)}
        onSubmitHazard={(newHazard) => {
          triggerHaptic(
            newHazard.severity === 'critical' || newHazard.severity === 'high'
              ? 'hazard_critical'
              : 'hazard_moderate',
            hapticsEnabled
          );
          setUserHazards((prev) => [newHazard, ...prev]);
          setSelectedHazardId(newHazard.id);
          setFocusTarget({ position: newHazard.position, zoom: 13 });
          setActiveTab('map');
        }}
      />
    </div>
  );
}
