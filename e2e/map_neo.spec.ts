import { test, expect } from '@playwright/test';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAEklEQVR42mP8z8BQz0AEYBxVSF8ABw8D/Q2N4a8AAAAASUVORK5CYII=';

test.describe('TWSNMP NEO マップ表示', () => {
  test('NEOの並列ライン・DrawItem・アイコン・MapSizeがエラーなく描画されること', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    const mockServer = 'http://127.0.0.1:18080';

    await page.route(`${mockServer}/**`, async (route) => {
      const req = route.request();
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      };

      if (req.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: corsHeaders });
        return;
      }

      const url = new URL(req.url());
      const path = url.pathname;

      const json = async (data: unknown, status = 200) => {
        await route.fulfill({
          status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      };

      if (path === '/api/login') {
        await json({ token: 'mock-neo-jwt' });
        return;
      }
      if (path === '/api/nodes') {
        await json([
          { ID: 'n1', Name: 'Core Router', IP: '192.168.1.1', Icon: 'router', State: 'normal', X: 160, Y: 180 },
          { ID: 'n2', Name: 'Edge Switch', IP: '192.168.1.2', Icon: 'switch', State: 'warn', X: 460, Y: 180 },
          { ID: 'n3', Name: 'Storage NAS', IP: '192.168.1.3', Icon: 'nas', State: 'high', X: 310, Y: 380 },
          { ID: 'n4', Name: 'Custom Node', IP: '192.168.1.4', Icon: 'desktop', Image: 'custom.png', State: 'normal', X: 160, Y: 380 },
        ]);
        return;
      }
      if (path === '/api/lines') {
        await json([
          {
            ID: 'l1',
            NodeID1: 'n1',
            NodeID2: 'n2',
            State: 'normal',
            State1: 'normal',
            State2: 'warn',
            Width: 3,
            PollingInfo: '125.0 MBPS',
            Info: 'Primary',
            Bps: 1000000000,
          },
          {
            ID: 'l2',
            NodeID1: 'n2',
            NodeID2: 'n1',
            State: 'normal',
            State1: 'warn',
            State2: 'normal',
            Width: 2,
            PollingInfo: '1.5 ms',
          },
          {
            ID: 'l3',
            NodeID1: 'n2',
            NodeID2: 'NET:net1',
            PollingID2: 'missing-port',
            State: 'normal',
            Width: 2,
          },
        ]);
        return;
      }
      if (path === '/api/networks') {
        await json([
          {
            ID: 'net1',
            Name: 'Access SW',
            X: 500,
            Y: 320,
            W: 240,
            H: 100,
            Ports: [{ ID: 'p1', Name: 'eth0', X: 0, Y: 0, State: 'up' }],
          },
          {
            ID: 'net2',
            Name: 'Empty Net',
            X: 80,
            Y: 500,
            W: 220,
            H: 90,
            Ports: null,
            Error: '',
          },
        ]);
        return;
      }
      if (path === '/api/drawitems') {
        await json([
          { ID: 'i0', Type: 0, X: 40, Y: 40, W: 80, H: 40, Color: '#06b6d4' },
          { ID: 'i1', Type: 1, X: 140, Y: 40, W: 80, H: 40, Color: '#10b981' },
          { ID: 'i2', Type: 2, X: 240, Y: 40, Size: 14, Text: 'Cluster A', Color: '#eee' },
          { ID: 'i4', Type: 4, X: 340, Y: 40, Size: 14, FormattedText: '99.9%', Color: '#eee' },
          { ID: 'i5', Type: 5, X: 40, Y: 620, Size: 14, Text: 'CPU', Value: 45.2, Color: '#00d2ff' },
          { ID: 'i6', Type: 6, X: 220, Y: 620, H: 120, Text: 'MEM', Value: 82 },
          { ID: 'i7', Type: 7, X: 360, Y: 620, H: 80, Text: 'DISK', Value: 55, Color: '#00d2ff' },
          { ID: 'i8', Type: 8, X: 360, Y: 720, H: 80, Text: 'RTT', Values: [1.1, 1.4, 1.2], Color: '#10b981' },
          { ID: 'i9', Type: 9, X: 20, Y: 120, W: 600, H: 320, Text: 'Core Zone', Color: '#06b6d4', Cond: 0 },
          { ID: 'i11', Type: 11, X: 40, Y: 800, W: 220, H: 84, Text: 'Traffic\tSub', FormattedText: '12.5 Mbps', Value: 12.5, Color: '#00d2ff' },
          { ID: 'iCond', Type: 2, X: 500, Y: 40, Size: 14, Text: 'ALERT', Color: '#ef4444', Cond: 2 },
        ]);
        return;
      }
      if (path === '/api/map/conf' || path === '/api/conf/map') {
        await json({ MapSize: 1, IconSize: 3, MapName: 'NEO Test Map' });
        return;
      }
      if (path === '/api/map/backimage') {
        await json({ X: 0, Y: 0, Width: 0, Height: 0, Path: '' });
        return;
      }
      if (path === '/api/pollings') {
        await json([
          { ID: 'p1', NodeID: 'n1', Name: 'PING', Type: 'ping', State: 'normal', LastTime: Date.now() * 1000000 },
        ]);
        return;
      }
      if (path === '/api/logs/events') {
        await json([
          { Time: Date.now() * 1000000, Type: 'system', Level: 'warn', NodeName: 'Edge Switch', Event: 'Warning test' },
        ]);
        return;
      }
      if (path === '/api/icons') {
        await json([]);
        return;
      }
      if (path === '/api/map/image/custom.png') {
        await route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'image/png' },
          body: Buffer.from(TINY_PNG_BASE64, 'base64'),
        });
        return;
      }

      await json({});
    });

    await page.goto('/');

    // Add NEO site
    await page.locator('#nav-add-btn').click();
    await expect(page.getByText('サイト設定')).toBeVisible();
    await page.getByLabel('サイト名').fill('NEO Map Site');
    await page.getByLabel('URL').fill(mockServer);
    await page.getByLabel('ユーザー名').fill('admin');
    await page.getByLabel('パスワード').fill('password');
    await page.locator('#save-site-btn').click();

    await expect(page.getByText('NEO Map Site')).toBeVisible();

    // Open map for added site (first button in the list item)
    const siteItem = page.locator('li', { hasText: 'NEO Map Site' }).first();
    await siteItem.locator('button').first().click();

    // Verify canvas is created with MapSize: 1 (2894x4093)
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();
    await expect.poll(async () => {
      return await canvas.evaluate((el: HTMLCanvasElement) => `${el.width}x${el.height}`);
    }).toBe('2894x4093');

    // Wait for async SVG chart & image loads and verify canvas has drawn non-background pixels
    await page.waitForTimeout(1000);
    const hasDrawnPixels = await canvas.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext('2d');
      if (!ctx) return false;
      const img = ctx.getImageData(120, 140, 400, 120).data;
      const baseR = img[0];
      const baseG = img[1];
      const baseB = img[2];
      for (let i = 0; i < img.length; i += 4) {
        if (img[i] !== baseR || img[i + 1] !== baseG || img[i + 2] !== baseB) {
          return true;
        }
      }
      return false;
    });
    expect(hasDrawnPixels).toBe(true);

    // Zoom in and zoom out buttons work cleanly
    await page.locator('#map-nav-zoom-in-btn').click();
    await page.locator('#map-nav-zoom-out-btn').click();

    expect(errors).toEqual([]);
  });
});
