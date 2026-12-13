import { useEffect, useState, type ReactElement } from 'react';
import type { Lang } from '../copy.ts';
import { loadSourceSnapshot } from '../data.ts';
import { decodeSourceSnapshot, type SourceSnapshot } from '../sourceSnapshot.ts';

const labels = {
  en: {
    title: 'Source identity audit',
    lead: 'Read-only source records, not planning or execution status.',
    loading: 'Loading source identities…',
    error: 'Source identities unavailable or invalid for this plan revision.',
    revision: 'Source revision',
    count: 'Unique source records',
    queue: 'Decision queue rows',
    lookup: 'Source ID',
    missing: 'No matching source record.',
    paths: 'Source paths',
    fingerprint: 'Semantic fingerprint',
    flags: 'VERIFY flags',
    edges: 'Relationships',
    unresolved: 'Unresolved target',
    raw: 'Original source fields',
    position: 'Queue position',
    queueFingerprint: 'Queue semantic fingerprint',
  },
  ro: {
    title: 'Auditul identităților sursă',
    lead: 'Înregistrări sursă doar pentru citire, nu stări de planificare sau execuție.',
    loading: 'Se încarcă identitățile sursă…',
    error: 'Identitățile sursă sunt indisponibile sau invalide pentru această revizie.',
    revision: 'Revizia sursă',
    count: 'Înregistrări sursă unice',
    queue: 'Rânduri în coada de decizii',
    lookup: 'ID sursă',
    missing: 'Nicio înregistrare sursă corespunzătoare.',
    paths: 'Căi sursă',
    fingerprint: 'Amprentă semantică',
    flags: 'Marcaje VERIFY',
    edges: 'Relații',
    unresolved: 'Destinație nerezolvată',
    raw: 'Câmpuri sursă originale',
    position: 'Poziție în coadă',
    queueFingerprint: 'Amprenta semantică a cozii',
  },
};

type State =
  | { status: 'loading' }
  | { status: 'error'; head: string }
  | { status: 'ready'; head: string; snapshot: SourceSnapshot };

export function SourceAudit({ head, lang }: { head: string; lang: Lang }): ReactElement {
  const t = labels[lang];
  const [state, setState] = useState<State>({ status: 'loading' });
  const [query, setQuery] = useState('');
  useEffect(() => {
    let live = true;
    loadSourceSnapshot()
      .then((value) => decodeSourceSnapshot(value, head))
      .then((snapshot) => {
        if (live) setState({ status: 'ready', head, snapshot });
      })
      .catch(() => {
        if (live) setState({ status: 'error', head });
      });
    return () => {
      live = false;
    };
  }, [head]);
  const current = state.status !== 'loading' && state.head !== head ? null : state;
  const items = current?.status === 'ready' ? current.snapshot.items : [];
  const item = items.find((row) => row.sourceId.toLowerCase() === query.trim().toLowerCase());
  const queueRow =
    current?.status === 'ready' && item ? current.snapshot.queue.find((row) => row.key === item.key) : undefined;
  return (
    <section className="panel" aria-labelledby="source-audit-title">
      <h2 id="source-audit-title">{t.title}</h2>
      <p className="muted">{t.lead}</p>
      {(!current || current.status === 'loading') && <p role="status">{t.loading}</p>}
      {current?.status === 'error' && <p role="alert">{t.error}</p>}
      {current?.status === 'ready' && (
        <>
          <p>
            {t.revision}: <code style={{ overflowWrap: 'anywhere' }}>{current.snapshot.revision}</code>
          </p>
          <p>
            {t.count}: {current.snapshot.items.length} · {t.queue}: {current.snapshot.queue.length}
          </p>
          <label htmlFor="source-audit-query">{t.lookup}</label>
          <input id="source-audit-query" value={query} onChange={(event) => setQuery(event.target.value)} />
          {query.trim() && !item && <p role="status">{t.missing}</p>}
          {item && (
            <div className="story">
              <h3>{item.title ?? item.sourceId}</h3>
              <code>{item.key}</code>
              <h3>{t.paths}</h3>
              <ul>
                {item.provenance.paths.map((path) => (
                  <li key={path} style={{ overflowWrap: 'anywhere' }}>
                    {path}
                  </li>
                ))}
              </ul>
              <p>
                {t.fingerprint}: <code style={{ overflowWrap: 'anywhere' }}>{item.provenance.fingerprint}</code>
              </p>
              <p>
                {t.flags}: {item.verificationFlags}
              </p>
              {queueRow && (
                <>
                  <p>
                    {t.position}: {queueRow.order}
                  </p>
                  <p>
                    {t.queueFingerprint}: <code style={{ overflowWrap: 'anywhere' }}>{queueRow.fingerprint}</code>
                  </p>
                </>
              )}
              <details>
                <summary>{t.raw}</summary>
                <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {JSON.stringify(item.raw, null, 2)}
                </pre>
              </details>
              <h3>{t.edges}</h3>
              <ul>
                {item.relationships.map((edge) => (
                  <li key={JSON.stringify([edge.kind, edge.sourceId, edge.sourcePath])}>
                    {edge.kind}: {edge.sourceId} · {edge.targetKey ?? t.unresolved}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
