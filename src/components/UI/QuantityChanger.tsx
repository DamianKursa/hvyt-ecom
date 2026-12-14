import React, { useEffect, useState } from 'react';
import { useI18n } from '@/utils/hooks/useI18n';

interface QuantityChangerProps {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  onChange?: (quantity: number) => void;
  className?: string;
  disabled?: boolean;
}

const QuantityChanger: React.FC<QuantityChangerProps> = ({
  quantity,
  onIncrease,
  onDecrease,
  onChange,
  className,
  disabled = false,
}) => {
  const { t } = useI18n();
  const baseClasses =
    'flex items-center justify-between space-x-3 border border-beige-dark rounded-full lg:min-w-[140px]';
  const paddingClass = className !== undefined ? className : 'p-2';
  const [draft, setDraft] = useState<string | null>(null);
  const displayValue = draft ?? String(quantity);

  useEffect(() => {
    setDraft(null);
  }, [quantity]);

  const commitDigits = (raw: string) => {
    if (disabled) return;
    const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
    const parsed = Number.parseInt(digits, 10);
    const next = Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
    setDraft(null);
    if (next !== quantity) {
      onChange?.(next);
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const digits = event.target.value.replace(/\D/g, '').replace(/^0+/, '');

    if (digits === '') {
      setDraft('');
      return;
    }

    const parsed = Number.parseInt(digits, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      return;
    }

    setDraft(null);
    if (parsed !== quantity) {
      onChange?.(parsed);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;

    const input = event.currentTarget;
    const start = input.selectionStart ?? displayValue.length;
    const end = input.selectionEnd ?? displayValue.length;
    const digits = `${displayValue.slice(0, start)}${pasted}${displayValue.slice(end)}`
      .replace(/\D/g, '')
      .replace(/^0+/, '');
    if (!digits) return;

    commitDigits(digits);
  };

  return (
    <div className={`${baseClasses} ${paddingClass} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
      <button
        className="w-8 h-8 text-[24px] flex items-center justify-center rounded-full hover:bg-gray-100 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        onClick={onDecrease}
        disabled={disabled || quantity <= 1}
        type="button"
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        aria-label={t.common.quantity}
        value={displayValue}
        disabled={disabled}
        onChange={handleInputChange}
        onPaste={handlePaste}
        onBeforeInput={(event) => {
          const data = (event.nativeEvent as InputEvent).data;
          if (data != null && /\D/.test(data)) {
            event.preventDefault();
          }
        }}
        onBlur={() => commitDigits(displayValue)}
        onWheel={(event) => event.currentTarget.blur()}
        onKeyDown={(event) => {
          if (disabled) {
            event.preventDefault();
            return;
          }
          if (event.ctrlKey || event.metaKey || event.altKey) return;

          if (event.key === 'ArrowUp') {
            event.preventDefault();
            onIncrease();
            return;
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (quantity > 1) onDecrease();
            return;
          }
          if (event.key === 'Enter') {
            event.currentTarget.blur();
            return;
          }

          const allowed =
            /^\d$/.test(event.key) ||
            ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key);
          if (!allowed) {
            event.preventDefault();
          }
        }}
        style={{ width: `4ch` }}
        className="text-lg text-inherit bg-transparent border-0 border-transparent p-0 m-0 text-center shadow-none outline-none focus:outline-none focus:ring-0 focus:border-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        className="w-8 h-8 text-[24px] flex items-center justify-center rounded-full hover:bg-gray-100 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        onClick={onIncrease}
        disabled={disabled}
        type="button"
      >
        +
      </button>
    </div>
  );
};

export default QuantityChanger;
