/** Décale un mois AAAA-MM. */
export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const index = year * 12 + (monthNumber - 1) + offset;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Jour local d'un instant, aujourd'hui par défaut, AAAA-MM-JJ. `toISOString` donnerait la veille entre minuit et 2 h. */
export function todayInput(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export const thisMonth = () => todayInput().slice(0, 7);

/**
 * Jour AAAA-MM-JJ d'une date enregistrée. L'app écrit minuit UTC, qui désigne un jour et non un
 * instant : le convertir dans un fuseau à l'ouest de Greenwich donnerait la veille.
 */
export function dayOf(date: string): string {
  const isDay = date.length === 10 || /T00:00:00(\.0+)?Z$/.test(date);
  const instant = new Date(date);
  return isDay || Number.isNaN(instant.getTime()) ? date.slice(0, 10) : todayInput(instant);
}

export const monthOf = (date: string) => dayOf(date).slice(0, 7);

/** Formateur réutilisé : en créer un par ligne ralentit la recherche. */
function dayFormatter(options: Intl.DateTimeFormatOptions) {
  const formatter = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' });
  return (day: string) => {
    const date = new Date(day);
    return Number.isNaN(date.getTime()) ? 'Date inconnue' : formatter.format(date);
  };
}

const short = dayFormatter({ day: 'numeric', month: 'short', year: 'numeric' });
const long = dayFormatter({ day: 'numeric', month: 'long', year: 'numeric' });
const dayMonth = dayFormatter({ day: '2-digit', month: '2-digit' });
const numeric = dayFormatter({ day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatDate = (date: string) => short(dayOf(date));
export const formatDateLong = (date: string) => long(dayOf(date));
export const formatDayMonth = (date: string) => dayMonth(dayOf(date));

/** Date d'une dépense, ou jour local d'un instant en millisecondes. */
export const formatDateNumeric = (date: string | number) =>
  numeric(typeof date === 'number' ? todayInput(new Date(date)) : dayOf(date));

export const formatDateTimeNumeric = (timestamp: number) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);

export const formatMonthHeader = dayFormatter({ month: 'long', year: '2-digit' });
export const formatMonthShort = dayFormatter({ month: 'short', year: '2-digit' });
export const formatMonthLong = dayFormatter({ month: 'long', year: 'numeric' });

/** « de janvier 2026 », « d'avril 2026 ». */
export function ofMonth(month: string): string {
  const label = formatMonthLong(month);
  return /^[aeiouyàâéèêëîïôöûüœ]/i.test(label) ? `d'${label}` : `de ${label}`;
}
