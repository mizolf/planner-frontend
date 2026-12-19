import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { environment } from "../../../environments/environment";
import { InviteService } from "./invite.service";

describe("InviteService", () => {
  const url = `${environment.apiUrl}/me/invites`;
  let service: InviteService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InviteService);
    http = TestBed.inject(HttpTestingController);
    service.loadMyInvites();
    http.expectOne(url).flush([{ id: 1 }, { id: 2 }]);
  });

  afterEach(() => http.verify());

  const ids = () => service.myPendingInvites().map((invite) => invite.id);

  it("uses only the newest of two loads", () => {
    service.loadMyInvites();
    const old = http.expectOne(url);
    service.loadMyInvites();

    expect(old.cancelled).toBeTrue();
    http.expectOne(url).flush([{ id: 3 }]);
    expect(ids()).toEqual([3]);
  });

  for (const answer of ["accept", "decline"] as const) {
    it(`does not bring an invite back after ${answer}, from a list loaded before it`, () => {
      service.loadMyInvites();
      const before = http.expectOne(url);

      (answer === "accept" ? service.acceptInvite(1) : service.declineInvite(1)).subscribe();
      http.expectOne(`${url}/1/${answer}`).flush(null);

      expect(before.cancelled).toBeTrue();
      expect(ids()).toEqual([2]);

      // Asked again, because the cancelled list could have had something new
      http.expectOne(url).flush([{ id: 2 }, { id: 3 }]);
      expect(ids()).toEqual([2, 3]);
    });
  }
});
