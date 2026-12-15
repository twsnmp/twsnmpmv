import P5 from "p5";
import { type TwsnmpEnt } from "./datastore";
import { TwsnmpAPI, formatLineDisplayInfo } from "./twsnmpapi";
import * as echarts from "echarts";
import { gauge, bar, line, kpi, classicGauge } from "./drawitem";
import portImageUrl from "../assets/port.png";

const DEFAULT_MAP_SIZE_X = 2500;
const DEFAULT_MAP_SIZE_Y = 5000;
const MAX_WEBKIT_CANVAS_AREA = 16777216;

let mapSizeX = DEFAULT_MAP_SIZE_X;
let mapSizeY = DEFAULT_MAP_SIZE_Y;
let mapRedraw = true;

export let nodes: any = {};
export let lines: any = [];
export let items: any = {};
export let networks: any = {};

export let pollings: any = {};
export let logs: any = {};

let backImage: any = {
  X: 0,
  Y: 0,
  Width: 0,
  Height: 0,
  Path: "",
};
let _backImage: any = undefined;
let portImage: any = undefined;
let oldBackImagePath = "";
let customIconsFetched = false;
let mapState = 0;

let fontSize = 12;
let iconSize = 32;

const imageMap = new Map<string, any>();
const iconImageMap = new Map<string, string>();
const itemDataUrlMap = new Map<string, string>();
const loadingImages = new Set<string>();
const failedImages = new Set<string>();

let _mapP5: P5 | undefined = undefined;
export let api: TwsnmpAPI;
let scale = 1.0;
let mdiFontReady = false;
let mapInitGen = 0;

/**
 * Checks whether a p5 image object is loaded and safe to pass to p5.image().
 */
export const isValidImage = (img: any): boolean => {
  return (
    Boolean(img) &&
    typeof img === "object" &&
    !(img instanceof Promise) &&
    typeof img.width === "number" &&
    img.width > 0 &&
    typeof img.height === "number" &&
    img.height > 0
  );
};

// Global font readiness listener for Material Design Icons
if (typeof document !== "undefined" && (document as any).fonts) {
  (document as any).fonts.ready.then(() => {
    mdiFontReady = true;
    mapRedraw = true;
    if (_mapP5) {
      try {
        _mapP5.redraw();
      } catch {}
    }
  });
  if ((document as any).fonts.addEventListener) {
    (document as any).fonts.addEventListener("loadingdone", () => {
      mdiFontReady = true;
      mapRedraw = true;
      if (_mapP5) {
        try {
          _mapP5.redraw();
        } catch {}
      }
    });
  }
}

/**
 * Ensures the Material Design Icons webfont is loaded using a valid PUA glyph.
 */
export const ensureFontsReady = async (): Promise<boolean> => {
  if (mdiFontReady) return true;
  if (typeof document === "undefined" || !(document as any).fonts) {
    mdiFontReady = true;
    return true;
  }
  try {
    await (document as any).fonts.load('16px "Material Design Icons"', "\uF0379");
    await (document as any).fonts.ready;
    if ((document as any).fonts.check('16px "Material Design Icons"', "\uF0379")) {
      mdiFontReady = true;
    }
  } catch (e) {
    console.warn("ensureFontsReady warn:", e);
  }
  if (!mdiFontReady && (document as any).fonts.check) {
    mdiFontReady = (document as any).fonts.check('16px "Material Design Icons"', "\uF0379");
  }
  if (mdiFontReady) {
    mapRedraw = true;
    if (_mapP5) {
      try {
        _mapP5.redraw();
      } catch {}
    }
  }
  return mdiFontReady;
};

/**
 * Computes canvas dimensions from MapConf.MapSize while respecting WebKit's 16M pixel area cap.
 */
export const computeCanvasSize = (mapSizeConf?: number): { width: number; height: number } => {
  let w = DEFAULT_MAP_SIZE_X;
  let h = DEFAULT_MAP_SIZE_Y;
  switch (mapSizeConf) {
    case 1:
      w = 2894;
      h = 4093;
      break;
    case 2:
      w = 4093;
      h = 2894;
      break;
    default:
      w = DEFAULT_MAP_SIZE_X;
      h = DEFAULT_MAP_SIZE_Y;
  }
  if (w * h > MAX_WEBKIT_CANVAS_AREA) {
    const ratio = Math.sqrt(MAX_WEBKIT_CANVAS_AREA / (w * h));
    w = Math.floor(w * ratio);
    h = Math.floor(h * ratio);
  }
  return { width: w, height: h };
};

/**
 * Zooms the map in or out.
 * @param zoomIn - True to zoom in, false to zoom out.
 */
export const zoomMap = (zoomIn: boolean) => {
  if (zoomIn) {
    scale += 0.1;
    if (scale > 3.0) {
      scale = 3.0;
    }
  } else {
    scale -= 0.1;
    if (scale < 0.1) {
      scale = 0.1;
    }
  }
  mapRedraw = true;
};

/**
 * Initializes the map with a p5.js instance.
 * @param div - The HTML element to attach the p5.js canvas to.
 * @param twsnmp - The TWSNMP entity providing connectivity details.
 * @returns A promise that resolves when initialization is complete.
 */
export const initMAP = async (div: HTMLElement, twsnmp: TwsnmpEnt) => {
  const gen = ++mapInitGen;
  _backImage = undefined;
  oldBackImagePath = "";
  portImage = undefined;
  mapRedraw = false;
  customIconsFetched = false;
  mapState = 0;
  scale = 1.0;
  mapSizeX = DEFAULT_MAP_SIZE_X;
  mapSizeY = DEFAULT_MAP_SIZE_Y;
  imageMap.clear();
  loadingImages.clear();
  failedImages.clear();
  iconImageMap.clear();
  itemDataUrlMap.clear();
  nodes = {};
  lines = [];
  items = {};
  networks = {};
  pollings = {};
  logs = [];
  api = new TwsnmpAPI(twsnmp.url, twsnmp.serverType);
  if (!(await api.login(twsnmp.user, twsnmp.password))) {
    return;
  }
  if (gen !== mapInitGen || !div.isConnected) {
    return;
  }
  if (_mapP5 != undefined) {
    return;
  }
  div.oncontextmenu = (e) => {
    e.preventDefault();
  };
  ensureFontsReady();
  _mapP5 = new P5(mapMain, div);
};

