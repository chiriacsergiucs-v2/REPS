// The trainer's client list with a weekly tag and a filter by tag (Task 342 over Task 341; PF-131, SCR-030 "Clienții
// mei"). Per client the trainer sets or clears one tag for the shown week; the tags are read back from the database
// (the policy decides who sees them: accepted relationship and a current workouts or nutrition grant), so a reload shows
// what is stored. The filter lists only the clients whose tag for the shown week is the chosen one. No automatic tag and
// no notification. Props only for data: the app passes the adapter. Texts through t() (QG-07).
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import type { CoachingWeekTags, WeekTag } from '@reps/domain-coaching';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import { connectionLabel, type Connection } from '../../consent/index.ts';
import {
  Button,
  EmptyState,
  Icon,
  LoadingState,
  readFailureText,
  TextField,
  uniqueNames,
  useFocusAfterRemoval,
  useFocusRefusal,
  useFocusWhenLost,
  useShowMore,
  ReadError,
} from '../../../ui-kit/index.ts';
import './coaching.css';

export interface ClientsListProps {
  clients: ReadonlyArray<Connection>;
  tags: CoachingWeekTags;
  accountId: AccountId;
  /** The Monday of the current week (D-334). */
  thisWeek: CivilDate;
  /**
   * The client's own row (link and sharing summary), drawn above the tag control so each client is listed once. It stays
   * while the tags load or cannot be read. Without it the row shows the client's name.
   */
  renderClient?: ((client: Connection) => ReactNode) | undefined;
}

type Load =
  { status: 'loading' } | { status: 'failed'; error: { readonly kind: string } } | { status: 'ready'; tags: WeekTag[] };

const label = (c: Connection): string => connectionLabel(c);

