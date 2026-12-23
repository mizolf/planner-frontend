import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Interest } from '../../../core/models/trip.model';
import { User } from '../../../core/models/user.model';
import { UserService } from '../../../core/services/user.service';
import { RecommendedTripsComponent } from './recommended-trips.component';

describe('RecommendedTripsComponent', () => {
  const linksFor = (preferredInterests: Interest[]) => {
    TestBed.configureTestingModule({
      imports: [RecommendedTripsComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    TestBed.inject(UserService).setCurrentUser({ id: 1, preferredInterests } as User);
    const fixture = TestBed.createComponent(RecommendedTripsComponent);
    fixture.detectChanges();
    for (const request of TestBed.inject(HttpTestingController).match(() => true)) {
      request.flush([]);
    }
    fixture.detectChanges();
    const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('a'));
    return links.map((a) => [a.textContent!.trim().split(/\s+/).pop(), a.getAttribute('href')]);
  };

  it('sends a user without interests to the profile', () => {
    expect(linksFor([])).toEqual([['EXPLORE.RECOMMENDED.EMPTY.CTA', '/profile']]);
  });

  it('sends a user without matches to the profile', () => {
    expect(linksFor(['FOOD'])).toEqual([['EXPLORE.RECOMMENDED.ADJUST', '/profile']]);
  });
});