const loadImageByPathOrData = (
  cacheKey: string,
  source: string,
  resolveUrl?: (s: string) => string,
  onLoaded?: (img: any) => void
) => {
  if (!source || !_mapP5 || imageMap.has(cacheKey) || loadingImages.has(cacheKey) || failedImages.has(cacheKey)) {
    return;
  }
  if (source.startsWith("data:") || source.startsWith("http://") || source.startsWith("https://")) {
    loadingImages.add(cacheKey);
    _mapP5.loadImage(
      source,
      (img) => {
        imageMap.set(cacheKey, img);
        loadingImages.delete(cacheKey);
        if (onLoaded) onLoaded(img);
        mapRedraw = true;
      },
      () => {
        loadingImages.delete(cacheKey);
        failedImages.add(cacheKey);
      }
    );
    return;
  }
  const url = resolveUrl ? resolveUrl(source) : source;
  loadingImages.add(cacheKey);
  api
    .get(url, "data")
    .then((tmp: any) => {
      if (tmp && _mapP5) {
        _mapP5.loadImage(
          tmp,
          (img) => {
            imageMap.set(cacheKey, img);
            loadingImages.delete(cacheKey);
            if (onLoaded) onLoaded(img);
            mapRedraw = true;
          },
          () => {
            loadingImages.delete(cacheKey);
            failedImages.add(cacheKey);
          }
        );
      } else {
        loadingImages.delete(cacheKey);
        failedImages.add(cacheKey);
      }
    })
    .catch(() => {
      loadingImages.delete(cacheKey);
      failedImages.add(cacheKey);
    });
};

const registerIcons = (iconListData: any[]) => {
  if (!iconListData || !Array.isArray(iconListData)) return;
  iconListData.forEach((c: any) => {
    if (!c) return;
    const key = c.Name || c.name || c.Icon || c.icon || c.value || c.ID || c.id;
    const code = Number(c.Code ?? c.code ?? 0);
    const imgData = c.Image || c.image;
    const iconType = c.Type || c.type || (imgData ? "image" : "mdi");

    if (key) {
      if (iconType !== "image" && code > 0) {
        const glyph = String.fromCodePoint(code);
        iconCodeMap.set(key, glyph);
        if (c.Name) iconCodeMap.set(c.Name, glyph);
        if (c.name) iconCodeMap.set(c.name, glyph);
        if (c.value) iconCodeMap.set(c.value, glyph);
        iconMap.set(key, c.icon || key);
      }
      if (imgData && typeof imgData === "string") {
        iconImageMap.set(key, imgData);
        if (c.Name) iconImageMap.set(c.Name, imgData);
        if (c.name) iconImageMap.set(c.name, imgData);
        if (c.value) iconImageMap.set(c.value, imgData);
        if (c.ID) iconImageMap.set(c.ID, imgData);
        if (c.id) iconImageMap.set(c.id, imgData);

        if (imgData.startsWith("data:") && _mapP5 && !imageMap.has(key) && !loadingImages.has(key)) {
          loadImageByPathOrData(key, imgData, undefined, (loaded) => {
            if (c.Name) imageMap.set(c.Name, loaded);
            if (c.name) imageMap.set(c.name, loaded);
            if (c.value) imageMap.set(c.value, loaded);
          });
        }
      }
    }
  });
};

const loadSvgDataUrlForItem = (itemKey: string, dataUrl: string) => {
  if (!_mapP5 || !dataUrl) return;
  if (itemDataUrlMap.get(itemKey) === dataUrl && imageMap.has(itemKey)) {
    return;
  }
  const loadKey = `item_data_${itemKey}`;
  if (loadingImages.has(loadKey)) {
    return;
  }
  itemDataUrlMap.set(itemKey, dataUrl);
  loadingImages.add(loadKey);
  _mapP5.loadImage(
    dataUrl,
    (img) => {
      imageMap.set(itemKey, img);
      loadingImages.delete(loadKey);
      mapRedraw = true;
    },
    () => {
      loadingImages.delete(loadKey);
    }
  );
};

const computeMapState = () => {
  mapState = 0;
  for (const id in nodes) {
    const st = String(nodes[id]?.State ?? nodes[id]?.state ?? "").toLowerCase();
    if (st === "high" || st === "error") {
      mapState = 2;
      return;
    }
    if (st === "low" || st === "warn") {
      mapState = 1;
    }
  }
};

const loadBackImageWithFallback = (path: string) => {
  if (!api || !_mapP5) return;
  const primaryUrl = api.getBackImageUrl(path);
  const tryLoad = (url: string, onFail?: () => void) => {
    api
      .get(url, "data")
      .then((bgData: any) => {
        if (bgData && _mapP5) {
          _mapP5.loadImage(
            bgData,
            (img) => {
              _backImage = img;
              mapRedraw = true;
            },
            () => {
              if (onFail) onFail();
            }
          );
        } else if (onFail) {
          onFail();
        }
      })
      .catch(() => {
        if (onFail) onFail();
      });
  };

  tryLoad(primaryUrl, () => {
    if (api.serverType === "neo" && primaryUrl !== "/api/map/backimage/raw") {
      tryLoad("/api/map/backimage/raw", () => {
        tryLoad("/backimage");
      });
    }
  });
};

/**
 * Fetches the latest map data from the API and updates the local state.
 * Triggers a redraw of the p5.js canvas.
 */
