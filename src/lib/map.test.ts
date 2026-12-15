// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  getStateColor,
  getIconCode,
  getIcon,
  computeCanvasSize,
  getLinePos,
  computeLineGeometries,
  isValidImage,
} from './map';
import { gauge, bar, line, kpi, classicGauge } from './drawitem';

describe('map rendering helpers', () => {
  it('returns updated status colors including amber warn and new NEO states', () => {
    expect(getStateColor('warn')).toBe('#f59e0b');
    expect(getStateColor('WARN')).toBe('#f59e0b');
    expect(getStateColor('high')).toBe('#e31a1c');
    expect(getStateColor('error')).toBe('#e31a1c');
    expect(getStateColor('low')).toBe('#fb9a99');
    expect(getStateColor('normal')).toBe('#33a02c');
    expect(getStateColor('repair')).toBe('#1f78b4');
    expect(getStateColor('off')).toBe('#777');
    expect(getStateColor('down')).toBe('#e31a1c');
    expect(getStateColor('up')).toBe('#33a02c');
    expect(getStateColor('unknown')).toBe('#999');
    expect(getStateColor('')).toBe('#999');
  });

  it('resolves TWSNMP NEO and legacy FC icon keys and numeric codepoints', () => {
    expect(getIconCode('desktop')).toBe(String.fromCodePoint(0xf0379));
    expect(getIconCode('switch')).toBe(String.fromCodePoint(0xf04e4));
    expect(getIconCode('nas')).toBe(String.fromCodePoint(0xf08f3));
    expect(getIconCode('camera')).toBe(String.fromCodePoint(0xf07ae));
    expect(getIconCode('ups')).toBe(String.fromCodePoint(0xf0084));
    expect(getIconCode('iot')).toBe(String.fromCodePoint(0xf0697));
    expect(getIconCode('security')).toBe(String.fromCodePoint(0xf0483));
    expect(getIconCode('mdi-security')).toBe(String.fromCodePoint(0xf0483));
    expect(getIconCode('windows')).toBe(String.fromCodePoint(0xf05b3));
    expect(getIconCode('mdi-microsoft-windows')).toBe(String.fromCodePoint(0xf05b3));
    expect(getIconCode('0xf048b')).toBe(String.fromCodePoint(0xf048b));
    expect(getIconCode('non-existent-icon')).toBe(String.fromCodePoint(0xf0379));

    expect(getIcon('switch')).toBe('mdi-switch');
    expect(getIcon('unknown-icon')).toBe('mdi-comment-question-outline');
  });

  it('computes MapConf.MapSize dimensions within WebKit area limit', () => {
    const def = computeCanvasSize(0);
    expect(def).toEqual({ width: 2500, height: 5000 });
    expect(def.width * def.height).toBeLessThanOrEqual(16777216);

    const portrait = computeCanvasSize(1);
    expect(portrait).toEqual({ width: 2894, height: 4093 });
    expect(portrait.width * portrait.height).toBeLessThanOrEqual(16777216);

    const landscape = computeCanvasSize(2);
    expect(landscape).toEqual({ width: 4093, height: 2894 });
    expect(landscape.width * landscape.height).toBeLessThanOrEqual(16777216);
  });

  it('guards invalid and pending image objects', () => {
    expect(isValidImage(null)).toBe(false);
    expect(isValidImage(undefined)).toBe(false);
    expect(isValidImage(Promise.resolve({ width: 10, height: 10 }))).toBe(false);
    expect(isValidImage({ width: 0, height: 10 })).toBe(false);
    expect(isValidImage({ width: 24, height: 24 })).toBe(true);
  });

  it('resolves network line anchor fallbacks when ports are missing or empty', () => {
    const nodesObj = {
      n1: { ID: 'n1', X: 100, Y: 200 },
    };
    const networksObj = {
      net1: {
        ID: 'net1',
        X: 300,
        Y: 100,
        W: 200,
        H: 100,
        Ports: null,
      },
      net2: {
        ID: 'net2',
        X: 500,
        Y: 100,
        Ports: [{ ID: 'p1', X: 0, Y: 0 }],
      },
    };

    expect(getLinePos('n1', '', nodesObj, networksObj, 12)).toEqual({ X: 100, Y: 206 });
    expect(getLinePos('NET:net1', '', nodesObj, networksObj, 12)).toEqual({ X: 400, Y: 150 });
    expect(getLinePos('NET:net2', 'missing-port', nodesObj, networksObj, 12)).toEqual({
      X: 530,
      Y: 147,
    });
  });

  it('computes straight and curved geometries for single and parallel lines', () => {
    const nodesObj = {
      n1: { ID: 'n1', X: 100, Y: 100 },
      n2: { ID: 'n2', X: 300, Y: 100 },
      n3: { ID: 'n3', X: 300, Y: 300 },
    };
    const linesList = [
      {
        ID: 'l1',
        NodeID1: 'n1',
        NodeID2: 'n2',
        State: 'warn',
        State1: '',
        State2: 'high',
        PollingInfo: '100.0 MBPS',
        Info: 'Primary',
        Width: 0,
      },
      {
        ID: 'l2',
        NodeID1: 'n2',
        NodeID2: 'n1',
        State: 'normal',
        State1: 'normal',
        State2: 'normal',
        PollingInfo: '1.5 ms',
      },
      {
        ID: 'l3',
        NodeID1: 'n1',
        NodeID2: 'n3',
        State: 'normal',
      },
    ];

    const geoms = computeLineGeometries(linesList, nodesObj, {}, 12);
    expect(geoms).toHaveLength(3);

    // Parallel lines between n1 and n2 should fan out symmetrically
    expect(geoms[0].isCurved).toBe(true);
    expect(geoms[1].isCurved).toBe(true);
    expect(geoms[0].cy).not.toBe(geoms[1].cy);
    expect((geoms[0].cy + geoms[1].cy) / 2).toBeCloseTo(106);

    // Fallback state1 to State ('warn' -> '#f59e0b') and width default 2
    expect(geoms[0].stColor1).toBe('#f59e0b');
    expect(geoms[0].stColor2).toBe('#e31a1c');
    expect(geoms[0].lw).toBe(2);
    expect(geoms[0].infoText).toBe('100.0 MBPS (Primary)');
    expect(geoms[1].infoText).toBe('1.5 ms');

    // Single line between n1 and n3 remains straight
    expect(geoms[2].isCurved).toBe(false);
    expect(geoms[2].stColor1).toBe('#33a02c');
  });
});

