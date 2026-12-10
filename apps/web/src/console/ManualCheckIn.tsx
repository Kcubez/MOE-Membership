import { useEffect, useState, type FormEvent } from 'react';
import {
  attendanceApi,
  type CheckInMember,
  type CheckInMemberPage,
} from './attendance-api';
import type { MeetupSession } from './sessions-api';
import type { CatalogProps } from './CatalogShared';
import { messageOf } from './client';
import { Alert, BusyLabel, InlineLoading } from './Shared';
import { useText } from './i18n';

export function ManualCheckIn({
  session,
  disabled,
  busy,
  revision,
  onAuthError,
  onCheckIn,
}: Pick<CatalogProps, 'onAuthError'> & {
  session?: MeetupSession;
  disabled: boolean;
  busy: boolean;
  revision?: string;
  onCheckIn: (userId: string, reason: string) => void;
}) {
  const t = useText();
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState<string>();
  const [data, setData] = useState<CheckInMemberPage>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [member, setMember] = useState<CheckInMember>();
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!session?.trainingEventId) return;
    const abort = new AbortController();
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      void attendanceApi
        .searchMembers(session.trainingEventId!, search, cursor, abort.signal)
        .then((result) => {
          if (abort.signal.aborted) return;
          if (result.sessionId !== session.id)
            throw new Error(
              'The event date changed. Refresh events before checking in.',
            );
          setData((old) => ({
            ...result,
            items: cursor
              ? [...(old?.items || []), ...result.items]
              : result.items,
          }));
          setMember((old) =>
            old ? result.items.find((m) => m.userId === old.userId) : undefined,
          );
        })
        .catch((e) => {
          if (!abort.signal.aborted) {
            setError(messageOf(e));
            onAuthError(e);
          }
        })
        .finally(() => {
          if (!abort.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [
    session?.trainingEventId,
    session?.id,
    search,
    cursor,
    retry,
    revision,
    onAuthError,
  ]);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (
      !member ||
      disabled ||
      loading ||
      error ||
      !reason.trim() ||
      member.checkedIn ||
      data?.capacityReached
    )
      return;
    onCheckIn(member.userId, reason.trim());
  }
  if (!session)
    return (
      <p className="c-help">
        {t('Select an event before searching for members.')}
      </p>
    );
  if (!session.trainingEventId)
    return (
      <Alert>
        {t(
          'Manual member search requires a training event. Use QR for this legacy event.',
        )}
      </Alert>
    );
  return (
    <div
      className={`c-manual-checkin${member && !member.checkedIn ? ' has-selection' : ''}`}
    >
      <div className="c-manual-search">
        <label>
          {t('Search members')}
          <input
            type="search"
            aria-label={t('Search members')}
            placeholder={t('Name, phone or member code')}
            value={search}
            disabled={disabled}
            onChange={(e) => {
              setSearch(e.target.value);
              setCursor(undefined);
              setData(undefined);
              setMember(undefined);
              setReason('');
              setLoading(true);
            }}
          />
        </label>
        <button
          type="button"
          className="c-button secondary small"
          disabled={disabled || loading}
          onClick={() => {
            setCursor(undefined);
            setMember(undefined);
            setRetry((n) => n + 1);
          }}
        >
          {t('Refresh members')}
        </button>
        <p className="c-help">
          {t(
            'Only members enrolled for this event today are listed. Confirm their identity before checking in.',
          )}
        </p>
        {loading && <InlineLoading label="Searching members…" />}
        {error ? (
          <>
            <Alert>{t(error)}</Alert>
            <button
              type="button"
              className="c-button secondary small"
              disabled={disabled || loading}
              onClick={() => setRetry((n) => n + 1)}
            >
              {t('Retry search')}
            </button>
          </>
        ) : (
          <>
            {data?.capacityReached && (
              <Alert>
                {t('This event is full. New check-ins are unavailable.')}
              </Alert>
            )}
            {!loading && data && !data.items.length && (
              <p role="status">
                {t('No eligible members found for this event today.')}
              </p>
            )}
            <div
              className="c-manual-members"
              role="group"
              aria-label={t('Matching members')}
            >
              {data?.items.map((m) => (
                <button
                  type="button"
                  key={m.membershipId}
                  className={`c-manual-member${member?.userId === m.userId ? ' is-selected' : ''}`}
                  aria-pressed={member?.userId === m.userId}
                  disabled={
                    disabled || loading || m.checkedIn || data.capacityReached
                  }
                  onClick={() => {
                    setMember(m);
                    setReason('');
                  }}
                >
                  <strong>{m.name}</strong>
                  <span>
                    {m.memberCode} · {m.phone || '—'}
                  </span>
                  <small>
                    {m.checkedIn
                      ? t('Already checked in')
                      : `${m.remainingVisits} ${t('Visits remaining')}`}
                  </small>
                </button>
              ))}
            </div>
            {data?.nextCursor && (
              <button
                type="button"
                className="c-button secondary small"
                disabled={disabled || loading}
                onClick={() => {
                  setMember(undefined);
                  setCursor(data.nextCursor!);
                }}
              >
                {t('Load more')}
              </button>
            )}
          </>
        )}
      </div>
      {member && !member.checkedIn && (
        <form className="c-form c-manual-confirm" onSubmit={submit}>
          <div className="c-manual-confirm-heading">
            <h2>{t('Confirm attendance')}</h2>
            <p>
              {session.name} · {session.meetupDate}
            </p>
            <button
              type="button"
              className="c-button secondary small"
              disabled={disabled}
              onClick={() => {
                setMember(undefined);
                setReason('');
              }}
            >
              {t('Change member')}
            </button>
          </div>
          <label>
            <span>
              {t('Reason')} <span aria-hidden="true">*</span>
            </span>
            <textarea
              aria-label={t('Manual check-in reason')}
              required
              maxLength={500}
              rows={3}
              placeholder={t(
                'e.g. QR unavailable; member identity confirmed at reception',
              )}
              value={reason}
              disabled={disabled}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <p className="c-help">
            {t(
              'Confirming records attendance and uses one visit. Repeated check-ins do not charge again.',
            )}
          </p>
          <button
            className="c-button primary"
            disabled={
              disabled ||
              loading ||
              !!error ||
              !!data?.capacityReached ||
              !reason.trim()
            }
            aria-busy={busy}
          >
            <BusyLabel busy={busy} active="Confirming check-in…">
              {t('Confirm manual check-in')}
            </BusyLabel>
          </button>
        </form>
      )}
    </div>
  );
}