export const updateMAP = async () => {
  if (!api) return;
  const dark = isDark();
  const map = await api.fetchMap();
  if (!map) {
    return;
  }

  if (map.Icons && Array.isArray(map.Icons) && map.Icons.length > 0) {
    registerIcons(map.Icons);
    customIconsFetched = true;
  } else if (!customIconsFetched) {
    const iconPath = api.getCustomIconsPath();
    const customIcons = await api.get(iconPath);
    if (customIcons && Array.isArray(customIcons)) {
      registerIcons(customIcons);
      customIconsFetched = true;
    }
  }

  const mapConf = map.MapConf || {};
  const size = computeCanvasSize(mapConf.MapSize ?? mapConf.map_size);
  if (size.width !== mapSizeX || size.height !== mapSizeY) {
    mapSizeX = size.width;
    mapSizeY = size.height;
    if (_mapP5) {
      _mapP5.resizeCanvas(mapSizeX, mapSizeY);
    }
  }

  const z = mapConf.IconSize ?? mapConf.icon_size ?? 24;
  if (z <= 5) {
    iconSize = 8 + z * 8;
    fontSize = 6 + z * 2;
  } else {
    iconSize = z;
    fontSize = mapConf.FontSize || mapConf.font_size || Math.max(10, Math.min(16, Math.round(z * 0.45)));
  }

  nodes = map.Nodes || {};
  lines = Array.isArray(map.Lines) ? map.Lines : [];
  items = map.Items || {};
  networks = map.Networks || {};
  pollings = map.Pollings || {};
  logs = Array.isArray(map.Logs) ? map.Logs : [];

  const rawBi = mapConf.BackImage || map.BackImage;
  backImage = rawBi
    ? {
        X: rawBi.X ?? rawBi.x ?? 0,
        Y: rawBi.Y ?? rawBi.y ?? 0,
        Width: rawBi.Width ?? rawBi.width ?? 0,
        Height: rawBi.Height ?? rawBi.height ?? 0,
        Path: rawBi.Path ?? rawBi.path ?? "",
      }
    : { X: 0, Y: 0, Width: 0, Height: 0, Path: "" };

  if (backImage.Path && (oldBackImagePath !== backImage.Path || !_backImage) && _mapP5 != undefined) {
    oldBackImagePath = backImage.Path;
    _backImage = undefined;
    loadBackImageWithFallback(backImage.Path);
  } else if (_backImage && !backImage.Path) {
    oldBackImagePath = "";
    _backImage = undefined;
  }

  for (const k in nodes) {
    const imgKey = nodes[k]?.Image || nodes[k]?.image;
    if (!imgKey || imageMap.has(imgKey) || loadingImages.has(imgKey) || failedImages.has(imgKey) || !_mapP5) {
      continue;
    }
    const source = iconImageMap.has(imgKey) ? iconImageMap.get(imgKey)! : imgKey;
    loadImageByPathOrData(imgKey, source, (s) => api.getNodeImageUrl(s));
  }

  if (!portImage && _mapP5 && !loadingImages.has("portImage")) {
    loadingImages.add("portImage");
    _mapP5.loadImage(
      portImageUrl,
      (img) => {
        portImage = img;
        loadingImages.delete("portImage");
        mapRedraw = true;
      },
      () => {
        loadingImages.delete("portImage");
      }
    );
  }

  computeMapState();

  for (const k in items) {
    const it = items[k];
    if (!it) continue;
    const itemType = Number(it.Type ?? it.type ?? 0);
    const itemId = it.ID || it.id || k;
    const rawW = Number(it.W ?? it.w ?? 0);
    const rawH = Number(it.H ?? it.h ?? 0);
    const rawText = String(it.Text ?? it.text ?? "");
    const formattedText = String(it.FormattedText ?? it.formatted_text ?? "");
    const rawSize = Number(it.Size ?? it.size ?? 14);
    const rawVal = Number(it.Value ?? it.value ?? 0);
    const rawValues = Array.isArray(it.Values ?? it.values) ? (it.Values ?? it.values) : [];
    const rawColor = String(it.Color ?? it.color ?? "");

    if (rawH > 0 && rawH < 10 && itemType !== 2 && itemType !== 4) {
      it.H = 100;
    } else if (rawH <= 0) {
      it.H = itemType === 11 ? 84 : itemType === 6 ? 120 : itemType === 7 || itemType === 8 ? 80 : 100;
    } else {
      it.H = rawH;
    }

    if (rawW > 0 && rawW < 10 && itemType !== 2 && itemType !== 4) {
      it.W = 100;
    } else if (rawW <= 0) {
      it.W = itemType === 11 ? 220 : 100;
    } else {
      it.W = rawW;
    }

    switch (itemType) {
      case 3: {
        const itemPath = it.Path || it.path;
        if (itemPath && _mapP5) {
          const source = iconImageMap.has(itemPath) ? iconImageMap.get(itemPath)! : itemPath;
          loadImageByPathOrData(itemId, source, (s) => api.getItemImageUrl(s));
        }
        break;
      }
      case 2:
      case 4: {
        const displayText = formattedText || rawText || (itemType === 4 ? "No Value" : "Empty");
        const sz = rawSize || 14;
        it.W = Math.max(sz * Math.max(displayText.length, 4), 40);
        it.H = sz;
        if (!dark && (rawColor === "#eee" || rawColor === "#eeeeee")) {
          it.Color = "#333";
        } else if (rawColor.toLowerCase() === "#dfdf22") {
          it.Color = "#f59e0b";
        }
        break;
      }
      case 5: {
        const sz = rawSize || 16;
        it.W = sz * 10;
        it.H = sz * 10;
        const val = rawVal < 0.001 ? 0.0 : rawVal;
        it.Value = val;
        const dataUrl = classicGauge(rawText, rawColor || "#00d2ff", val, sz, dark);
        loadSvgDataUrlForItem(itemId, dataUrl);
        break;
      }
      case 6: {
        const gh = it.H || 120;
        it.H = gh;
        it.W = gh;
        const dataUrl = gauge(rawText, rawVal, "transparent", dark);
        loadSvgDataUrlForItem(itemId, dataUrl);
        break;
      }
      case 7: {
        const bh = it.H || 80;
        it.H = bh;
        it.W = bh * 4;
        const dataUrl = bar(rawText, rawColor || "#00d2ff", rawVal, "transparent", dark);
        loadSvgDataUrlForItem(itemId, dataUrl);
        break;
      }
      case 8: {
        const lh = it.H || 80;
        it.H = lh;
        it.W = lh * 4;
        const dataUrl = line(rawText, rawColor || "#00d2ff", rawValues, "transparent", dark);
        loadSvgDataUrlForItem(itemId, dataUrl);
        break;
      }
      case 11: {
        const kpiW = it.W || 220;
        const kpiH = it.H || 84;
        it.W = kpiW;
        it.H = kpiH;
        const title = rawText.includes("\t") ? rawText.split("\t")[0] : rawText;
        const valText = formattedText || (it.Value != null || it.value != null ? rawVal.toFixed(1) : "");
        const kpiColor = rawColor.toLowerCase() === "#dfdf22" ? "#f59e0b" : rawColor;
        const dataUrl = kpi(title, valText, rawVal, kpiColor, rawValues, dark, kpiW, kpiH);
        loadSvgDataUrlForItem(itemId, dataUrl);
        break;
      }
    }
  }
  mapRedraw = true;
};

