import { ActivityResponse } from "../../../core/models/trip.model";
import { locatedActivities, pinNumbers } from "./trip-pins";

const activity = (
  id: number,
  startTime: string | null,
  latitude: number | null = 59.9,
): ActivityResponse => ({
  id,
  name: `Activity ${id}`,
  description: null,
  location: null,
  latitude,
  longitude: latitude == null ? null : 10.7,
  startTime,
  endTime: null,
  category: null,
  cost: null,
});

describe("trip pins", () => {
  it("orders by start time, with untimed activities last", () => {
    const day = [activity(1, null), activity(2, "15:00:00"), activity(3, "09:00:00")];

    expect(locatedActivities(day).map((a) => a.id)).toEqual([3, 2, 1]);
  });

  it("numbers only activities that have a location", () => {
    const day = [activity(1, "09:00:00"), activity(2, "10:00:00", null), activity(3, "11:00:00")];

    expect([...pinNumbers(day)]).toEqual([[1, 1], [3, 2]]);
  });

  it("does not reorder the list it was given", () => {
    const day = [activity(1, "15:00:00"), activity(2, "09:00:00")];
    locatedActivities(day);

    expect(day.map((a) => a.id)).toEqual([1, 2]);
  });
});
