import { formatDate } from '@/shared/utils/month';

function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { year, month, day } = parseDate(value);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isYearMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function compareMonths(left: string, right: string) {
  return left.localeCompare(right);
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function deriveEndDate(startDate: string, endMonth: string) {
  if (!isCalendarDate(startDate) || !isYearMonth(endMonth)) return null;
  const { day } = parseDate(startDate);
  const [year, month] = endMonth.split('-').map(Number);
  const finalDay = Math.min(day, daysInMonth(year, month));
  return `${endMonth}-${String(finalDay).padStart(2, '0')}`;
}

export function monthFromEndDate(endDate: string | null | undefined) {
  return endDate ? endDate.slice(0, 7) : '';
}

export function formatDerivedDate(value: string | null) {
  return value ? formatDate(value) : '';
}

export function dueRule(dueDay: number) {
  return `A cobrança vence no dia ${dueDay} do mês seguinte; quando esse dia não existir, vale o último dia do mês.`;
}
