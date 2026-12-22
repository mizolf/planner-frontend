import { DecimalPipe, Location } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { debounceTime, distinctUntilChanged, skip } from 'rxjs/operators';
import { PublicTripSummaryResponse } from '../../core/models/community.model';
import { FeaturedTemplateResponse } from '../../core/models/explore.model';
import { ExploreService } from '../../core/services/explore.service';
import { PublicTripsService } from '../../core/services/public-trips.service';
import { UserService } from '../../core/services/user.service';
import { PaginatorComponent } from '../../shared/components/paginator/paginator.component';
import { PluralPipe } from '../../shared/pipes/plural.pipe';
import { filterTemplates, orderForUser, styleTint } from '../explore/explore-ideas';
import { TripCarouselComponent } from '../explore/trip-carousel/trip-carousel.component';
import { TripPanelComponent } from '../explore/trip-panel/trip-panel.component';
import { TripPhotoComponent } from '../my-trips/trip-photo/trip-photo.component';

const SEARCH_DEBOUNCE_MS = 300;
/** Community trips that are visible before "Show all". */
const COMMUNITY_PREVIEW = 3;
/** A surprise among fewer trips than this is not one. */
const ENOUGH_FOR_SURPRISE = 4;

interface Mood {
  slug: string;
  /** From the server, for a style that has no translation yet. */
  name: string;
  examples: FeaturedTemplateResponse[];
}

/** Trip ideas to browse, and below them the trips that other travelers share. */
@Component({
  selector: 'app-explore-page',
  standalone: true,
  imports: [
    DecimalPipe,
    TranslateModule,
    PluralPipe,
    PaginatorComponent,
    TripPhotoComponent,
    TripCarouselComponent,
    TripPanelComponent,
  ],
  templateUrl: './explore-page.component.html',
  styleUrl: './explore-page.component.scss',
})
export class ExplorePageComponent implements OnInit {
  private readonly exploreService = inject(ExploreService);
  private readonly publicTripsService = inject(PublicTripsService);
  private readonly userService = inject(UserService);
  private readonly translate = inject(TranslateService);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);

  private readonly carousel = viewChild(TripCarouselComponent);
  private readonly panel = viewChild.required(TripPanelComponent);
  private readonly community = viewChild.required<ElementRef<HTMLElement>>('community');

  readonly searchTerm = signal('');
  readonly searching = computed(() => this.searchTerm().trim().length > 0);
  readonly mood = signal<string | null>(null);

  // --- Trip ideas: all are loaded, so they are filtered here ---
  readonly templates = this.exploreService.featuredTemplates;
  readonly loading = this.exploreService.featuredTemplatesLoading;
  readonly error = this.exploreService.featuredTemplatesError;

  readonly interests = computed(() => this.userService.currentUser()?.preferredInterests ?? []);
  private readonly ordered = computed(() => orderForUser(this.templates(), this.interests()));
  private readonly language = toSignal(this.translate.onLangChange);

  readonly visibleTemplates = computed(() => {
    this.language(); // the words that `describe` returns follow it
    return filterTemplates(this.ordered(), {
      style: this.mood(),
      query: this.searchTerm(),
      describe: (template) => this.describe(template),
    });
  });

  readonly moods = computed(() => {
    const moods = new Map<string, Mood>();
    for (const template of this.templates()) {
      const { styleSlug: slug, styleName: name } = template;
      const mood = moods.get(slug) ?? { slug, name, examples: [] };
      if (mood.examples.length < 2) mood.examples.push(template);
      moods.set(slug, mood);
    }
    return [...moods.values()];
  });

  readonly active = signal<FeaturedTemplateResponse | null>(null);
  readonly tint = computed(() => styleTint(this.active()?.styleSlug ?? ''));

  // --- Community: the server searches and splits it into pages ---
  readonly communityLoading = this.publicTripsService.loading;
  readonly communityError = this.publicTripsService.error;
  readonly communityPage = this.publicTripsService.page;
  readonly communityTotalPages = this.publicTripsService.totalPages;
  readonly showAllCommunity = signal(this.route.snapshot.data['tab'] === 'COMMUNITY');

  readonly visibleCommunityTrips = computed(() => {
    const trips = this.publicTripsService.trips();
    return this.showAllCommunity() || this.searching() ? trips : trips.slice(0, COMMUNITY_PREVIEW);
  });
  readonly canToggleCommunity = computed(
    () =>
      !this.searching() &&
      (this.publicTripsService.trips().length > COMMUNITY_PREVIEW ||
        this.communityTotalPages() > 1),
  );

  constructor() {
    toObservable(this.searchTerm)
      .pipe(
        skip(1),
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((term) => this.publicTripsService.loadFirstPage(term));

    // /explore/community opens the page at that part, once nothing above it can move it any more
    let waiting = this.showAllCommunity();
    effect(() => {
      if (this.loading() || this.communityLoading() || !waiting) return;
      waiting = false;
      this.afterRender(() => this.scrollToCommunity('auto'));
    });
  }

  ngOnInit(): void {
    if (this.templates().length === 0) this.exploreService.loadFeaturedTemplates();
    this.publicTripsService.loadFirstPage();
  }

  moodName({ slug, name }: Pick<Mood, 'slug' | 'name'>): string {
    const key = `EXPLORE.MOOD.STYLE.${slug}`;
    const translated = this.translate.instant(key);
    return translated === key ? name : translated;
  }

  /** The same mood again turns it off. */
  setMood(slug: string | null): void {
    this.mood.update((current) => (current === slug ? null : slug));
    this.afterRender(() => this.carousel()?.enter());
  }

  clearFilters(): void {
    this.mood.set(null);
    this.searchTerm.set('');
    this.afterRender(() => this.carousel()?.enter());
  }

  surprise(): void {
    if (this.visibleTemplates().length < ENOUGH_FOR_SURPRISE) {
      this.mood.set(null);
      this.searchTerm.set('');
    }
    // Only once the carousel has the new list
    this.afterRender(() => this.carousel()?.spin());
  }

  retry(): void {
    this.exploreService.loadFeaturedTemplates();
  }

  openTemplate(trip: FeaturedTemplateResponse, source: HTMLElement): void {
    this.panel().open({ kind: 'template', trip }, source);
  }

  retryCommunity(): void {
    this.publicTripsService.loadFirstPage(this.searchTerm());
  }

  toggleCommunity(): void {
    this.showAllCommunity.update((all) => !all);
    if (!this.showAllCommunity()) this.publicTripsService.goToPage(0);
    this.location.replaceState(this.showAllCommunity() ? '/explore/community' : '/explore');
  }

  openCommunityTrip(trip: PublicTripSummaryResponse, source: HTMLElement): void {
    this.panel().open({ kind: 'community', trip }, source);
  }

  onPageChange(page: number): void {
    this.publicTripsService.goToPage(page);
    this.scrollToCommunity('smooth');
  }

  private describe({ styleSlug, styleName, recommendedSeason }: FeaturedTemplateResponse): string {
    const season = this.translate.instant(`EXPLORE.SEASON.${recommendedSeason}`);
    return `${this.moodName({ slug: styleSlug, name: styleName })} ${season}`;
  }

  private scrollToCommunity(behavior: ScrollBehavior): void {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.community().nativeElement.scrollIntoView({
      behavior: still ? 'auto' : behavior,
      block: 'start',
    });
  }

  private afterRender(action: () => void): void {
    afterNextRender(action, { injector: this.injector });
  }
}
