import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildDayCalendar,
  buildSummary,
  clearAccessToken,
  getAccessToken,
  getSettings,
  saveSettings,
  setAccessToken,
} from './api.js';

describe('api service helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('saves only non-sensitive settings', () => {
    saveSettings({
      username: 'alice',
      password: 'secret',
      database: 'AxleInfo',
      grantType: 'password',
      integrated: 'N',
      tokenExpiry: 123,
      accessToken: 'token',
    });

    const settings = getSettings();
    expect(settings.username).toBe('alice');
    expect(settings.database).toBe('AxleInfo');
    expect(settings.password).toBeUndefined();
    expect(settings.accessToken).toBeUndefined();
  });

  it('stores access token in session storage', () => {
    setAccessToken('abc123');
    expect(getAccessToken()).toBe('abc123');
    clearAccessToken();
    expect(getAccessToken()).toBe('');
  });

  it('builds summary for weekday attendance', () => {
    const entries = [
      { TransDate: '2026-04-13', RegHours: 8, OvtHours: 0 },
      { TransDate: '2026-04-14', RegHours: 8, OvtHours: 0 },
    ];
    const summary = buildSummary(entries, '2026-04-13', '2026-04-17');
    expect(summary.totalDays).toBe(5);
    expect(summary.filledDays).toBe(2);
    expect(summary.missingDays).toBe(3);
    expect(summary.totalHours).toBe(16);
  });

  it('creates missing/partial/submitted day calendar states', () => {
    const entries = [
      { TransDate: '2026-04-13', RegHours: 8, OvtHours: 0 },
      { TransDate: '2026-04-14', RegHours: 6, OvtHours: 0 },
    ];
    const days = buildDayCalendar(entries, '2026-04-13', '2026-04-15');
    expect(days).toHaveLength(3);
    expect(days[0].status).toBe('submitted');
    expect(days[1].status).toBe('partial');
    expect(days[2].status).toBe('missing');
  });
});