export const deleteMap = () => {
  mapInitGen++;
  if (_mapP5) {
    _mapP5.remove();
    _mapP5 = undefined;
  }
  _backImage = undefined;
  oldBackImagePath = "";
  portImage = undefined;
  scale = 1.0;
  mapState = 0;
  imageMap.clear();
  loadingImages.clear();
  failedImages.clear();
  iconImageMap.clear();
  itemDataUrlMap.clear();
};

const isDark = (): boolean => {
  const e = document.querySelector("html");
  return e != null && e.classList.contains("dark");
};

export interface LineGeom {
  line: any;
  id: string;
  p1: { X: number; Y: number };
  p2: { X: number; Y: number };
  cx: number;
  cy: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  xm: number;
  ym: number;
  isCurved: boolean;
  lw: number;
  stColor1: string;
  stColor2: string;
  infoText: string;
}

/**
 * Resolves the map anchor coordinate for a line endpoint (Node ID or NET:<networkId>).
 */
export const getLinePos = (
  id: string,
  polling: string,
  nodesObj: Record<string, any> = nodes,
  networksObj: Record<string, any> = networks,
  curFontSize: number = fontSize
): { X: number; Y: number } | undefined => {
  if (!id) return undefined;
  if (id.startsWith("NET:")) {
    const a = id.split(":");
    if (a.length !== 2) {
      return undefined;
    }
    const net = networksObj[a[1]];
    if (!net) {
      return undefined;
    }
    const ports = net.Ports || net.ports || [];
    const netX = net.X ?? net.x ?? 0;
    const netY = net.Y ?? net.y ?? 0;
    let pi = -1;
    if (polling) {
      for (let i = 0; i < ports.length; i++) {
        if ((ports[i].ID || ports[i].id) === polling) {
          pi = i;
          break;
        }
      }
    }
    if (pi < 0) {
      if (ports.length > 0) {
        pi = 0;
      } else {
        const nw = net.W || net.w || 320;
        const nh = net.H || net.h || 140;
        return {
          X: netX + nw / 2,
          Y: netY + nh / 2,
        };
      }
    }
    const px = ((ports[pi].X ?? ports[pi].x) || 0) * 45 + 10 + 20;
    const py = ((ports[pi].Y ?? ports[pi].y) || 0) * 55 + curFontSize + 15 + 20;
    return {
      X: netX + px,
      Y: netY + py,
    };
  }
  const node = nodesObj[id];
  if (!node) {
    return undefined;
  }
  return {
    X: node.X ?? node.x ?? 0,
    Y: (node.Y ?? node.y ?? 0) + 6,
  };
};

/**
 * Computes line geometries with symmetric quadratic curve fan-out for parallel links.
 */
export const computeLineGeometries = (
  linesList: any[] = lines,
  nodesObj: Record<string, any> = nodes,
  networksObj: Record<string, any> = networks,
  curFontSize: number = fontSize
): LineGeom[] => {
  type RawItem = {
    line: any;
    id: string;
    p1: { X: number; Y: number };
    p2: { X: number; Y: number };
    pairKey: string;
  };
  const itemsList: RawItem[] = [];
  const pairCounts = new Map<string, number>();

  for (const l of linesList) {
    if (!l) continue;
    const nid1 = l.NodeID1 || l.node_id1 || "";
    const pid1 = l.PollingID1 || l.polling_id1 || l.Port || l.port || "";
    const nid2 = l.NodeID2 || l.node_id2 || "";
    const pid2 = l.PollingID2 || l.polling_id2 || "";
    const p1 = getLinePos(nid1, pid1, nodesObj, networksObj, curFontSize);
    const p2 = getLinePos(nid2, pid2, nodesObj, networksObj, curFontSize);
    if (!p1 || !p2) continue;

    const k1 = `${Math.round(p1.X)},${Math.round(p1.Y)}`;
    const k2 = `${Math.round(p2.X)},${Math.round(p2.Y)}`;
    const pairKey = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
    pairCounts.set(pairKey, (pairCounts.get(pairKey) || 0) + 1);
    itemsList.push({
      line: l,
      id: l.ID || l.id || "",
      p1,
      p2,
      pairKey,
    });
  }

  const pairIndices = new Map<string, number>();
  const result: LineGeom[] = [];

  for (const item of itemsList) {
    const total = pairCounts.get(item.pairKey) || 1;
    const idx = pairIndices.get(item.pairKey) || 0;
    pairIndices.set(item.pairKey, idx + 1);

    const { line: l, p1, p2 } = item;
    const midX = (p1.X + p2.X) / 2;
    const midY = (p1.Y + p2.Y) / 2;
    let cx = midX;
    let cy = midY;
    let isCurved = false;

    if (total > 1) {
      const dx = p2.X - p1.X;
      const dy = p2.Y - p1.Y;
      const len = Math.hypot(dx, dy) || 1;
      const canonSign = p1.X < p2.X || (p1.X === p2.X && p1.Y <= p2.Y) ? 1 : -1;
      const nx = (-dy / len) * canonSign;
      const ny = (dx / len) * canonSign;
      const offset = (idx - (total - 1) / 2) * 36;
      if (Math.abs(offset) > 0.5) {
        cx = midX + nx * offset;
        cy = midY + ny * offset;
        isCurved = true;
      }
    }

    const c1x = (p1.X + cx) / 2;
    const c1y = (p1.Y + cy) / 2;
    const c2x = (cx + p2.X) / 2;
    const c2y = (cy + p2.Y) / 2;
    const xm = (c1x + c2x) / 2;
    const ym = (c1y + c2y) / 2;

    const lw = l.Width || l.width || 2;
    const baseState = l.State || l.state || "normal";
    const stColor1 = getStateColor(l.State1 || l.state1 || baseState);
    const stColor2 = getStateColor(l.State2 || l.state2 || baseState);
    const infoText = formatLineDisplayInfo(l);

    result.push({
      line: l,
      id: item.id,
      p1,
      p2,
      cx,
      cy,
      c1x,
      c1y,
      c2x,
      c2y,
      xm,
      ym,
      isCurved,
      lw,
      stColor1,
      stColor2,
      infoText,
    });
  }

  return result;
};