describe('drawitem SVG/ECharts generators', () => {
  it('generates SVG data URLs for classicGauge and kpi with deterministic output and escaping', () => {
    const cg = classicGauge('CPU <Load>', '#f59e0b', 65.4, 16, true);
    expect(cg.startsWith('data:image/svg+xml;')).toBe(true);
    const cgDecoded = decodeURIComponent(escape(atob(cg.split(',')[1])));
    expect(cgDecoded).toContain('65.4%');
    expect(cgDecoded).toContain('CPU &lt;Load&gt;');

    const k1 = kpi('Traffic', '12.5 Mbps', 12.5, '#00d2ff', [], true, 220, 84);
    const k2 = kpi('Traffic', '12.5 Mbps', 12.5, '#00d2ff', [], true, 220, 84);
    expect(k1.startsWith('data:image/svg+xml;')).toBe(true);
    expect(k1).toBe(k2);
  });

  it('generates SVG data URLs for ECharts gauge, bar, and sparkline in both themes', () => {
    const g = gauge('Memory', 85, 'transparent', false);
    const b = bar('Disk', '#00d2ff', 42, 'transparent', true);
    const l = line('Latency', 'white', [10, 20, 15], 'transparent', false);

    expect(g.startsWith('data:image/svg+xml')).toBe(true);
    expect(b.startsWith('data:image/svg+xml')).toBe(true);
    expect(l.startsWith('data:image/svg+xml')).toBe(true);
  });
});
