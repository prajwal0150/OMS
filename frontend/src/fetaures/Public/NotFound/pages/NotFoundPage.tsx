import { Link } from 'react-router-dom';

/** A wrong link: say so, and offer the two places most visitors want. */
export function NotFoundPage() {
  return (
    <div className="flow">
      <div className="wrap">
        <header className="flow__head">
          <p className="t-label">Page not found</p>
          <h1>There is no page at this address</h1>
          <p className="t-lead">The link may be old, or the post may no longer be public.</p>
          <div className="btn-row">
            <Link className="btn btn--primary" to="/">
              Go to the home page
            </Link>
            <Link className="btn btn--secondary" to="/activities">
              Read news and activities
            </Link>
          </div>
        </header>
      </div>
    </div>
  );
}

export default NotFoundPage;
