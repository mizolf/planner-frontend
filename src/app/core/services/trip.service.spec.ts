import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { environment } from "../../../environments/environment";
import { TripDetailResponse } from "../models/trip.model";
import { TripService } from "./trip.service";

const detail = (id: number) =>
  ({ id, name: `Trip ${id}`, days: [], members: [] }) as unknown as TripDetailResponse;

describe("TripService trip detail", () => {
  let service: TripService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TripService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const request = (id: number) =>
    http.expectOne({ method: "GET", url: `${environment.apiUrl}/trips/${id}` });

  it("getTripDetail leaves the open trip alone", () => {
    service.loadTripDetail(1);
    request(1).flush(detail(1));

    let received: TripDetailResponse | undefined;
    service.getTripDetail(2).subscribe((trip) => (received = trip));
    expect(service.detailLoading()).toBeFalse();
    request(2).flush(detail(2));

    expect(received?.id).toBe(2);
    expect(service.tripDetail()?.id).toBe(1);
    expect(service.detailLoading()).toBeFalse();
    expect(service.detailError()).toBeNull();
  });

  it("getTripDetail passes an error on without storing it", () => {
    const failed = jasmine.createSpy("failed");
    service.getTripDetail(2).subscribe({ error: failed });
    request(2).flush(null, { status: 404, statusText: "Not Found" });

    expect(failed).toHaveBeenCalledTimes(1);
    expect(service.detailError()).toBeNull();
  });

  it("loadTripDetail fills the open trip", () => {
    service.loadTripDetail(1);
    expect(service.detailLoading()).toBeTrue();
    request(1).flush(detail(1));

    expect(service.tripDetail()?.id).toBe(1);
    expect(service.detailLoading()).toBeFalse();
  });

  it("refreshTrips updates the list without a loading state, and ignores an error", () => {
    const trips = () => http.expectOne({ method: "GET", url: `${environment.apiUrl}/trips` });
    service.loadTrips();
    trips().flush([detail(1)]);

    service.refreshTrips();
    expect(service.loading()).toBeFalse();
    trips().flush([detail(1), detail(2)]);
    expect(service.trips().length).toBe(2);

    service.refreshTrips();
    trips().flush(null, { status: 500, statusText: "Server Error" });
    expect(service.trips().length).toBe(2);
    expect(service.error()).toBeNull();
  });

  it("uses only the newest of two loads, also when the second is a refresh", () => {
    const trips = () => http.expectOne({ method: "GET", url: `${environment.apiUrl}/trips` });
    service.loadTrips();
    const first = trips();
    service.loadTrips();
    expect(first.cancelled).toBeTrue();

    const second = trips();
    service.refreshTrips();
    expect(second.cancelled).toBeTrue();
    expect(service.loading()).toBeTrue();
    trips().flush([detail(1)]);
    expect(service.loading()).toBeFalse();
    expect(service.trips().length).toBe(1);
  });

  it("clear forgets all trips and drops answers on their way", () => {
    service.loadTrips();
    service.loadTripDetail(1);
    request(1).flush(detail(1));
    service.loadTripDetail(2);

    service.clear();

    const pending = http.match(() => true);
    expect(pending.length).toBe(2);
    expect(pending.every((req) => req.cancelled)).toBeTrue();
    expect(service.trips()).toEqual([]);
    expect(service.tripDetail()).toBeNull();
    expect(service.loading()).toBeFalse();
    expect(service.detailLoading()).toBeFalse();
  });

  it("loadTripDetail clears the old trip and maps an error", () => {
    service.loadTripDetail(1);
    request(1).flush(detail(1));

    service.loadTripDetail(2);
    expect(service.tripDetail()).toBeNull();
    request(2).flush(null, { status: 403, statusText: "Forbidden" });

    expect(service.detailError()).toBe("NO_ACCESS");
    expect(service.detailLoading()).toBeFalse();
  });
});
