import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse } from '../../../core/models/trip.model';
import { DayPlanComponent } from './day-plan.component';

const detail = (endDate: string) =>
  ({
    id: 1,
    startDate: '2027-02-01',
    endDate,
    status: 'UPCOMING',
    days: [
      {
        id: 1,
        dayNumber: 1,
        date: '2027-02-01',
        title: null,
        activities: [{ name: 'A very long activity name that does not fit into one day card' }],
      },
    ],
  }) as unknown as TripDetailResponse;

// These measure the layout; Karma loads the global styles, Tailwind included.
describe('DayPlanComponent layout', () => {
  let fixture: ComponentFixture<DayPlanComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DayPlanComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(DayPlanComponent);
    host = fixture.nativeElement;
    host.style.cssText = 'display:block;width:320px';
  });

  const render = (endDate: string) => {
    fixture.componentRef.setInput('trip', detail(endDate));
    fixture.componentRef.setInput('detail', detail(endDate));
    fixture.detectChanges();
  };

  it('scrolls inside the strip without widening the page', () => {
    render('2027-02-28');

    const strip = host.querySelector('ul')!;
    expect(strip.scrollWidth).toBeGreaterThan(window.innerWidth);
    const page = document.documentElement;
    expect(page.scrollWidth).toBe(page.clientWidth);
  });

  it('gives every day the same width', () => {
    render('2027-02-05');

    const widths = Array.from(host.querySelectorAll('li')).map((li) => li.offsetWidth);
    expect(new Set(widths).size).toBe(1);
  });
});
