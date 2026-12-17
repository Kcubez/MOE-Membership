import { createDefaults } from './create-defaults';
import { useText } from './i18n';
import {
  Children,
  isValidElement,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  GlobeIcon,
  InfoCircledIcon,
  SewingPinIcon,
  VideoIcon,
} from '@radix-ui/react-icons';
import { DatePicker } from './DatePicker';
import { TimePicker } from './TimePicker';
import { Select } from './Select';
import { Alert, Dialog, BusyLabel } from './Shared';
import { call, messageOf, type Account } from './client';
import { catalogApi, type Plan, type Membership, type Page } from './catalog';
import type { CatalogProps } from './CatalogShared';
import {
  createTrainingEvent,
  listTrainingEvents,
  type Category,
  type TrainingEvent,
} from './program-api';
import { StaffPicker } from './Sessions';
import './field-list.css';
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  const t = useText();
  const required = Children.toArray(children).some(
    (child) =>
      isValidElement<{ required?: boolean }>(child) && child.props.required,
  );
  const full = [
    'Event name',
    'Program name',
    'Category name',
    'Description',
    'Price reason',
    'Reason',
    'Notes',
    'Event',
    'Location address',
    'Meeting link',
    'Screenshot',
  ].includes(label);
  return (
    <div className={`fl-field${full ? ' fl-full' : ''}`}>
      <label>
        <span className="fl-label">
          {t(label)}
          {required && (
            <span className="fl-required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </span>
        {children}
      </label>
      {hint && <small className="c-help">{t(hint)}</small>}
    </div>
  );
}
function useLookup<T extends { id: string }>(path: string, search: string) {
  const [items, setItems] = useState<T[]>([]),
    [next, setNext] = useState<string | null>(null),
    [cursor, setCursor] = useState<{ key: string; value: string }>(),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0);
  const [applied, setApplied] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(search);
      setCursor(undefined);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);
  const key = path + applied;
  const currentCursor = cursor?.key === key ? cursor.value : undefined;
  useEffect(() => {
    const abort = new AbortController();
    setBusy(true);
    setError('');
    if (!currentCursor) {
      setItems([]);
      setNext(null);
    }
    void call<Page<T>>(
      `${path}${path.includes('?') ? '&' : '?'}limit=100&search=${encodeURIComponent(applied)}${currentCursor ? '&cursor=' + encodeURIComponent(currentCursor) : ''}`,
      { signal: abort.signal },
    )
      .then((data) => {
        if (!abort.signal.aborted) {
          setItems((old) =>
            currentCursor
              ? [
                  ...new Map(
                    [...old, ...data.items].map((item) => [item.id, item]),
                  ).values(),
                ]
              : data.items,
          );
          setNext(data.nextCursor);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(messageOf(e));
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [path, applied, currentCursor, retry]);
  return {
    items,
    busy,
    error,
    more: next && !busy ? () => setCursor({ key, value: next }) : undefined,
    retry: () => setRetry((n) => n + 1),
  };
}
export function ProgramPicker({
  value,
  onChange,
  autoSelect,
  enrolledPlanIds,
}: {
  value?: Plan;
  onChange: (plan: Plan | undefined) => void;
  autoSelect?: boolean;
  enrolledPlanIds?: ReadonlySet<string>;
}) {
  const t = useText();
  const [search, setSearch] = useState('');
  const q = useLookup<Plan>(
    '/admin/programs?archived=false&status=Active&configured=true',
    search,
  );
  return (
    <Field label="Program" hint="Active programs only.">
      <Select
        aria-label="Program"
        required
        autoSelect={autoSelect}
        value={value?.id || ''}
        searchValue={search}
        onSearchChange={setSearch}
        loading={q.busy}
        onLoadMore={q.more}
        onValueChange={(id) =>
          onChange(id === value?.id ? value : q.items.find((p) => p.id === id))
        }
      >
        <option value="">Select a program</option>
        {value && !q.items.some((p) => p.id === value.id) && (
          <option
            value={value.id}
            data-badge={
              enrolledPlanIds?.has(value.id) ? t('Already enrolled') : undefined
            }
            data-highlight={
              enrolledPlanIds?.has(value.id) ? 'enrolled' : undefined
            }
          >
            {value.name} · {value.category?.name || value.programType}
          </option>
        )}
        {q.items.map((p) => (
          <option
            key={p.id}
            value={p.id}
            data-badge={
              enrolledPlanIds?.has(p.id) ? t('Already enrolled') : undefined
            }
            data-highlight={enrolledPlanIds?.has(p.id) ? 'enrolled' : undefined}
          >
            {p.name} · {p.category?.name || p.programType}
          </option>
        ))}
      </Select>
      {value && enrolledPlanIds?.has(value.id) && (
        <div className="c-enrolled-banner" role="status">
          <InfoCircledIcon aria-hidden="true" />
          <div>
            <strong>
              {t('This member has already enrolled in this program.')}
            </strong>
            <span>
              {t(
                'You can adjust the enrollment price below if offering a returning-member discount.',
              )}
            </span>
          </div>
        </div>
      )}
      {q.error && <Alert>{q.error}</Alert>}
    </Field>
  );
}
function useAttendanceTypes() {
  const [state, setState] = useState<{
    items: Category[];
    busy: boolean;
    error: string;
  }>({
    items: [],
    busy: true,
    error: '',
  });
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      let cursor: string | null = null;
      const items: Category[] = [];
      try {
        do {
          const query: URLSearchParams = new URLSearchParams({ limit: '100' });
          if (cursor) query.set('cursor', cursor);
          const page: Page<Category> = await call(
            '/admin/attendance-types?' + query,
            {
              signal: controller.signal,
            },
          );
          items.push(...page.items);
          cursor = page.nextCursor;
        } while (cursor);
        if (!controller.signal.aborted)
          setState({ items, busy: false, error: '' });
      } catch (error) {
        if (!controller.signal.aborted)
          setState({ items: [], busy: false, error: messageOf(error) });
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  return state;
}
function ratesFor(plan?: Plan): Plan['attendanceRates'] {
  if (plan?.attendanceRates?.length) return plan.attendanceRates;
  return plan?.attendanceType
    ? [{ typeId: plan.attendanceType, price: plan.price }]
    : [];
}
export function ProgramFields({ plan }: { plan?: Plan }) {
  const [slotUnit, setSlotUnit] = useState(plan?.slotUnit || 'day');
  const [eligibleCount, setEligibleCount] = useState(
    String(plan?.eligibleCount ?? ''),
  );

  const t = useText();
  const types = useAttendanceTypes();
  const [selected, setSelected] = useState(() => ratesFor(plan));
  const [rememberedPrices, setRememberedPrices] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(ratesFor(plan).map((rate) => [rate.typeId, rate.price])),
  );
  const [masterPrice, setMasterPrice] = useState(plan?.price ?? '');
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState<Category | undefined>(
      plan?.category || undefined,
    );
  const q = useLookup<Category>('/admin/categories?active=true', search);
  const visibleTypes = types.items.filter(
    (type) => type.active || selected.some((rate) => rate.typeId === type.id),
  );
  const canApplyMaster =
    masterPrice.trim() !== '' &&
    selected.length > 0 &&
    selected.some((rate) => rate.price !== masterPrice);

  function toggleType(typeId: string, checked: boolean) {
    if (checked) {
      const initialPrice =
        rememberedPrices[typeId] !== undefined
          ? rememberedPrices[typeId]
          : masterPrice;
      setSelected((current) =>
        current.some((option) => option.typeId === typeId)
          ? current
          : [...current, { typeId, price: initialPrice }],
      );
    } else {
      setSelected((current) => {
        const existing = current.find((option) => option.typeId === typeId);
        if (existing) {
          setRememberedPrices((prev) => ({
            ...prev,
            [typeId]: existing.price,
          }));
        }
        return current.filter((option) => option.typeId !== typeId);
      });
    }
  }

  function updateRatePrice(typeId: string, price: string) {
    setRememberedPrices((prev) => ({ ...prev, [typeId]: price }));
    setSelected((current) =>
      current.map((option) =>
        option.typeId === typeId ? { ...option, price } : option,
      ),
    );
  }

  function applyMasterPrice() {
    if (masterPrice.trim() === '') return;
    setRememberedPrices((prev) => {
      const next = { ...prev };
      for (const option of selected) next[option.typeId] = masterPrice;
      return next;
    });
    setSelected((current) =>
      current.map((option) => ({ ...option, price: masterPrice })),
    );
  }

  function renderModeIcon(type: Category) {
    if (type.locationKind === 'venue')
      return <SewingPinIcon aria-hidden="true" />;
    if (type.name.toLowerCase().includes('zoom')) {
      return <VideoIcon aria-hidden="true" />;
    }
    return <GlobeIcon aria-hidden="true" />;
  }

  return (
    <div className="fl-grid">
      <Field
        label="Program Type"
        hint={category?.description || 'Choose an active program type.'}
      >
        <Select
          aria-label="Program Type"
          required
          autoSelect={!plan}
          name="categoryId"
          value={category?.id || ''}
          searchValue={search}
          onSearchChange={setSearch}
          loading={q.busy}
          onLoadMore={q.more}
          onValueChange={(id) =>
            setCategory(
              id === category?.id ? category : q.items.find((c) => c.id === id),
            )
          }
        >
          <option value="">Select a program type</option>
          {category && !q.items.some((c) => c.id === category.id) && (
            <option value={category.id}>{category.name}</option>
          )}
          {q.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        {q.error && <Alert>{q.error}</Alert>}
      </Field>

      <Field label="Status" hint="Inactive programs cannot be enrolled.">
        <Select
          aria-label="Program status"
          name="status"
          required
          defaultValue={plan?.status || 'Active'}
        >
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </Select>
      </Field>

      <Field
        label="Eligible count"
        hint={
          slotUnit === 'hour'
            ? 'Hours in one scheduled session. The event has one attendance check-in.'
            : 'Number of distinct dates to schedule for the event.'
        }
      >
        <input
          placeholder={slotUnit === 'hour' ? 'e.g. 6' : 'e.g. 3'}
          name="eligibleCount"
          type="number"
          required
          min={1}
          max={99}
          step={1}
          value={eligibleCount}
          onChange={(event) => setEligibleCount(event.target.value)}
        />
      </Field>
      <Field label="Slot unit">
        <Select
          required
          name="slotUnit"
          aria-label="Slot unit"
          value={slotUnit}
          onValueChange={(value) =>
            setSlotUnit(value === 'hour' ? 'hour' : 'day')
          }
        >
          <option value="day">Day slot</option>
          <option value="hour">Hour slot</option>
        </Select>
      </Field>

      <Field label="Master price" hint="Minimum 0 · two decimal places.">
        <input
          placeholder="0.00"
          name="price"
          required
          type="number"
          min={0}
          max="999999999999.99"
          step="0.01"
          value={masterPrice}
          onChange={(event) => setMasterPrice(event.target.value)}
        />
      </Field>

      <fieldset className="fl-rates-section fl-full">
        <legend className="fl-sr-only">
          {t('Attendance types and prices')}
        </legend>
        <div className="fl-rates-header">
          <div className="fl-rates-title-group">
            <div className="fl-rates-title-row">
              <span className="fl-label">
                {t('Attendance types and prices')}
                <span className="fl-required" aria-hidden="true">
                  {' '}
                  *
                </span>
              </span>
              {!types.busy && visibleTypes.length > 0 && (
                <span
                  className={`fl-rates-count${selected.length === 0 ? ' is-empty' : ''}`}
                >
                  {selected.length} / {visibleTypes.length} {t('enabled')}
                </span>
              )}
            </div>
            <p className="c-help">
              {t(
                'Enable at least one attendance mode and set its price for this program.',
              )}
            </p>
          </div>
          {canApplyMaster && (
            <button
              type="button"
              className="fl-rates-apply"
              onClick={applyMasterPrice}
            >
              <CopyIcon aria-hidden="true" />
              {t('Apply master price')}
            </button>
          )}
        </div>

        {types.error && <Alert>{types.error}</Alert>}

        {types.busy ? (
          <div className="fl-rates-list" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div className="fl-rate-skeleton" key={i} />
            ))}
          </div>
        ) : visibleTypes.length === 0 ? (
          <p className="fl-rates-empty">
            {t('No active attendance types available.')}
          </p>
        ) : (
          <div className="fl-rates-list">
            {visibleTypes.map((type) => {
              const rate = selected.find((option) => type.id === option.typeId);
              const modeHint =
                type.description ||
                (type.locationKind === 'venue'
                  ? t('In-person venue')
                  : t('Online meeting link'));
              return (
                <div
                  key={type.id}
                  className={`fl-rate-row${rate ? ' is-selected' : ''}`}
                >
                  <label className="fl-rate-toggle">
                    <span className="fl-switch">
                      <input
                        type="checkbox"
                        name="attendanceTypeId"
                        value={type.id}
                        checked={!!rate}
                        onChange={(event) =>
                          toggleType(type.id, event.target.checked)
                        }
                      />
                      <span className="fl-switch-track" aria-hidden="true" />
                    </span>
                    <span className="fl-rate-icon">{renderModeIcon(type)}</span>
                    <span className="fl-rate-meta">
                      <span className="fl-rate-name">
                        {type.name}
                        {!type.active && (
                          <span className="fl-rate-badge">{t('Inactive')}</span>
                        )}
                      </span>
                      <span className="fl-rate-hint">{modeHint}</span>
                    </span>
                  </label>
                  <div className="fl-rate-price-col">
                    {rate ? (
                      <div className="fl-rate-input-wrap">
                        <span className="fl-rate-prefix" aria-hidden="true">
                          {t('Price')}
                        </span>
                        <input
                          name={'attendancePrice-' + type.id}
                          aria-label={type.name + ' price'}
                          type="number"
                          min="0"
                          max="999999999999.99"
                          step="0.01"
                          placeholder="0.00"
                          required
                          value={rate.price}
                          onChange={(event) =>
                            updateRatePrice(type.id, event.target.value)
                          }
                        />
                      </div>
                    ) : (
                      <span className="fl-rate-disabled-tag">
                        {t('Not offered')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!types.busy && visibleTypes.length > 0 && selected.length === 0 && (
          <p className="fl-rates-warning">
            {t('Select at least one attendance type to save this program.')}
          </p>
        )}
      </fieldset>
    </div>
  );
}
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
type DateEntry = { date: string; address?: string; time?: string };
function scheduledDays(plan?: Plan) {
  if (!plan?.eligibleCount) return 0;
  return plan.slotUnit === 'hour' ? 1 : plan.eligibleCount;
}
export function TrainingDialog({
  onClose,
  onDone,
  onAuthError,
}: CatalogProps & { onClose: () => void; onDone: (message: string) => void }) {
  const t = useText();
  const [plan, setPlan] = useState<Plan>(),
    [staff, setStaff] = useState<string[]>([]),
    [dates, setDates] = useState<DateEntry[]>([]),
    [location, setLocation] = useState(''),
    [time, setTime] = useState(''),
    [price, setPrice] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const types = useAttendanceTypes();
  const availableRates = ratesFor(plan).filter((rate) =>
    types.items.some((type) => type.id === rate.typeId && type.active),
  );
  const [eventType, setEventType] = useState('');
  const chosenType = types.items.find((type) => type.id === eventType);
  const offline = chosenType?.locationKind === 'venue';
  const canReset = () =>
    !(
      dates.some((d) => d.date || d.address || d.time) ||
      staff.length ||
      location ||
      time
    ) ||
    window.confirm(
      'Changing the program will clear dates, address/time overrides and assigned admins. Continue?',
    );
  function reset(p?: Plan) {
    setPlan(p);
    setDates(Array.from({ length: scheduledDays(p) }, () => ({ date: '' })));
    setStaff([]);
    setLocation('');
    setTime('');
    const options = ratesFor(p).filter((rate) =>
      types.items.some((type) => type.id === rate.typeId && type.active),
    );
    setEventType(options[0]?.typeId ?? '');
    setPrice(options[0]?.price ?? p?.price ?? '');
    setError('');
  }
  const [reusing, setReusing] = useState(false);
  async function reuseLastEvent() {
    const previous = createDefaults.event;
    if (!previous || !canReset()) return;
    setReusing(true);
    setError('');
    try {
      const current = await catalogApi.getPlan(previous.planId);
      const rate = ratesFor(current).find(
        (option) =>
          option.typeId === previous.eventType &&
          types.items.some((type) => type.id === option.typeId && type.active),
      );
      if (
        current.archived ||
        current.trashedAt ||
        current.status !== 'Active' ||
        !current.category?.active ||
        !scheduledDays(current) ||
        !rate
      )
        throw new Error(
          'The previous program or attendance type is no longer available.',
        );
      reset(current);
      setEventType(rate.typeId);
      setPrice(rate.price);
      setTime(previous.time);
      if (
        types.items.find((type) => type.id === rate.typeId)?.locationKind ===
        'venue'
      )
        setLocation(previous.venue);
    } catch (error) {
      setError(messageOf(error));
      onAuthError(error);
    } finally {
      setReusing(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (reusing || !plan) return;
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      if (!staff.length) throw new Error('Select at least one assigned admin.');
      if (
        dates.length !== scheduledDays(plan) ||
        new Set(dates.map((d) => d.date)).size !== dates.length
      )
        throw new Error('Choose distinct dates.');
      await createTrainingEvent({
        name: String(f.get('name')).trim(),
        planId: plan.id,
        planVersion: plan.version,
        eventType,
        price,
        eventTime: time,
        ...(offline
          ? { venue: location.trim() }
          : { meetingLink: location.trim() }),
        status: String(f.get('status')),
        staffIds: staff,
        dates: dates.map((d) => ({
          date: d.date,
          address: (d.address ?? location).trim(),
          time: d.time ?? time,
        })),
        reason: String(f.get('reason')).trim(),
      });
      createDefaults.event = {
        planId: plan.id,
        eventType,
        time,
        venue: offline ? location.trim() : '',
      };
      onDone('Training event created.');
    } catch (e) {
      setError(messageOf(e));
      onAuthError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={t('Create training event')} onClose={onClose} busy={busy}>
      <form className="c-form fl-form" onSubmit={submit}>
        {createDefaults.event && (
          <button
            type="button"
            className="c-button secondary small"
            disabled={busy || reusing || types.busy}
            onClick={() => void reuseLastEvent()}
          >
            <BusyLabel busy={reusing} active="Loading last event…">
              {t('Use last event settings')}
            </BusyLabel>
          </button>
        )}
        <Field label="Event name">
          <input
            name="name"
            required
            minLength={3}
            maxLength={100}
            autoFocus
            placeholder={t('e.g. Yoga Foundations — Batch A')}
          />
        </Field>
        <ProgramPicker
          autoSelect
          value={plan}
          onChange={(p) => {
            if (p?.id === plan?.id) return;
            if (canReset()) reset(p);
          }}
        />
        {plan && (
          <>
            <Field label="Program Type">
              <input readOnly value={plan.category?.name || plan.programType} />
            </Field>
            <Field label="Attendance type">
              <Select
                required
                autoSelect
                aria-label="Attendance type"
                value={eventType}
                onValueChange={(id) => {
                  setEventType(id);
                  setLocation('');
                  setDates(
                    dates.map((date) => ({ ...date, address: undefined })),
                  );
                  setPrice(
                    availableRates.find((rate) => rate.typeId === id)?.price ||
                      '',
                  );
                }}
              >
                <option value="">Select attendance type</option>
                {availableRates.map((rate) => (
                  <option key={rate.typeId} value={rate.typeId}>
                    {types.items.find((type) => type.id === rate.typeId)?.name}
                  </option>
                ))}
              </Select>
              {types.error && <Alert>{types.error}</Alert>}
            </Field>
          </>
        )}
        <div className="fl-grid">
          <Field label="Price" hint="Prefilled from program — editable.">
            <input
              type="number"
              required
              min={0}
              step="0.01"
              max="999999999999.99"
              placeholder={t('Prefilled from program')}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Field label="Event time" hint="Myanmar time (Asia/Yangon).">
            <TimePicker
              aria-label={t('Event time')}
              required
              value={time}
              onChange={setTime}
            />
          </Field>
        </div>
        {plan && (
          <Field
            label={offline ? 'Location address' : 'Meeting link'}
            hint={
              offline
                ? 'Shown and required when Attendance Type is Offline.'
                : 'Shown and required for Online or Zoom events.'
            }
          >
            <input
              required
              type={offline ? 'text' : 'url'}
              pattern={offline ? undefined : 'https?://.*'}
              maxLength={offline ? 300 : 2000}
              placeholder={
                offline ? t('Building, street, city') : 'https://zoom.us/j/…'
              }
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </Field>
        )}
        <Field label="Status">
          <Select
            aria-label="Event status"
            name="status"
            required
            defaultValue="Scheduled"
          >
            {['Scheduled', 'Open', 'Closed'].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <StaffPicker
          ids={staff}
          onChange={setStaff}
          onAuthError={onAuthError}
        />
        <p className="c-help">
          {t(
            'At least one admin must be assigned; only assigned admins can scan and check in this event.',
          )}
        </p>
        <fieldset className="fl-dates-section">
          <legend className="fl-sr-only">{t('Event schedule')}</legend>
          <div className="fl-rates-header">
            <div className="fl-rates-title-group">
              <div className="fl-rates-title-row">
                <span className="fl-label">
                  {t(
                    plan?.slotUnit === 'hour'
                      ? 'Session schedule'
                      : 'Event dates',
                  )}
                  <span className="fl-required" aria-hidden="true">
                    {' '}
                    *
                  </span>
                </span>
                {plan && (
                  <span
                    className={`fl-rates-count${dates.filter((d) => d.date).length === 0 ? ' is-empty' : ''}`}
                  >
                    {dates.filter((d) => d.date).length} / {dates.length}{' '}
                    {t('scheduled')}
                  </span>
                )}
              </div>
              <p className="c-help">
                {plan?.slotUnit === 'hour'
                  ? t('Schedule one session lasting {hours} hours.').replace(
                      '{hours}',
                      String(plan.eligibleCount),
                    )
                  : t(
                      'Schedule one date per day slot. Each date defaults to the event address and time.',
                    )}
              </p>
            </div>
          </div>

          {plan ? (
            <div className="fl-slot-list">
              {dates.map((d, i) => {
                const isDuplicate =
                  Boolean(d.date) &&
                  dates.filter((other) => other.date === d.date).length > 1;
                return (
                  <div
                    className={`fl-slot-card${d.date ? ' is-filled' : ''}${isDuplicate ? ' is-duplicate' : ''}`}
                    key={i}
                  >
                    <div className="fl-slot-head">
                      <span className="fl-slot-badge">
                        <CalendarIcon aria-hidden="true" />
                        {t('Date')} {i + 1}
                      </span>
                      {isDuplicate ? (
                        <span className="fl-slot-pill is-warn">
                          {t('Duplicate date')}
                        </span>
                      ) : d.date ? (
                        <span className="fl-slot-pill is-ready">
                          {new Intl.DateTimeFormat('en-GB', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            timeZone: 'UTC',
                          }).format(new Date(d.date + 'T00:00:00Z'))}
                        </span>
                      ) : (
                        <span className="fl-slot-pill">{t('Not set')}</span>
                      )}
                    </div>
                    <div className="fl-grid">
                      <Field label="Date">
                        <DatePicker
                          aria-label={`Date ${i + 1}`}
                          required
                          min={today()}
                          value={d.date}
                          onChange={(nextDate) =>
                            setDates((old) =>
                              old.map((row, j) =>
                                i === j ? { ...row, date: nextDate } : row,
                              ),
                            )
                          }
                        />
                      </Field>
                      <Field label="Time">
                        <TimePicker
                          aria-label={`Time ${i + 1}`}
                          required
                          value={d.time ?? time}
                          onChange={(nextTime) =>
                            setDates((old) =>
                              old.map((row, j) =>
                                i === j ? { ...row, time: nextTime } : row,
                              ),
                            )
                          }
                        />
                      </Field>
                    </div>
                    <Field label={offline ? 'Address' : 'Meeting link'}>
                      <input
                        aria-label={`Address ${i + 1}`}
                        required
                        type={offline ? 'text' : 'url'}
                        pattern={offline ? undefined : 'https?://.*'}
                        maxLength={2000}
                        value={d.address ?? location}
                        onChange={(e) =>
                          setDates((old) =>
                            old.map((row, j) =>
                              i === j
                                ? { ...row, address: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    </Field>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="fl-rates-empty">
              {t('Select a program to enter dates.')}
            </div>
          )}
        </fieldset>
        <Field
          label="Reason"
          hint="Stored in Change History and mirrored to the Audit Log."
        >
          <textarea
            name="reason"
            required
            maxLength={500}
            rows={2}
            placeholder={t(
              'Explain why this record is being created or changed.',
            )}
          />
        </Field>
        {error && <Alert>{error}</Alert>}
        <FormActions
          busy={busy}
          onClose={onClose}
          label="Create training event"
          disabled={reusing || !plan || !eventType}
        />
      </form>
    </Dialog>
  );
}
export function FormActions({
  busy,
  onClose,
  label,
  disabled = false,
}: {
  busy: boolean;
  onClose: () => void;
  label: string;
  disabled?: boolean;
}) {
  const t = useText();
  return (
    <div className="c-dialog-actions">
      <button
        className="c-button secondary"
        type="button"
        disabled={busy}
        onClick={onClose}
      >
        {t('Cancel')}
      </button>
      <button
        className="c-button primary"
        disabled={busy || disabled}
        aria-busy={busy}
      >
        <BusyLabel busy={busy}>{t(label)}</BusyLabel>
      </button>
    </div>
  );
}
export function EnrollmentDialog({
  item,
  onClose,
  onDone,
  onAuthError,
}: CatalogProps & {
  item?: Membership;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useText();
  const types = useAttendanceTypes();
  const [attendanceType, setAttendanceType] = useState('');

  const [memberId, setMemberId] = useState(item?.userId || ''),
    [memberSearch, setMemberSearch] = useState(''),
    [plan, setPlan] = useState<Plan | undefined>(item?.plan),
    [event, setEvent] = useState<TrainingEvent>(),
    [eventSearch, setEventSearch] = useState(''),
    [selected, setSelected] = useState<string[]>([]),
    [dateMode, setDateMode] = useState<'all' | 'custom'>('all'),
    [start, setStart] = useState(today()),
    [end, setEnd] = useState(''),
    [price, setPrice] = useState(''),
    [bonus, setBonus] = useState(false),
    [method, setMethod] = useState('Cash'),
    [file, setFile] = useState<File>(),
    [proofId, setProofId] = useState<string>(),
    [fileError, setFileError] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [history, setHistory] = useState<{
    memberId: string;
    planIds: Set<string>;
    error?: string;
  }>();
  const membershipHistoryError =
    history?.memberId === memberId ? history.error : undefined;
  const priceChanged =
    !bonus && !!event && price !== '' && Number(price) !== Number(event.price);
  useEffect(() => {
    if (!memberId || item) return;
    const controller = new AbortController();
    const selectedMember = memberId;
    async function loadHistory() {
      const planIds = new Set<string>();
      let cursor: string | undefined;
      try {
        do {
          const page: Page<Membership> = await catalogApi.memberships(
            { userId: selectedMember, cursor, limit: 100 },
            controller.signal,
          );
          for (const membership of page.items) {
            if (!membership.cancelledAt) planIds.add(membership.planId);
          }
          cursor = page.nextCursor ?? undefined;
        } while (cursor);
        if (!controller.signal.aborted)
          setHistory({ memberId: selectedMember, planIds });
      } catch (error) {
        if (!controller.signal.aborted) {
          setHistory({
            memberId: selectedMember,
            planIds,
            error: messageOf(error),
          });
          onAuthError(error);
        }
      }
    }
    void loadHistory();
    return () => controller.abort();
  }, [item, memberId, onAuthError]);
  useEffect(() => {
    if (!item) return;
    const c = new AbortController();
    void call<Plan>(`/admin/programs/${encodeURIComponent(item.planId)}`, {
      signal: c.signal,
    })
      .then((p) => {
        if (!c.signal.aborted) setPlan(p);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          setError(messageOf(e));
          onAuthError(e);
        }
      });
    return () => c.abort();
  }, [item, onAuthError]);
  const members = useLookup<Account>(
    '/admin/users?role=member&enabled=true',
    memberSearch,
  );
  const events = useLookup<TrainingEvent>(
    '/admin/training-events?planId=' +
      encodeURIComponent(plan?.id || '__none__') +
      (attendanceType
        ? '&eventType=' + encodeURIComponent(attendanceType)
        : ''),
    eventSearch,
  );
  function resetEvent() {
    setEvent(undefined);
    setSelected([]);
    setDateMode('all');
    setPrice('');
    setStart(today());
    setEnd('');
    setEventSearch('');
  }
  const [reusing, setReusing] = useState(false);
  function chooseEvent(chosen?: TrainingEvent) {
    setEvent(chosen);
    setSelected([]);
    setDateMode('all');
    setPrice(chosen?.price || '');
    setStart(today());
    setEnd('');
  }
  async function reuseLastEnrollment() {
    const previous = createDefaults.enrollment;
    if (!previous) return;
    setReusing(true);
    setError('');
    try {
      const current = await catalogApi.getPlan(previous.planId);
      const available =
        ratesFor(current).some((rate) => rate.typeId === previous.eventType) &&
        types.items.some(
          (type) => type.id === previous.eventType && type.active,
        );
      if (
        current.archived ||
        current.trashedAt ||
        current.status !== 'Active' ||
        !current.category?.active ||
        !available
      )
        throw new Error(
          'The previous program or attendance type is no longer available.',
        );
      let cursor: string | null = null;
      let chosen: TrainingEvent | undefined;
      do {
        const query = new URLSearchParams({
          planId: current.id,
          eventType: previous.eventType,
          limit: '100',
        });
        if (cursor) query.set('cursor', cursor);
        const page: Page<TrainingEvent> = await listTrainingEvents(
          query.toString(),
        );
        chosen = page.items.find(
          (candidate) => candidate.id === previous.eventId,
        );
        cursor = page.nextCursor;
      } while (!chosen && cursor);
      if (!chosen || chosen.status === 'Closed')
        throw new Error('The previous training event is no longer available.');
      setPlan(current);
      setAttendanceType(previous.eventType);
      setEventSearch('');
      chooseEvent(chosen);
      setFile(undefined);
      setProofId(undefined);
      setFileError('');
    } catch (error) {
      setError(messageOf(error));
      onAuthError(error);
    } finally {
      setReusing(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (reusing) return;
    setError('');
    if (
      !plan ||
      !memberId ||
      !event ||
      (dateMode === 'custom' && !selected.length)
    )
      return;
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const priceChangeReason = String(f.get('priceChangeReason') || '').trim();
      if (priceChanged && !priceChangeReason)
        throw new Error('Enter a reason for changing the enrollment price.');
      let attachedProof = proofId;
      if (!bonus && method === 'Bank Transfer') {
        if (!file && !attachedProof)
          throw new Error('Upload the bank transfer screenshot.');
        if (!attachedProof) {
          const data = new FormData();
          data.append('file', file!);
          attachedProof = (
            await call<{ id: string }>('/admin/payment-proofs', {
              method: 'POST',
              body: data,
            })
          ).id;
          setProofId(attachedProof);
        }
      }
      const body = {
        userId: memberId,
        planId: plan.id,
        planVersion: plan.version,
        eventId: event.id,
        occurrenceIds: selected,
        startDate: start,
        endDate: end,
        bonus,
        pricePaid: bonus ? '0' : price,
        ...(priceChangeReason ? { priceChangeReason } : {}),
        ...(bonus ? {} : { paymentMethod: method }),
        ...(!bonus && method === 'Bank Transfer'
          ? { paymentProofId: attachedProof }
          : {}),
        notes: String(f.get('notes') || '').trim(),
        reason: String(f.get('reason') || '').trim(),
      };
      await call(
        item
          ? `/admin/enrollments/${encodeURIComponent(item.id)}/renew`
          : '/admin/enrollments',
        {
          method: 'POST',
          body: item
            ? Object.fromEntries(
                Object.entries(body).filter(
                  ([key]) => !['userId', 'planId'].includes(key),
                ),
              )
            : body,
        },
      );
      if (!item)
        createDefaults.enrollment = {
          planId: plan.id,
          eventId: event.id,
          eventType: event.eventType,
        };
      onDone(item ? 'Enrollment renewed.' : 'Enrollment created.');
    } catch (e) {
      setError(messageOf(e));
      onAuthError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={t(item ? 'Renew enrollment' : 'Create enrollment')}
      onClose={onClose}
      busy={busy}
    >
      <form className="c-form fl-form" onSubmit={submit}>
        {!item && createDefaults.enrollment && (
          <button
            type="button"
            className="c-button secondary small"
            disabled={busy || reusing || types.busy}
            onClick={() => void reuseLastEnrollment()}
          >
            <BusyLabel busy={reusing} active="Loading last enrollment…">
              {t('Use last enrollment settings')}
            </BusyLabel>
          </button>
        )}
        {item ? (
          <p>
            {item.user.name} · {item.plan.name}
          </p>
        ) : (
          <>
            <Field label="Member" hint="Disabled members are excluded.">
              <Select
                aria-label="Member"
                required
                value={memberId}
                onValueChange={setMemberId}
                searchValue={memberSearch}
                onSearchChange={setMemberSearch}
                loading={members.busy}
                onLoadMore={members.more}
              >
                <option value="">
                  {t('Search by code, real name, social name or phone')}
                </option>
                {members.items.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.socialName ? ' · ' + m.socialName : ''} ·{' '}
                    {m.memberNumber || m.phone}
                  </option>
                ))}
              </Select>
              {members.error && <Alert>{members.error}</Alert>}
            </Field>
            {membershipHistoryError && <Alert>{membershipHistoryError}</Alert>}
            <ProgramPicker
              enrolledPlanIds={
                history?.memberId === memberId ? history.planIds : undefined
              }
              autoSelect
              value={plan}
              onChange={(p) => {
                setPlan(p);
                const options = ratesFor(p).filter((rate) =>
                  types.items.some(
                    (type) => type.id === rate.typeId && type.active,
                  ),
                );
                setAttendanceType(options[0]?.typeId ?? '');
                resetEvent();
              }}
            />
          </>
        )}

        {!item && plan && (
          <Field label="Attendance type">
            <Select
              required
              autoSelect
              aria-label="Attendance type"
              value={attendanceType}
              onValueChange={(id) => {
                setAttendanceType(id);
                resetEvent();
              }}
            >
              <option value="">Select attendance type</option>
              {ratesFor(plan)
                .filter((rate) =>
                  types.items.some(
                    (type) => type.id === rate.typeId && type.active,
                  ),
                )
                .map((rate) => (
                  <option key={rate.typeId} value={rate.typeId}>
                    {types.items.find((type) => type.id === rate.typeId)?.name}
                  </option>
                ))}
            </Select>
            {types.error && <Alert>{types.error}</Alert>}
          </Field>
        )}
        <Field
          label="Event"
          hint="Only events belonging to the selected program are listed."
        >
          <Select
            aria-label="Event"
            required
            autoSelect
            disabled={!plan || (!item && !attendanceType)}
            value={event?.id || ''}
            searchValue={eventSearch}
            onSearchChange={setEventSearch}
            loading={events.busy}
            onLoadMore={events.more}
            onValueChange={(id) =>
              chooseEvent(
                id === event?.id
                  ? event
                  : events.items.find((e) => e.id === id),
              )
            }
          >
            <option value="">Select an event</option>
            {event &&
              !events.items.some((option) => option.id === event.id) && (
                <option value={event.id}>{event.name}</option>
              )}
            {events.items.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          {events.error && <Alert>{events.error}</Alert>}
        </Field>
        {event && (
          <fieldset className="fl-rates-section fl-enrollment-dates">
            <legend className="fl-sr-only">{t('Attendance dates')}</legend>
            <div className="fl-rates-header">
              <div className="fl-rates-title-group">
                <div className="fl-rates-title-row">
                  <span className="fl-label">
                    {t('Attendance dates')}
                    <span className="fl-required" aria-hidden="true">
                      {' '}
                      *
                    </span>
                  </span>
                  <span
                    className={`fl-rates-count${dateMode === 'custom' && selected.length === 0 ? ' is-empty' : ''}`}
                    role="status"
                  >
                    {dateMode === 'all'
                      ? event.occurrences.length
                      : selected.length}{' '}
                    / {event.occurrences.length} {t('dates included')}
                  </span>
                </div>
                <p className="c-help">
                  {t(
                    dateMode === 'all'
                      ? 'Every date below will be included.'
                      : 'Choose at least one date for this enrollment.',
                  )}
                </p>
              </div>
            </div>

            <div className="fl-segmented" role="radiogroup">
              <label
                className={`fl-segmented-opt${dateMode === 'all' ? ' is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="dateMode"
                  checked={dateMode === 'all'}
                  onChange={() => {
                    setDateMode('all');
                    setSelected([]);
                  }}
                />
                <span>{t('All event dates')}</span>
              </label>
              <label
                className={`fl-segmented-opt${dateMode === 'custom' ? ' is-active' : ''}`}
              >
                <input
                  type="radio"
                  name="dateMode"
                  checked={dateMode === 'custom'}
                  onChange={() => {
                    setDateMode('custom');
                    setSelected(event.occurrences.map((o) => o.id));
                  }}
                />
                <span>{t('Choose specific dates')}</span>
              </label>
            </div>

            <div className="fl-enrollment-date-list">
              {event.occurrences.map((o) => {
                const isChecked = dateMode === 'all' || selected.includes(o.id);
                const dt = new Date(o.meetupDate);
                const monthShort = new Intl.DateTimeFormat('en-GB', {
                  month: 'short',
                  timeZone: 'UTC',
                }).format(dt);
                const dayNum = new Intl.DateTimeFormat('en-GB', {
                  day: '2-digit',
                  timeZone: 'UTC',
                }).format(dt);
                const weekdayYear = new Intl.DateTimeFormat('en-GB', {
                  weekday: 'short',
                  year: 'numeric',
                  timeZone: 'UTC',
                }).format(dt);
                return (
                  <label
                    className={`fl-date-option${isChecked ? ' is-selected' : ''}${dateMode === 'all' ? ' is-locked' : ''}`}
                    key={o.id}
                  >
                    <input
                      className="fl-date-checkbox"
                      aria-label={`${t('Attendance date')} ${o.meetupDate.slice(0, 10)}`}
                      type="checkbox"
                      disabled={dateMode === 'all'}
                      checked={isChecked}
                      onChange={(e) =>
                        setSelected((old) =>
                          e.target.checked
                            ? [...old, o.id]
                            : old.filter((id) => id !== o.id),
                        )
                      }
                    />
                    <span className="fl-date-tile" aria-hidden="true">
                      <span className="fl-date-tile-month">{monthShort}</span>
                      <span className="fl-date-tile-day">{dayNum}</span>
                    </span>
                    <span className="fl-date-details">
                      <strong>
                        {weekdayYear}
                        <span className="fl-date-time">
                          <ClockIcon aria-hidden="true" />
                          {o.occurrenceTime ||
                            event.eventTime ||
                            t('Time not set')}
                        </span>
                      </strong>
                      <small>
                        {o.occurrenceAddress ||
                          event.venue ||
                          event.meetingLink}
                      </small>
                    </span>
                    <span
                      className={`fl-date-check${isChecked ? ' is-checked' : ''}`}
                      aria-hidden="true"
                    >
                      {isChecked && <CheckIcon />}
                    </span>
                  </label>
                );
              })}
            </div>
            {dateMode === 'custom' && !selected.length && (
              <p className="fl-rates-warning">
                {t('Choose at least one date for this enrollment.')}
              </p>
            )}
          </fieldset>
        )}
        <div className="fl-grid">
          <Field label="Validity start" hint="Defaults to today.">
            <DatePicker
              aria-label={t('Validity start')}
              required
              value={start}
              onChange={(next) => {
                setStart(next);
                if (end && next && end < next) setEnd(next);
              }}
            />
          </Field>
          <Field
            label="Validity end"
            hint="Must be on or after the start date."
          >
            <DatePicker
              aria-label={t('Validity end')}
              required
              min={start || undefined}
              value={end}
              onChange={setEnd}
            />
          </Field>
        </div>
        <Field label="Bonus" hint="Select Yes to make this enrollment free.">
          <Select
            aria-label="Bonus"
            required
            value={bonus ? 'yes' : 'no'}
            onValueChange={(value) => {
              setBonus(value === 'yes');
              setFile(undefined);
              setProofId(undefined);
              setFileError('');
            }}
          >
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </Select>
        </Field>
        <Field
          label="Price"
          hint={
            bonus
              ? 'Free bonus enrollment.'
              : 'Prefilled from the selected event.'
          }
        >
          <input
            type="number"
            required
            min={0}
            step="0.01"
            max="999999999999.99"
            readOnly={bonus}
            value={bonus ? '0' : price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <Field
          label="Price reason"
          hint={
            priceChanged
              ? 'Required because the enrollment price differs from the event price.'
              : bonus
                ? 'Optional — explain why this bonus enrollment was granted.'
                : 'Optional unless you change the price from the event price.'
          }
        >
          <textarea
            key={event?.id}
            name="priceChangeReason"
            required={priceChanged}
            maxLength={500}
            rows={2}
            placeholder={t(
              'e.g. Returning member discount, early-bird offer, or scholarship…',
            )}
          />
        </Field>
        {!bonus && (
          <Field label="Payment method">
            <Select
              aria-label="Payment method"
              required
              autoSelect
              value={method}
              onValueChange={(v) => {
                setMethod(v);
                setFile(undefined);
                setProofId(undefined);
                setFileError('');
              }}
            >
              <option value="">Select payment method</option>
              {['Cash', 'Bank Transfer', 'Card', 'Other'].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {!bonus && method === 'Bank Transfer' && (
          <Field
            label="Screenshot"
            hint="PNG, JPEG or WebP, maximum 2 MB. Visible to administrators only."
          >
            <input
              type="file"
              required={!proofId}
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                setProofId(undefined);
                const f = e.target.files?.[0];
                if (
                  f &&
                  (f.size > 2 * 1024 * 1024 ||
                    !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
                ) {
                  setFile(undefined);
                  setFileError(
                    'Use a PNG, JPEG or WebP screenshot up to 2 MB.',
                  );
                  e.target.value = '';
                } else {
                  setFile(f);
                  setFileError('');
                }
              }}
            />
            {fileError && <Alert>{fileError}</Alert>}
          </Field>
        )}
        <Field
          label="Notes"
          hint="Optional · max 500 characters · visible to admins only."
        >
          <textarea
            name="notes"
            maxLength={500}
            rows={2}
            placeholder={t('Internal notes for admins…')}
          />
        </Field>
        <Field
          label="Reason"
          hint="Stored in Change History and mirrored to the Audit Log."
        >
          <textarea
            name="reason"
            required
            maxLength={500}
            rows={2}
            placeholder={t(
              'Explain why this record is being created or changed.',
            )}
          />
        </Field>
        {error && <Alert>{error}</Alert>}
        <FormActions
          busy={busy}
          onClose={onClose}
          label={item ? 'Renew enrollment' : 'Create enrollment'}
          disabled={
            reusing ||
            !plan?.eligibleCount ||
            !memberId ||
            !event ||
            !!fileError ||
            (dateMode === 'custom' && !selected.length)
          }
        />
      </form>
    </Dialog>
  );
}
