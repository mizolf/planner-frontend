import { ActivityResponse } from "../../../core/models/trip.model";

/** Activities that can be placed on the map, in the order the route visits them. */
export function locatedActivities(
  activities: ActivityResponse[],
): ActivityResponse[] {
  return activities
    .filter((a) => a.latitude != null && a.longitude != null)
    .sort(compareByStartTime);
}

/** Pin number per activity id, so the list and the map always show the same one. */
export function pinNumbers(
  activities: ActivityResponse[],
): ReadonlyMap<number, number> {
  return new Map(locatedActivities(activities).map((a, i) => [a.id, i + 1]));
}

function compareByStartTime(a: ActivityResponse, b: ActivityResponse): number {
  if (a.startTime == null && b.startTime == null) return 0;
  if (a.startTime == null) return 1; // nulls sink to the end
  if (b.startTime == null) return -1;
  return a.startTime.localeCompare(b.startTime);
}