const mapMain = (p5: P5) => {
  let oldDark = false;
  p5.setup = () => {
    p5.pixelDensity(1);
    const c = p5.createCanvas(mapSizeX, mapSizeY) as any;
    if (c && c.canvas) {
      if (c.canvas.width * c.canvas.height > MAX_WEBKIT_CANVAS_AREA) {
        p5.resizeCanvas(1000, 1000);
        scale = 0.8;
      }
    }
    p5.strokeWeight(1);
    p5.textFont("Roboto, sans-serif");
  };

  p5.draw = () => {
    const dark = isDark();
    if (dark != oldDark) {
      mapRedraw = true;
      oldDark = dark;
    }
    if (!mapRedraw) {
      return;
    }
    mapRedraw = false;

    p5.clear();
    p5.background(dark ? p5.color(11, 19, 41) : p5.color(252));

    p5.push();
    if (scale !== 1.0) {
      p5.scale(scale);
    }

    if (isValidImage(_backImage)) {
      if (backImage.Width > 0 && backImage.Height > 0) {
        p5.image(_backImage, backImage.X || 0, backImage.Y || 0, backImage.Width, backImage.Height);
      } else {
        p5.image(_backImage, backImage.X || 0, backImage.Y || 0);
      }
    }

    drawItems(p5, dark);
    drawNetworks(p5, dark);
    drawLines(p5, dark);
    drawNodes(p5, dark);

    p5.pop();
  };

  const drawItems = (p5: P5, dark: boolean) => {
    for (const k in items) {
      const it = items[k];
      if (!it) continue;
      const cond = Number(it.Cond ?? it.cond ?? 0);
      if (cond > 0 && mapState < cond) {
        continue;
      }
      const itemId = it.ID || it.id || k;
      const itemType = Number(it.Type ?? it.type ?? 0);
      const ix = Number(it.X ?? it.x ?? 0);
      const iy = Number(it.Y ?? it.y ?? 0);
      const iw = Number(it.W ?? it.w ?? 120);
      const ih = Number(it.H ?? it.h ?? 40);
      const rawColor = String(it.Color ?? it.color ?? "");
      const rawText = String(it.Text ?? it.text ?? "");
      const formattedText = String(it.FormattedText ?? it.formatted_text ?? "");
      const rawSize = Number(it.Size ?? it.size ?? 14);

      p5.push();
      p5.translate(ix, iy);

      const img = imageMap.get(itemId);
      if (isValidImage(img)) {
        p5.image(img, 0, 0, iw, ih);
      } else {
        switch (itemType) {
          case 0: // Rect
            p5.fill(rawColor || "#06b6d4");
            p5.stroke(dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)");
            p5.strokeWeight(1);
            p5.rect(0, 0, iw, ih, 6);
            break;
          case 1: // Ellipse
            p5.fill(rawColor || "#06b6d4");
            p5.stroke(dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)");
            p5.strokeWeight(1);
            p5.ellipse(iw / 2, ih / 2, iw, ih);
            break;
          case 2: // Label
          case 4: { // Polling Text
            p5.textFont("Roboto, sans-serif");
            p5.textSize(rawSize || 14);
            p5.fill(rawColor || (dark ? "#f3f4f6" : "#1f2937"));
            p5.noStroke();
            p5.textAlign(p5.LEFT, p5.TOP);
            const textToDraw = formattedText || rawText || (itemType === 4 ? "No Value" : "Empty");
            p5.text(textToDraw, 0, 0);
            break;
          }
          case 3: // Image fallback while loading
            p5.fill("#888");
            p5.noStroke();
            p5.rect(0, 0, iw, ih, 4);
            break;
          case 9: // GroupFrame
            p5.fill("rgba(23,23,23,0.02)");
            p5.strokeWeight(2);
            p5.stroke(rawColor || "#06b6d4");
            p5.rect(0, 0, iw, ih, 8);
            if (rawText) {
              p5.textFont("Roboto, sans-serif");
              p5.textSize(rawSize || 12);
              p5.fill(dark ? "#eee" : "#333");
              p5.noStroke();
              p5.textAlign(p5.RIGHT, p5.BOTTOM);
              p5.text(rawText, iw - 8, ih - 8);
            }
            break;
          case 10: // GroupFill
            p5.fill(rawColor || "#06b6d4");
            p5.stroke(dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)");
            p5.strokeWeight(1);
            p5.rect(0, 0, iw, ih, 8);
            if (rawText) {
              p5.textFont("Roboto, sans-serif");
              p5.textSize(rawSize || 12);
              p5.fill(dark ? "#eee" : "#333");
              p5.noStroke();
              p5.textAlign(p5.RIGHT, p5.BOTTOM);
              p5.text(rawText, iw - 8, ih - 8);
            }
            break;
          case 5:
          case 6:
          case 7:
          case 8:
          case 11:
            // SVG chart images load asynchronously into imageMap
            break;
          default:
            p5.stroke(rawColor || "#6b7280");
            p5.fill("rgba(100,100,100,0.1)");
            p5.rect(0, 0, iw, ih, 4);
            if (rawText) {
              p5.fill(dark ? "#f3f4f6" : "#1f2937");
              p5.text(rawText, 5, 15);
            }
            break;
        }
      }
      p5.pop();
    }
  };

  const drawNetworks = (p5: P5, dark: boolean) => {
    for (const k in networks) {
      const net = networks[k];
      if (!net) continue;
      p5.push();
      p5.textAlign(p5.LEFT);
      const nx = Number(net.X ?? net.x ?? 0);
      const ny = Number(net.Y ?? net.y ?? 0);
      p5.translate(nx, ny);

      const ports = net.Ports || net.ports || [];
      let calcW = 200;
      let calcH = 80;
      if (ports.length > 0) {
        let xMax = 5;
        let yMax = 0;
        for (const pt of ports) {
          const px = Number(pt.X ?? pt.x ?? 0);
          const py = Number(pt.Y ?? pt.y ?? 0);
          if (xMax < px) xMax = px;
          if (yMax < py) yMax = py;
        }
        calcW = (xMax + 1) * 45 + 20;
        calcH = (yMax + 1) * 55 + fontSize + 25;
      }
      const nw = Math.max(Number(net.W ?? net.w ?? 0), calcW);
      const nh = Math.max(Number(net.H ?? net.h ?? 0), calcH);
      const netError = net.Error || net.error || "";

      if (netError) {
        p5.stroke("#ef4444");
        p5.strokeWeight(1.5);
      } else {
        p5.stroke(dark ? "#334155" : "#94a3b8");
        p5.strokeWeight(1);
      }
      p5.fill(dark ? "rgba(15, 23, 42, 0.9)" : "rgba(243, 244, 246, 0.9)");
      p5.rect(0, 0, nw, nh, 8);

      p5.noStroke();
      p5.textFont("Roboto, sans-serif");
      p5.textSize(fontSize);
      p5.fill(dark ? "#f1f5f9" : "#1e293b");
      p5.text(net.Name || net.name || "ネットワーク", 10, fontSize + 8);

      if (ports.length < 1) {
        p5.fill(netError ? "#ef4444" : "#10b981");
        p5.text(netError ? netError : "ネットワーク (ポートなし)", 15, fontSize * 2 + 15);
      } else {
        p5.textSize(8);
        for (const pt of ports) {
          const px = Number(pt.X ?? pt.x ?? 0) * 45 + 10;
          const py = Number(pt.Y ?? pt.y ?? 0) * 55 + fontSize + 15;
          if (isValidImage(portImage)) {
            p5.image(portImage, px, py, 40, 40);
          } else {
            p5.stroke(dark ? "#475569" : "#94a3b8");
            p5.strokeWeight(1);
            p5.fill(dark ? "#1e293b" : "#e2e8f0");
            p5.rect(px, py, 38, 38, 4);
            p5.fill(dark ? "#0f172a" : "#64748b");
            p5.rect(px + 6, py + 8, 26, 22, 2);
          }
          const st = String(pt.State ?? pt.state ?? "none").toLowerCase();
          p5.noStroke();
          p5.fill(st === "up" ? "#10b981" : "#64748b");
          p5.circle(px + 8, py + 8, 7);
          p5.fill(dark ? "#f1f5f9" : "#1e293b");
          p5.text(pt.Name || pt.name || "", px + 4, py + 40 + 8);
        }
      }
      p5.pop();
    }
  };

  const drawLines = (p5: P5, dark: boolean) => {
    const geoms = computeLineGeometries(lines, nodes, networks, fontSize);
    const ctx = p5.drawingContext as CanvasRenderingContext2D;

    for (const g of geoms) {
      const { p1, p2, c1x, c1y, c2x, c2y, xm, ym, isCurved, lw, stColor1, stColor2, infoText } = g;

      p5.push();
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = lw;

      ctx.beginPath();
      ctx.moveTo(p1.X, p1.Y);
      if (isCurved) {
        ctx.quadraticCurveTo(c1x, c1y, xm, ym);
      } else {
        ctx.lineTo(xm, ym);
      }
      ctx.strokeStyle = stColor1;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(xm, ym);
      if (isCurved) {
        ctx.quadraticCurveTo(c2x, c2y, p2.X, p2.Y);
      } else {
        ctx.lineTo(p2.X, p2.Y);
      }
      ctx.strokeStyle = stColor2;
      ctx.stroke();

      ctx.restore();

      if (infoText) {
        const tSize = Math.max(10, fontSize - 2);
        p5.textFont("Roboto, sans-serif");
        p5.textSize(tSize);
        const tw = p5.textWidth(infoText);
        const padX = 6;
        const padY = 3;
        const boxW = tw + padX * 2;
        const boxH = tSize + padY * 2;
        p5.fill(dark ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.92)");
        p5.stroke(dark ? "rgba(71, 85, 105, 0.75)" : "rgba(203, 213, 225, 0.95)");
        p5.strokeWeight(1);
        p5.rectMode(p5.CENTER);
        p5.rect(xm, ym, boxW, boxH, 6);
        p5.rectMode(p5.CORNER);
        p5.noStroke();
        p5.fill(dark ? "#e2e8f0" : "#1e293b");
        p5.textAlign(p5.CENTER, p5.CENTER);
        p5.text(infoText, xm, ym);
      }

      p5.pop();
    }
  };

  const drawNodes = (p5: P5, dark: boolean) => {
    for (const k in nodes) {
      const n = nodes[k];
      if (!n) continue;
      const nx = Number(n.X ?? n.x ?? 0);
      const ny = Number(n.Y ?? n.y ?? 0);
      const nname = n.Name || n.name || "Node";
      const nstate = n.State || n.state || "normal";
      const nicon = n.Icon || n.icon || "desktop";
      const nimage = n.Image || n.image || "";
      const icon = getIconCode(nicon);
      const stColor = getStateColor(nstate);

      p5.push();
      p5.translate(nx, ny);

      const img = nimage ? imageMap.get(nimage) : undefined;
      if (nimage && isValidImage(img)) {
        const iw = iconSize;
        const ih = (img.height * iw) / img.width;
        p5.tint(stColor);
        p5.image(img, -iw / 2, -ih / 2, iw, ih);
        p5.noTint();

        p5.textFont("Roboto, sans-serif");
        p5.textAlign(p5.CENTER, p5.CENTER);
        p5.textSize(fontSize);
        p5.noStroke();
        p5.fill(dark ? 250 : 23);
        p5.text(nname, 0, ih / 2 + 8 + fontSize / 2);
      } else {
        const isFontReady =
          mdiFontReady ||
          typeof document === "undefined" ||
          !(document as any).fonts ||
          (document as any).fonts.check('16px "Material Design Icons"', icon || "\uF0379");
        if (isFontReady) {
          mdiFontReady = true;
          p5.textFont("Material Design Icons");
          p5.textAlign(p5.CENTER, p5.CENTER);
          p5.textSize(iconSize);
          p5.noStroke();
          p5.fill(stColor);
          p5.text(icon, 0, 0);
        } else {
          p5.noStroke();
          p5.fill(stColor);
          p5.circle(0, 0, iconSize * 0.7);
          ensureFontsReady();
        }

        p5.textFont("Roboto, sans-serif");
        p5.textAlign(p5.CENTER, p5.CENTER);
        p5.textSize(fontSize);
        p5.noStroke();
        p5.fill(dark ? 250 : 23);
        p5.text(nname, 0, iconSize / 2 + 8 + fontSize / 2);
      }

      p5.pop();
    }
  };

  p5.mouseWheel = (e: any) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (e.delta < 0) {
        zoomMap(true);
      } else if (e.delta > 0) {
        zoomMap(false);
      }
      return false;
    }
    return true;
  };
};

