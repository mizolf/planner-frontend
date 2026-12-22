import { FeaturedTemplateResponse } from '../../core/models/explore.model';
import { Interest } from '../../core/models/trip.model';
import { toWords } from '../../shared/utils/trip-search';

/** Interests of the user that the trip has too, in the order of the user. */
export function sharedInterests(
  template: FeaturedTemplateResponse,
  liked: readonly Interest[],
): Interest[] {
  return liked.filter((interest) => template.interests.includes(interest));
}

/** The most shared interests first. Equal trips keep the order of the server. */
export function orderForUser(
  templates: readonly FeaturedTemplateResponse[],
  liked: readonly Interest[],
): FeaturedTemplateResponse[] {
  const shared = (template: FeaturedTemplateResponse) => sharedInterests(template, liked).length;
  return [...templates].sort((a, b) => shared(b) - shared(a));
}

export interface IdeaFilter {
  style: string | null;
  query: string;
  /** Translated words that a trip can also be found by: its mood and season. */
  describe: (template: FeaturedTemplateResponse) => string;
}

/** Trips of the style in which every word of the query starts some word of the trip. */
export function filterTemplates(
  templates: readonly FeaturedTemplateResponse[],
  { style, query, describe }: IdeaFilter,
): FeaturedTemplateResponse[] {
  const queryWords = toWords(query);
  return templates.filter((template) => {
    if (style !== null && template.styleSlug !== style) return false;
    if (queryWords.length === 0) return true;
    const tripWords = toWords(
      [template.name, template.destination, template.description, describe(template)].join(' '),
    );
    return queryWords.every((word) => tripWords.some((tripWord) => tripWord.startsWith(word)));
  });
}

const STYLE_TINTS: Record<string, string> = {
  nightlife: '#6a6fd0',
  relax: '#35b4d6',
  'weekend-escape': '#9a6fae',
  adventure: '#e8944a',
};

/** The colour that the top of the page takes while a trip of this style is in the middle. */
export function styleTint(styleSlug: string): string {
  return STYLE_TINTS[styleSlug] ?? '#34b5fa'; // primary-container
}
