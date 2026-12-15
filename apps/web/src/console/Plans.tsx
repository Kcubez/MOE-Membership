import { createDefaults } from './create-defaults';
import { Field, ProgramFields } from './DomainForms';
import { Select } from './Select';
import { Spinner } from './Shared';
import { BusyLabel } from './Shared';
import { useEffect, useState, type FormEvent } from 'react';
import {
  PlusIcon,
  ReaderIcon,
  Pencil1Icon,
  ArchiveIcon,
  ClockIcon,
  ReloadIcon,
  MagnifyingGlassIcon,
} from '@radix-ui/react-icons';
import { catalogApi, type Plan, type Page } from './catalog';
import { Alert, Dialog, Skeleton } from './Shared';
import { Pager, AuditDialog, type CatalogProps } from './CatalogShared';
import { messageOf } from './client';
import { useText } from './i18n';
type TrashAction = 'move' | 'restore' | 'delete';
const trashLabels = {
  move: 'Move to Trash',
  restore: 'Restore from Trash',
  delete: 'Delete permanently',
} as const;
type Action =
  | { kind: 'create' }
  | { kind: 'edit' | 'availability' | 'audit'; plan: Plan }
  | { kind: 'trash'; operation: TrashAction; plan: Plan };
export function Plans({
  onAuthError,
  onNotice,
  trash,
  canAudit,
}: CatalogProps & { trash: boolean }) {
  const t = useText();
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [archived, setArchived] = useState('');
  const [page, setPage] = useState(0);
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [data, setData] = useState<Page<Plan>>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState<Action>();
  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(search.trim());
      setPage(0);
      setCursors([undefined]);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void catalogApi
      .plans(
        {
          search: applied,
          archived: trash ? undefined : archived,
          trash: trash ? 'true' : undefined,
          cursor: cursors[page],
        },
        controller.signal,
      )
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(messageOf(error));
          onAuthError(error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [applied, archived, page, cursors, revision, onAuthError, trash]);
  function reset() {
    setPage(0);
    setCursors([undefined]);
  }
  return (
    <>
      <div className="c-page-heading">
        <div>
          <p className="c-eyebrow">MOE MEMBERSHIP SYSTEM</p>
          <h1>{t(trash ? 'Trash' : 'Programs')}</h1>
          <p>
            {t(
              trash
                ? 'Restore or permanently delete programs moved to Trash.'
                : 'Manage program types, eligibility and pricing.',
            )}
          </p>
        </div>
        {!trash && (
          <button
            className="c-button primary"
            onClick={() => setAction({ kind: 'create' })}
          >
            <PlusIcon />
            {t('Create program')}
          </button>
        )}
      </div>
      <section className="c-panel">
        <div className="c-toolbar">
          <form
            className="c-search"
            onSubmit={(event) => {
              event.preventDefault();
              setApplied(search.trim());
              reset();
            }}
          >
            <MagnifyingGlassIcon />
            <input
              aria-label={t('Search programs')}
              placeholder={t('Search programs')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button>{t('Search')}</button>
          </form>
          <div className="c-filters">
            {!trash && (
              <Select
                aria-label={t('Program availability')}
                value={archived}
                onValueChange={(value) => {
                  setArchived(value);
                  reset();
                }}
              >
                <option value="">{t('All programs')}</option>
                <option value="false">{t('Available')}</option>
                <option value="true">{t('Archived')}</option>
              </Select>
            )}
            <button
              className="c-icon-button bordered"
              aria-label={t('Refresh')}
              disabled={loading}
              onClick={() => setRevision((value) => value + 1)}
            >
              {loading ? <Spinner /> : <ReloadIcon />}
            </button>
          </div>
        </div>
        {error ? (
          <div className="c-content-pad">
            <Alert>{error}</Alert>
            <button
              className="c-button secondary"
              onClick={() => setRevision((value) => value + 1)}
            >
              {t('Retry')}
            </button>
          </div>
        ) : loading ? (
          <Skeleton kind="cards" />
        ) : !data?.items.length ? (
          <div className="c-empty">
            <ReaderIcon />
            <h2>{t('No programs found')}</h2>
            <p>{t('Create a program to get started.')}</p>
            <button
              className="c-button secondary"
              onClick={() => setAction({ kind: 'create' })}
            >
              {t('Create program')}
            </button>
          </div>
        ) : (
          <>
            <div className="c-plan-grid">
              {data.items.map((plan) => (
                <article className="c-plan-card" key={plan.id}>
                  <div className="c-plan-top">
                    <span className="c-feature-icon">
                      <ReaderIcon />
                    </span>
                    <span
                      className={`c-role ${plan.archived ? '' : 'c-role-admin'}`}
                    >
                      {t(
                        plan.trashedAt
                          ? 'Trash'
                          : plan.archived
                            ? 'Archived'
                            : 'Available',
                      )}
                    </span>
                  </div>
                  <h2>{plan.name}</h2>
                  <p>{plan.category?.name || plan.programType}</p>
                  <p>
                    {plan.eligibleCount === null
                      ? 'Configure eligible count before use'
                      : `${plan.slotUnit === 'hour' ? `${plan.eligibleCount}-hour slot` : `${plan.eligibleCount} scheduled day(s)`}`}{' '}
                    · {plan.price} · {plan.status}
                  </p>
                  <p className="c-plan-description">
                    {plan.description || '—'}
                  </p>
                  {plan.benefits && (
                    <p className="c-plan-benefits">{plan.benefits}</p>
                  )}
                  <small>
                    {plan._count?.memberships ?? 0} {t('enrollments')}
                  </small>
                  <div className="c-plan-actions">
                    {plan.trashedAt ? (
                      <>
                        <button
                          className="c-button secondary small"
                          onClick={() =>
                            setAction({
                              kind: 'trash',
                              operation: 'restore',
                              plan,
                            })
                          }
                        >
                          {t(trashLabels.restore)}
                        </button>
                        <button
                          className="c-button secondary small"
                          disabled={Boolean(
                            plan._count?.memberships ||
                            plan._count?.meetupSessions,
                          )}
                          onClick={() =>
                            setAction({
                              kind: 'trash',
                              operation: 'delete',
                              plan,
                            })
                          }
                        >
                          {t(trashLabels.delete)}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="c-button secondary small"
                          onClick={() =>
                            setAction({
                              kind: 'trash',
                              operation: 'move',
                              plan,
                            })
                          }
                        >
                          {t(trashLabels.move)}
                        </button>

                        <button
                          className="c-button secondary small"
                          onClick={() => setAction({ kind: 'edit', plan })}
                        >
                          <Pencil1Icon />
                          {t('Edit')}
                        </button>
                        {canAudit && (
                          <button
                            className="c-button secondary small"
                            aria-label={`Change history for ${plan.name}`}
                            onClick={() => setAction({ kind: 'audit', plan })}
                          >
                            <ClockIcon />
                            {t('Change history')}
                          </button>
                        )}
                        <button
                          className="c-button secondary small"
                          onClick={() =>
                            setAction({ kind: 'availability', plan })
                          }
                        >
                          <ArchiveIcon />
                          {t(plan.archived ? 'Restore' : 'Archive')}
                        </button>
                      </>
                    )}
                  </div>
                  {plan.trashedAt &&
                    Boolean(
                      plan._count?.memberships || plan._count?.meetupSessions,
                    ) && (
                      <small>
                        {t(
                          'This program is linked to memberships or meetup events.',
                        )}
                      </small>
                    )}
                </article>
              ))}
            </div>
            <Pager
              page={page}
              count={data.items.length}
              next={!!data.nextCursor}
              onPrevious={() => setPage((value) => value - 1)}
              onNext={() => {
                setCursors((values) => [
                  ...values.slice(0, page + 1),
                  data.nextCursor!,
                ]);
                setPage((value) => value + 1);
              }}
            />
          </>
        )}
      </section>
      <p className="c-footnote">
        {t(
          'Editing a program never changes the dates or quota of existing memberships.',
        )}
      </p>
      {action?.kind === 'audit' ? (
        <AuditDialog
          kind="plans"
          id={action.plan.id}
          onClose={() => setAction(undefined)}
          onAuthError={onAuthError}
        />
      ) : (
        action && (
          <PlanDialog
            key={action.kind + ('plan' in action ? action.plan.id : '')}
            action={action}
            onClose={() => setAction(undefined)}
            onAuthError={onAuthError}
            onDone={(message) => {
              setAction(undefined);
              reset();
              setRevision((value) => value + 1);
              onNotice(message);
            }}
          />
        )
      )}
    </>
  );
}
function PlanDialog({
  action,
  onClose,
  onDone,
  onAuthError,
}: {
  action: Exclude<Action, { kind: 'audit' }>;
  onClose: () => void;
  onDone: (message: string) => void;
  onAuthError: CatalogProps['onAuthError'];
}) {
  const t = useText();
  const plan = 'plan' in action ? action.plan : undefined;
  const [reuse, setReuse] = useState(false);
  const defaults = reuse ? createDefaults.program : undefined;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title =
    action.kind === 'trash'
      ? trashLabels[action.operation]
      : action.kind === 'availability'
        ? plan!.archived
          ? 'Restore program'
          : 'Archive program'
        : action.kind === 'edit'
          ? 'Edit program'
          : 'Create program';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const reason = String(form.get('reason') || '').trim();
      if (action.kind === 'trash') {
        await catalogApi.planTrash(action.plan, action.operation, reason);
        onDone(
          action.operation === 'delete'
            ? 'Program permanently deleted.'
            : action.operation === 'move'
              ? 'Program moved to Trash.'
              : 'Program restored from Trash.',
        );
      } else if (action.kind === 'availability') {
        await catalogApi.availability(action.plan, reason);
        onDone(
          action.plan.archived
            ? 'Program restored. New memberships can be purchased.'
            : 'Program archived. Existing memberships are unchanged.',
        );
      } else {
        const body = {
          name: String(form.get('name') || '').trim(),
          description: String(form.get('description') || '').trim(),
          benefits: plan?.benefits || '',
          attendanceRates: form.getAll('attendanceTypeId').map((id) => ({
            typeId: String(id),
            price: String(form.get('attendancePrice-' + id) || ''),
          })),
          categoryId: String(form.get('categoryId') || ''),
          eligibleCount: Number(form.get('eligibleCount')),
          slotUnit:
            form.get('slotUnit') === 'hour'
              ? ('hour' as const)
              : ('day' as const),
          price: String(form.get('price') || ''),
          status: String(form.get('status') || ''),
          reason,
        };
        if (!body.attendanceRates.length)
          throw new Error('Choose at least one attendance type.');
        if (action.kind === 'edit')
          await catalogApi.editPlan(action.plan.id, {
            ...body,
            version: action.plan.version,
          });
        else createDefaults.program = await catalogApi.createPlan(body);
        onDone(
          action.kind === 'edit'
            ? 'Program updated. Existing memberships kept their original quota.'
            : 'Program created. You can now purchase memberships.',
        );
      }
    } catch (error) {
      setError(messageOf(error));
      onAuthError(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={t(title)} onClose={onClose} busy={busy}>
      {/* <p className="c-subtitle">
        {action.kind === 'trash'
          ? `${action.plan.name} · ${t(action.operation === 'delete' ? 'This action cannot be undone.' : 'Existing memberships and meetup events are retained.')}`
          : action.kind === 'availability'
            ? t(
                'Archiving stops new assignments and renewals. Existing memberships and history are retained.',
              )
            : t(
                'Define the category, type, eligible count and price. Validity dates belong to enrollments.',
              )}
      </p> */}
      <form className="c-form fl-form" onSubmit={submit}>
        {(action.kind === 'edit' || action.kind === 'create') && (
          <>
            {action.kind === 'create' && createDefaults.program && !reuse && (
              <button
                type="button"
                className="c-button secondary small"
                onClick={() => setReuse(true)}
              >
                {t('Use last program settings')}
              </button>
            )}
            <Field
              label="Program name"
              hint="3–100 characters · unique within the same program type."
            >
              <input
                placeholder={t('e.g. Beginner Yoga')}
                name="name"
                required
                autoFocus
                minLength={3}
                maxLength={100}
                defaultValue={plan?.name}
              />
            </Field>
            <ProgramFields key={String(reuse)} plan={plan ?? defaults} />
            <Field
              label="Description"
              hint="Max 500 characters · shown in the Enrollment Programs list."
            >
              <textarea
                placeholder={t('Short description shown to members…')}
                name="description"
                maxLength={500}
                rows={2}
                key={String(reuse)}
                defaultValue={plan?.description ?? defaults?.description}
              />
            </Field>
          </>
        )}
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
        <div className="c-dialog-actions">
          <button
            type="button"
            className="c-button secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className={
              action.kind === 'trash' && action.operation === 'delete'
                ? 'c-button danger'
                : 'c-button primary'
            }
            disabled={busy}
            aria-busy={busy}
          >
            <BusyLabel busy={busy}>
              {t(
                action.kind === 'trash'
                  ? title
                  : action.kind === 'availability'
                    ? plan!.archived
                      ? 'Restore program'
                      : 'Archive program'
                    : 'Save program',
              )}
            </BusyLabel>
          </button>
        </div>
      </form>
    </Dialog>
  );
}
