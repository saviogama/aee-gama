import {
  forwardRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
} from 'react';
import {
  decimalToMinorDigits,
  formatCurrencyInput,
  minorDigitsToDecimal,
  parseCurrencyInput,
} from '@/shared/utils/currency';

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'type' | 'value'
> & {
  value?: string;
  onValueChange: (value: string) => void;
};

export const CurrencyInput = forwardRef<HTMLInputElement, Props>(
  function CurrencyInput(
    { value = '', onValueChange, onKeyDown, ...props },
    ref,
  ) {
    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      onKeyDown?.(event);
      if (event.defaultPrevented || event.key !== 'Backspace') return;
      if (
        event.currentTarget.selectionStart !==
          event.currentTarget.selectionEnd ||
        event.currentTarget.selectionEnd !== event.currentTarget.value.length
      )
        return;
      event.preventDefault();
      const digits = decimalToMinorDigits(value);
      onValueChange(minorDigitsToDecimal(digits.slice(0, -1)));
    }

    return (
      <input
        {...props}
        ref={ref}
        type="text"
        inputMode="numeric"
        value={formatCurrencyInput(value)}
        onKeyDown={handleKeyDown}
        onChange={(event) =>
          onValueChange(parseCurrencyInput(event.target.value))
        }
      />
    );
  },
);
