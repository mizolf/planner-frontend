import { Component, ViewChild, inject, input } from "@angular/core";
import { NgClass } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Router } from "@angular/router";
import { TranslateModule } from "@ngx-translate/core";

import { ActivityFeedService } from "../../core/services/activity-feed.service";
import { InviteService } from "../../core/services/invite.service";
import { TripService } from "../../core/services/trip.service";
import {
  InviteErrorCode,
  MyInviteResponse,
} from "../../core/models/invite.model";
import { ToastService } from "../../shared/services/toast.service";
import { getMemberRoleColor } from "../../shared/utils/member-role-color";
import { DeclineInviteDialogComponent } from "./decline-invite-dialog.component";

/** The user's pending invites, with everything needed to answer them. */
@Component({
  selector: "app-my-invites",
  standalone: true,
  imports: [NgClass, TranslateModule, DeclineInviteDialogComponent],
  templateUrl: "./my-invites.component.html",
})
export class MyInvitesComponent {
  /** Denser, for narrow places such as a window. */
  readonly compact = input(false);

  private readonly inviteService = inject(InviteService);
  private readonly tripService = inject(TripService);
  private readonly activityFeedService = inject(ActivityFeedService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly invites = this.inviteService.myPendingInvites;
  readonly loading = this.inviteService.loading;
  readonly error = this.inviteService.error;
  readonly accepting = this.inviteService.accepting;

  @ViewChild(DeclineInviteDialogComponent)
  declineDialog?: DeclineInviteDialogComponent;

  getMemberRoleColor = getMemberRoleColor;

  accept(invite: MyInviteResponse): void {
    if (this.accepting.has(invite.id)) return;
    this.accepting.add(invite.id);

    this.inviteService.acceptInvite(invite.id).subscribe({
      next: () => {
        this.accepting.delete(invite.id);
        // The page behind may show trips or activities, and now there is a trip more
        this.tripService.refreshTrips();
        this.activityFeedService.loadRecentActivities();
        this.toastService.show({
          message: "INVITES.SUCCESS.ACCEPTED",
          type: "success",
          action: {
            label: "INVITES.MINE.VIEW_TRIP",
            onClick: () => this.router.navigate(["/trips", invite.tripId]),
          },
        });
      },
      error: (err: HttpErrorResponse) => {
        this.accepting.delete(invite.id);
        this.handleError(err);
      },
    });
  }

  retry(): void {
    this.inviteService.loadMyInvites();
  }

  decline(invite: MyInviteResponse): void {
    this.declineDialog?.open(invite);
  }

  daysUntil(iso: string): number {
    const ms = new Date(iso).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
  }

  private handleError(err: HttpErrorResponse): void {
    const code = err.error?.code as InviteErrorCode | undefined;
    const shouldRefresh =
      err.status === 403 ||
      err.status === 404 ||
      (err.status === 409 &&
        (code === "INVITE_NOT_PENDING" || code === "INVITE_EXPIRED"));

    const messageKey = this.isVerifyEmailError(err)
      ? "INVITES.ERRORS.VERIFY_EMAIL"
      : this.inviteService.mapToErrorKind(err);

    this.toastService.show({ message: messageKey, type: "error" });

    if (shouldRefresh) {
      this.inviteService.loadMyInvites();
    }
  }

  private isVerifyEmailError(err: HttpErrorResponse): boolean {
    if (err.status !== 403) return false;
    const message = (err.error?.message ?? "") as string;
    return message.toLowerCase().includes("verify");
  }
}