const stateMap = new Map<string, { color: string; value: string; name: string; icon: string }>();

const stateList = [
  { color: "#e31a1c", value: "high", name: "重度", icon: "mdi-alert-circle" },
  { color: "#fb9a99", value: "low", name: "軽度", icon: "mdi-alert-circle" },
  { color: "#f59e0b", value: "warn", name: "注意", icon: "mdi-alert" },
  { color: "#33a02c", value: "normal", name: "正常", icon: "mdi-check-circle" },
  { color: "#1f78b4", value: "repair", name: "復帰", icon: "mdi-autorenew" },
  { color: "#1f78b4", value: "info", name: "情報", icon: "mdi-information" },
  { color: "#1f78b4", value: "New", name: "新規", icon: "mdi-information" },
  { color: "#e31a1c", value: "Change", name: "変更", icon: "mdi-autorenew" },
  { color: "#777", value: "off", name: "停止", icon: "mdi-stop" },
  { color: "#e31a1c", value: "error", name: "異常", icon: "mdi-alert-circle" },
  { color: "#e31a1c", value: "down", name: "Down", icon: "mdi-alert-circle" },
  { color: "#33a02c", value: "up", name: "Up", icon: "mdi-check-circle" },
  { color: "#999", value: "unknown", name: "不明", icon: "mdi-comment-question-outline" },
];

