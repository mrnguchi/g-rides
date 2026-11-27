import type { Coordinate } from "../types/map";
export type RoutePreview = {
  coordinates: Coordinate[];
  distanceMeters: number;
  durationMinutes: number;
  instruction: string;
  instructionDistanceMeters: number;
  source: "preview";
};
const cache = new Map<string, { task: Promise<RoutePreview>; expiresAt: number }>();
const validCoordinate = (point: Coordinate) => Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
/** Road geometry from OSRM. Never substitute a fabricated driving route after failure. */
export function getRoutePreview({
  origin,
  destination,
}: {
  origin: Coordinate;
  destination: Coordinate;
}): Promise<RoutePreview> {
  if (!validCoordinate(origin) || !validCoordinate(destination)) return Promise.reject(new Error('Invalid route location.'));
  const key = [
    origin.longitude,
    origin.latitude,
    destination.longitude,
    destination.latitude,
  ].join(",");
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.task;
  const task = (async () => {
    const endpoint =
      process.env.EXPO_PUBLIC_ROUTING_URL ||
      "https://router.project-osrm.org/route/v1/driving";
    const response = await fetch(
      endpoint +
        "/" +
        origin.longitude +
        "," +
        origin.latitude +
        ";" +
        destination.longitude +
        "," +
        destination.latitude +
        "?overview=full&geometries=geojson&radiuses=100;100",
      { signal: AbortSignal.timeout(15000) },
    );
    const data = await response.json();
    const route = data.routes?.[0];
    if (
      !response.ok ||
      data.code !== "Ok" ||
      !route ||
      !Array.isArray(route.geometry?.coordinates) ||
      route.geometry.coordinates.length < 2 ||
      !route.geometry.coordinates.every((point: number[]) => Array.isArray(point) && validCoordinate({longitude:point[0],latitude:point[1]})) ||
      !Number.isFinite(route.distance) || route.distance < 0 ||
      !Number.isFinite(route.duration) || route.duration < 0
    )
      throw new Error("Driving route unavailable.");
    return {
      coordinates: route.geometry.coordinates.map(
        ([longitude, latitude]: number[]) => ({ longitude, latitude }),
      ),
      distanceMeters: route.distance,
      durationMinutes: Math.max(1, Math.ceil(route.duration / 60)),
      instruction: "Follow the route to the pickup point",
      instructionDistanceMeters: route.distance,
      source: "preview" as const,
    };
  })();
  if (cache.size >= 30) cache.delete(cache.keys().next().value!);
  cache.set(key, {task, expiresAt: Date.now() + 5 * 60 * 1000});
  task.catch(() => { if (cache.get(key)?.task === task) cache.delete(key); });
  return task;
}
