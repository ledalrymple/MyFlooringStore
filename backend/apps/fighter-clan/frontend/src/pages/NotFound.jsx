export default function NotFound() {
  return (
    <div className="page-shell">
      <div className="page-stack">
        <h1>Page not found</h1>
        <p className="muted">Return to the overview to continue.</p>
        <a className="button" href="/war/overview">
          Go to overview
        </a>
      </div>
    </div>
  );
}
