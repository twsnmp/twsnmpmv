import * as echarts from 'echarts';

const COLOR_PRIMARY = '#00d2ff';
const COLOR_WARNING = '#f59e0b';
const COLOR_DANGER = '#ef4444';

const isDark = (): boolean => {
  if (typeof document === 'undefined') return true;
  const e = document.querySelector('html');
  return e != null && e.classList.contains('dark');
};

function expandHexColor(color: string): string | null {
  const c = (color || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(c)) return c;
  if (/^#[0-9a-fA-F]{3}$/.test(c)) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  }
  return null;
}

function withAlpha(color: string, alphaHex: string, fallbackColor: string): string {
  const hex = expandHexColor(color);
  if (hex) return `${hex}${alphaHex}`;
  return fallbackColor;
}

/**
 * Modern Ring Gauge (twFathom Style).
 */
export const gauge = (
  title: string,
  val: number | string,
  backgroundColor: string = 'transparent',
  dark: boolean = isDark()
): string => {
  const chart = echarts.init(null, null, {
    renderer: 'svg',
    ssr: true,
    width: 600,
    height: 600,
  });

  const numVal = Number(val) || 0;
  const accentColor = numVal >= 90 ? COLOR_DANGER : numVal >= 80 ? COLOR_WARNING : COLOR_PRIMARY;
  const trackColor = dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.1)';
  const tickColor = dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 23, 42, 0.25)';
  const splitColor = dark ? 'rgba(255, 255, 255, 0.35)' : 'rgba(15, 23, 42, 0.4)';
  const axisLabelColor = dark ? 'rgba(255, 255, 255, 0.5)' : 'rgba(15, 23, 42, 0.6)';
  const titleColor = dark ? '#9ca3af' : '#64748b';
  const detailColor = dark ? '#f3f4f6' : '#0f172a';

  const option = {
    backgroundColor: 'transparent',
    series: [
      {
        type: 'gauge',
        startAngle: 210,
        endAngle: -30,
        min: 0,
        max: 100,
        splitNumber: 5,
        radius: '88%',
        progress: {
          show: true,
          roundCap: true,
          width: 18,
          itemStyle: {
            color: accentColor,
            shadowColor: `${accentColor}88`,
            shadowBlur: 12,
          },
        },
        pointer: {
          show: false,
        },
        axisLine: {
          roundCap: true,
          lineStyle: {
            width: 18,
            color: [[1, trackColor]],
          },
        },
        axisTick: {
          distance: -28,
          length: 6,
          lineStyle: {
            color: tickColor,
            width: 1.5,
          },
        },
        splitLine: {
          distance: -30,
          length: 12,
          lineStyle: {
            color: splitColor,
            width: 2,
          },
        },
        axisLabel: {
          distance: -20,
          color: axisLabelColor,
          fontSize: 13,
          fontFamily: 'Roboto, sans-serif',
        },
        title: {
          show: true,
          offsetCenter: [0, '62%'],
          fontSize: 22,
          fontWeight: 600,
          color: titleColor,
          fontFamily: 'Roboto, sans-serif',
        },
        detail: {
          valueAnimation: false,
          fontSize: 48,
          fontWeight: 800,
          offsetCenter: [0, '5%'],
          formatter: '{value}%',
          color: detailColor,
          fontFamily: 'Roboto, sans-serif',
        },
        data: [
          {
            value: Number(numVal.toFixed(1)),
            name: title,
          },
        ],
      },
    ],
  };

  try {
    chart.setOption(option);
    return chart.getDataURL({ backgroundColor: backgroundColor || 'transparent' });
  } finally {
    chart.dispose();
  }
};

/**
 * Modern Area Sparkline (twFathom Style).
 */
