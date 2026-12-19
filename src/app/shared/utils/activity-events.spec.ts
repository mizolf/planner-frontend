import { ActivityEventType, DashboardActivityItem } from '../../core/models/activity.model';
import { isVisibleEvent } from './activity-events';

describe('isVisibleEvent', () => {
  const visible = (eventType: string) =>
    isVisibleEvent({ eventType: eventType as ActivityEventType } as DashboardActivityItem);

  it('shows changes of a trip and sent invites', () => {
    expect(visible('ACTIVITY_ADDED')).toBeTrue();
    expect(visible('INVITE_SENT')).toBeTrue();
  });

  it('hides answers to invites and types it does not know', () => {
    expect(visible('INVITE_DECLINED')).toBeFalse();
    expect(visible('SOMETHING_NEW')).toBeFalse();
  });
});