function ClientRow({
  client,
  name,
  current,
  weekStart,
  tags,
  accountId,
  onChanged,
  renderClient,
}: {
  client: Connection;
  renderClient: ClientsListProps['renderClient'];
  /** The client's name, unique in the list. */
  name: string;
  current: WeekTag | undefined;
  weekStart: CivilDate;
  tags: CoachingWeekTags;
  accountId: AccountId;
  /** Called with the row's element before it may leave the filtered list. */
  onChanged: (row: Element | null) => void;
}): ReactElement {
  const [draft, setDraft] = useState(current?.tag ?? '');
  // The field follows the stored tag when it changes, without remounting the row (which would drop focus).
  const [stored, setStored] = useState(current?.tag);
  if (stored !== current?.tag) {
    setStored(current?.tag);
    setDraft(current?.tag ?? '');
  }
  const [busy, setBusy] = useState(false);
  // The tag editor stays closed until asked for, so a long list of clients stays short.
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState<'empty' | 'denied' | 'failed' | null>(null);
  const id: Uuid = client.relationshipId;
  const [row, refused] = useFocusRefusal<HTMLLIElement>();
  // "Clear" goes away with the tag it cleared.
  useFocusWhenLost(current !== undefined, () => row.current?.querySelector('input'));

  const run = async (clear: boolean): Promise<void> => {
    if (!clear && draft.trim() === '') {
      setProblem('empty');
      return refused();
    }
    setBusy(true);
    setProblem(null);
    const key = pendingKey(accountId, clear ? 'coaching_clear_week_tag' : 'coaching_set_week_tag', id, weekStart);
    const answer = clear
      ? await runWithPending(key, { id, weekStart }, (operationId) =>
          tags.clearWeekTag({ relationshipId: id, weekStart }, { operationId, accountId }),
        )
      : await runWithPending(key, { id, weekStart, tag: draft.trim() }, (operationId) =>
          tags.setWeekTag({ relationshipId: id, weekStart, tag: draft.trim() }, { operationId, accountId }),
        );
    setBusy(false);
    if (answer.ok) return onChanged(row.current);
    setProblem(answer.error.kind === 'denied' ? 'denied' : 'failed');
  };

  return (
    <li ref={row} className="clients__row">
      {renderClient ? (
        renderClient(client)
      ) : (
        <p className="clients__name">
          <strong>{label(client)}</strong>
        </p>
      )}
      <div className="clients__tag">
        <p>{current ? t('coaching.tags.current', { tag: current.tag }) : t('coaching.tags.none')}</p>
        <Button
          variant="text"
          pressed={editing}
          onPress={() => setEditing(!editing)}
          accessibleName={t('a11y.itemAction', { action: t('coaching.tags.edit'), item: name })}
        >
          {t('coaching.tags.edit')}
        </Button>
      </div>
      {editing ? (
        <>
          <TextField
            label={t('coaching.tags.field', { client: name })}
            value={draft}
            onChange={setDraft}
            {...(problem === 'empty' ? { error: t('coaching.tags.empty') } : {})}
          />
          {problem === 'denied' || problem === 'failed' ? (
            <p role="alert">{t(problem === 'denied' ? 'coaching.tags.denied' : 'coaching.tags.failed')}</p>
          ) : null}
          <div className="btn-group">
            <Button
              variant="secondary"
              busy={busy}
              onPress={() => void run(false)}
              accessibleName={t('a11y.itemAction', { action: t('coaching.tags.save'), item: name })}
            >
              {t('coaching.tags.save')}
            </Button>
            {current ? (
              <Button
                variant="text"
                busy={busy}
                onPress={() => void run(true)}
                accessibleName={t('a11y.itemAction', { action: t('coaching.tags.clear'), item: name })}
              >
                {t('coaching.tags.clear')}
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
    </li>
  );
}

export function ClientsList({ clients, tags, accountId, thisWeek, renderClient }: ClientsListProps): ReactElement {
  const [weekStart, setWeekStart] = useState<CivilDate>(thisWeek);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [filter, setFilter] = useState('');
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const filterRef = useRef<HTMLSelectElement>(null);
  const watchRemoval = useFocusAfterRemoval();

  useEffect(() => {
    let live = true;
    void tags.listWeekTags(weekStart).then((r) => {
      if (live) setLoad(r.ok ? { status: 'ready', tags: r.value } : { status: 'failed', error: r.error });
    });
    return () => {
      live = false;
    };
  }, [tags, weekStart, attempt]);

  const goTo = (week: CivilDate): void => {
    setLoad({ status: 'loading' });
    setFilter('');
    setWeekStart(week);
  };
  const read = load.status === 'ready' ? load.tags : [];
  const byClient = new Map(read.map((row) => [row.relationshipId as string, row]));
  const distinct = [...new Set(read.map((row) => row.tag))].sort((a, b) => a.localeCompare(b));
  // A filter whose last tag was cleared no longer names an option: it counts as "all" instead of an empty list.
  const activeFilter = distinct.includes(filter) ? filter : '';
  const names = uniqueNames(clients.map(label));
  const nameOf = new Map(clients.map((c, i) => [c.relationshipId, names[i] ?? label(c)]));
  const shown =
    activeFilter === '' ? clients : clients.filter((c) => byClient.get(c.relationshipId)?.tag === activeFilter);
  const page = useShowMore(shown);

  return (
    <section className="clients" aria-labelledby="clients-tags">
      <h3 id="clients-tags">{t('coaching.tags.heading')}</h3>
      <nav aria-label={t('coaching.tags.heading')} className="stepper">
        <button
          type="button"
          className="btn btn--secondary btn--icon"
          aria-label={t('coaching.tags.previous')}
          onClick={() => goTo(addDays(weekStart, -7))}
        >
          <Icon name="chevron-left" />
        </button>
        <span className="stepper__value" aria-live="polite">
          {t('coaching.tags.week', {
            from: formatCivilDate(weekStart, 'dayMonth'),
            to: formatCivilDate(addDays(weekStart, 6), 'short'),
          })}
        </span>
        <button
          type="button"
          className="btn btn--secondary btn--icon"
          aria-label={t('coaching.tags.next')}
          onClick={() => goTo(addDays(weekStart, 7))}
        >
          <Icon name="chevron-right" />
        </button>
      </nav>
      {load.status === 'loading' ? <LoadingState rows={2} /> : null}
      {load.status === 'failed' ? (
        <ReadError text={readFailureText(load.error, t('coaching.tags.loadFailed'))} onRetry={reload} />
      ) : null}
      {load.status !== 'ready' && renderClient ? (
        <ul className="clients__list">
          {clients.map((c) => (
            <li key={c.relationshipId} className="clients__row">
              {renderClient(c)}
            </li>
          ))}
        </ul>
      ) : null}
      {load.status === 'ready' ? (
        <>
          <label className="clients__filter">
            <span>{t('coaching.tags.filter')}</span>
            <select ref={filterRef} value={activeFilter} onChange={(event) => setFilter(event.target.value)}>
              <option value="">{t('coaching.tags.all')}</option>
              {distinct.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </label>
          {shown.length === 0 ? <EmptyState text={t('coaching.tags.emptyFilter')} /> : null}
          <ul className="clients__list">
            {page.shown.map((c) => (
              <ClientRow
                key={[c.relationshipId, weekStart].join('|')}
                client={c}
                name={nameOf.get(c.relationshipId) ?? label(c)}
                current={byClient.get(c.relationshipId)}
                weekStart={weekStart}
                tags={tags}
                accountId={accountId}
                renderClient={renderClient}
                onChanged={(row) => {
                  watchRemoval(row, () => filterRef.current);
                  reload();
                }}
              />
            ))}
          </ul>
          {page.more}
        </>
      ) : null}
    </section>
  );
}
