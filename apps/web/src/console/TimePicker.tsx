import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ClockIcon, Cross2Icon } from '@radix-ui/react-icons';
import { useText } from './i18n';

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parse24(
  value?: string,
): { hour12: number; minute: number; period: 'AM' | 'PM' } | null {
  if (!value || !/^\d{2}:\d{2}/.test(value)) return null;
  const [hStr, mStr] = value.split(':');
  const h24 = Number(hStr);
  const minute = Number(mStr);
  if (
    Number.isNaN(h24) ||
    Number.isNaN(minute) ||
    h24 < 0 ||
    h24 > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

function to24(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${pad2(h24)}:${pad2(minute)}`;
}

export function formatClock(value?: string): string {
  const parsed = parse24(value);
  if (!parsed) return '';
  return `${pad2(parsed.hour12)}:${pad2(parsed.minute)} ${parsed.period}`;
}

function yangonNow24(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Yangon',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = parts.find((p) => p.type === 'hour')?.value ?? '09';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h === '24' ? '00' : h}:${m}`;
}

export function TimePicker({
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  placeholder = 'Select time',
  'aria-label': ariaLabel,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  'aria-label'?: string;
}) {
  const t = useText();
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? '');
  const currentValue = controlled ? value : internal;

  const anchorRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minListRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const [pos, setPos] = useState({
    top: 0,
    left: 0,
    transform: 'none',
  });

  const parsed = parse24(currentValue);
  const activeHour = parsed?.hour12 ?? 9;
  const activeMinute = parsed?.minute ?? 0;
  const activePeriod: 'AM' | 'PM' = parsed?.period ?? 'AM';

  function commit(next: string) {
    if (!controlled) setInternal(next);
    onChange?.(next);
  }

  function selectParts(h: number, m: number, p: 'AM' | 'PM') {
    commit(to24(h, m, p));
  }

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popWidth = 256;
      const popHeight = 296;
      const viewport = window.visualViewport;
      const vTop = viewport?.offsetTop || 0;
      const vHeight = viewport?.height || window.innerHeight;
      const vWidth = viewport?.width || window.innerWidth;
      const below = vTop + vHeight - rect.bottom - 10;
      const above = rect.top - vTop - 10;
      const flipUp = below < popHeight && above > below;
      const left = Math.max(8, Math.min(rect.left, vWidth - popWidth - 8));
      setPos({
        top: flipUp ? rect.top - 6 : rect.bottom + 6,
        left,
        transform: flipUp ? 'translateY(-100%)' : 'none',
      });
    };
    place();
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const scrollToSelected = (container: HTMLDivElement | null) => {
      const el = container?.querySelector<HTMLElement>('.is-selected');
      if (el && container) {
        container.scrollTop =
          el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
      }
    };
    requestAnimationFrame(() => {
      scrollToSelected(hourListRef.current);
      scrollToSelected(minListRef.current);
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (
        !anchorRef.current?.contains(e.target as Node) &&
        !popoverRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
        anchorRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  function clearValue(e: MouseEvent) {
    e.stopPropagation();
    commit('');
    setOpen(false);
  }

  const display = formatClock(currentValue);

  return (
    <span className="c-datepicker">
      <button
        ref={anchorRef}
        type="button"
        className={`c-datepicker-trigger${currentValue ? ' has-value' : ''}${open ? ' is-open' : ''}`}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        <ClockIcon className="c-datepicker-icon" aria-hidden="true" />
        <span className="c-datepicker-text">{display || t(placeholder)}</span>
        {!required && currentValue && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            className="c-datepicker-clear"
            aria-label={t('Clear time')}
            onClick={clearValue}
          >
            <Cross2Icon aria-hidden="true" />
          </span>
        )}
      </button>
      <input
        className="c-datepicker-native"
        type="text"
        name={name}
        value={currentValue}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        onChange={() => {}}
      />

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="c-timepicker-popover"
            role="dialog"
            aria-label={ariaLabel || t('Choose time')}
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              transform: pos.transform,
              zIndex: 1000,
            }}
          >
            <div className="c-timepicker-cols">
              <div className="c-timepicker-col">
                <span className="c-timepicker-col-head">{t('Hr')}</span>
                <div className="c-timepicker-list" ref={hourListRef}>
                  {HOURS_12.map((h) => {
                    const isSelected = Boolean(parsed) && activeHour === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        className={`c-timepicker-cell${isSelected ? ' is-selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() =>
                          selectParts(h, activeMinute, activePeriod)
                        }
                      >
                        {pad2(h)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="c-timepicker-col">
                <span className="c-timepicker-col-head">{t('Min')}</span>
                <div className="c-timepicker-list" ref={minListRef}>
                  {MINUTES.map((m) => {
                    const isSelected = Boolean(parsed) && activeMinute === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        className={`c-timepicker-cell${isSelected ? ' is-selected' : ''}${m % 5 === 0 ? ' is-major' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => selectParts(activeHour, m, activePeriod)}
                      >
                        {pad2(m)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="c-timepicker-col c-timepicker-period-col">
                <span className="c-timepicker-col-head">{t('AM/PM')}</span>
                <div className="c-timepicker-periods">
                  {(['AM', 'PM'] as const).map((period) => {
                    const isSelected =
                      Boolean(parsed) && activePeriod === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        className={`c-timepicker-cell${isSelected ? ' is-selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() =>
                          selectParts(activeHour, activeMinute, period)
                        }
                      >
                        {period}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="c-datepicker-footer">
              <button
                type="button"
                className="c-datepicker-action"
                onClick={() => {
                  commit(yangonNow24());
                }}
              >
                {t('Now')}
              </button>
              <button
                type="button"
                className="c-timepicker-done"
                onClick={() => {
                  if (!currentValue) {
                    selectParts(activeHour, activeMinute, activePeriod);
                  }
                  setOpen(false);
                  anchorRef.current?.focus({ preventScroll: true });
                }}
              >
                {t('Done')}
              </button>
            </div>
          </div>,
          anchorRef.current?.closest('dialog') ||
            anchorRef.current?.closest('.console-ui') ||
            document.body,
        )}
    </span>
  );
}
