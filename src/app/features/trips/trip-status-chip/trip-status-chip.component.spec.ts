import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TripResponse } from '../../../core/models/trip.model';
import { LanguageService } from '../../../core/services/language.service';
import { TripStatusChipComponent } from './trip-status-chip.component';

const trip = (overrides: Partial<TripResponse>): TripResponse => ({
  id: 1,
  name: 'Winter in Oslo',
  description: '',
  destination: 'Oslo, Norway',
  latitude: null,
  longitude: null,
  startDate: '2027-02-11',
  endDate: '2027-02-18',
  status: 'UPCOMING',
  budget: 0,
  interests: [],
  visibility: 'PRIVATE',
  imageUrl: null,
  createdAt: '2026-12-01T10:00:00',
  updatedAt: '2026-12-01T10:00:00',
  ...overrides,
});

describe('TripStatusChipComponent', () => {
  let fixture: ComponentFixture<TripStatusChipComponent>;
  let language: LanguageService;
  let storedLang: string | null;

  beforeEach(() => {
    storedLang = localStorage.getItem('lang');
    jasmine.clock().install().mockDate(new Date(2026, 11, 19, 10, 0));
    TestBed.configureTestingModule({
      imports: [TripStatusChipComponent, TranslateModule.forRoot()],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      HOME: {
        DAYS_TO_GO: '{{count}} days to go',
        DAYS_TO_GO_ONE: '{{count}} day to go',
        STATUS: { UPCOMING: 'Upcoming', COMPLETED: 'Completed' },
      },
    });
    translate.setTranslation('hr', {
      HOME: { DAYS_TO_GO: 'još {{count}} dana', DAYS_TO_GO_ONE: 'još {{count}} dan' },
    });
    language = TestBed.inject(LanguageService);
    language.use('en');
    fixture = TestBed.createComponent(TripStatusChipComponent);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    if (storedLang === null) localStorage.removeItem('lang');
    else localStorage.setItem('lang', storedLang);
  });

  const render = (overrides: Partial<TripResponse>): string => {
    fixture.componentRef.setInput('trip', trip(overrides));
    fixture.detectChanges();
    return text();
  };
  const text = () => fixture.nativeElement.textContent.trim();

  it('counts down the days to an upcoming trip', () => {
    expect(render({ startDate: '2027-02-11' })).toBe('54 days to go');
    expect(render({ startDate: '2026-12-20' })).toBe('1 day to go');
  });

  it('uses the Croatian singular and plural', () => {
    language.use('hr');
    expect(render({ startDate: '2026-12-20' })).toBe('još 1 dan');
    expect(render({ startDate: '2026-12-21' })).toBe('još 2 dana');
    expect(render({ startDate: '2026-12-30' })).toBe('još 11 dana');
    expect(render({ startDate: '2027-01-09' })).toBe('još 21 dan');
  });

  it('follows a language switch', () => {
    expect(render({ startDate: '2027-01-09' })).toBe('21 days to go');

    language.use('hr');
    fixture.detectChanges();

    expect(text()).toBe('još 21 dan');
  });

  it('shows the status when there is nothing to count down', () => {
    expect(render({ startDate: '2026-12-19' })).toBe('Upcoming');
    expect(render({ status: 'COMPLETED' })).toBe('Completed');
  });
});
