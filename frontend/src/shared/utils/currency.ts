function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

function normalizeMinorDigits(value: string): string {
  return value.replace(/^0+(?=\d)/, '');
}

export function decimalToMinorDigits(value: string): string {
  if (!value) return '';
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(value);
  if (!match) return '';
  const whole = match[1];
  const fraction = (match[2] ?? '').padEnd(2, '0');
  return normalizeMinorDigits(`${whole}${fraction}`);
}

export function minorDigitsToDecimal(value: string): string {
  const digits = normalizeMinorDigits(digitsOnly(value));
  if (!digits) return '';
  const padded = digits.padStart(3, '0');
  const whole = padded.slice(0, -2).replace(/^0+(?=\d)/, '');
  return `${whole}.${padded.slice(-2)}`;
}

export function parseCurrencyInput(value: string): string {
  return minorDigitsToDecimal(value);
}

export function formatCurrencyInput(value: string): string {
  const minorDigits = decimalToMinorDigits(value);
  if (!minorDigits) return '';
  const padded = minorDigits.padStart(3, '0');
  const whole = padded
    .slice(0, -2)
    .replace(/^0+(?=\d)/, '')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${whole},${padded.slice(-2)}`;
}
