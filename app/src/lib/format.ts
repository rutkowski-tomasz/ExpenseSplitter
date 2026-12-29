import { formatISO } from 'date-fns';

const LOCALE = 'en-US';

const currencyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD' });
const signedCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero',
});

export function formatCurrency(value: number, { signed = false }: { signed?: boolean } = {}): string {
  const amount = Math.abs(value) < 0.005 ? 0 : value;
  return (signed ? signedCurrencyFormat : currencyFormat).format(amount);
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString(LOCALE, { dateStyle: 'medium', timeZone: 'UTC' });
}

export function pluralize(count: number, singular: string, plural: string = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

export function todayIsoDate(): string {
  return formatISO(new Date(), { representation: 'date' });
}
