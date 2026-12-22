import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { parseLocalDate } from '../utils/parse-local-date';
import { getFormatter } from './localized-date.pipe';

// Chrome writes "01. ožu" in a Croatian range, but "1. ožu" in a single date
const LEADING_ZERO = /\b0(?=\d)/g;

/** Dates of a trip without repeating the month and year, e.g. "Jan 12 – 14, 2027". */
@Pipe({
  name: 'localizedDateRange',
  standalone: true,
  pure: false,
})
export class LocalizedDateRangePipe implements PipeTransform {
  private translate = inject(TranslateService);

  transform(start: string, end: string): string {
    const from = parseLocalDate(start);
    const to = parseLocalDate(end);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) return '';

    const locale = this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en';
    return getFormatter(locale, 'mediumDate').formatRange(from, to).replace(LEADING_ZERO, '');
  }
}
