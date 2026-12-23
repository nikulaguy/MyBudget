/** Décale un mois AAAA-MM. */
export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const index = year * 12 + (monthNumber - 1) + offset;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Date locale du jour, AAAA-MM-JJ. `toISOString` donnerait la veille entre minuit et 2 h. */
export function todayInput(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export const thisMonth = () => todayInput().slice(0, 7);

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Partie AAAA-MM-JJ d'une date enregistrée, avec ou sans heure. */
export function dayOf(date: string): string {
  return date.slice(0, 10);
}

function monthDate(month: string): Date {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1);
}

function format(date: Date, options: Intl.DateTimeFormatOptions): string {
  return Number.isNaN(date.getTime())
    ? 'Date inconnue'
    : new Intl.DateTimeFormat('fr-FR', options).format(date);
}

export const formatDate = (date: string) =>
  format(new Date(date), { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateLong = (date: string) =>
  format(new Date(date), { day: 'numeric', month: 'long', year: 'numeric' });

export const formatDayMonth = (date: string) =>
  format(new Date(date), { day: '2-digit', month: '2-digit' });

export const formatDateNumeric = (date: string | number) =>
  format(new Date(date), { day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatDateTimeNumeric = (date: string | number) =>
  format(new Date(date), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const formatMonthHeader = (month: string) =>
  format(monthDate(month), { month: 'long', year: '2-digit' });

export const formatMonthShort = (month: string) =>
  format(monthDate(month), { month: 'short', year: '2-digit' });

export const formatMonthLong = (month: string) =>
  format(monthDate(month), { month: 'long', year: 'numeric' });

/** « de janvier 2026 », « d'avril 2026 ». */
export function ofMonth(month: string): string {
  const label = formatMonthLong(month);
  return /^[aeiouyàâéèêëîïôöûüœ]/i.test(label) ? `d'${label}` : `de ${label}`;
}
