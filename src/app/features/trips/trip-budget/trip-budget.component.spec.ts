import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse } from '../../../core/models/trip.model';
import { TripBudgetComponent } from './trip-budget.component';

/** One day per list of activity costs. */
const trip = (budget: number | null, ...costs: (number | null)[][]) =>
  ({
    budget,
    days: costs.map((day) => ({ activities: day.map((cost) => ({ cost })) })),
  }) as unknown as TripDetailResponse;

describe('TripBudgetComponent', () => {
  let fixture: ComponentFixture<TripBudgetComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripBudgetComponent, TranslateModule.forRoot()],
    });
    fixture = TestBed.createComponent(TripBudgetComponent);
    host = fixture.nativeElement;
  });

  const render = (value: TripDetailResponse) => {
    fixture.componentRef.setInput('trip', value);
    fixture.detectChanges();
  };
  const bar = () => host.querySelector('[role="progressbar"]');

  it('adds up the costs of all days against the budget', () => {
    render(trip(200, [30, null], [20]));

    expect(bar()?.getAttribute('aria-valuenow')).toBe('25');
    expect(host.textContent).toContain('50\u00a0€ / 200\u00a0€');
    expect(host.textContent).toContain('25%');
    expect(host.textContent).toContain('TRIPS.DETAIL.SPENT_LABEL');
  });

  it('warns when over budget and keeps the bar at 100%', () => {
    render(trip(100, [150]));

    expect(bar()?.getAttribute('aria-valuenow')).toBe('100');
    expect(host.textContent).toContain('150%');
    expect(host.textContent).toContain('TRIPS.DETAIL.OVER_BUDGET');
  });

  it('shows only the spent amount without a budget', () => {
    render(trip(null, [40]));

    expect(bar()).toBeNull();
    expect(host.textContent).toContain('TRIPS.DETAIL.SPENT_LABEL');
    expect(host.textContent).toContain('40\u00a0€');
  });

  it('renders nothing without a budget and costs', () => {
    render(trip(null, [null]));

    expect(host.childElementCount).toBe(0);
  });
});
