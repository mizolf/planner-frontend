import {
  AfterViewChecked,
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ActivityFeedService } from '../../core/services/activity-feed.service';
import { InviteService } from '../../core/services/invite.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { BodyScrollLockService } from '../../shared/services/body-scroll-lock.service';
import { SM_SCREEN, mediaQuery } from '../../shared/utils/media-query';
import { ActivityFeedComponent } from '../activity-feed/activity-feed.component';
import { MyInvitesComponent } from '../invites/my-invites.component';

/** The user's invites and recent activity. It exists only while it is open. */
@Component({
  selector: 'app-notifications-window',
  standalone: true,
  imports: [TranslateModule, ActivityFeedComponent, MyInvitesComponent],
  templateUrl: './notifications-window.component.html',
})
export class NotificationsWindowComponent implements AfterViewChecked {
  readonly closed = output<void>();

  private readonly window = viewChild.required<ElementRef<HTMLElement>>('window');

  constructor() {
    const inviteService = inject(InviteService);
    const feed = inject(ActivityFeedService);
    const notifications = inject(NotificationsService);
    const scrollLock = inject(BodyScrollLockService);
    const smallWindow = mediaQuery(SM_SCREEN);

    // The activity feed loads itself
    inviteService.loadMyInvites();

    // The keyboard and screen readers continue inside the window
    effect(() => this.window().nativeElement.focus());

    effect(
      () => {
        if (feed.loading() || feed.error()) return;
        feed.activities();
        untracked(() => notifications.markSeen());
      },
      { allowSignalWrites: true },
    );

    // Full screen: the page behind must not scroll
    effect((onCleanup) => {
      if (smallWindow()) return;
      scrollLock.lock();
      onCleanup(() => scrollLock.unlock());
    });

    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationStart) this.closed.emit();
      });
  }

  /** An answered invite disappears together with the button that had the focus. */
  ngAfterViewChecked(): void {
    if (document.activeElement === document.body) this.window().nativeElement.focus();
  }

  /** On the document, because the focus is lost while an answer is being sent. */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    // Escape belongs to the question about declining while it is open. That dialog is
    // created after this window, so it is still in the page when this runs.
    if (!document.querySelector('[aria-modal=true]')) this.closed.emit();
  }
}
