import { eventRange } from './program-api';
import {
  Pencil1Icon,
  PersonIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  ReloadIcon,
} from '@radix-ui/react-icons';
import { StaffPicker } from './Sessions';
import { AuditDialog } from './CatalogShared';
import { useText } from './i18n';
import { useEffect, useState } from 'react';
import { Alert, Skeleton, Dialog, Spinner } from './Shared';
import { TrainingDialog, FormActions, Field } from './DomainForms';
import { Select } from './Select';
import { Pager, type CatalogProps } from './CatalogShared';
import {
  listTrainingEvents,
  setTrainingState,
  setTrainingAdmins,
  type TrainingEvent,
} from './program-api';
import { messageOf } from './client';
import type { Page } from './catalog';
export function TrainingEvents({
  onAuthError,
  onNotice,
  canAudit,
}: CatalogProps) {
  const t = useText();
  const [search, setSearch] = useState(''),
    [applied, setApplied] = useState(''),
    [data, setData] = useState<Page<TrainingEvent>>(),
    [cursors, setCursors] = useState<(string | undefined)[]>([undefined]),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [create, setCreate] = useState(false),
    [action, setAction] = useState<TrainingEvent>(),
    [status, setStatus] = useState('Scheduled'),
    [mode, setMode] = useState<'state' | 'admins'>('state'),
    [adminIds, setAdminIds] = useState<string[]>([]),
    [audit, setAudit] = useState<string>(),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState(''),
    [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(search.trim());
      setPage(0);
      setCursors([undefined]);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    void listTrainingEvents(
      new URLSearchParams({
        limit: '20',
        search: applied,
        ...(cursors[page] ? { cursor: cursors[page]! } : {}),
      }).toString(),
      c.signal,
    )
      .then((d) => {
        if (!c.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          setError(messageOf(e));
          onAuthError(e);
        }
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [applied, cursors, page, revision, onAuthError]);
  return (
    <>
      <div className="c-page-heading">
        <div>
          <p className="c-eyebrow">MOE MEMBERSHIP SYSTEM</p>
          <h1>{t('Training events')}</h1>
          <p>Create program dates and assign administrators.</p>
        </div>
        <button className="c-button primary" onClick={() => setCreate(true)}>
          Create training event
        </button>
      </div>
      <section className="c-panel">
        <div className="c-toolbar">
          <form
            className="c-search"
            onSubmit={(event) => {
              event.preventDefault();
              setApplied(search.trim());
              setPage(0);
              setCursors([undefined]);
            }}
          >
            <MagnifyingGlassIcon />
            <input
              type="search"
              aria-label={t('Search training events')}
              placeholder={t('Search training events')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit">{t('Search')}</button>
          </form>
          <div className="c-filters">
            <button
              className="c-icon-button bordered"
              aria-label={t('Refresh')}
              disabled={loading}
              onClick={() => setRevision((n) => n + 1)}
            >
              {loading ? <Spinner /> : <ReloadIcon />}
            </button>
          </div>
        </div>
        {error ? (
          <Alert>{error}</Alert>
        ) : loading ? (
          <Skeleton kind="cards" />
        ) : (
          <>
            <div className="c-plan-grid">
              {data?.items.map((e) => (
                <article className="c-plan-card" key={e.id}>
                  <span className="c-role">{e.status}</span>
                  <h2>{e.name}</h2>
                  <p>{e.plan.name}</p>
                  {e.attendanceRates.map((rate) => (
                    <p key={rate.typeId}>
                      {rate.type.name} · {rate.price}
                      {rate.location ? ` · ${rate.location}` : ''}
                    </p>
                  ))}
                  {!e.attendanceRates.some((r) => r.location) &&
                    (e.venue || e.meetingLink) && (
                      <p>
                        {[e.venue, e.meetingLink].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  <p>
                    {eventRange(e.eventTime, e.endTime, e.durationHours) ||
                      'Not set'}
                    {e.durationHours != null && ` · ${e.durationHours} h`}
                  </p>
                  {e.occurrences.length > 0 && (
                    <ul className="c-event-occurrences">
                      {(expandedDates[e.id]
                        ? e.occurrences
                        : e.occurrences.slice(0, 4)
                      ).map((o) => (
                        <li key={o.id}>
                          <span>{o.meetupDate.slice(0, 10)}</span>
                          <span className="c-muted">
                            {eventRange(
                              o.occurrenceTime ?? e.eventTime,
                              o.occurrenceEndTime ?? e.endTime,
                              e.durationHours,
                            ) || 'Time not set'}
                          </span>
                          {(() => {
                            const locs = o.locations?.length
                              ? [...new Set(o.locations.map((l) => l.location))]
                              : [
                                  ...new Set(
                                    [
                                      o.occurrenceAddress,
                                      o.occurrenceLink,
                                    ].filter(Boolean),
                                  ),
                                ];
                            return locs.length > 0 ? (
                              <small>{locs.join(' · ')}</small>
                            ) : null;
                          })()}
                        </li>
                      ))}
                      {e.occurrences.length > 4 && (
                        <li>
                          <button
                            type="button"
                            className="c-event-occurrences-toggle"
                            onClick={() =>
                              setExpandedDates((prev) => ({
                                ...prev,
                                [e.id]: !prev[e.id],
                              }))
                            }
                          >
                            {expandedDates[e.id]
                              ? 'Show fewer'
                              : `+${e.occurrences.length - 4} more dates`}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                  <p>
                    {t('Assigned event admins')}:{' '}
                    {e.occurrences[0]?.assignments
                      .map((a) => a.user.name)
                      .join(', ') || '—'}
                  </p>
                  <div className="c-plan-actions">
                    <button
                      className="c-button secondary small"
                      onClick={() => {
                        setMode('state');
                        setAction(e);
                        setStatus(e.status);
                        setFormError('');
                      }}
                    >
                      <Pencil1Icon />
                      {t('Change status')}
                    </button>
                    <button
                      className="c-button secondary small"
                      onClick={() => {
                        setMode('admins');
                        setAction(e);
                        setAdminIds(
                          e.occurrences[0]?.assignments.map((a) => a.user.id) ||
                            [],
                        );
                        setFormError('');
                      }}
                    >
                      <PersonIcon />
                      {t('Assign Event Admin')}
                    </button>
                    {canAudit && (
                      <button
                        className="c-button secondary small"
                        onClick={() => setAudit(e.id)}
                      >
                        <ClockIcon />
                        {t('Change history')}
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!data?.items.length && (
                <p className="c-content-pad">No training events found.</p>
              )}
            </div>
            <Pager
              page={page}
              count={data?.items.length || 0}
              next={!!data?.nextCursor}
              onPrevious={() => setPage((n) => n - 1)}
              onNext={() => {
                setCursors((v) => [...v.slice(0, page + 1), data!.nextCursor!]);
                setPage((n) => n + 1);
              }}
            />
          </>
        )}
      </section>
      {create && (
        <TrainingDialog
          onClose={() => setCreate(false)}
          onAuthError={onAuthError}
          onNotice={onNotice}
          onDone={(message) => {
            setCreate(false);
            setRevision((n) => n + 1);
            onNotice(message);
          }}
        />
      )}
      {audit && (
        <AuditDialog
          kind="training-events"
          id={audit}
          onClose={() => setAudit(undefined)}
          onAuthError={onAuthError}
        />
      )}
      {action && (
        <Dialog
          title={t(
            mode === 'admins'
              ? 'Assign Event Admin'
              : 'Change training event status',
          )}
          onClose={() => setAction(undefined)}
          busy={busy}
        >
          <form
            className="c-form"
            onSubmit={async (ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              setBusy(true);
              setFormError('');
              try {
                if (mode === 'admins')
                  await setTrainingAdmins(action.id, {
                    version: action.version,
                    staffIds: adminIds,
                    reason: String(f.get('reason')).trim(),
                  });
                else
                  await setTrainingState(action.id, {
                    version: action.version,
                    status,
                    reason: String(f.get('reason')).trim(),
                  });
                setAction(undefined);
                setRevision((n) => n + 1);
                onNotice('Training event updated.');
              } catch (e) {
                setFormError(messageOf(e));
                onAuthError(e);
              } finally {
                setBusy(false);
              }
            }}
          >
            {mode === 'admins' ? (
              <StaffPicker
                label="Assign Event Admin"
                ids={adminIds}
                onChange={setAdminIds}
                onAuthError={onAuthError}
              />
            ) : (
              <Field label="Status">
                <Select
                  aria-label="Status"
                  value={status}
                  onValueChange={setStatus}
                >
                  {['Scheduled', 'Open', 'Closed'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Reason">
              <textarea name="reason" maxLength={500} rows={2} />
            </Field>
            {formError && <Alert>{formError}</Alert>}
            <FormActions
              busy={busy}
              onClose={() => setAction(undefined)}
              label={mode === 'admins' ? 'Save event admins' : 'Save status'}
            />
          </form>
        </Dialog>
      )}
    </>
  );
}
