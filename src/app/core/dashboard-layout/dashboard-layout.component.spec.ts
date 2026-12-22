import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';
import { DashboardLayoutComponent } from './dashboard-layout.component';

@Component({ standalone: true, template: '' })
class EmptyPageComponent {}

describe('DashboardLayoutComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          {
            path: '',
            component: DashboardLayoutComponent,
            children: [
              { path: 'home', component: EmptyPageComponent },
              { path: 'trips/:id', data: { fullScreen: true }, component: EmptyPageComponent },
            ],
          },
        ]),
      ],
    });
  });

  it('has no footer on full-screen pages', async () => {
    const harness = await RouterTestingHarness.create('/home');
    const layout = harness.routeDebugElement!.componentInstance as DashboardLayoutComponent;
    expect(layout.fullScreenPage()).toBeFalse();

    await harness.navigateByUrl('/trips/1');
    harness.detectChanges();
    expect(layout.fullScreenPage()).toBeTrue();
    expect(harness.routeNativeElement!.querySelector('app-footer')).toBeNull();

    await harness.navigateByUrl('/home');
    expect(layout.fullScreenPage()).toBeFalse();
  });

  describe('tabs at the bottom', () => {
    const inert = (harness: RouterTestingHarness) =>
      harness.routeNativeElement!.querySelector('[data-tabs]')!.hasAttribute('inert');

    it('are out of reach on full-screen pages', async () => {
      const harness = await RouterTestingHarness.create('/home');
      expect(inert(harness)).toBeFalse();

      await harness.navigateByUrl('/trips/1');
      harness.detectChanges();
      expect(inert(harness)).toBeTrue();
      const tabs = harness.routeNativeElement!.querySelector<HTMLElement>('[data-tabs]')!;
      expect(tabs.style.transform).toContain('translateY');

      await harness.navigateByUrl('/home');
      harness.detectChanges();
      expect(inert(harness)).toBeFalse();
    });

    it('are out of reach from the start when a trip is opened directly', async () => {
      const harness = await RouterTestingHarness.create('/trips/1');
      expect(inert(harness)).toBeTrue();
    });

    it('replace the hamburger', async () => {
      const harness = await RouterTestingHarness.create('/home');
      expect(harness.routeNativeElement!.querySelector('[data-tabs] a[href="/explore"]')).not.toBeNull();
      expect(harness.routeNativeElement!.querySelector('[aria-label="Open menu"]')).toBeNull();
    });
  });
});
