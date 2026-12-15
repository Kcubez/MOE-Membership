import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDownIcon, CheckIcon } from '@radix-ui/react-icons';
import { useText } from './i18n';
type Option = {
  value: string;
  text: ReactNode;
  disabled?: boolean;
  badge?: string;
  highlight?: string;
};
export function SearchableSelect({
  onLoadMore,
  options,
  value,
  onValueChange,
  searchValue,
  onSearchChange,
  loading,
  disabled,
  required,
  name,
  id,
  className,
  ...aria
}: {
  onLoadMore?: () => void;
  options: Option[];
  value: string;
  onValueChange: (value: string) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  loading?: boolean;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}) {
  const t = useText();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const labels = useRef(new Map<string, ReactNode>());
  for (const option of options)
    if (option.value) labels.current.set(option.value, option.text);
  const selectedOption = options.find((o) => o.value === value);
  const menu = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 320,
    transform: 'none',
  });
  const listId = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const viewport = window.visualViewport;
      const bottom =
        (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight);
      const below = bottom - rect.bottom - 12;
      const above = rect.top - (viewport?.offsetTop || 0) - 12;
      const up = below < 220 && above > below;
      const maxHeight = Math.min(320, Math.max(120, up ? above : below));
      setPosition({
        top: up ? rect.top - 6 : rect.bottom + 6,
        transform: up ? 'translateY(-100%)' : 'none',
        left: Math.max(
          8,
          Math.min(rect.left, window.innerWidth - rect.width - 8),
        ),
        width: Math.min(rect.width, window.innerWidth - 16),
        maxHeight,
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
  const choices = options.filter((o) => o.value && !o.disabled);
  const selectedIndex = choices.findIndex((o) => o.value === value);
  useEffect(() => {
    setActive(selectedIndex);
  }, [searchValue, loading, open, selectedIndex]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    if (selectedIndex >= 0) {
      requestAnimationFrame(() => {
        document
          .getElementById(`${listId}-${selectedIndex}`)
          ?.scrollIntoView({ block: 'nearest' });
      });
    }
    const outside = (e: PointerEvent) => {
      if (
        !root.current?.contains(e.target as Node) &&
        !menu.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, listId, selectedIndex]);
  function choose(option: Option) {
    onValueChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <div
      ref={root}
      className="c-combobox"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <input
        className="c-combobox-validation"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        readOnly
        required={required}
        name={name}
        onInvalid={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
      />
      <button
        ref={trigger}
        id={id}
        type="button"
        className={`c-select${!value ? ' is-placeholder' : ''}${selectedOption?.highlight ? ' has-highlight' : ''} ${className ?? ''}`}
        {...aria}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        <span className="c-select-trigger-content">
          <span className="c-select-trigger-label">
            {labels.current.get(value) ??
              options.find((o) => !o.value)?.text ??
              t('Search')}
          </span>
          {selectedOption?.badge && (
            <span className="c-option-badge">{selectedOption.badge}</span>
          )}
        </span>
        <ChevronDownIcon />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            className="c-combobox-menu c-combobox-floating"
            style={{ position: 'fixed', ...position, zIndex: 1000 }}
            onClick={(e) => e.stopPropagation()}
          >
            <input
              ref={input}
              type="search"
              role="combobox"
              aria-label={
                aria['aria-label']
                  ? `${t('Search')}: ${aria['aria-label']}`
                  : t('Search')
              }
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                active >= 0 ? `${listId}-${active}` : undefined
              }
              placeholder={t('Search')}
              value={searchValue}
              maxLength={120}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  const next = choices.length
                    ? (active +
                        (e.key === 'ArrowDown' ? 1 : -1) +
                        choices.length) %
                      choices.length
                    : -1;
                  setActive(next);
                  document
                    .getElementById(`${listId}-${next}`)
                    ?.scrollIntoView({ block: 'nearest' });
                }
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!loading && choices[active]) choose(choices[active]);
                }
                if (e.key === 'Tab') setOpen(false);
              }}
            />
            <div
              id={listId}
              role="listbox"
              aria-label={aria['aria-label']}
              aria-busy={loading}
              className="c-combobox-options"
            >
              {loading ? (
                <p role="status">{t('Loading…')}</p>
              ) : choices.length ? (
                choices.map((o, i) => (
                  <div
                    key={o.value}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={value === o.value}
                    className={`c-select-option${o.highlight ? ' is-enrolled' : ''}${value === o.value ? ' is-selected' : ''}${active === i ? ' is-highlighted' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(o)}
                  >
                    <span className="c-option-label">{o.text}</span>
                    <span className="c-option-tail">
                      {o.badge && (
                        <span className="c-option-badge">{o.badge}</span>
                      )}
                      {value === o.value && (
                        <CheckIcon className="c-combobox-check" />
                      )}
                    </span>
                  </div>
                ))
              ) : (
                <p role="status">{t('No results found.')}</p>
              )}
            </div>
            {onLoadMore && (
              <button
                type="button"
                className="c-button secondary small"
                disabled={loading}
                onClick={onLoadMore}
              >
                {t('Load more')}
              </button>
            )}
          </div>,
          root.current?.closest('dialog') ||
            root.current?.closest('.console-ui') ||
            document.body,
        )}
    </div>
  );
}
