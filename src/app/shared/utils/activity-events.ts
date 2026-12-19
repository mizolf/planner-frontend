import { ActivityEventType, DashboardActivityItem } from '../../core/models/activity.model';

// Only events with an entry here are rendered. The 4 hidden invite events
// (ACCEPTED/DECLINED/CANCELLED/EXPIRED) and any unknown future event type are
// intentionally absent, so `isVisibleEvent` filters them out instead of
// rendering a blank row.
export const EVENT_TRANSLATION_KEYS: Partial<Record<ActivityEventType, string>> = {
  TRIP_CREATED: 'ACTIVITY_FEED.EVENTS.TRIP_CREATED',
  TRIP_UPDATED: 'ACTIVITY_FEED.EVENTS.TRIP_UPDATED',
  DAY_ADDED: 'ACTIVITY_FEED.EVENTS.DAY_ADDED',
  DAY_UPDATED: 'ACTIVITY_FEED.EVENTS.DAY_UPDATED',
  DAY_DELETED: 'ACTIVITY_FEED.EVENTS.DAY_DELETED',
  ACTIVITY_ADDED: 'ACTIVITY_FEED.EVENTS.ACTIVITY_ADDED',
  ACTIVITY_UPDATED: 'ACTIVITY_FEED.EVENTS.ACTIVITY_UPDATED',
  ACTIVITY_DELETED: 'ACTIVITY_FEED.EVENTS.ACTIVITY_DELETED',
  MEMBER_ADDED: 'ACTIVITY_FEED.EVENTS.MEMBER_ADDED',
  MEMBER_ROLE_CHANGED: 'ACTIVITY_FEED.EVENTS.MEMBER_ROLE_CHANGED',
  MEMBER_REMOVED: 'ACTIVITY_FEED.EVENTS.MEMBER_REMOVED',
  MEMBER_LEFT: 'ACTIVITY_FEED.EVENTS.MEMBER_LEFT',
  INVITE_SENT: 'ACTIVITY_FEED.EVENTS.INVITE_SENT',
};

/** Whether the activity feed shows this event. Hidden ones must not count as news either. */
export function isVisibleEvent(item: DashboardActivityItem): boolean {
  return EVENT_TRANSLATION_KEYS[item.eventType] != null;
}
