import type { HazardCategory, HazardSeverity } from '../types/safety';

export interface CategoryMeta {
  id: HazardCategory;
  label: string;
  shortLabel: string;
  hex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const HAZARD_CATEGORIES: Record<HazardCategory, CategoryMeta> = {
  hijacking: {
    id: 'hijacking',
    label: 'Hijacking Risk',
    shortLabel: 'Hijacking',
    hex: '#DC2626',
    bgClass: 'bg-red-600/15',
    textClass: 'text-red-400',
    borderClass: 'border-red-500/35',
  },
  crime: {
    id: 'crime',
    label: 'Crime Stats',
    shortLabel: 'Crime',
    hex: '#EA580C',
    bgClass: 'bg-orange-600/15',
    textClass: 'text-orange-400',
    borderClass: 'border-orange-500/35',
  },
  lighting: {
    id: 'lighting',
    label: 'Street Lighting',
    shortLabel: 'Lighting',
    hex: '#F59E0B',
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/35',
  },
  traffic: {
    id: 'traffic',
    label: 'Traffic',
    shortLabel: 'Traffic',
    hex: '#EAB308',
    bgClass: 'bg-yellow-500/15',
    textClass: 'text-yellow-300',
    borderClass: 'border-yellow-500/35',
  },
  pothole: {
    id: 'pothole',
    label: 'Potholes',
    shortLabel: 'Potholes',
    hex: '#A855F7',
    bgClass: 'bg-purple-500/15',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-500/35',
  },
  construction: {
    id: 'construction',
    label: 'Construction',
    shortLabel: 'Roadworks',
    hex: '#38BDF8',
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-500/35',
  },
  police: {
    id: 'police',
    label: 'Police Activity',
    shortLabel: 'Police',
    hex: '#10B981',
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/35',
  },
};

export const CATEGORY_ORDER: HazardCategory[] = [
  'hijacking',
  'crime',
  'lighting',
  'traffic',
  'pothole',
  'construction',
  'police',
];

export const SEVERITY_LABEL: Record<HazardSeverity, string> = {
  critical: 'Critical',
  high: 'High Risk',
  moderate: 'Moderate',
  advisory: 'Advisory',
};

export const SEVERITY_TEXT_CLASS: Record<HazardSeverity, string> = {
  critical: 'text-red-400',
  high: 'text-amber-300',
  moderate: 'text-slate-300',
  advisory: 'text-emerald-400',
};
