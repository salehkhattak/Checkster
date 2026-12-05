// Geo helpers for the live map. No network calls here.
// Honesty rule: a pin is "real" only if it came from real coordinates.
// Everything else is placed near the area centre and marked "approximate".

export interface LatLng {
  lat: number;
  lng: number;
}

// City centres (approximate, city-centre points).
export const CITY_CENTRES: Record<string, LatLng> = {
  peshawar: { lat: 34.0151, lng: 71.5249 },
  islamabad: { lat: 33.6844, lng: 73.0479 },
  rawalpindi: { lat: 33.5651, lng: 73.0169 },
  lahore: { lat: 31.5204, lng: 74.3587 },
  karachi: { lat: 24.8607, lng: 67.0011 },
  swat: { lat: 34.7717, lng: 72.3602 },
};

// Peshawar neighbourhood centres (approximate, ~1 km accuracy).
export const AREA_CENTRES: Record<string, LatLng> = {
  hayatabad: { lat: 33.9808, lng: 71.439 },
  "university-town": { lat: 33.9985, lng: 71.4856 },
  gulbahar: { lat: 34.007, lng: 71.587 },
  saddar: { lat: 34.0055, lng: 71.54 },
  "warsak-road": { lat: 34.078, lng: 71.464 },
  "dalazak-road": { lat: 34.023, lng: 71.468 },
};

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Best known centre for a city + neighbourhood. Falls back to Peshawar. */
export function areaCentre(city?: string, neighbourhood?: string): LatLng {
  const a = neighbourhood ? AREA_CENTRES[slug(neighbourhood)] : undefined;
  if (a) return a;
  const c = city ? CITY_CENTRES[slug(city)] : undefined;
  return c || CITY_CENTRES.peshawar;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Round to 2 decimals (~1.1 km). Used so we never show an exact home/shop spot. */
export function coarse(p: LatLng): LatLng {
  return { lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 };
}

// The old drawn map used a 400x260 canvas with home at (200,136).
// We map that canvas to about +-2 km so old "slot" pins still land near home.
export function slotToLatLng(x: number, y: number, centre: LatLng): LatLng {
  return {
    lat: centre.lat + ((136 - y) / 136) * 0.015,
    lng: centre.lng + ((x - 200) / 200) * 0.02,
  };
}

export function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}
