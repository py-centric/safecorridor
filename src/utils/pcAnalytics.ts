// Cookieless POPIA-compliant analytics beacon aligned with zero-cookie PageviewSendRequest schema.
// Zero cookies, zero PII query parameters, and zero network traffic when no endpoint is configured.

export interface CookielessAnalyticsPayload {
  website_id: string;
  url: string;
  hostname: string;
  event_name: string;
  referrer: string | null;
  revenue_zar_cents: number;
}

declare global {
  interface Window {
    __PC_ANALYTICS_ENDPOINT__?: string;
  }
}

export function sanitizeAnalyticsPath(rawPath: string): string {
  const withoutHash = rawPath.split('#')[0] ?? '/';
  const withoutQuery = withoutHash.split('?')[0] ?? '/';
  const cleaned = withoutQuery
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted]')
    .replace(/\b\d{13}\b/g, '[redacted]');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export function resolveAnalyticsEndpoint(): string {
  if (typeof window !== 'undefined' && typeof window.__PC_ANALYTICS_ENDPOINT__ === 'string') {
    return window.__PC_ANALYTICS_ENDPOINT__.trim();
  }
  if (typeof document !== 'undefined') {
    const meta = document.querySelector('meta[name="pc-analytics-endpoint"]');
    const content = meta?.getAttribute('content')?.trim() ?? '';
    if (content) return content;
  }
  return '';
}

export function buildPageviewPayload(
  websiteId: string,
  eventName = 'pageview',
  rawPath = typeof window !== 'undefined' ? window.location.pathname : '/',
  hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost',
  referrer = typeof document !== 'undefined' && document.referrer ? document.referrer.split('?')[0] : null,
): CookielessAnalyticsPayload {
  return {
    website_id: websiteId,
    url: sanitizeAnalyticsPath(rawPath),
    hostname: hostname || 'localhost',
    event_name: eventName,
    referrer,
    revenue_zar_cents: 0,
  };
}

export function trackCookielessEvent(websiteId: string, eventName = 'pageview'): boolean {
  const endpoint = resolveAnalyticsEndpoint();
  if (!endpoint) {
    return false;
  }
  const payload = buildPageviewPayload(websiteId, eventName);
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      return navigator.sendBeacon(endpoint, blob);
    }
    if (typeof fetch === 'function') {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
      }).catch(() => {});
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
