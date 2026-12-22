import { Component, inject, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ToastComponent } from '../../shared/components/toast/toast.component';
import { FooterComponent } from '../../shared/components/footer/footer.component';
import { UserService } from '../services/user.service';
import { ActivityFeedService } from '../services/activity-feed.service';
import { InviteService } from '../services/invite.service';

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [RouterOutlet, TranslateModule, NavbarComponent, ToastComponent, FooterComponent],
  templateUrl: './dashboard-layout.component.html',
  // The bar is transparent at the top of a page, and <body> has no colour of its own
  host: { class: 'block bg-surface' },
})
export class DashboardLayoutComponent implements OnInit {
  userService = inject(UserService);
  inviteService = inject(InviteService);
  private activityFeedService = inject(ActivityFeedService);
  private route = inject(ActivatedRoute);

  /** Set by a child route with `data: { fullScreen: true }` (the trip map). */
  readonly fullScreenPage = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(() => this.route.snapshot.firstChild?.data['fullScreen'] === true),
    ),
    { initialValue: false },
  );

  ngOnInit(): void {
    // The onboarding guard usually loads the user already; only fetch if it hasn't.
    if (!this.userService.currentUser()) {
      this.userService.loadCurrentUser();
    }
    // Both for the marks on the bell in the navbar
    this.inviteService.loadMyInvites();
    this.activityFeedService.loadRecentActivities();
  }
}
