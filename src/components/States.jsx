import Button from './ui/Button.jsx';

const Sk = ({ w, h, r }) => <div className="skeleton" style={{ width: w, height: h, borderRadius: r }} />;

/* variant: provider (default) | booking | notif */
export function RowsSkeleton({ rows = 5, variant = 'provider' }) {
  const items = Array.from({ length: rows }, (_, i) => i);
  if (variant === 'booking') {
    return (
      <ul className="rows rows--even" aria-hidden="true">
        {items.map((i) => (
          <li key={i} className="row booking">
            <div className="booking__top">
              <Sk w={40} h={40} r={12} />
              <div style={{ display: 'grid', gap: 8 }}><Sk h={16} w="55%" /><Sk h={12} w="35%" /></div>
              <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}><Sk h={20} w={64} r={999} /><Sk h={10} w={36} /></div>
            </div>
            <div style={{ display: 'grid', gap: 6, minHeight: '2.8em' }}><Sk h={12} w="95%" /><Sk h={12} w="60%" /></div>
            <div className="cluster"><Sk h={36} w={72} r={10} /><Sk h={36} w={72} r={10} /></div>
          </li>
        ))}
      </ul>
    );
  }
  if (variant === 'notif') {
    return (
      <ul className="rows" aria-hidden="true">
        {items.map((i) => (
          <li key={i}>
            <div className="notif">
              <Sk w={40} h={40} r={12} />
              <div className="notif__body" style={{ gap: 8 }}><Sk h={14} w="50%" /><Sk h={12} w="80%" /><Sk h={10} w="20%" /></div>
            </div>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="rows" aria-hidden="true">
      {items.map((i) => (
        <li key={i}>
          <div className="prow">
            <Sk w={48} h={48} r={12} />
            <div style={{ display: 'grid', gap: 8 }}><Sk h={16} w="55%" /><Sk h={12} w="35%" /></div>
            <Sk h={14} w={44} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* Same grid as the Featured Providers cards on Home (8 cards) */
export function FeaturedSkeleton({ count = 8 }) {
  return (
    <ul className="featured" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="fcard" style={{ background: 'var(--card)', borderColor: 'var(--line)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="fcard__img" style={{ background: 'var(--bg)' }}><div className="skeleton fcard__skel" /></div>
            <div className="fcard__body" style={{ gap: 8 }}>
              <Sk h={14} w="80%" /><Sk h={14} w="55%" /><Sk h={10} w="40%" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ErrorState({ error, retry }) {
  return (
    <div className="empty" role="alert">
      <h3>Could not load this</h3>
      <p>{error?.message || 'Something went wrong.'}</p>
      {retry && <Button variant="secondary" size="sm" onClick={retry}>Try again</Button>}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return <div className="empty"><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}