import React from 'react';
import {
  Check,
  Download,
  HardDrive,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { OfflineCorridorPack } from '../types/safety';
import { calculateOfflineStorageMb } from '../utils/safetyEngine';

interface OfflinePacksPanelProps {
  packs: OfflineCorridorPack[];
  offlineMode: boolean;
  browserOnline: boolean;
  onToggleOfflineMode: () => void;
  onDownloadPack: (packId: string) => void;
  onSyncPack: (packId: string) => void;
  onRemovePack: (packId: string) => void;
}

export const OfflinePacksPanel: React.FC<OfflinePacksPanelProps> = ({
  packs,
  offlineMode,
  browserOnline,
  onToggleOfflineMode,
  onDownloadPack,
  onSyncPack,
  onRemovePack,
}) => {
  const totalMb = calculateOfflineStorageMb(packs);
  const downloadedCount = packs.filter((p) => p.downloaded).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-white">
          Offline Map Access
        </h2>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          Cache corridor hazard zones, hijacking hotspots, street lighting
          outages, and safe havens locally for low-signal highway areas.
        </p>
      </div>

      {/* Offline Mode Switcher */}
      <div className="p-4 rounded-xl bg-[#0D1526] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              {offlineMode ? (
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              ) : (
                <Wifi className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              )}
              <span>{offlineMode ? 'Offline Vector Map Active' : 'Online Live Map Active'}</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {!browserOnline
                ? 'Network disconnected - automatically using cached safety map.'
                : offlineMode
                  ? 'Viewing cached corridor geometry with zero cellular data usage.'
                  : 'Switch to Offline Mode anytime to test or use cached corridor maps.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={offlineMode}
            aria-label="Toggle Offline Map Mode"
            onClick={onToggleOfflineMode}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors cursor-pointer ${
              offlineMode
                ? 'bg-amber-500 border-amber-300'
                : 'bg-slate-800 border-slate-600'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                offlineMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300 font-mono tabular-nums">
          <span className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>{totalMb} MB cached locally</span>
          </span>
          <span>
            {downloadedCount} / {packs.length} packs ready
          </span>
        </div>
      </div>

      {/* Corridor Packs */}
      <div className="space-y-2.5">
        {packs.map((pack) => (
          <div
            key={pack.id}
            className="p-4 rounded-xl bg-[#0D1526] border border-slate-800 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">
                  {pack.name}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {pack.regionLabel} ·{' '}
                  <span className="font-mono tabular-nums">
                    {pack.coverageRadiusKm} km radius
                  </span>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-300 tabular-nums shrink-0">
                {pack.sizeMb} MB
              </span>
            </div>

            <div className="text-xs text-slate-400 font-mono tabular-nums flex flex-wrap gap-x-3 gap-y-1">
              <span>{pack.hazardSnapshotCount} hazards</span>
              <span>·</span>
              <span>{pack.lightingSegmentsCount} lighting zones</span>
              <span>·</span>
              <span>{pack.safeHavensCount} safe havens</span>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">
                {pack.downloaded ? (
                  <span className="text-emerald-400 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{pack.lastSyncedAt || 'Cached offline'}</span>
                  </span>
                ) : (
                  'Not downloaded'
                )}
              </span>

              <div className="flex items-center gap-2">
                {pack.downloaded ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onSyncPack(pack.id)}
                      aria-label={`Sync ${pack.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      <span>Sync</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemovePack(pack.id)}
                      aria-label={`Remove offline pack ${pack.name}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDownloadPack(pack.id)}
                    aria-label={`Download offline pack ${pack.name}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
