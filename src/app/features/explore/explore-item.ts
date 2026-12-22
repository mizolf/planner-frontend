import { PublicTripSummaryResponse } from '../../core/models/community.model';
import { FeaturedTemplateResponse } from '../../core/models/explore.model';

/** Something on the explore page that a person can turn into their own trip. */
export type ExploreItem =
  | { kind: 'template'; trip: FeaturedTemplateResponse }
  | { kind: 'community'; trip: PublicTripSummaryResponse };