export const line = (
  title: string,
  color: string,
  values: number[],
  backgroundColor: string = 'transparent',
  dark: boolean = isDark()
): string => {
  const chart = echarts.init(null, null, {
    renderer: 'svg',
    ssr: true,
    width: 440,
    height: 120,
  });

  const strokeColor = color && color !== 'white' ? color : COLOR_PRIMARY;
  const safeValues = Array.isArray(values) && values.length > 0 ? values : [0];
  const lastVal = Number(safeValues[safeValues.length - 1]) || 0;
  const titleColor = dark ? '#9ca3af' : '#64748b';
  const subtextColor = dark ? '#f3f4f6' : '#0f172a';
  const areaTop = withAlpha(strokeColor, '55', 'rgba(0, 210, 255, 0.33)');
  const areaBottom = withAlpha(strokeColor, '00', 'rgba(0, 210, 255, 0)');
  const shadowColor = withAlpha(strokeColor, '66', strokeColor);

  const option = {
    backgroundColor: 'transparent',
    title: {
      show: true,
      text: title,
      subtext: `${lastVal.toFixed(1)}`,
      left: 14,
      top: 8,
      textStyle: {
        fontSize: 12,
        fontWeight: 700,
        color: titleColor,
        fontFamily: 'Roboto, sans-serif',
      },
      subtextStyle: {
        fontSize: 15,
        fontWeight: 800,
        color: subtextColor,
        fontFamily: 'Roboto, sans-serif',
      },
      itemGap: 2,
    },
    grid: {
      top: 42,
      left: 6,
      bottom: 6,
      right: 6,
    },
    xAxis: {
      show: false,
      type: 'category',
      data: safeValues.map((_, i) => i),
      boundaryGap: false,
    },
    yAxis: {
      show: false,
      type: 'value',
      min: 'dataMin',
    },
    series: [
      {
        type: 'line',
        smooth: 0.35,
        showSymbol: false,
        symbolSize: 6,
        lineStyle: {
          width: 2.5,
          color: strokeColor,
          shadowColor,
          shadowBlur: 8,
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: areaTop },
            { offset: 1, color: areaBottom },
          ]),
        },
        data: safeValues,
        markPoint: {
          symbol: 'circle',
          symbolSize: 7,
          itemStyle: {
            color: strokeColor,
            borderColor: '#ffffff',
            borderWidth: 1.5,
            shadowColor: strokeColor,
            shadowBlur: 8,
          },
          data: [{ coord: [safeValues.length - 1, lastVal] }],
        },
      },
    ],
  };

  try {
    chart.setOption(option);
    return chart.getDataURL({ backgroundColor: backgroundColor || 'transparent' });
  } finally {
    chart.dispose();
  }
};

/**
 * Modern Capsule Progress Bar (twFathom Style).
 */
export const bar = (
  title: string,
  color: string,
  value: number | string,
  backgroundColor: string = 'transparent',
  dark: boolean = isDark()
): string => {
  const chart = echarts.init(null, null, {
    renderer: 'svg',
    ssr: true,
    width: 440,
    height: 90,
  });

  const barColor = color && color !== 'white' ? color : COLOR_PRIMARY;
  const safeVal = Math.min(100, Math.max(0, Number(value) || 0));
  const titleColor = dark ? '#9ca3af' : '#64748b';
  const subtextColor = dark ? '#f3f4f6' : '#0f172a';
  const bgTrackColor = dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.1)';
  const startColor = withAlpha(barColor, 'cc', barColor);
  const shadowColor = withAlpha(barColor, '66', barColor);

  const option = {
    backgroundColor: 'transparent',
    grid: {
      top: 36,
      left: 12,
      bottom: 12,
      right: 12,
    },
    title: {
      show: true,
      text: title,
      subtext: `${safeVal.toFixed(1)}%`,
      left: 12,
      top: 6,
      textStyle: {
        fontSize: 12,
        fontWeight: 700,
        color: titleColor,
        fontFamily: 'Roboto, sans-serif',
      },
      subtextStyle: {
        fontSize: 14,
        fontWeight: 800,
        color: subtextColor,
        fontFamily: 'Roboto, sans-serif',
      },
      itemGap: 2,
    },
    yAxis: {
      type: 'category',
      data: ['val'],
      show: false,
    },
    xAxis: {
      type: 'value',
      show: false,
      max: 100,
      min: 0,
    },
    series: [
      {
        data: [safeVal],
        type: 'bar',
        barWidth: 12,
        showBackground: true,
        backgroundStyle: {
          color: bgTrackColor,
          borderRadius: 6,
        },
        itemStyle: {
          borderRadius: 6,
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: startColor },
            { offset: 1, color: barColor },
          ]),
          shadowColor,
          shadowBlur: 8,
        },
      },
    ],
  };

  try {
    chart.setOption(option);
    return chart.getDataURL({ backgroundColor: backgroundColor || 'transparent' });
  } finally {
    chart.dispose();
  }
};

/**
 * Glassmorphism KPI Card (Type 11 - PollingKPI).
 */
