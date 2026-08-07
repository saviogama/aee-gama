const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;

export function isCalendarDate(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return (
    month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  );
}

export function isYearMonth(value: string): boolean {
  const match = MONTH.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function referenceMonth(date: string): string {
  if (!isCalendarDate(date)) throw new Error('Invalid calendar date.');
  return date.slice(0, 7);
}

export function anchoredDate(month: string, anchorDay: number): string {
  const match = MONTH.exec(month);
  if (!match || !isYearMonth(month) || anchorDay < 1 || anchorDay > 31) {
    throw new Error('Invalid anchored date input.');
  }
  const day = Math.min(
    anchorDay,
    daysInMonth(Number(match[1]), Number(match[2])),
  );
  return `${month}-${String(day).padStart(2, '0')}`;
}

export function nextMonth(month: string): string {
  const match = MONTH.exec(month);
  if (!match || !isYearMonth(month))
    throw new Error('Invalid reference month.');
  const year = Number(match[1]);
  const value = Number(match[2]);
  return value === 12
    ? `${year + 1}-01`
    : `${year}-${String(value + 1).padStart(2, '0')}`;
}

export function dueDate(reference: string, anchorDay: number): string {
  return anchoredDate(nextMonth(reference), anchorDay);
}

export function endDate(
  startDate: string,
  endMonth: string | null,
): string | null {
  if (endMonth === null) return null;
  if (!isCalendarDate(startDate) || !isYearMonth(endMonth)) {
    throw new Error('Invalid service plan dates.');
  }
  return anchoredDate(endMonth, Number(startDate.slice(8, 10)));
}

export function businessMonth(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  if (!year || !month) throw new Error('Unable to derive business month.');
  return `${year}-${month}`;
}

export function businessDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (!year || !month || !day)
    throw new Error('Unable to derive business date.');
  return `${year}-${month}-${day}`;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
