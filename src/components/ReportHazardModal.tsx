import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { HazardCategory, HazardSeverity, LatLngPoint, RoadHazard } from '../types/safety';
import { CATEGORY_ORDER, HAZARD_CATEGORIES } from './HazardBadgeMeta';

interface ReportHazardModalProps {
  open: boolean;
  userLocation: LatLngPoint;
  onClose: () => void;
  onSubmitHazard: (hazard: RoadHazard) => void;
}

export const ReportHazardModal: React.FC<ReportHazardModalProps> = ({
  open,
  userLocation,
  onClose,
  onSubmitHazard,
}) => {
  const [category, setCategory] = useState<HazardCategory>('pothole');
  const [severity, setSeverity] = useState<HazardSeverity>('high');
  const [title, setTitle] = useState('');
  const [corridorName, setCorridorName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !corridorName.trim()) {
      setError('Please enter both an incident title and road or corridor name.');
      return;
    }

    const jitterLat = (Math.random() - 0.5) * 0.004;
    const jitterLng = (Math.random() - 0.5) * 0.004;

    const newHazard: RoadHazard = {
      id: `haz-user-${Date.now()}`,
      category,
      severity,
      title: title.trim(),
      corridorName: corridorName.trim(),
      description:
        description.trim() ||
        `Driver-verified ${HAZARD_CATEGORIES[category].label.toLowerCase()} reported along ${corridorName.trim()}.`,
      position: {
        lat: Number((userLocation.lat + jitterLat).toFixed(5)),
        lng: Number((userLocation.lng + jitterLng).toFixed(5)),
      },
      radiusMeters:
        category === 'hijacking' || category === 'crime' ? 450 : undefined,
      hijackingProbability: category === 'hijacking' ? 68 : undefined,
      crimeIncidents24h: category === 'crime' ? 1 : undefined,
      lightingPercent: category === 'lighting' ? 15 : undefined,
      trafficDelayMins: category === 'traffic' ? 12 : undefined,
      reportedAt: 'Just now',
      verifiedCount: 1,
      source: 'driver_report',
    };

    onSubmitHazard(newHazard);
    setTitle('');
    setCorridorName('');
    setDescription('');
    setError(null);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="report-hazard-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="fixed inset-0 z-50 m-auto w-full max-w-lg bg-transparent p-4 backdrop:bg-black/75 backdrop:backdrop-blur-sm open:flex open:items-center open:justify-center"
    >
      <div className="w-full max-w-lg bg-[#111827] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h1
              id="report-hazard-title"
              className="text-base font-semibold text-white"
            >
              Report Real-Time Road Hazard
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Pinned near your current GPS ({userLocation.lat.toFixed(4)},{' '}
              {userLocation.lng.toFixed(4)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report hazard dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="hazard-category"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Hazard Type
              </label>
              <select
                id="hazard-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as HazardCategory)}
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              >
                {CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {HAZARD_CATEGORIES[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="hazard-severity"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Severity Level
              </label>
              <select
                id="hazard-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as HazardSeverity)}
                className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="critical">Critical (Immediate Danger)</option>
                <option value="high">High Risk</option>
                <option value="moderate">Moderate Caution</option>
                <option value="advisory">Advisory / Patrol Info</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="hazard-title"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Incident Headline
            </label>
            <input
              id="hazard-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Unlit pothole cluster on right lane"
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="hazard-corridor"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Road or Corridor Sector
            </label>
            <input
              id="hazard-corridor"
              type="text"
              value={corridorName}
              onChange={(e) => {
                setCorridorName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Northbound Arterial Ramp 3"
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="hazard-notes"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Safety Details (Optional)
            </label>
            <textarea
              id="hazard-notes"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Lane affected, lighting condition, or safe bypass advice..."
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
            >
              Publish Alert
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
