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
  it('has no footer on full-screen pages', async () => {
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
});
