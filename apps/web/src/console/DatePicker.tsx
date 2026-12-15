import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Cross2Icon,
} from '@radix-ui/react-icons';
import { useText } from './i18n';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function yangonToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseIso(iso?: string): { y: number; m: number; d: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m: m - 1, d };
}

function toIso(y: number, m: number, d: number): string {
  const dt = new Date(Date.UTC(y, m, d));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatDisplay(iso: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(parsed.y, parsed.m, parsed.d)));
}

function isOutOfRange(iso: string, min?: string, max?: string): boolean {
  if (min && iso < min) return true;
  if (max && iso > max) return true;
  return false;
}

export function DatePicker({
  value,
  defaultValue,
  onChange,
  name,
  min,
  max,
  required,
  disabled,
  placeholder = 'Select date',
  'aria-label': ariaLabel,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  'aria-label'?: string;
}) {
  const t = useText();
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? '');
  const currentValue = controlled ? value : internal;

  const today = useMemo(() => yangonToday(), []);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const initialParts =
    parseIso(currentValue) || parseIso(min && min > today ? min : today)!;
  const [viewYear, setViewYear] = useState(initialParts.y);
  const [viewMonth, setViewMonth] = useState(initialParts.m);

  const [pos, setPos] = useState({
    top: 0,
    left: 0,
    transform: 'none',
  });

  function commit(next: string) {
    if (!controlled) setInternal(next);
    onChange?.(next);
  }

  function openCalendar() {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    const base =
      parseIso(currentValue) ||
      (max && today > max ? parseIso(max) : null) ||
      (min && today < min ? parseIso(min) : null) ||
      parseIso(today)!;
    setViewYear(base.y);
    setViewMonth(base.m);
    setOpen(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popWidth = 292;
      const popHeight = 338;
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

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const startOffset = -firstWeekday;
    return Array.from({ length: 42 }, (_, idx) => {
      const dt = new Date(Date.UTC(viewYear, viewMonth, 1 + startOffset + idx));
      const iso = toIso(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
      return {
        iso,
        day: dt.getUTCDate(),
        outside: dt.getUTCMonth() !== viewMonth,
        isToday: iso === today,
        isSelected: iso === currentValue,
        disabled: isOutOfRange(iso, min, max),
      };
    });
  }, [viewYear, viewMonth, today, currentValue, min, max]);

  const yearOptions = useMemo(() => {
    const minY = parseIso(min)?.y ?? 1900;
    const maxY = parseIso(max)?.y ?? 2100;
    const low = Math.max(minY, Math.min(viewYear, parseIso(today)!.y) - 10);
    const high = Math.min(maxY, Math.max(viewYear, parseIso(today)!.y) + 15);
    const years: number[] = [];
    for (let y = low; y <= high; y++) years.push(y);
    if (!years.includes(viewYear)) years.push(viewYear);
    return years.sort((a, b) => a - b);
  }, [viewYear, min, max, today]);

  function stepMonth(delta: number) {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  }

  function clearValue(e: MouseEvent) {
    e.stopPropagation();
    commit('');
    setOpen(false);
  }

  const todayDisabled = isOutOfRange(today, min, max);
  const display = formatDisplay(currentValue);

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
        onClick={openCalendar}
      >
        <CalendarIcon className="c-datepicker-icon" aria-hidden="true" />
        <span className="c-datepicker-text">{display || t(placeholder)}</span>
        {!required && currentValue && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            className="c-datepicker-clear"
            aria-label={t('Clear date')}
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
            className="c-datepicker-popover"
            role="dialog"
            aria-label={ariaLabel || t('Choose date')}
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              transform: pos.transform,
              zIndex: 1000,
            }}
          >
            <div className="c-datepicker-head">
              <button
                type="button"
                className="c-datepicker-nav"
                aria-label={t('Previous month')}
                onClick={() => stepMonth(-1)}
              >
                <ChevronLeftIcon aria-hidden="true" />
              </button>
              <div className="c-datepicker-ym">
                <select
                  aria-label={t('Month')}
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                >
                  {MONTHS.map((label, idx) => (
                    <option key={label} value={idx}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t('Year')}
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="c-datepicker-nav"
                aria-label={t('Next month')}
                onClick={() => stepMonth(1)}
              >
                <ChevronRightIcon aria-hidden="true" />
              </button>
            </div>

            <div className="c-datepicker-weekdays" aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="c-datepicker-grid">
              {calendarDays.map((cell) => (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  className={[
                    'c-datepicker-day',
                    cell.outside && 'is-outside',
                    cell.isToday && 'is-today',
                    cell.isSelected && 'is-selected',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={cell.isSelected}
                  onClick={() => {
                    commit(cell.iso);
                    setOpen(false);
                    anchorRef.current?.focus({ preventScroll: true });
                  }}
                >
                  {cell.day}
                </button>
              ))}
            </div>

            <div className="c-datepicker-footer">
              <button
                type="button"
                className="c-datepicker-action"
                disabled={todayDisabled}
                onClick={() => {
                  commit(today);
                  setOpen(false);
                  anchorRef.current?.focus({ preventScroll: true });
                }}
              >
                {t('Today')}
              </button>
              {!required && currentValue && (
                <button
                  type="button"
                  className="c-datepicker-action is-muted"
                  onClick={() => {
                    commit('');
                    setOpen(false);
                    anchorRef.current?.focus({ preventScroll: true });
                  }}
                >
                  {t('Clear')}
                </button>
              )}
            </div>
          </div>,
          anchorRef.current?.closest('dialog') ||
            anchorRef.current?.closest('.console-ui') ||
            document.body,
        )}
    </span>
  );
}
