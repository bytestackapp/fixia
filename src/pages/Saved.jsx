import { Link } from 'react-router-dom';
import { useSaved } from '../lib/queries.js';
import ProviderRow from '../components/ProviderRow.jsx';
import Button from '../components/ui/Button.jsx';
import { RowsSkeleton, ErrorState, Empty } from '../components/States.jsx';

const STEP = 60, MAX = 10;   // ms between items, and how many items are staggered per batch

export default function Saved() {
  const { data, error, isLoading, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useSaved();
  const pages = data?.pages || [];
  const empty = pages.length > 0 && !pages.some((pg) => pg.items.length);
  return (
    <>
      <header className="page-head"><h1>Saved</h1><p>Providers you bookmarked, for quick access.</p></header>
      {isLoading ? <RowsSkeleton rows={3} /> : error ? <ErrorState error={error} retry={refetch} /> :
        empty ? (
          <Empty title="Nothing saved yet" action={<Link className="btn btn--secondary btn--sm" to="/browse">Browse services</Link>}>
            Tap Save on any provider's page and they will appear here.
          </Empty>
        ) : (
          <>
            <ul className="rows rows--stagger">
              {pages.map((pg) => pg.items.map((p, i) => <ProviderRow key={p.id} p={p} delay={Math.min(i, MAX) * STEP} />))}
            </ul>
            {hasNextPage && (
              <div style={{ marginTop: 'var(--s5)' }}><Button variant="secondary" loading={isFetchingNextPage} onClick={() => fetchNextPage()}>Show more</Button></div>
            )}
          </>
        )}
    </>
  );
}