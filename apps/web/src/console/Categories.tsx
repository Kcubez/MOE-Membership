import {
  Pencil1Icon,
  MagnifyingGlassIcon,
  ReloadIcon,
} from '@radix-ui/react-icons';
import { useText } from './i18n';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Dialog, Skeleton, Spinner } from './Shared';
import { Field, FormActions } from './DomainForms';
import { Pager, type CatalogProps } from './CatalogShared';
import { messageOf } from './client';
import {
  listCategories,
  createCategory,
  updateCategory,
  type Category,
} from './program-api';
import type { Page } from './catalog';
export function Categories({
  onAuthError,
  onNotice,
  attendance = false,
}: CatalogProps & { attendance?: boolean }) {
  const t = useText();
  const resource = attendance ? 'attendance-types' : 'categories';
  const label = attendance ? 'Attendance Type' : 'Program Type';
  const heading = attendance ? 'Attendance Types' : 'Program Types';
  const [search, setSearch] = useState(''),
    [applied, setApplied] = useState(''),
    [data, setData] = useState<Page<Category>>(),
    [cursor, setCursor] = useState<(string | undefined)[]>([undefined]),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [action, setAction] = useState<Category | null | undefined>(),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(search.trim());
      setPage(0);
      setCursor([undefined]);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    void listCategories(
      new URLSearchParams({
        limit: '20',
        search: applied,
        ...(cursor[page] ? { cursor: cursor[page]! } : {}),
      }).toString(),
      c.signal,
      resource,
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
  }, [applied, cursor, page, revision, onAuthError, resource]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    const f = new FormData(e.currentTarget);
    try {
      const body = {
        name: String(f.get('name')).trim(),
        description: String(f.get('description') || '').trim(),
        ...(attendance ? { locationKind: String(f.get('locationKind')) } : {}),
      };
      if (action)
        await updateCategory(
          action.id,
          {
            ...body,
            version: action.version,
            active: f.get('active') === 'on',
          },
          resource,
        );
      else await createCategory(body, resource);
      setAction(undefined);
      setRevision((n) => n + 1);
      onNotice(action ? label + ' updated.' : label + ' created.');
    } catch (e) {
      setFormError(messageOf(e));
      onAuthError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="c-page-heading">
        <div>
          <p className="c-eyebrow">MOE MEMBERSHIP SYSTEM</p>
          <h1>{t(heading)}</h1>
          <p>
            {attendance
              ? 'Manage attendance options and their location requirements.'
              : 'Manage the types available when creating a program.'}
          </p>
        </div>
        <button
          className="c-button primary"
          onClick={() => {
            setFormError('');
            setAction(null);
          }}
        >
          {t('Create ' + label)}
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
              setCursor([undefined]);
            }}
          >
            <MagnifyingGlassIcon />
            <input
              type="search"
              aria-label={t('Search ' + heading)}
              placeholder={t('Search ' + heading)}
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
              {data?.items.map((c) => (
                <article className="c-plan-card" key={c.id}>
                  <span className="c-role">
                    {c.active ? 'Active' : 'Inactive'}
                  </span>
                  <h2>{c.name}</h2>
                  <p>{c.description || '—'}</p>
                  <button
                    className="c-button secondary small"
                    onClick={() => {
                      setFormError('');
                      setAction(c);
                    }}
                  >
                    <Pencil1Icon />
                    {t('Edit ' + label)}
                  </button>
                </article>
              ))}
              {!data?.items.length && (
                <p className="c-content-pad">
                  {t('No ' + heading + ' found.')}
                </p>
              )}
            </div>
            <Pager
              page={page}
              count={data?.items.length || 0}
              next={!!data?.nextCursor}
              onPrevious={() => setPage((n) => n - 1)}
              onNext={() => {
                setCursor((v) => [...v.slice(0, page + 1), data!.nextCursor!]);
                setPage((n) => n + 1);
              }}
            />
          </>
        )}
      </section>
      {action !== undefined && (
        <Dialog
          title={t((action ? 'Edit ' : 'Create ') + label)}
          busy={busy}
          onClose={() => setAction(undefined)}
        >
          <form className="c-form fl-form" onSubmit={submit}>
            {attendance && (
              <Field label="Location required">
                <select
                  name="locationKind"
                  defaultValue={action?.locationKind || 'link'}
                >
                  <option value="link">Meeting link</option>
                  <option value="venue">Venue address</option>
                </select>
              </Field>
            )}
            <Field
              label={label + ' name'}
              hint="2–60 characters · must be unique."
            >
              <input
                autoFocus
                placeholder={t('e.g. Wellness')}
                name="name"
                required
                minLength={2}
                maxLength={60}
                defaultValue={action?.name}
              />
            </Field>
            <Field
              label="Description"
              hint="Max 300 characters · shown in program and event dropdowns."
            >
              <textarea
                placeholder={t('Describe this program type.')}
                name="description"
                maxLength={300}
                rows={3}
                defaultValue={action?.description}
              />
            </Field>
            {action && (
              <label className="c-check-option">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={action.active}
                />
                Active
              </label>
            )}
            {formError && <Alert>{formError}</Alert>}
            <FormActions
              busy={busy}
              onClose={() => setAction(undefined)}
              label={'Save ' + label}
            />
          </form>
        </Dialog>
      )}
    </>
  );
}
