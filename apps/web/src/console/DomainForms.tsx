import { useText } from './i18n';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Select } from './Select';
import { Alert, Dialog, BusyLabel } from './Shared';
import { call, messageOf, type Account } from './client';
import { type Plan, type Membership, type Page } from './catalog';
import type { CatalogProps } from './CatalogShared';
import { createTrainingEvent, type Category } from './program-api';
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
  return (
    <div className="fl-field">
      <label>
        {t(label)}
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
    [busy, setBusy] = useState(false),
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
  trainingOnly = false,
}: {
  value?: Plan;
  onChange: (plan: Plan | undefined) => void;
  trainingOnly?: boolean;
}) {
  const [search, setSearch] = useState('');
  const q = useLookup<Plan>(
    '/admin/programs?archived=false&status=Active&configured=true' +
      (trainingOnly ? '&programType=Training%20and%20Event' : ''),
    search,
  );
  return (
    <Field label="Program">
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
export function ProgramFields({ plan }: { plan?: Plan }) {
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState<Category | undefined>(
      plan?.category || undefined,
    );
  const q = useLookup<Category>('/admin/categories?active=true', search);
  return (
    <>
      <Field label="Category" hint={category?.description}>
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
      <a href="/console/categories">Manage categories →</a>
      <Field label="Program type">
        <Select
          aria-label="Program type"
          name="programType"
          defaultValue={plan?.programType || 'Training and Event'}
        >
          {['Training and Event', 'Membership', 'Advisor'].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <div className="fl-grid">
        <Field
          label="Eligible count"
          hint="Attendance days per enrollment. Existing allowances are retained when this changes."
        >
          <input
            name="eligibleCount"
            type="number"
            required
            min={1}
            max={99}
            step={1}
            defaultValue={plan?.eligibleCount ?? ''}
          />
        </Field>
        <Field label="Price">
          <input
            name="price"
            required
            type="number"
            min={0}
            max="999999999999.99"
            step="0.01"
            defaultValue={plan?.price ?? ''}
          />
        </Field>
      </div>
      <Field label="Status">
        <Select
          aria-label="Program status"
          name="status"
          defaultValue={plan?.status || 'Active'}
        >
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </Select>
      </Field>
    </>
  );
}
function ProgramSummary({ plan }: { plan: Plan }) {
  return (
    <div className="fl-summary">
      <Field label="Category">
        <input readOnly value={plan.category?.name || '—'} />
      </Field>
      <Field label="Program type">
        <input readOnly value={plan.programType} />
      </Field>
      <Field label="Eligible count">
        <input readOnly value={plan.eligibleCount ?? ''} />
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
export function TrainingDialog({
  onClose,
  onDone,
  onAuthError,
}: CatalogProps & { onClose: () => void; onDone: (message: string) => void }) {
  const t = useText();
  const [plan, setPlan] = useState<Plan>(),
    [type, setType] = useState('Offline'),
    [staff, setStaff] = useState<string[]>([]),
    [dates, setDates] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!plan) return;
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      if (!staff.length) throw new Error('Select at least one assigned admin.');
      if (
        dates.length !== plan.eligibleCount ||
        new Set(dates).size !== dates.length
      )
        throw new Error('Choose distinct dates.');
      await createTrainingEvent({
        name: String(f.get('name')).trim(),
        planId: plan.id,
        planVersion: plan.version,
        eventType: type,
        ...(type === 'Offline'
          ? { venue: String(f.get('venue')).trim() }
          : { meetingLink: String(f.get('meetingLink')).trim() }),
        ...(f.get('capacity') ? { capacity: Number(f.get('capacity')) } : {}),
        status: String(f.get('status')),
        staffIds: staff,
        dates,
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
          <input name="name" required minLength={2} maxLength={100} autoFocus />
        </Field>
        <ProgramPicker
          value={plan}
          trainingOnly
          onChange={(p) => {
            setPlan(p);
            setDates([]);
          }}
        />
        {plan && <ProgramSummary plan={plan} />}
        <Field label="Event type">
          <Select aria-label="Event type" value={type} onValueChange={setType}>
            {['Online', 'Offline', 'Zoom'].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        {type === 'Offline' ? (
          <Field label="Venue / Location">
            <input name="venue" required maxLength={300} />
          </Field>
        ) : (
          <Field label="Meeting link">
            <input
              name="meetingLink"
              required
              type="url"
              pattern="https?://.*"
              maxLength={2000}
            />
          </Field>
        )}
        <div className="fl-grid">
          <Field label="Capacity" hint="Optional maximum attendees per date.">
            <input
              name="capacity"
              type="number"
              min={1}
              max={1000000}
              step={1}
            />
          </Field>
          <Field label="Status">
            <Select
              aria-label="Event status"
              name="status"
              defaultValue="Scheduled"
            >
              {['Scheduled', 'Open', 'Closed'].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <StaffPicker
          ids={staff}
          onChange={setStaff}
          onAuthError={onAuthError}
        />
        <fieldset className="fl-dates">
          <legend>Dates</legend>
          {plan ? (
            <div className="fl-grid">
              {Array.from({ length: plan.eligibleCount || 0 }, (_, i) => (
                <Field key={i} label={`Date ${i + 1}`}>
                  <input
                    type="date"
                    required
                    min={today()}
                    value={dates[i] || ''}
                    onChange={(e) =>
                      setDates((old) =>
                        Array.from(
                          { length: plan.eligibleCount || 0 },
                          (_, j) => (i === j ? e.target.value : old[j] || ''),
                        ),
                      )
                    }
                  />
                </Field>
              ))}
            </div>
          ) : (
            <p>Select a program to enter dates.</p>
          )}
        </fieldset>
        <Field label="Reason">
          <textarea name="reason" required maxLength={500} rows={2} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <FormActions
          busy={busy}
          onClose={onClose}
          label="Create training event"
          disabled={!plan}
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
type Occurrence = {
  id: string;
  name: string;
  meetupDate: string;
  trainingEventId: string | null;
};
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
    [plan, setPlan] = useState<Plan>(item?.plan as Plan),
    [selected, setSelected] = useState<Occurrence[]>([]),
    [search, setSearch] = useState(''),
    [start, setStart] = useState(''),
    [end, setEnd] = useState(''),
    [price, setPrice] = useState(item?.plan.price || ''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    if (!item) return;
    const abort = new AbortController();
    void call<Plan>(`/admin/programs/${encodeURIComponent(item.planId)}`, {
      signal: abort.signal,
    })
      .then((p) => {
        if (!abort.signal.aborted) {
          setPlan(p);
          setPrice(p.price);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) {
          setError(messageOf(e));
          onAuthError(e);
        }
      });
    return () => abort.abort();
  }, [item, onAuthError]);
  const members = useLookup<Account>(
    '/admin/users?role=member&enabled=true',
    memberSearch,
  );
  const choices = useLookup<Occurrence>(
    '/sessions?planId=' + encodeURIComponent(plan?.id || '__none__'),
    search,
  );
  const training = plan?.programType === 'Training and Event';
  const changePlan = (p: Plan | undefined) => {
    setPlan(p as Plan);
    setSelected([]);
    setStart('');
    setEnd('');
    setPrice(p?.price || '');
    setSearch('');
  };
  function choose(o: Occurrence, on: boolean) {
    const next = on ? [...selected, o] : selected.filter((v) => v.id !== o.id);
    setSelected(next);
    const dates = next.map((v) => v.meetupDate).sort();
    setStart(dates[0] || '');
    setEnd(dates.at(-1) || '');
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (!plan || !memberId) return;
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      if (training && !selected.length)
        throw new Error('Select attendance dates.');
      const body = {
        userId: memberId,
        planId: plan.id,
        planVersion: plan.version,
        startDate: start,
        endDate: end,
        occurrenceIds: training ? selected.map((o) => o.id) : [],
        ...(price !== '' ? { pricePaid: price } : {}),
        ...(f.get('paymentMethod')
          ? { paymentMethod: String(f.get('paymentMethod')) }
          : {}),
        paymentReference: String(f.get('paymentReference') || '').trim(),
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
                  ([k]) => !['userId', 'planId'].includes(k),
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
            <Field label="Member">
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
                <option value="">Select an active member</option>
                {members.items.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.memberNumber || m.phone}
                  </option>
                ))}
              </Select>
              {members.error && <Alert>{members.error}</Alert>}
            </Field>
            <ProgramPicker value={plan} onChange={changePlan} />
          </>
        )}
        {plan && <ProgramSummary plan={plan} />}{' '}
        {training ? (
          <fieldset className="fl-choices">
            <legend>
              Attendance dates ({selected.length}/{plan.eligibleCount})
            </legend>
            <details>
              <summary className="c-select">
                {selected.length
                  ? `${selected.length} dates selected`
                  : 'Select attendance dates'}
              </summary>
              <div className="fl-choice-menu">
                <input
                  aria-label="Search attendance dates"
                  type="search"
                  value={search}
                  placeholder="Search event names…"
                  onChange={(e) => setSearch(e.target.value)}
                />
                {choices.items
                  .filter((o) => o.trainingEventId)
                  .map((o) => (
                    <label key={o.id}>
                      <input
                        type="checkbox"
                        checked={selected.some((v) => v.id === o.id)}
                        disabled={
                          !selected.some((v) => v.id === o.id) &&
                          (selected.length >= (plan.eligibleCount || 0) ||
                            selected.some((v) => v.meetupDate === o.meetupDate))
                        }
                        onChange={(e) => choose(o, e.target.checked)}
                      />
                      {o.meetupDate} · {o.name}
                    </label>
                  ))}
                {choices.busy && <p>Loading dates…</p>}
                {choices.error && <Alert>{choices.error}</Alert>}
                {choices.more && (
                  <button
                    type="button"
                    className="c-button secondary small"
                    onClick={choices.more}
                  >
                    Load more dates
                  </button>
                )}
                {!choices.busy && !choices.items.length && (
                  <p>No assigned training dates found.</p>
                )}
              </div>
            </details>
            <p className="c-help">
              Choose distinct days, up to the program eligible count. Validity
              defaults to the first and last selected date.
            </p>
            {selected.length > 0 && (
              <ul>
                {selected.map((o) => (
                  <li key={o.id}>
                    {o.meetupDate} · {o.name}
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        ) : (
          plan && (
            <p className="c-help">
              No event selection is required for Membership or Advisor. Enter
              validity dates below.
            </p>
          )
        )}
        <div className="fl-grid">
          <Field label="Validity start">
            <input
              type="date"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </Field>
          <Field label="Validity end">
            <input
              type="date"
              required
              min={start || undefined}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Price paid">
          <input
            type="number"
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
            name="paymentMethod"
            defaultValue=""
          >
            <option value="">Not specified</option>
            {['Cash', 'Card', 'Transfer'].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Payment reference">
          <input name="paymentReference" maxLength={300} />
        </Field>
        <Field label="Notes" hint="Internal only.">
          <textarea name="notes" maxLength={500} rows={2} />
        </Field>
        <Field label="Reason">
          <textarea name="reason" required maxLength={500} rows={2} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <FormActions
          busy={busy}
          onClose={onClose}
          label={item ? 'Renew enrollment' : 'Create enrollment'}
          disabled={!plan?.eligibleCount || !memberId}
        />
      </form>
    </Dialog>
  );
}
