import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { provideRouter } from "@angular/router";
import { TranslateModule } from "@ngx-translate/core";
import { environment } from "../../../environments/environment";
import { MyInviteResponse } from "../../core/models/invite.model";
import { InviteService } from "../../core/services/invite.service";
import { TripService } from "../../core/services/trip.service";
import { ToastService } from "../../shared/services/toast.service";
import { MyInvitesComponent } from "./my-invites.component";

const invite = (id: number): MyInviteResponse => ({
  id,
  tripId: id * 10,
  tripName: `Trip ${id}`,
  tripDestination: null,
  inviterName: "Ana",
  role: "EDITOR",
  expiresAt: "2099-01-01T10:00:00Z",
});

describe("MyInvitesComponent", () => {
  const url = `${environment.apiUrl}/me/invites`;
  let fixture: ComponentFixture<MyInvitesComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MyInvitesComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MyInvitesComponent);
    host = fixture.nativeElement;
  });

  const load = (...invites: MyInviteResponse[]) => {
    TestBed.inject(InviteService).loadMyInvites();
    http.expectOne(url).flush(invites);
    fixture.detectChanges();
  };
  const rows = () => host.querySelectorAll("li").length;
  const buttons = (text: string) =>
    Array.from(host.querySelectorAll("button")).filter((b) =>
      b.textContent!.trim().endsWith(text),
    );
  const click = (button: HTMLButtonElement) => {
    button.click();
    fixture.detectChanges();
  };
  const toast = () => TestBed.inject(ToastService).toast()?.message;

  it("shows a skeleton, then the invites", () => {
    TestBed.inject(InviteService).loadMyInvites();
    fixture.detectChanges();
    expect(host.querySelector("[role=status]")).not.toBeNull();
    expect(host.textContent).not.toContain("EMPTY");

    http.expectOne(url).flush([invite(1), invite(2)]);
    fixture.detectChanges();
    expect(host.querySelector("[role=status]")).toBeNull();
    expect(rows()).toBe(2);
  });

  it("explains an empty list, in one line when it is compact", () => {
    load();
    expect(host.textContent).toContain("INVITES.MINE.EMPTY.MESSAGE");

    fixture.componentRef.setInput("compact", true);
    fixture.detectChanges();
    expect(host.textContent).toContain("INVITES.MINE.EMPTY.TITLE");
    expect(host.textContent).not.toContain("INVITES.MINE.EMPTY.MESSAGE");
  });

  it("accepts an invite once, even after a double click", () => {
    load(invite(1), invite(2));
    const accept = buttons("INVITES.MINE.ACCEPT")[0];
    accept.click();
    accept.click();

    http.expectOne(`${url}/1/accept`).flush(null);
    fixture.detectChanges();
    expect(rows()).toBe(1);
    expect(toast()).toBe("INVITES.SUCCESS.ACCEPTED");
  });

  it("remembers an answer on its way when the list is opened again", () => {
    load(invite(1));
    click(buttons("INVITES.MINE.ACCEPT")[0]);
    fixture.destroy();

    fixture = TestBed.createComponent(MyInvitesComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
    expect(buttons("INVITES.MINE.DECLINE")[0].disabled).toBeTrue();
  });

  it("loads the list again when the invite is no longer pending", () => {
    load(invite(1));
    click(buttons("INVITES.MINE.ACCEPT")[0]);
    http
      .expectOne(`${url}/1/accept`)
      .flush({ code: "INVITE_NOT_PENDING" }, { status: 409, statusText: "Conflict" });

    expect(toast()).toBe("INVITES.ERRORS.NOT_PENDING");
    http.expectOne(url).flush([]);
    fixture.detectChanges();
    expect(rows()).toBe(0);
  });

  it("shows that loading failed instead of an empty list, and can try again", () => {
    TestBed.inject(InviteService).loadMyInvites();
    http.expectOne(url).flush(null, { status: 500, statusText: "Server Error" });
    fixture.detectChanges();
    expect(host.textContent).toContain("INVITES.MINE.ERROR");
    expect(host.textContent).not.toContain("EMPTY");

    click(buttons("HOME.RETRY")[0]);
    http.expectOne(url).flush([invite(1)]);
    fixture.detectChanges();
    expect(host.textContent).not.toContain("INVITES.MINE.ERROR");
    expect(rows()).toBe(1);
  });

  it("keeps the invites on screen while they load again", () => {
    load(invite(1));
    TestBed.inject(InviteService).loadMyInvites();
    fixture.detectChanges();
    expect(rows()).toBe(1);
  });

  it("refreshes the trips and the activities after accepting", () => {
    load(invite(1));
    click(buttons("INVITES.MINE.ACCEPT")[0]);
    http.expectOne(`${url}/1/accept`).flush(null);

    http.expectOne(`${environment.apiUrl}/trips`).flush([{ id: 10 }]);
    http.expectOne((req) => req.url === `${environment.apiUrl}/activity-feed`);
    expect(TestBed.inject(TripService).trips().length).toBe(1);
  });

  it("asks before declining and holds the page still meanwhile", () => {
    load(invite(1));
    click(buttons("INVITES.MINE.DECLINE")[0]);
    expect(host.querySelector("[aria-modal=true]")).not.toBeNull();
    expect(document.body.style.overflow).toBe("hidden");

    click(buttons("INVITES.MINE.DECLINE_DIALOG.CONFIRM")[0]);
    http.expectOne(`${url}/1/decline`).flush(null);
    fixture.detectChanges();
    expect(host.querySelector("[aria-modal=true]")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(rows()).toBe(0);
  });

  it("lets the page scroll again when it disappears with the question open", () => {
    load(invite(1));
    click(buttons("INVITES.MINE.DECLINE")[0]);

    fixture.destroy();
    expect(document.body.style.overflow).toBe("");
  });
});
