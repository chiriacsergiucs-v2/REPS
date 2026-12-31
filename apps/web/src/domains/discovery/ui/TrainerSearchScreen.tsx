// SCR-151 Trainer search (Task 501, F-077): published profiles filtered by the format and area their trainers typed.
// The filters apply on submit and match the whole text without case (discovery_search_trainers).
import { useCallback, useState, type FormEvent, type ReactElement } from 'react';
import { tS3 } from '@reps/i18n/screens-s3';
import type { SearchData } from '@reps/domain-discovery/data';
import { SEARCH_LIMIT, SEARCH_TERM_MAX, type SearchTerms } from '@reps/domain-discovery/model';
import {
  Button,
  EmptyState,
  ListRow,
  LoadingState,
  ReadError,
  readFailureText,
  recallSearch,
  rememberSearch,
  ScreenTitle,
  TextField,
  useLoad,
} from '../../../ui-kit/index.ts';
import './discovery.css';

export interface TrainerSearchScreenProps {
  data: SearchData;
  profileHref: (profileId: string) => string;
}

export function TrainerSearchScreen({ data, profileHref }: TrainerSearchScreenProps): ReactElement {
  const [kept] = useState(() => recallSearch<SearchTerms>('trainers') ?? { format: '', area: '' });
  const [format, setFormat] = useState(kept.format);
  const [area, setArea] = useState(kept.area);
  // Each search remounts the results, so the previous filters' list is never shown under the new ones.
  const [search, setSearch] = useState<SearchTerms & { run: number }>({ ...kept, run: 0 });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const terms = { format: format.trim(), area: area.trim() };
    rememberSearch<SearchTerms>('trainers', terms);
    setSearch((before) => ({ ...terms, run: before.run + 1 }));
  };
  return (
    <div className="screen discovery">
      <ScreenTitle>{tS3('discovery.search.title')}</ScreenTitle>
      <form role="search" className="discovery__section" onSubmit={submit}>
        <p className="field__hint">{tS3('discovery.search.hint')}</p>
        <TextField
          label={tS3('discovery.search.format')}
          value={format}
          onChange={setFormat}
          maxLength={SEARCH_TERM_MAX}
          search
        />
        <TextField
          label={tS3('discovery.search.area')}
          value={area}
          onChange={setArea}
          maxLength={SEARCH_TERM_MAX}
          search
        />
        <div className="discovery__actions">
          <Button variant="primary" type="submit">
            {tS3('discovery.search.submit')}
          </Button>
        </div>
      </form>
      <Results key={search.run} data={data} profileHref={profileHref} format={search.format} area={search.area} />
    </div>
  );
}

function Results({ data, profileHref, format, area }: TrainerSearchScreenProps & SearchTerms): ReactElement {
  const [found, reload] = useLoad(useCallback(() => data.searchTrainers({ format, area }), [data, format, area]));
  return (
    <section className="discovery__section">
      <h2>{tS3('discovery.search.results')}</h2>
      {found.status === 'loading' ? <LoadingState rows={3} /> : null}
      {found.status === 'error' ? <ReadError text={readFailureText(found.error)} onRetry={reload} /> : null}
      {found.status === 'ready' && found.value.length === 0 ? (
        <EmptyState text={tS3('discovery.search.empty')} announced />
      ) : null}
      {found.status === 'ready' && found.value.length > 0 ? (
        <>
          <p role="status">
            {tS3(found.value.length < SEARCH_LIMIT ? 'discovery.search.count' : 'discovery.search.limited', {
              count: String(found.value.length),
            })}
          </p>
          <ul className="discovery__list">
            {found.value.map((profile) => (
              <li key={profile.profileId}>
                <ListRow
                  to={profileHref(profile.profileId)}
                  title={profile.name || tS3('discovery.search.unnamed')}
                  meta={[profile.format, profile.area].filter(Boolean).join(' · ')}
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
