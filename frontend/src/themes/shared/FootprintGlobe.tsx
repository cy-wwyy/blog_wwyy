"use client";

import { useEffect, useRef, useState } from "react";

import type { FootprintPublic, JourneyDetailPublic } from "@/lib/public-api";

type EChartsType = import("echarts").EChartsType;
type ChartOption = Parameters<EChartsType["setOption"]>[0];

interface MapData {
  countries: number[][][];
  chinaBorder?: number[][][];
  provinces: number[][][];
  provinceLabels: Array<{ name: string; lng: number; lat: number }>;
  cities: Array<{ name: string; lng: number; lat: number; major: boolean }>;
}

const CITY_LABEL_POSITIONS: Record<string, string> = {
  北京: "left",
  天津: "right",
  南京: "left",
  上海: "right",
  杭州: "bottom",
  广州: "left",
  香港: "right",
  成都: "left",
  重庆: "right",
  武汉: "right",
  西安: "left",
  昆明: "left",
  拉萨: "left",
  乌鲁木齐: "right",
  哈尔滨: "right",
};

const DUPLICATE_PROVINCE_LABELS = new Set([
  "北京",
  "天津",
  "上海",
  "重庆",
  "香港",
  "澳门",
]);

const EMPTY_MAP_DATA: MapData = {
  countries: [],
  chinaBorder: [],
  provinces: [],
  provinceLabels: [],
  cities: [],
};

const MAP_DATA_URL = "/footprints/map-data.json";
const EARTH_TEXTURE_URL = "/footprints/earth.jpg";

const GLOBE_RADIUS = 100;
const BASE_ROTATE_SENSITIVITY = 0.55;
const ROTATE_REFERENCE_ALTITUDE = 90;
const MIN_ROTATE_FACTOR = 0.08;
const MAX_ROTATE_FACTOR = 1.2;
export const FOOTPRINT_ROUTE_COLORS = [
  "#e07a5f",
  "#6f93e0",
  "#62bd98",
  "#e2b25a",
  "#b88be2",
  "#4fb3bf",
  "#e06c9f",
  "#9db85b",
];

interface GlobeClickParams {
  seriesId?: string;
  seriesName?: string;
  dataIndex?: number;
}

interface SeriesEntry {
  points: FootprintPublic[];
  journey: JourneyDetailPublic | null;
}

interface MatrixLike {
  array: ArrayLike<number>;
}

interface GlobeCameraLike {
  near: number;
  far: number;
  update: () => void;
  viewMatrix?: MatrixLike;
  projectionMatrix?: MatrixLike;
  worldTransform?: MatrixLike;
}

interface GlobeControlLike {
  rotateSensitivity: number | [number, number];
  getCamera?: () => GlobeCameraLike;
  getAlpha?: () => number;
  getBeta?: () => number;
  getDistance?: () => number;
  getCenter?: () => number[];
  setAlpha?: (alpha: number) => void;
  setBeta?: (beta: number) => void;
  setDistance?: (distance: number) => void;
  setCenter?: (center: number[]) => void;
  update?: () => void;
}

interface SavedGlobeView {
  alpha: number;
  beta: number;
  distance: number;
  center: number[] | null;
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(context);
  } catch {
    return false;
  }
}

function captureGlobeView(chart: EChartsType): SavedGlobeView | null {
  const control = getGlobeView(chart)?._control;
  if (!control?.getAlpha || !control.getBeta || !control.getDistance) return null;
  return {
    alpha: control.getAlpha(),
    beta: control.getBeta(),
    distance: control.getDistance(),
    center: control.getCenter?.() ?? null,
  };
}