stateList.forEach((e) => {
  stateMap.set(e.value, e);
  stateMap.set(e.value.toLowerCase(), e);
});

export const getStateColor = (state: string): string => {
  if (!state) return "#999";
  const entry = stateMap.get(state) || stateMap.get(state.toLowerCase());
  return entry ? entry.color : "#999";
};

export const getStateName = (state: string): string => {
  if (!state) return "不明";
  const entry = stateMap.get(state) || stateMap.get(state.toLowerCase());
  return entry ? entry.name : "不明";
};

export const getStateIcon = (state: string): string => {
  if (!state) return "mdi-comment-question-outline";
  const entry = stateMap.get(state) || stateMap.get(state.toLowerCase());
  return entry ? entry.icon : "mdi-comment-question-outline";
};

export const iconList = [
  // TWSNMP NEO defaultIconList
  { icon: "mdi-monitor", value: "desktop", code: 0xf0379 },
  { icon: "mdi-desktop-mac", value: "desktop-mac", code: 0xf01c4 },
  { icon: "mdi-desktop-classic", value: "desktop-classic", code: 0xf07c0 },
  { icon: "mdi-laptop", value: "laptop", code: 0xf0322 },
  { icon: "mdi-tablet", value: "tablet", code: 0xf04f6 },
  { icon: "mdi-tablet-ipad", value: "tablet-ipad", code: 0xf04f8 },
  { icon: "mdi-server", value: "server", code: 0xf048b },
  { icon: "mdi-ip-network", value: "hdd", code: 0xf0a60 },
  { icon: "mdi-ip-network", value: "ip", code: 0xf0a60 },
  { icon: "mdi-lan", value: "network", code: 0xf0317 },
  { icon: "mdi-wifi", value: "wifi", code: 0xf05a9 },
  { icon: "mdi-cloud", value: "cloud", code: 0xf015f },
  { icon: "mdi-printer", value: "printer", code: 0xf042a },
  { icon: "mdi-cellphone", value: "cellphone", code: 0xf011c },
  { icon: "mdi-router", value: "router", code: 0xf11e2 },
  { icon: "mdi-web", value: "web", code: 0xf059f },
  { icon: "mdi-database", value: "db", code: 0xf01bc },
  { icon: "mdi-router-wireless", value: "mdi-router-wireless", code: 0xf0469 },
  { icon: "mdi-switch", value: "switch", code: 0xf04e4 },
  { icon: "mdi-nas", value: "nas", code: 0xf08f3 },
  { icon: "mdi-cctv", value: "camera", code: 0xf07ae },
  { icon: "mdi-battery-charging", value: "ups", code: 0xf0084 },
  { icon: "mdi-security", value: "security", code: 0xf0483 },
  { icon: "mdi-microsoft-windows", value: "windows", code: 0xf05b3 },
  { icon: "mdi-linux", value: "linux", code: 0xf033d },
  { icon: "mdi-raspberry-pi", value: "raspberrypi", code: 0xf043f },
  { icon: "mdi-developer-board", value: "iot", code: 0xf0697 },
  // TWSNMP FC compatibility aliases
  { icon: "mdi-router-network", value: "mdi-router-network", code: 0xf1087 },
  { icon: "mdi-security", value: "mdi-security", code: 0xf0483 },
  { icon: "mdi-desktop-tower", value: "mdi-desktop-tower", code: 0xf01c5 },
  { icon: "mdi-microsoft-windows", value: "mdi-microsoft-windows", code: 0xf05b3 },
  { icon: "mdi-linux", value: "mdi-linux", code: 0xf033d },
  { icon: "mdi-raspberry-pi", value: "mdi-raspberry-pi", code: 0xf043f },
  { icon: "mdi-mailbox", value: "mdi-mailbox", code: 0xf06ee },
  { icon: "mdi-clock", value: "mdi-clock", code: 0xf0954 },
  { icon: "mdi-android", value: "mdi-android", code: 0xf0032 },
  { icon: "mdi-microsoft-azure", value: "mdi-microsoft-azure", code: 0xf0805 },
  { icon: "mdi-amazon", value: "mdi-amazon", code: 0xf002d },
  { icon: "mdi-apple", value: "mdi-apple", code: 0xf0035 },
  { icon: "mdi-google", value: "mdi-google", code: 0xf02ad },
  { icon: "mdi-disc-player", value: "mdi-disc-player", code: 0xf0960 },
  { icon: "mdi-layers-search", value: "mdi-layers-search", code: 0xf1206 },
  { icon: "mdi-air-conditioner", value: "mdi-air-conditioner", code: 0xf002b },
  { icon: "mdi-webcam", value: "mdi-webcam", code: 0xf05a0 },
  { icon: "mdi-solar-panel", value: "mdi-solar-panel", code: 0xf0d9b },
];

