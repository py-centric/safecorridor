import { describe, expect, test } from 'bun:test';
import {
  buildPageviewPayload,
  sanitizeAnalyticsPath,
  trackCookielessEvent,
} from './pcAnalytics.ts';

describe('pcAnalytics cookieless beacon', () => {
  test('strips query strings, fragments, emails, and 13-digit SA IDs', () => {
    expect(sanitizeAnalyticsPath('/view/user@example.com/9001015009087?token=secret#top')).toBe(
      '/view/[redacted]/[redacted]',
    );
  });

  test('builds PageviewSendRequest-compatible payload with zero revenue default', () => {
    const payload = buildPageviewPayload('pycentric-app', 'pageview', '/home?utm=1', 'app.pycentric.co.za', null);
    expect(payload).toEqual({
      website_id: 'pycentric-app',
      url: '/home',
      hostname: 'app.pycentric.co.za',
      event_name: 'pageview',
      referrer: null,
      revenue_zar_cents: 0,
    });
  });

  test('emits zero network calls when no analytics endpoint is configured', () => {
    expect(trackCookielessEvent('pycentric-app', 'pageview')).toBe(false);
  });
});
