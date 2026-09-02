import {
  anchoredDate,
  businessDate,
  businessMonth,
  dueDate,
  isCalendarDate,
  lastDayOfMonth,
  nextMonth,
} from './business-calendar';

describe('business calendar', () => {
  it.each([
    ['2026-02', 31, '2026-02-28'],
    ['2028-02', 31, '2028-02-29'],
    ['2100-02', 31, '2100-02-28'],
    ['2000-02', 31, '2000-02-29'],
    ['2026-04', 31, '2026-04-30'],
    ['2026-05', 31, '2026-05-31'],
  ])('clamps %s anchor %i to %s', (month, anchor, expected) => {
    expect(anchoredDate(month, anchor)).toBe(expected);
  });

  it('derives calendar-month end and fixed next-month due dates without UTC conversion', () => {
    expect(lastDayOfMonth('2026-02-01')).toBe('2026-02-28');
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29');
    expect(dueDate('2028-01')).toBe('2028-02-03');
    expect(nextMonth('2026-12')).toBe('2027-01');
    expect(businessMonth(new Date('2026-09-01T01:30:00Z'))).toBe('2026-08');
    expect(businessDate(new Date('2026-09-01T01:30:00Z'))).toBe('2026-08-31');
  });

  it('rejects impossible calendar dates', () => {
    expect(isCalendarDate('2026-02-29')).toBe(false);
    expect(isCalendarDate('2028-02-29')).toBe(true);
  });
});
