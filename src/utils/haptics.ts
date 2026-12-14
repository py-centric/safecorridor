export type HapticPatternName =
  | 'panic'
  | 'stand_down'
  | 'hazard_critical'
  | 'hazard_moderate'
  | 'check_in';

export const HAPTIC_PATTERNS: Record<HapticPatternName, number[]> = {
  // Urgent SOS triple-pulse pattern for immediate emergency confirmation
  panic: [220, 80, 220, 80, 380],
  // Calm double pulse when standing down emergency
  stand_down: [60, 70, 60],
  // Sharp double pulse for critical / high-risk hijacking or crime alerts
  hazard_critical: [140, 60, 140],
  // Crisp single tactile confirmation for moderate/advisory alerts
  hazard_moderate: [55],
  // Brief reassurance pulse for trusted circle check-in
  check_in: [45, 50, 45],
};

export interface HapticResult {
  triggered: boolean;
  supported: boolean;
  patternName: HapticPatternName;
  pattern: number[];
}

type VibrateHost = {
  vibrate?: (pattern: number | number[]) => boolean;
  userActivation?: { hasBeenActive: boolean };
};

/**
 * Check if the current browser/device supports the Web Vibration API.
 */
export function isHapticsSupported(host?: VibrateHost): boolean {
  const nav =
    host ?? (typeof navigator !== 'undefined' ? (navigator as VibrateHost) : undefined);
  return typeof nav?.vibrate === 'function';
}

/**
 * Trigger a calibrated haptic vibration pattern if enabled and supported.
 * Gracefully no-ops on unsupported desktop browsers or before user activation without throwing.
 */
export function triggerHaptic(
  patternName: HapticPatternName,
  enabled = true,
  host?: VibrateHost
): HapticResult {
  const pattern = HAPTIC_PATTERNS[patternName];
  const nav =
    host ?? (typeof navigator !== 'undefined' ? (navigator as VibrateHost) : undefined);
  const supported = typeof nav?.vibrate === 'function';
  const activationBlocked =
    !host &&
    typeof nav?.userActivation !== 'undefined' &&
    nav.userActivation.hasBeenActive === false;

  if (!enabled || !supported || !nav?.vibrate || activationBlocked) {
    return {
      triggered: false,
      supported,
      patternName,
      pattern,
    };
  }

  try {
    const ok = nav.vibrate(pattern);
    return {
      triggered: Boolean(ok !== false),
      supported: true,
      patternName,
      pattern,
    };
  } catch {
    return {
      triggered: false,
      supported,
      patternName,
      pattern,
    };
  }
}

/**
 * Human-readable description of a haptic pattern for accessibility & incident logs.
 */
export function describeHapticPattern(patternName: HapticPatternName): string {
  switch (patternName) {
    case 'panic':
      return 'Triple-pulse SOS haptic alert';
    case 'stand_down':
      return 'Double-tap stand-down confirmation';
    case 'hazard_critical':
      return 'High-priority double-pulse hazard warning';
    case 'hazard_moderate':
      return 'Single-tap advisory confirmation';
    case 'check_in':
      return 'Safe check-in tactile confirmation';
  }
}
