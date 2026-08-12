import { describe, expect, it } from 'vitest';
import {
  decimalToMinorDigits,
  formatCurrencyInput,
  minorDigitsToDecimal,
  parseCurrencyInput,
} from './currency';

describe('BRL currency input helpers', () => {
  it('formats canonical decimals for pt-BR presentation', () => {
    expect(formatCurrencyInput('0.01')).toBe('R$ 0,01');
    expect(formatCurrencyInput('1000.00')).toBe('R$ 1.000,00');
    expect(formatCurrencyInput('')).toBe('');
  });

  it('treats typed or pasted digits as centavos and ignores other characters', () => {
    expect(parseCurrencyInput('1')).toBe('0.01');
    expect(parseCurrencyInput('R$ 1.000,00')).toBe('1000.00');
    expect(parseCurrencyInput('abc')).toBe('');
  });

  it('round-trips minor-unit digits for deletion behavior', () => {
    expect(decimalToMinorDigits('900.00')).toBe('90000');
    expect(minorDigitsToDecimal('9000')).toBe('90.00');
  });
});
