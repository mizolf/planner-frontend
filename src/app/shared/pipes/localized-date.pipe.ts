import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { parseLocalDate } from '../utils/parse-local-date';

type LocalizedDateFormat =
  | 'mediumDate'
  | 'fullDate'
  | 'monthYear'
  | 'monthShort'
  | 'shortTime'
  | 'weekdayShort'
  | 'dayOfMonth';

const FORMATS: Record<LocalizedDateFormat, Intl.DateTimeFormatOptions> = {
  mediumDate: { year: 'numeric', month: 'short', day: 'numeric' },
  fullDate: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
  monthYear: { year: 'numeric', month: 'long' },
  monthShort: { month: 'short' },
  shortTime: { hour: 'numeric', minute: '2-digit' },
  weekdayShort: { weekday: 'short' },
  dayOfMonth: { day: 'numeric' },
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

export function getFormatter(locale: string, format: LocalizedDateFormat): Intl.DateTimeFormat {
  const key = `${locale}|${format}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, FORMATS[format]);
    formatterCache.set(key, formatter);
  }
  return formatter;
}

@Pipe({
  name: 'localizedDate',
  standalone: true,
  pure: false,
})
export class LocalizedDatePipe implements PipeTransform {
  private translate = inject(TranslateService);

  transform(value: string | Date | null | undefined, format: LocalizedDateFormat = 'mediumDate'): string {
    if (value == null) {
      return '';
    }

    const date = value instanceof Date ? value : parseLocalDate(value);

    if (isNaN(date.getTime())) {
      return '';
    }

    const locale = this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en';
    return getFormatter(locale, format).format(date);
  }
}
