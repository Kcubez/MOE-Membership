import { useText } from './i18n';
import {
  Children,
  isValidElement,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Select } from './Select';
import { Alert, Dialog, BusyLabel } from './Shared';
import { call, messageOf, type Account } from './client';
import { type Plan, type Membership, type Page } from './catalog';
import type { CatalogProps } from './CatalogShared';
import {
  createTrainingEvent,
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
  categoryId,
}: {
  value?: Plan;
  onChange: (plan: Plan | undefined) => void;
  categoryId?: string;
}) {
  const [search, setSearch] = useState('');
  const q = useLookup<Plan>(
    '/admin/programs?archived=false&status=Active&configured=true' +
      (categoryId ? '&categoryId=' + encodeURIComponent(categoryId) : ''),
    search,
  );
  return (
    <Field
      label="Program"
      hint={
        categoryId
          ? 'Filtered by the chosen category.'
          : 'Active programs only.'
      }
    >
      <Select
        aria-label="Program"
        required
        value={value?.id || ''}
        searchValue={search}
        onSearchChange={setSearch}
        loading={q.busy}
        onLoadMore={q.more}
        onValueChange={(id) => onChange(q.items.find((p) => p.id === id))}
      >
        <option value="">Select a program</option>
        {q.items.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      {q.error && <Alert>{q.error}</Alert>}
    </Field>
  );
}
export function CategoryPicker({
  value,
  onChange,
}: {
  value?: Category;
  onChange: (c: Category | undefined) => void;
}) {
  const [search, setSearch] = useState('');
  const q = useLookup<Category>('/admin/categories?active=true', search);
  return (
    <Field label="Category" hint={value?.description}>
      <Select
        aria-label="Category"
        required
        value={value?.id || ''}
        searchValue={search}
        onSearchChange={setSearch}
        loading={q.busy}
        onLoadMore={q.more}
        onValueChange={(id) => onChange(q.items.find((c) => c.id === id))}
      >
        <option value="">Select a category</option>
        {q.items.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      {q.error && <Alert>{q.error}</Alert>}
    </Field>
  );
}
export function ProgramFields({ plan }: { plan?: Plan }) {
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState<Category | undefined>(
      plan?.category || undefined,
    );
  const q = useLookup<Category>('/admin/categories?active=true', search);
  return (
    <div className="fl-grid">
      <Field
        label="Category"
        hint={
          category?.description ||
          'Options come from the Category module; no free text.'
        }
      >
        <Select
          aria-label="Category"
          required
          name="categoryId"
          value={category?.id || ''}
          searchValue={search}
          onSearchChange={setSearch}
          loading={q.busy}
          onLoadMore={q.more}
          onValueChange={(id) => setCategory(q.items.find((c) => c.id === id))}
        >
          <option value="">Select a category</option>
          {q.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        {q.error && <Alert>{q.error}</Alert>}
      </Field>

      <Field label="Program type">
        <Select
          aria-label="Program type"
          name="programType"
          required
          defaultValue={plan?.programType || 'Training and Event'}
        >
          {['Training and Event', 'Membership', 'Advisor'].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Attendance type"
        hint="Inherited by every event of this program."
      >
        <Select
          aria-label="Attendance type"
          name="attendanceType"
          required
          defaultValue={plan?.attendanceType || ''}
        >
          <option value="">Select attendance type</option>
          {['Online', 'Offline', 'Zoom'].map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Eligible count"
        hint="Integer ≥ 1 · number of date slots events may offer. Existing enrollment allowances are retained."
      >
        <input
          placeholder="e.g. 12"
          name="eligibleCount"
          type="number"
          required
          min={1}
          max={99}
          step={1}
          defaultValue={plan?.eligibleCount ?? ''}
        />
      </Field>
      <Field label="Price" hint="Minimum 0 · two decimal places.">
        <input
          placeholder="0.00"
          name="price"
          required
          type="number"
          min={0}
          max="999999999999.99"
          step="0.01"
          defaultValue={plan?.price ?? ''}
        />
      </Field>
      <Field label="Status">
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
export function TrainingDialog({
  onClose,
  onDone,
  onAuthError,
}: CatalogProps & { onClose: () => void; onDone: (message: string) => void }) {
  const t = useText();
  const [category, setCategory] = useState<Category>(),
    [plan, setPlan] = useState<Plan>(),
    [staff, setStaff] = useState<string[]>([]),
    [dates, setDates] = useState<DateEntry[]>([]),
    [location, setLocation] = useState(''),
    [time, setTime] = useState(''),
    [price, setPrice] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const offline = plan?.attendanceType === 'Offline';
  const canReset = () =>
    !(
      dates.some((d) => d.date || d.address || d.time) ||
      staff.length ||
      location ||
      time
    ) ||
    window.confirm(
      'Changing the program/category will clear dates, address/time overrides and assigned admins. Continue?',
    );
  function reset(p?: Plan) {
    setPlan(p);
    setDates(
      Array.from({ length: p?.eligibleCount || 0 }, () => ({ date: '' })),
    );
    setStaff([]);
    setLocation('');
    setTime('');
    setPrice(p?.price || '');
    setError('');
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!plan || !category) return;
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      if (!staff.length) throw new Error('Select at least one assigned admin.');
      if (
        dates.length !== plan.eligibleCount ||
        new Set(dates.map((d) => d.date)).size !== dates.length
      )
        throw new Error('Choose distinct dates.');
      await createTrainingEvent({
        name: String(f.get('name')).trim(),
        categoryId: category.id,
        planId: plan.id,
        planVersion: plan.version,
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
        <CategoryPicker
          value={category}
          onChange={(c) => {
            if (c?.id === category?.id) return;
            if (canReset()) {
              setCategory(c);
              reset();
            }
          }}
        />
        {category ? (
          <ProgramPicker
            categoryId={category.id}
            value={plan}
            onChange={(p) => {
              if (p?.id === plan?.id) return;
              if (canReset()) reset(p);
            }}
          />
        ) : (
          <p className="c-help">
            Select a category first to choose its active programs.
          </p>
        )}
        {plan && (
          <>
            <Field label="Attendance type" hint="Inherited from the program.">
              <input readOnly value={plan.attendanceType || '—'} />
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
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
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
        <fieldset className="fl-dates">
          <legend>
            {t('Dates — slots from the program’s eligible count')}
          </legend>
          {plan ? (
            dates.map((d, i) => (
              <fieldset className="fl-occurrence-row" key={i}>
                <legend>Date {i + 1}</legend>
                <div className="fl-grid">
                  <Field label="Date">
                    <input
                      aria-label={`Date ${i + 1}`}
                      type="date"
                      required
                      min={today()}
                      value={d.date}
                      onChange={(e) =>
                        setDates((old) =>
                          old.map((row, j) =>
                            i === j ? { ...row, date: e.target.value } : row,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label="Time">
                    <input
                      aria-label={`Time ${i + 1}`}
                      type="time"
                      required
                      value={d.time ?? time}
                      onChange={(e) =>
                        setDates((old) =>
                          old.map((row, j) =>
                            i === j ? { ...row, time: e.target.value } : row,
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
                          i === j ? { ...row, address: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </Field>
              </fieldset>
            ))
          ) : (
            <p>Select a program to enter dates.</p>
          )}
          <p className="c-help">
            {t(
              'Each date defaults to the event address and time; change a row to override it.',
            )}
          </p>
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
          disabled={!plan || !category}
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
    [method, setMethod] = useState(''),
    [file, setFile] = useState<File>(),
    [proofId, setProofId] = useState<string>(),
    [fileError, setFileError] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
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
      encodeURIComponent(plan?.id || '__none__'),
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
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
      let attachedProof = proofId;
      if (method === 'Bank Transfer') {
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
        pricePaid: price,
        paymentMethod: method,
        ...(method === 'Bank Transfer'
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
            <ProgramPicker
              value={plan}
              onChange={(p) => {
                setPlan(p);
                resetEvent();
              }}
            />
          </>
        )}

        <Field
          label="Event"
          hint="Only events belonging to the selected program are listed."
        >
          <Select
            aria-label="Event"
            required
            disabled={!plan}
            value={event?.id || ''}
            searchValue={eventSearch}
            onSearchChange={setEventSearch}
            loading={events.busy}
            onLoadMore={events.more}
            onValueChange={(id) => {
              const chosen = events.items.find((e) => e.id === id);
              setEvent(chosen);
              setSelected([]);
              setDateMode('all');
              setPrice(chosen?.price || '');
              setStart(today());
              setEnd('');
            }}
          >
            <option value="">Select an event</option>
            {events.items.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          {events.error && <Alert>{events.error}</Alert>}
        </Field>
        {event && (
          <fieldset className="fl-choices fl-enrollment-dates">
            <legend>{t('Attendance dates')}</legend>
            <div className="fl-date-modes">
              <label>
                <input
                  type="radio"
                  name="dateMode"
                  checked={dateMode === 'all'}
                  onChange={() => {
                    setDateMode('all');
                    setSelected([]);
                  }}
                />
                {t('All event dates')}
              </label>
              <label>
                <input
                  type="radio"
                  name="dateMode"
                  checked={dateMode === 'custom'}
                  onChange={() => {
                    setDateMode('custom');
                    setSelected(event.occurrences.map((o) => o.id));
                  }}
                />
                {t('Choose specific dates')}
              </label>
            </div>
            <p className="c-help">
              {t(
                dateMode === 'all'
                  ? 'Every date below will be included.'
                  : 'Choose at least one date for this enrollment.',
              )}
            </p>
            <div className="fl-enrollment-date-list">
              {event.occurrences.map((o) => (
                <label
                  className={`fl-date-option${dateMode === 'all' || selected.includes(o.id) ? ' is-selected' : ''}`}
                  key={o.id}
                >
                  <input
                    aria-label={`${t('Attendance date')} ${o.meetupDate.slice(0, 10)}`}
                    type="checkbox"
                    disabled={dateMode === 'all'}
                    checked={dateMode === 'all' || selected.includes(o.id)}
                    onChange={(e) =>
                      setSelected((old) =>
                        e.target.checked
                          ? [...old, o.id]
                          : old.filter((id) => id !== o.id),
                      )
                    }
                  />
                  <span>
                    <strong>
                      {new Intl.DateTimeFormat('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'UTC',
                      }).format(new Date(o.meetupDate))}{' '}
                      ·{' '}
                      {o.occurrenceTime || event.eventTime || t('Time not set')}
                    </strong>
                    <small>
                      {o.occurrenceAddress || event.venue || event.meetingLink}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            <p className="fl-date-count" role="status">
              {dateMode === 'all' ? event.occurrences.length : selected.length}{' '}
              / {event.occurrences.length} {t('dates included')}
            </p>
            {dateMode === 'custom' && !selected.length && (
              <p className="c-help">
                {t('Choose at least one date for this enrollment.')}
              </p>
            )}
          </fieldset>
        )}
        <div className="fl-grid">
          <Field label="Validity start" hint="Defaults to today.">
            <input
              type="date"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </Field>
          <Field
            label="Validity end"
            hint="Must be on or after the start date."
          >
            <input
              type="date"
              required
              min={start || undefined}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Price" hint="Prefilled from event — editable.">
          <input
            type="number"
            required
            min={0}
            step="0.01"
            max="999999999999.99"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <Field label="Payment method">
          <Select
            aria-label="Payment method"
            required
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
        {method === 'Bank Transfer' && (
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