const iconMap = new Map<string, string>();
const iconCodeMap = new Map<string, string>();

iconList.forEach((e) => {
  iconMap.set(e.value, e.icon);
  iconCodeMap.set(e.value, String.fromCodePoint(e.code));
});

export const getIconCode = (icon: string): string => {
  if (!icon) return String.fromCodePoint(0xf0379);
  if (iconCodeMap.has(icon)) {
    return iconCodeMap.get(icon)!;
  }
  const num = parseInt(icon, icon.startsWith("0x") || icon.startsWith("0X") ? 16 : 10);
  if (!isNaN(num) && num > 0) {
    try {
      return String.fromCodePoint(num);
    } catch {
      // fallback
    }
  }
  return iconCodeMap.get("desktop") || String.fromCodePoint(0xf0379);
};

export const getIcon = (icon: string): string => {
  return iconMap.get(icon) || "mdi-comment-question-outline";
};

export const formatTime = (date: any, format: string) => {
  if (!format) {
    format = "{yyyy}/{MM}/{dd} {HH}:{mm}:{ss}";
  }
  return echarts.time.format(date, format, false);
};

export const renderTime = (t: number, type: string) => {
  if (type == "sort") {
    return t;
  }
  if (t < 1) {
    return "";
  }
  const d = new Date(t / (1000 * 1000));
  return formatTime(d, "");
};

export const renderState = (state: string, type: string) => {
  if (type == "sort") {
    return levelNum(state);
  }
  return (
    `<span class="mdi ` +
    getStateIcon(state) +
    ` text-lg" style="color:` +
    getStateColor(state) +
    `;"></span><span class="ml-2">` +
    getStateName(state) +
    `</span>`
  );
};

export const renderNodeState = (state: string, type: string, n: any) => {
  if (type == "sort") {
    return levelNum(state);
  }
  const icon = n.Icon ? getIcon(n.Icon) : getStateIcon(state);
  return (
    `<span class="mdi ` +
    icon +
    ` text-xl" style="color:` +
    getStateColor(state) +
    `;"></span><span class="ml-2">` +
    getStateName(state) +
    `</span>`
  );
};

export const renderIP = (ip: string, type: string) => {
  if (type == "sort") {
    return ip.split(".").reduce((int, v) => Number(int) * 256 + Number(v) + "");
  }
  return ip;
};

export const levelNum = (s: string): number => {
  switch (s) {
    case "high":
      return 0;
    case "low":
      return 1;
    case "warn":
      return 2;
    case "normal":
      return 4;
    case "repair":
      return 3;
  }
  return 5;
};

export const renderScore = (score: number, type: string): any => {
  if (type == "sort") {
    return score;
  }
  return (
    `<span class="mdi ` +
    getScoreIcon(score) +
    ` text-xl" style="color:` +
    getScoreColor(score) +
    `;"></span><span class="ml-2">` +
    score.toFixed(2) +
    `</span>`
  );
};

export const getScoreColor = (s: number) => {
  if (s > 66) {
    return getStateColor("high");
  } else if (s >= 58) {
    return getStateColor("low");
  } else if (s > 50) {
    return getStateColor("warn");
  }
  return getStateColor("info");
};

export const getScoreIcon = (s: number) => {
  if (s > 66) {
    return "mdi-emoticon-dead-outline";
  } else if (s > 58) {
    return "mdi-emoticon-sad-outline";
  } else if (s > 50) {
    return "mdi-emoticon-sick-outline";
  }
  return "mdi-emoticon-excited-outline";
};
