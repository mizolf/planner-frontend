import { FeaturedTemplateResponse } from '../../core/models/explore.model';
import { Interest } from '../../core/models/trip.model';
import { filterTemplates, orderForUser, sharedInterests, styleTint } from './explore-ideas';

const template = (
  slug: string,
  styleSlug: string,
  name: string,
  destination: string,
  interests: Interest[],
) => ({ slug, styleSlug, name, destination, interests, description: '' }) as unknown as FeaturedTemplateResponse;

const ibiza = template('ibiza', 'nightlife', 'Ibiza Summer', 'Ibiza, Spain', ['NIGHTLIFE', 'FOOD']);
const bali = template('bali', 'relax', 'Bali Retreat', 'Ubud, Bali', ['RELAXATION', 'NATURE', 'FOOD']);
const prague = template('prague', 'weekend-escape', 'Prague City Break', 'Prague, Czech Republic', ['CULTURE', 'HISTORY', 'FOOD']);
const iceland = template('iceland', 'adventure', 'Iceland South Coast', 'South Iceland', ['ADVENTURE', 'NATURE']);
const all = [ibiza, bali, prague, iceland];

describe('explore ideas', () => {
  it('puts the trips with the most shared interests first', () => {
    // Ibiza, Prague and Iceland share one each, so they keep the order of the server
    expect(orderForUser(all, ['NATURE', 'FOOD'])).toEqual([bali, ibiza, prague, iceland]);
  });

  it('keeps the order of the server without interests', () => {
    const input = [...all];
    expect(orderForUser(input, [])).toEqual(all);
    orderForUser(input, ['ADVENTURE']);
    expect(input).toEqual(all);
  });

  it('lists shared interests in the order of the user', () => {
    expect(sharedInterests(bali, ['FOOD', 'SHOPPING', 'NATURE'])).toEqual(['FOOD', 'NATURE']);
    expect(sharedInterests(bali, [])).toEqual([]);
  });

  describe('filterTemplates', () => {
    const filter = (style: string | null, query: string) =>
      filterTemplates(all, {
        style,
        query,
        describe: (t) => (t === prague ? 'Vikend jesen' : ''),
      });

    it('filters by style', () => expect(filter('relax', '')).toEqual([bali]));
    it('ignores case and diacritics', () => expect(filter(null, 'PRÁG')).toEqual([prague]));
    it('finds by the translated words', () => expect(filter(null, 'vikend')).toEqual([prague]));
    it('needs every word', () => expect(filter(null, 'prague spain')).toEqual([]));
    it('combines style and search', () => expect(filter('relax', 'prag')).toEqual([]));
    it('shows everything without a filter', () => expect(filter(null, '  ')).toEqual(all));
  });

  it('has a colour for an unknown style too', () => {
    expect(styleTint('relax')).toBe('#35b4d6');
    expect(styleTint('unknown')).toBe('#34b5fa');
  });
});
