import type { Coordinate } from "../types/map";
const searchEndpoint =
  process.env.EXPO_PUBLIC_PLACE_SEARCH_URL || "https://photon.komoot.io/api/";
const reverseEndpoint =
  process.env.EXPO_PUBLIC_PLACE_REVERSE_URL ||
  "https://photon.komoot.io/reverse";
type Feature = {
  geometry: { coordinates: number[] };
  properties: Record<string, string>;
};
const cache = new Map<string, unknown>();
async function query(url: string) {
  if (cache.has(url)) return cache.get(url) as { features: Feature[] };
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok)
    throw new Error("Location service unavailable. Choose a point on the map.");
  const result = await response.json();
  if (!Array.isArray(result.features))
    throw new Error("Invalid location response");
  if (cache.size >= 80) cache.delete(cache.keys().next().value!);
  cache.set(url, result);
  return result as { features: Feature[] };
}
export async function searchPlaces(text: string) {
  const result = await query(
    `${searchEndpoint}?q=${encodeURIComponent(text)}&limit=6&lat=4.05&lon=9.7`,
  );
  return result.features
    .filter(
      (f) =>
        Number.isFinite(f.geometry?.coordinates?.[0]) &&
        Number.isFinite(f.geometry?.coordinates?.[1]),
    )
    .map((f) => ({
      longitude: f.geometry.coordinates[0],
      latitude: f.geometry.coordinates[1],
    }));
}
export async function reversePlace(point: Coordinate) {
  const result = await query(
    `${reverseEndpoint}?lat=${point.latitude}&lon=${point.longitude}&limit=1`,
  );
  return result.features.map((f) => ({
    name: f.properties.name,
    street: f.properties.street,
    district: f.properties.district ?? f.properties.locality,
    city: f.properties.city ?? f.properties.county,
    region: f.properties.state,
    country: f.properties.country,
  }));
}
