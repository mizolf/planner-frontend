import { Injectable, computed, inject, signal } from '@angular/core';
import { isVisibleEvent } from '../../shared/utils/activity-events';
import { ActivityFeedService } from './activity-feed.service';
import { UserService } from './user.service';

const SEEN_KEY = 'notifications_seen_at:';

/**
 * Knows whether other people did something since the user last looked. The backend does
 * not store that, so the last seen time is kept in this browser, separately for each user.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly userService = inject(UserService);
  private readonly activities = inject(ActivityFeedService).activities;

  /** Changes on every save, because localStorage itself is not a signal. */
  private readonly saved = signal(0);

  readonly hasNewActivity = computed(() => {
    this.saved();
    const userId = this.userService.currentUser()?.id;
    if (userId == null) return false;

    const seenAt = this.seenAt(userId);
    return this.activities().some(
      (item) =>
        isVisibleEvent(item) && item.actorId !== userId && Date.parse(item.createdAt) > seenAt,
    );
  });

  /** Everything loaded so far counts as seen. Uses the server's time, not this device's. */
  markSeen(): void {
    const userId = this.userService.currentUser()?.id;
    if (userId == null) return;

    const newest = Math.max(0, ...this.activities().map((item) => Date.parse(item.createdAt)));
    if (newest <= this.seenAt(userId)) return;
    localStorage.setItem(SEEN_KEY + userId, new Date(newest).toISOString());
    this.saved.update((n) => n + 1);
  }

  private seenAt(userId: number): number {
    return Date.parse(localStorage.getItem(SEEN_KEY + userId) ?? '') || 0;
  }
}
