export interface DetectedLocation {
  locationName: string | null;
  latitude: number;
  longitude: number;
}

function currentPosition(timeout: number): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    let settled = false;
    const done = (value: GeolocationPosition | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    navigator.geolocation.getCurrentPosition(
      (position) => done(position),
      () => done(null),
      { timeout, maximumAge: 5 * 60 * 1000, enableHighAccuracy: false },
    );
    window.setTimeout(() => done(null), timeout + 500);
  });
}

async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&addressdetails=1&lat=${lat}&lon=${lon}`,
      { headers: { Accept: "application/json" }, signal: controller.signal },
    );
    window.clearTimeout(timer);
    if (!response.ok) return null;
    const body = (await response.json()) as {
      address?: Record<string, string | undefined>;
      display_name?: string;
    };
    const address = body.address ?? {};
    const place =
      address["city"] ??
      address["town"] ??
      address["village"] ??
      address["suburb"] ??
      address["municipality"] ??
      address["county"] ??
      null;
    const country = address["country"] ?? null;
    if (place && country) return `${place}, ${country}`;
    if (place) return place;
    if (country) return country;
    return body.display_name?.split(",").slice(0, 2).join(",").trim() ?? null;
  } catch {
    return null;
  }
}

/** Best-effort location detection. Never throws — resolves null on any failure. */
export async function detectLocation(): Promise<DetectedLocation | null> {
  if (typeof window === "undefined") return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const position = await currentPosition(10000);
  if (!position) return null;
  const { latitude, longitude } = position.coords;
  const locationName = await reverseGeocode(latitude, longitude);
  return { locationName, latitude, longitude };
}

export interface PlaceResult {
  id: string;
  title: string;
  subtitle: string;
  label: string;
  latitude: number;
  longitude: number;
}

interface NominatimSearchItem {
  place_id?: number | string;
  osm_id?: number | string;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: Record<string, string | undefined>;
}

/** Free-text place search. Never throws — resolves [] on any failure. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        trimmed,
      )}&limit=5&addressdetails=1`,
      { headers: { Accept: "application/json" }, ...(signal ? { signal } : {}) },
    );
    if (!response.ok) return [];
    const body = (await response.json()) as unknown;
    if (!Array.isArray(body)) return [];
    return (body as NominatimSearchItem[])
      .map((item, index) => {
        const lat = Number.parseFloat(item.lat ?? "");
        const lon = Number.parseFloat(item.lon ?? "");
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        const address = item.address ?? {};
        const parts = (item.display_name ?? "").split(",").map((p) => p.trim()).filter(Boolean);
        const title =
          item.name?.trim() ||
          address["city"] ||
          address["town"] ||
          address["village"] ||
          parts[0] ||
          "Unknown place";
        const subtitleParts = [
          address["state"] ?? address["province"] ?? address["county"],
          address["country"],
        ].filter(Boolean) as string[];
        const subtitle = subtitleParts.join(", ") || parts.slice(1).join(", ");
        const label = parts.slice(0, 3).join(", ") || title;
        return {
          id: String(item.place_id ?? item.osm_id ?? `${lat},${lon},${index}`),
          title,
          subtitle,
          label,
          latitude: lat,
          longitude: lon,
        } satisfies PlaceResult;
      })
      .filter((r): r is PlaceResult => r !== null);
  } catch {
    return [];
  }
}