function restoreGlobeView(chart: EChartsType, saved: SavedGlobeView | null): void {
  if (!saved) return;
  const control = getGlobeView(chart)?._control;
  if (!control) return;
  control.setAlpha?.(saved.alpha);
  control.setBeta?.(saved.beta);
  control.setDistance?.(saved.distance);
  if (saved.center) control.setCenter?.(saved.center);
  if (typeof control.update === "function") {
    control.update();
  } else {
    control.rotateSensitivity = BASE_ROTATE_SENSITIVITY;
  }
  const altitude = Math.max(0, saved.distance - GLOBE_RADIUS);
  applyRotateSensitivity(chart, altitude);
  applyCameraClipping(chart, altitude);
  syncGlobeSurfaceScale(chart);
}

interface GlobeViewLike {
  type?: string;
  _control?: GlobeControlLike;
  _earthMesh?: { scale: { set: (x: number, y: number, z: number) => void } };
}

interface ChartWithViews {
  _componentsViews?: GlobeViewLike[];
}

function getGlobeView(chart: EChartsType): GlobeViewLike | undefined {
  return (chart as unknown as ChartWithViews)._componentsViews?.find(
    (view) => view.type === "globe"
  );
}

function syncGlobeSurfaceScale(chart: EChartsType): void {
  // ECharts GL shrinks its built-in globe mesh to 0.99 * radius while vector
  // layers use the full radius. Scale the mesh back (with a 0.02 unit gap so
  // coplanar markers and labels never z-fight) so everything stays flush.
  const surfaceRadius = GLOBE_RADIUS - 0.02;
  getGlobeView(chart)?._earthMesh?.scale.set(
    surfaceRadius,
    surfaceRadius,
    surfaceRadius
  );
}

function applyRotateSensitivity(chart: EChartsType, altitude: number): void {
  const control = getGlobeView(chart)?._control;
  if (!control) return;
  const factor = clamp(
    altitude / ROTATE_REFERENCE_ALTITUDE,
    MIN_ROTATE_FACTOR,
    MAX_ROTATE_FACTOR
  );
  control.rotateSensitivity = BASE_ROTATE_SENSITIVITY * factor;
}

function applyCameraClipping(chart: EChartsType, altitude: number): void {
  const camera = getGlobeView(chart)?._control?.getCamera?.();
  if (!camera) return;
  const safeAltitude = Math.max(0, altitude);
  // Keep the depth range tight around the globe so coplanar points, labels
  // and boundary lines do not z-fight (which made labels flicker when zoomed out).
  camera.near = Math.max(1, safeAltitude - 30);
  camera.far = GLOBE_RADIUS * 2 + safeAltitude + 80;
  camera.update();
}

function hideDomLabel(element: HTMLElement): void {
  if (element.style.visibility !== "hidden") {
    element.style.visibility = "hidden";
  }
}

