import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    configure: vi.fn().mockResolvedValue(undefined),
    keys: vi.fn().mockResolvedValue({ keys: [] }),
    get: vi.fn().mockResolvedValue({ value: null }),
    set: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
  },
}));

import { DataStore, refreshCount } from './datastore';

describe('DataStore', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('transitions site state from normal to unknown when server stops responding', async () => {
    vi.useFakeTimers();
    const store = new DataStore();
    store.list = [
      {
        id: 'site-1',
        name: 'Test Site',
        url: 'http://localhost:8080',
        user: 'admin',
        password: 'password',
        loc: '',
        serverType: 'neo',
      },
    ];

    let serverUp = true;
    const mockFetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (!serverUp) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          });
        });
      }
      if (url.endsWith('/api/login')) {
        return {
          status: 200,
          json: async () => ({ token: 'neo-token' }),
        };
      }
      if (url.endsWith('/api/nodes')) {
        return {
          status: 200,
          json: async () => [{ ID: 'n1', State: 'normal' }],
        };
      }
      return { status: 404 };
    });
    vi.stubGlobal('fetch', mockFetch);

    // 1. Server is running -> normal
    await store.checkOneSite(0);
    expect(store.getState('site-1')).toBe('normal');

    // 2. Server goes down (unresponsive) -> transitions to unknown after timeout
    serverUp = false;
    const prevCount = get(refreshCount);
    const downPromise = store.checkOneSite(0);
    // 10s for cached api.get('/api/nodes') + 10s for re-login attempt
    await vi.advanceTimersByTimeAsync(20000);
    await downPromise;

    expect(store.getState('site-1')).toBe('unknown');
    expect(get(refreshCount)).toBeGreaterThan(prevCount);
  });

  it('ignores out-of-range index in checkOneSite', async () => {
    const store = new DataStore();
    store.list = [];
    await expect(store.checkOneSite(0)).resolves.toBeUndefined();
    await expect(store.checkOneSite(-1)).resolves.toBeUndefined();
  });
});
