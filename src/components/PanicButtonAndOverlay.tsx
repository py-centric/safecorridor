import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  PhoneCall,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LatLngPoint, PanicState, TrustedContact } from '../types/safety';

interface PanicButtonAndOverlayProps {
  panicState: PanicState;
  overlayOpen: boolean;
  userLocation: LatLngPoint;
  contacts: TrustedContact[];
  avgLightingPercent: number;
  avgSapsResponseMins: number;
  sapsClusterLabel: string;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  onTriggerPanic: () => void;
  onOpenOverlay: () => void;
  onCloseOverlay: () => void;
  onToggleSilentMode: () => void;
  onStandDown: () => void;
}

function formatElapsed(isoStart: string | null, tick: number): string {
  if (!isoStart) return '00:00';
  void tick;
  const elapsedSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoStart).getTime()) / 1000)
  );
  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export const PanicButtonAndOverlay: React.FC<PanicButtonAndOverlayProps> = ({
  panicState,
  overlayOpen,
  userLocation,
  contacts,
  avgLightingPercent,
  avgSapsResponseMins,
  sapsClusterLabel,
  hapticsEnabled,
  onToggleHaptics,
  onTriggerPanic,
  onOpenOverlay,
  onCloseOverlay,
  onToggleSilentMode,
  onStandDown,
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (panicState.phase !== 'active') return;
    const interval = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(interval);
  }, [panicState.phase]);

  const isActive = panicState.phase === 'active';
  const alertedContacts = contacts.filter((c) => c.status === 'alerted');

  return (
    <>
      {/* Floating Action Button (FAB) styled as Material 3 Expressive Extended Squircle Panic button */}
      <button
        type="button"
        onClick={isActive ? onOpenOverlay : onTriggerPanic}
        aria-label={
          isActive
            ? 'Emergency Alert Active - Open Panic Overlay'
            : 'Panic - Trigger Emergency Alert and Share Live Location'
        }
        data-testid="panic-fab"
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 m3-panic-fab flex items-center gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5 font-semibold text-xs sm:text-sm tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
      >
        <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">
          {isActive ? 'SOS Active' : 'Panic'}
        </span>
      </button>

      {/* Full Emergency Alert Overlay (Material 3 Expressive Liquid Glass Dialog) */}
      {overlayOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="panic-overlay-heading"
          data-testid="panic-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xl p-2.5 sm:p-4 overflow-y-auto"
        >
          <div className="w-full max-w-2xl max-h-[92dvh] m3-glass-hud rounded-[28px] border border-red-400/45 overflow-y-auto my-auto">
            {/* Emergency Header */}
            <div className="bg-gradient-to-r from-red-950/80 via-red-900/55 to-slate-900/75 border-b border-red-400/30 px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-red-500/25 border border-red-300/40 flex items-center justify-center shrink-0 shadow-inner">
                  <Radio className="w-5 h-5 text-red-200" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="panic-overlay-heading"
                    className="text-lg font-bold text-white leading-tight"
                  >
                    Emergency Alert Active
                  </h2>
                  <p className="text-xs text-red-200/90 mt-0.5 tabular-nums">
                    Live GPS sharing initiated · Elapsed{' '}
                    <span className="font-mono font-semibold">
                      {formatElapsed(panicState.activatedAt, tick)}
                    </span>{' '}
                    · {alertedContacts.length} trusted{' '}
                    {alertedContacts.length === 1 ? 'contact' : 'contacts'} notified
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseOverlay}
                aria-label="Minimize emergency alert overlay to map"
                className="p-2 rounded-full text-red-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Live Telemetry Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 m3-glass-card p-4">
                <div>
                  <div className="text-xs text-slate-300/80">Live Coordinates</div>
                  <div className="text-sm font-mono font-semibold text-white mt-1 tabular-nums flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" aria-hidden="true" />
                    <span>
                      {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-amber-300 mt-1 tabular-nums">
                    {avgLightingPercent}% street lighting nearby
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-300/80 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>Avg SAPS Response</span>
                  </div>
                  <div
                    data-testid="panic-saps-eta"
                    className="text-sm font-mono font-semibold text-sky-300 mt-1 tabular-nums"
                  >
                    ~{avgSapsResponseMins} min arrival
                  </div>
                  <div className="text-[11px] text-slate-300/75 mt-1 truncate" title={sapsClusterLabel}>
                    {sapsClusterLabel}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-300/80">Alert &amp; Tactile Mode</div>
                  <div className="mt-1 flex flex-col gap-1.5 items-start">
                    <button
                      type="button"
                      onClick={onToggleSilentMode}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100 hover:text-amber-300 cursor-pointer"
                    >
                      {panicState.silentMode ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                          <span>Silent Beacon On</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                          <span>Audible Alert On</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleHaptics}
                      aria-pressed={hapticsEnabled}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-emerald-300 cursor-pointer"
                    >
                      <Vibrate
                        className={`w-3.5 h-3.5 ${
                          hapticsEnabled ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{hapticsEnabled ? 'Haptics Active' : 'Haptics Muted'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Trusted Circle Live Dispatch Confirmation */}
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-2.5">
                  Trusted Circle Receiving Live Location
                </h3>
                <div className="divide-y divide-white/10 m3-glass-card overflow-hidden">
                  {contacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {contact.name}
                        </div>
                        <div className="text-xs text-slate-300/80">
                          {contact.relationship} ·{' '}
                          <span className="font-mono tabular-nums">{contact.phone}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`text-xs font-medium ${
                            contact.status === 'alerted'
                              ? 'text-red-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {contact.status === 'alerted'
                            ? 'SOS Sent · Live Tracking'
                            : 'Standby'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Emergency Dispatch Reference Numbers */}
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-2">
                  Direct Emergency Services
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { label: 'SAPS Flying Squad', number: '10111' },
                    { label: 'Ambulance / Rescue', number: '10177' },
                    { label: 'Mobile Emergency', number: '112' },
                  ].map((svc) => (
                    <a
                      key={svc.label}
                      href={`tel:${svc.number.split(' ')[0]}`}
                      className="m3-tonal-btn flex items-center justify-between px-4 py-3"
                    >
                      <div>
                        <div className="text-xs text-slate-300/80">{svc.label}</div>
                        <div className="text-sm font-mono font-semibold text-white tabular-nums">
                          {svc.number}
                        </div>
                      </div>
                      <PhoneCall className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Dispatch Timeline Log */}
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-2">
                  Live Incident Dispatch Log
                </h3>
                <ul className="max-h-32 overflow-y-auto space-y-1.5 m3-glass-card p-3.5 text-xs text-slate-200">
                  {panicState.logs.map((entry) => (
                    <li key={entry.id} className="flex items-start gap-2">
                      <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      <span>{entry.message}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Footer */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={onCloseOverlay}
                  className="m3-tonal-btn px-5 py-2.5 rounded-full text-xs font-medium text-slate-100 cursor-pointer"
                >
                  Keep Broadcasting on Map
                </button>
                <button
                  type="button"
                  onClick={onStandDown}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Stand Down - I Am Safe</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
