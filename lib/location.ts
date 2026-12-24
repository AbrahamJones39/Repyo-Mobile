import * as Location from "expo-location";

const FIX_TIMEOUT_MS = 8000;
const LAST_KNOWN_TIMEOUT_MS = 1000;
const LAST_KNOWN_MAX_AGE_MS = 2 * 60 * 1000;

export type Coords = { lat?: number; lng?: number };

/** Resolve to null if `promise` fails or takes longer than `ms`. */
function orNullAfter<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise
      .then(resolve, () => resolve(null))
      .finally(() => clearTimeout(timer));
  });
}

/**
 * Best-effort position. Returns {} when location is denied or no fix arrives in
 * time, so a weak GPS signal never blocks a status update.
 */
export async function getCoords({ allowLastKnown = false } = {}): Promise<Coords> {
  try {
    // Not timed: the rep may be reading the system permission prompt.
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return {};

    let position = await orNullAfter(Location.getCurrentPositionAsync({}), FIX_TIMEOUT_MS);
    if (!position && allowLastKnown) {
      position = await orNullAfter(
        Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }),
        LAST_KNOWN_TIMEOUT_MS
      );
    }
    return position ? { lat: position.coords.latitude, lng: position.coords.longitude } : {};
  } catch {
    return {};
  }
}