function updateDomLabels(chart: EChartsType, layer: HTMLDivElement | null): void {
  if (!layer) return;
  const camera = getGlobeView(chart)?._control?.getCamera?.();
  const view = camera?.viewMatrix?.array;
  const projection = camera?.projectionMatrix?.array;
  const world = camera?.worldTransform?.array;
  if (!camera || !view || !projection || !world) return;
  const width = layer.clientWidth;
  const height = layer.clientHeight;
  if (!width || !height) return;

  const camX = world[12];
  const camY = world[13];
  const camZ = world[14];
  const camDistance = Math.hypot(camX, camY, camZ);
  const radius = GLOBE_RADIUS;
  const facingRange = Math.max(1e-6, camDistance - radius);
  // Screen pixels per world unit at the point of the sphere closest to the
  // camera. Dividing projected tangent vectors by this keeps labels roughly
  // the same apparent size while still foreshortening them on the surface.
  const frontDepth = Math.max(1, camDistance - radius);
  const pixelsPerWorld = (projection[5] * height * 0.5) / frontDepth;
  if (!Number.isFinite(pixelsPerWorld) || pixelsPerWorld <= 0) return;
  const sample = 0.25;

  const projectPoint = (
    x: number,
    y: number,
    z: number
  ): { x: number; y: number } | null => {
    const vx = view[0] * x + view[4] * y + view[8] * z + view[12];
    const vy = view[1] * x + view[5] * y + view[9] * z + view[13];
    const vz = view[2] * x + view[6] * y + view[10] * z + view[14];
    const cx = projection[0] * vx + projection[4] * vy + projection[8] * vz + projection[12];
    const cy = projection[1] * vx + projection[5] * vy + projection[9] * vz + projection[13];
    const cw = projection[3] * vx + projection[7] * vy + projection[11] * vz + projection[15];
    if (cw <= 0) return null;
    return {
      x: ((cx / cw) * 0.5 + 0.5) * width,
      y: (1 - ((cy / cw) * 0.5 + 0.5)) * height,
    };
  };

  for (const node of Array.from(layer.children)) {
    const element = node as HTMLElement;
    const lng = Number(element.dataset.lng);
    const lat = Number(element.dataset.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      hideDomLabel(element);
      continue;
    }

    const lngRad = (lng * Math.PI) / 180;
    const latRad = (lat * Math.PI) / 180;
    const cosLat = Math.cos(latRad);
    const sinLat = Math.sin(latRad);
    const cosLng = Math.cos(lngRad);
    const sinLng = Math.sin(lngRad);
    // Same world-space mapping as ECharts GL's Globe.dataToPoint.
    const wx = radius * cosLat * cosLng;
    const wy = radius * sinLat;
    const wz = -radius * cosLat * sinLng;

    const facing =
      ((camX * wx + camY * wy + camZ * wz) / radius - radius) / facingRange;
    const fade = clamp((facing - 0.02) / 0.1, 0, 1);
    if (fade <= 0) {
      hideDomLabel(element);
      continue;
    }

    const anchor = projectPoint(wx, wy, wz);
    if (!anchor) {
      hideDomLabel(element);
      continue;
    }
    if (
      anchor.x < -140 ||
      anchor.x > width + 140 ||
      anchor.y < -60 ||
      anchor.y > height + 60
    ) {
      hideDomLabel(element);
      continue;
    }

    // Local tangent vectors on the sphere: east (+x in the label) and
    // north (-y in the label, since CSS y goes down).
    const east = [-sinLng, 0, -cosLng] as const;
    const north = [-sinLat * cosLng, cosLat, sinLat * sinLng] as const;
    const eastSample = projectPoint(
      wx + east[0] * sample,
      wy + east[1] * sample,
      wz + east[2] * sample
    );
    const southSample = projectPoint(
      wx - north[0] * sample,
      wy - north[1] * sample,
      wz - north[2] * sample
    );
    if (!eastSample || !southSample) {
      hideDomLabel(element);
      continue;
    }

    const scale = 1 / (sample * pixelsPerWorld);
    const a = (eastSample.x - anchor.x) * scale;
    const b = (eastSample.y - anchor.y) * scale;
    const c = (southSample.x - anchor.x) * scale;
    const d = (southSample.y - anchor.y) * scale;
    if (
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      !Number.isFinite(c) ||
      !Number.isFinite(d)
    ) {
      hideDomLabel(element);
      continue;
    }

    const elementWidth = element.offsetWidth;
    const elementHeight = element.offsetHeight;
    const gap = 6;
    let topLeftX = -elementWidth / 2;
    let topLeftY = -elementHeight / 2;
    switch (element.dataset.position ?? "center") {
      case "left":
        topLeftX = -gap - elementWidth;
        topLeftY = -elementHeight / 2;
        break;
      case "right":
        topLeftX = gap;
        topLeftY = -elementHeight / 2;
        break;
      case "bottom":
        topLeftX = -elementWidth / 2;
        topLeftY = gap;
        break;
      case "top":
        topLeftX = -elementWidth / 2;
        topLeftY = -gap - elementHeight;
        break;
      default:
        break;
    }

    const e = anchor.x + a * topLeftX + c * topLeftY;
    const f = anchor.y + b * topLeftX + d * topLeftY;
    const baseOpacity = element.classList.contains("footprint-globe__label--city")
      ? 1
      : 0.82;
    element.style.transform = `matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${d.toFixed(4)}, ${e.toFixed(2)}, ${f.toFixed(2)})`;
    element.style.opacity = (baseOpacity * fade).toFixed(2);
    element.style.visibility = "visible";
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toCartesian(lng: number, lat: number): [number, number, number] {
  const lngRad = (lng * Math.PI) / 180;
  const latRad = (lat * Math.PI) / 180;
  const cosLat = Math.cos(latRad);
  return [
    cosLat * Math.cos(lngRad),
    cosLat * Math.sin(lngRad),
    Math.sin(latRad),
  ];
}

function slerp(
  a: [number, number],
  b: [number, number],
  t: number
): [number, number] {
  const [x1, y1, z1] = toCartesian(a[0], a[1]);
  const [x2, y2, z2] = toCartesian(b[0], b[1]);
  const dot = clamp(x1 * x2 + y1 * y2 + z1 * z2, -1, 1);
  const omega = Math.acos(dot);
  if (omega < 1e-8) return b;
  const so = Math.sin(omega);
  const k1 = Math.sin((1 - t) * omega) / so;
  const k2 = Math.sin(t * omega) / so;
  const x = k1 * x1 + k2 * x2;
  const y = k1 * y1 + k2 * y2;
  const z = k1 * z1 + k2 * z2;
  const lat = (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI;
  const lng = (Math.atan2(y, x) * 180) / Math.PI;
  return [lng, lat];
}

/** Densify a journey route along the sphere so long legs hug the globe surface. */
function buildRouteCoords(points: FootprintPublic[]): number[][] {
  if (points.length < 2) return [];
  const coords: number[][] = [[points[0].lng, points[0].lat]];
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const current = points[i];
    const a: [number, number] = [prev.lng, prev.lat];
    const b: [number, number] = [current.lng, current.lat];
    const [x1, y1, z1] = toCartesian(a[0], a[1]);
    const [x2, y2, z2] = toCartesian(b[0], b[1]);
    const omega = Math.acos(clamp(x1 * x2 + y1 * y2 + z1 * z2, -1, 1));
    const stepCount = Math.max(1, Math.ceil(omega / ((1.4 * Math.PI) / 180)));
    for (let step = 1; step <= stepCount; step += 1) {
      const t = step / stepCount;
      const [lng, lat] = step === stepCount ? b : slerp(a, b, t);
      coords.push([lng, lat]);
    }
  }
  return coords;
}

function normalizeLongitude(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

function fitView(points: FootprintPublic[], focusJourney: boolean) {
  if (points.length === 0) {
    return { lng: 104, lat: 35, distance: 175 };
  }
  let minLat = Infinity;
  let maxLat = -Infinity;
  const lngs: number[] = [];
  for (const point of points) {
    lngs.push(normalizeLongitude(point.lng));
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
  }
  lngs.sort((a, b) => a - b);

  // Find the largest empty gap on the circle: the points are covered by the
  // complementary arc, which handles journeys crossing the antimeridian.
  let startLng = lngs[0];
  let spanDegrees = 0;
  if (lngs.length > 1) {
    let largestGap = -Infinity;
    for (let index = 0; index < lngs.length; index += 1) {
      const current = lngs[index];
      const next = index === lngs.length - 1 ? lngs[0] + 360 : lngs[index + 1];
      const gap = next - current;
      if (gap > largestGap + 1e-9) {
        largestGap = gap;
        startLng = next;
      }
    }
    spanDegrees = 360 - largestGap;
  }
  const lng = normalizeLongitude(startLng + spanDegrees / 2);
  const lat = (minLat + maxLat) / 2;
  const latSpan = Math.max(0, maxLat - minLat);
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lngSpan = spanDegrees * cosLat;
  const span = Math.max(1.2, latSpan, lngSpan);
  const minDistance = focusJourney ? 24 : 70;
  const distance = clamp(span * 2.6, minDistance, 175);
  return { lng, lat, distance };
}

function buildOption(
  mapData: MapData,
  journeys: JourneyDetailPublic[],
  places: FootprintPublic[],
  focusJourneyId: string | null | undefined,
  seriesMap: Map<string, SeriesEntry>
): { option: Record<string, unknown>; initialDistance: number } {
  seriesMap.clear();

  const focusedJourney =
    focusJourneyId != null
      ? journeys.find((journey) => journey.id === focusJourneyId)
      : undefined;

  const fitPoints = focusedJourney
    ? focusedJourney.points
    : [...journeys.flatMap((journey) => journey.points), ...places];
  const view = fitView(fitPoints, Boolean(focusedJourney));

  const series: Array<Record<string, unknown>> = [];

  if (mapData.countries.length > 0) {
    series.push({
      type: "lines3D",
      coordinateSystem: "globe",
      silent: true,
      polyline: true,
      lineStyle: { color: "rgba(128, 160, 202, 0.34)", width: 1, opacity: 1 },
      data: mapData.countries.map((line) => ({ coords: line })),
    });
  }

  if ((mapData.chinaBorder ?? []).length > 0) {
    series.push({
      type: "lines3D",
      coordinateSystem: "globe",
      silent: true,
      polyline: true,
      lineStyle: { color: "rgba(190, 216, 255, 0.78)", width: 1.3, opacity: 1 },
      data: (mapData.chinaBorder ?? []).map((line) => ({ coords: line })),
    });
  }

  if (mapData.provinces.length > 0) {
    series.push({
      type: "lines3D",
      coordinateSystem: "globe",
      silent: true,
      polyline: true,
      lineStyle: { color: "rgba(162, 195, 238, 0.46)", width: 1.05, opacity: 1 },
      data: mapData.provinces.map((line) => ({ coords: line })),
    });
  }

  const majorCities = mapData.cities.filter((city) => city.major);
  const otherCities = mapData.cities.filter((city) => !city.major);
  if (majorCities.length > 0) {
    series.push({
      type: "scatter3D",
      coordinateSystem: "globe",
      silent: true,
      symbol: "circle",
      symbolSize: 5,
      itemStyle: { color: "#e8f1ff", opacity: 0.92 },
      data: majorCities.map((city) => ({
        name: city.name,
        value: [city.lng, city.lat],
      })),
    });
  }
  if (otherCities.length > 0) {
    series.push({
      type: "scatter3D",
      coordinateSystem: "globe",
      silent: true,
      symbol: "circle",
      symbolSize: 3,
      itemStyle: { color: "rgba(205, 224, 247, 0.72)", opacity: 0.85 },
      data: otherCities.map((city) => ({
        name: city.name,
        value: [city.lng, city.lat],
      })),
    });
  }

  journeys.forEach((journey, journeyIndex) => {
    const color = FOOTPRINT_ROUTE_COLORS[journeyIndex % FOOTPRINT_ROUTE_COLORS.length];
    const isFocused = focusJourneyId == null || journey.id === focusJourneyId;
    const routeCoords = buildRouteCoords(journey.points);
    if (routeCoords.length >= 2) {
      series.push({
        type: "lines3D",
        coordinateSystem: "globe",
        silent: true,
        polyline: true,
        lineStyle: {
          color,
          width: isFocused ? 2.4 : 1.2,
          opacity: isFocused ? 0.92 : 0.38,
        },
        data: [{ coords: routeCoords }],
      });
    }

    const seriesKey = `journey-points-${journey.id}`;
    seriesMap.set(seriesKey, { points: journey.points, journey });
    series.push({
      type: "scatter3D",
      id: seriesKey,
      name: seriesKey,
      coordinateSystem: "globe",
      silent: false,
      symbol: "circle",
      symbolSize: isFocused ? 9 : 7,
      itemStyle: {
        color,
        borderColor: "#07101d",
        borderWidth: 1.5,
        opacity: isFocused ? 1 : 0.62,
      },
      label: {
        show: false,
        formatter: "{b}",
        position: "right",
        distance: 6,
        color: "#f4f8ff",
        fontSize: 12,
        fontWeight: 600,
      },
      emphasis: {
        label: { show: true },
        itemStyle: { color: "#ffffff", opacity: 1 },
      },
      data: journey.points.map((point) => ({
        name: point.title,
        value: [point.lng, point.lat],
      })),
    });
  });

  if (places.length > 0) {
    const placesKey = "standalone-places";
    seriesMap.set(placesKey, { points: places, journey: null });
    series.push({
      type: "scatter3D",
      id: placesKey,
      name: placesKey,
      coordinateSystem: "globe",
      silent: false,
      symbol: "diamond",
      symbolSize: 9,
      itemStyle: {
        color: "#f0b84a",
        borderColor: "#07101d",
        borderWidth: 1.5,
        opacity: 1,
      },
      label: {
        show: false,
        formatter: "{b}",
        position: "right",
        distance: 6,
        color: "#fff1d1",
        fontSize: 12,
        fontWeight: 600,
      },
      emphasis: {
        label: { show: true },
        itemStyle: { color: "#ffffff", opacity: 1 },
      },
      data: places.map((place) => ({
        name: place.title,
        value: [place.lng, place.lat],
      })),
    });
  }

  return {
    option: {
      backgroundColor: "#060b14",
    animation: false,
    globe: {
      silent: true,
      baseTexture: EARTH_TEXTURE_URL,
      globeRadius: GLOBE_RADIUS,
      shading: "lambert",
      environment: "#060b14",
      light: {
        main: { intensity: 0.55, alpha: 24, beta: 18 },
        ambient: { intensity: 0.85 },
      },
      atmosphere: {
        show: true,
        offset: 4,
        color: "#7fb6ff",
        glowPower: 4.5,
        innerGlowPower: 2,
      },
      postEffect: { enable: false },
      temporalSuperSampling: { enable: false },
      viewControl: {
        projection: "perspective",
        autoRotate: false,
        damping: 0.72,
        rotateSensitivity: 0.55,
        zoomSensitivity: 0.9,
        panSensitivity: 0,
        minDistance: 12,
        maxDistance: 360,
        targetCoord: [view.lng, view.lat],
        distance: view.distance,
      },
    },
    series,
    },
    initialDistance: view.distance,
  };
}

export function FootprintGlobe({
  journeys,
  places,
  focusJourneyId,
  onPointClick,
}: {
  journeys: JourneyDetailPublic[];
  places: FootprintPublic[];
  focusJourneyId?: string | null;
  onPointClick?: (
    point: FootprintPublic,
    journey: JourneyDetailPublic | null
  ) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelsLayerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<EChartsType | null>(null);
  const seriesMapRef = useRef<Map<string, SeriesEntry>>(new Map());
  const onPointClickRef = useRef(onPointClick);
  const [mapData, setMapData] = useState<MapData | null>(null);
  const [chartReady, setChartReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onPointClickRef.current = onPointClick;
  }, [onPointClick]);

  useEffect(() => {
    let cancelled = false;
    let chart: EChartsType | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const el = containerRef.current;
    if (!el) return;

    async function setup() {
      try {
        if (!supportsWebGL()) {
          if (!cancelled) setFailed(true);
          return;
        }
        const [data, echartsModule] = await Promise.all([
          fetch(MAP_DATA_URL)
            .then((response) => {
              if (!response.ok) throw new Error("map data unavailable");
              return response.json() as Promise<MapData>;
            })
            .catch(() => EMPTY_MAP_DATA),
          import("echarts"),
        ]);
        await import("echarts-gl");
        if (cancelled) return;
        const container = containerRef.current;
        if (!container) return;
        chart = echartsModule.init(container, undefined, { renderer: "canvas" });
        chartRef.current = chart;
        resizeObserver = new ResizeObserver(() => {
          if (!chart || chart.isDisposed()) return;
          const savedView = captureGlobeView(chart);
          chart.resize();
          restoreGlobeView(chart, savedView);
          updateDomLabels(chart, labelsLayerRef.current);
        });
        resizeObserver.observe(container);
        setMapData(data);
        setChartReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void setup();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      if (chart) {
        chart.dispose();
        chart = null;
      }
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !chartReady || !mapData) return;
    const seriesMap = seriesMapRef.current;
    const { option, initialDistance } = buildOption(
      mapData,
      journeys,
      places,
      focusJourneyId,
      seriesMap
    );
    try {
      chart.setOption(option as unknown as ChartOption, { notMerge: true });
      syncGlobeSurfaceScale(chart);
      applyRotateSensitivity(chart, initialDistance);
      applyCameraClipping(chart, initialDistance);
      updateDomLabels(chart, labelsLayerRef.current);
      chart.off("globecamerachanged");
      chart.on("globecamerachanged", (payload) => {
        const event = payload as unknown as { distance?: number };
        if (typeof event.distance === "number") {
          applyRotateSensitivity(chart, event.distance);
          applyCameraClipping(chart, event.distance);
        }
        updateDomLabels(chart, labelsLayerRef.current);
      });
      chart.off("click");
      chart.on("click", (params) => {
        const clicked = params as unknown as GlobeClickParams;
        if (clicked.dataIndex == null) return;
        const keys = [clicked.seriesName, clicked.seriesId];
        const key = keys.find((item) => item && seriesMap.has(item));
        if (!key) return;
        const entry = seriesMap.get(key);
        if (!entry) return;
        const point = entry.points[clicked.dataIndex];
        if (point) {
          onPointClickRef.current?.(point, entry.journey);
        }
      });
    } catch {
      if (chartRef.current === chart) {
        chartRef.current = null;
      }
      try {
        chart.dispose();
      } catch {
        // Ignore disposal errors from a partially initialized WebGL chart.
      }
      queueMicrotask(() => setFailed(true));
    }
  }, [chartReady, mapData, journeys, places, focusJourneyId]);

  return (
    <div
      className="footprint-globe"
      aria-label="足迹 3D 地球，可拖动旋转、滚轮缩放并点击点位"
    >
      <div ref={containerRef} className="footprint-globe__canvas" />
      <div
        ref={labelsLayerRef}
        className="footprint-globe__labels"
        aria-hidden="true"
      >
        {mapData?.provinceLabels
          .filter((label) => !DUPLICATE_PROVINCE_LABELS.has(label.name))
          .map((label) => (
            <span
              key={`province-${label.name}`}
              className="footprint-globe__label footprint-globe__label--province"
              data-lng={label.lng}
              data-lat={label.lat}
              data-position="center"
            >
              {label.name}
            </span>
          ))}
        {mapData?.cities
          .filter((city) => city.major)
          .map((city) => (
            <span
              key={`city-${city.name}`}
              className="footprint-globe__label footprint-globe__label--city"
              data-lng={city.lng}
              data-lat={city.lat}
              data-position={CITY_LABEL_POSITIONS[city.name] ?? "right"}
            >
              {city.name}
            </span>
          ))}
      </div>
      {!chartReady && !failed ? (
        <div className="footprint-globe__state">正在加载 3D 地球…</div>
      ) : null}
      {failed ? (
        <div className="footprint-globe__state">
          3D 地球加载失败，请查看下方列表。
        </div>
      ) : null}
    </div>
  );
}