export const kpi = (
  title: string,
  text: string,
  value: number,
  color: string,
  values: number[] = [],
  dark: boolean = true,
  w: number = 220,
  h: number = 84
): string => {
  void values;
  const accentColor = color || COLOR_PRIMARY;
  const safeWidth = Math.max(160, w);
  const safeHeight = Math.max(60, h);

  let valStr = text || `${Number(value || 0).toFixed(1)}`;
  let unitStr = '';

  const match = valStr.match(/^([0-9.,+-]+)\s*([a-zA-Z%°/]+.*)?$/);
  if (match) {
    valStr = match[1];
    unitStr = match[2] || '';
  }

  const borderColor = dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)';
  const titleColor = dark ? '#9ca3af' : '#64748b';
  const valueColor = dark ? '#f3f4f6' : '#0f172a';
  const unitColor = dark ? '#9ca3af' : '#64748b';
  const cardGradId = 'cardGrad';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${safeWidth}" height="${safeHeight}" viewBox="0 0 ${safeWidth} ${safeHeight}">
    <defs>
      <linearGradient id="${cardGradId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${dark ? '#1a1d2d' : '#ffffff'}" stop-opacity="0.95" />
        <stop offset="100%" stop-color="${dark ? '#0c0e14' : '#f1f5f9'}" stop-opacity="0.9" />
      </linearGradient>
    </defs>

    <rect x="0.5" y="0.5" width="${safeWidth - 1}" height="${safeHeight - 1}" rx="10" ry="10" fill="url(#${cardGradId})" stroke="${borderColor}" stroke-width="1" />
    <rect x="0" y="3" width="4" height="${safeHeight - 6}" rx="2" ry="2" fill="${accentColor}" />
    <text x="14" y="22" fill="${titleColor}" font-family="Roboto, sans-serif" font-size="11" font-weight="700" letter-spacing="0.05em">${escapeXml(title || 'METRIC')}</text>

    <g transform="translate(14, ${Math.round(safeHeight * 0.72)})">
      <text fill="${valueColor}" font-family="Roboto, sans-serif" font-size="${Math.min(32, Math.max(18, safeHeight * 0.42))}" font-weight="800">${escapeXml(valStr)}<tspan dx="5" font-size="${Math.min(14, Math.max(11, safeHeight * 0.22))}" font-weight="600" fill="${unitColor}">${escapeXml(unitStr)}</tspan></text>
    </g>
  </svg>`;

  return toSvgDataUrl(svg);
};

/**
 * Classic Gauge (Type 5 - Polling Gauge).
 */
export const classicGauge = (
  title: string,
  color: string,
  val: number | string,
  size: number,
  dark: boolean = isDark()
): string => {
  const safeSize = Math.max(8, size || 16);
  const w = safeSize * 10;
  const h = safeSize * 10;
  const x = w / 2;
  const y = h / 2;
  const r0 = w / 2;
  const r1 = Math.max(10, (w - safeSize) / 2);
  const r2 = Math.max(5, (w - safeSize * 4) / 2);

  const v = Math.min(100, Math.max(0, Number(val) || 0));
  const textColor = dark ? '#eee' : '#333';
  const trackColor = dark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.1)';
  const arcColor = color || COLOR_PRIMARY;

  const angleRad = -Math.PI / 4 + ((Math.PI / 2) * v) / 100;
  const needleTipX = x + r1 * Math.sin(angleRad);
  const needleTipY = y - r1 * Math.cos(angleRad);
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const baseR = r2;
  const n2x = x + baseR * sinA + 5 * cosA;
  const n2y = y - baseR * cosA + 5 * sinA;
  const n3x = x + baseR * sinA - 5 * cosA;
  const n3y = y - baseR * cosA - 5 * sinA;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const getArcPoint = (cx: number, cy: number, r: number, deg: number) => ({
    x: cx + r * Math.sin(toRad(deg)),
    y: cy - r * Math.cos(toRad(deg)),
  });

  const makeDonutArc = (startDeg: number, endDeg: number, ro: number, ri: number) => {
    const p1 = getArcPoint(x, y, ro, startDeg);
    const p2 = getArcPoint(x, y, ro, endDeg);
    const p3 = getArcPoint(x, y, ri, endDeg);
    const p4 = getArcPoint(x, y, ri, startDeg);
    const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${ro.toFixed(1)} ${ro.toFixed(1)} 0 ${largeArc} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)} A ${ri.toFixed(1)} ${ri.toFixed(1)} 0 ${largeArc} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)} Z`;
  };

  const trackPath = makeDonutArc(-45, 45, r0, r1);
  const valueEndDeg = -45 + (90 * v) / 100;
  const valuePath = v > 0 ? makeDonutArc(-45, valueEndDeg, r0, r1) : '';

  const fontSize = safeSize;
  const valFontSize = Math.max(9, Math.round(safeSize * 0.65));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <path d="${trackPath}" fill="${trackColor}" />
    ${valuePath ? `<path d="${valuePath}" fill="${arcColor}" />` : ''}
    <text x="${x.toFixed(1)}" y="${(y - 10).toFixed(1)}" fill="${textColor}" font-family="Roboto, sans-serif" font-size="${valFontSize}" font-weight="bold" text-anchor="middle">${v.toFixed(1)}%</text>
    <text x="${x.toFixed(1)}" y="${(y + fontSize).toFixed(1)}" fill="${textColor}" font-family="Roboto, sans-serif" font-size="${fontSize}" font-weight="600" text-anchor="middle">${escapeXml(title || '')}</text>
    <polygon points="${needleTipX.toFixed(1)},${needleTipY.toFixed(1)} ${n2x.toFixed(1)},${n2y.toFixed(1)} ${n3x.toFixed(1)},${n3y.toFixed(1)}" fill="#e31a1c" />
    <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#e31a1c" />
  </svg>`;

  return toSvgDataUrl(svg);
};

function toSvgDataUrl(svg: string): string {
  try {
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  } catch {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
}

function escapeXml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
