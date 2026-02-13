import AdminQuotesPanel from "../components/AdminQuotesPanel";
import "../styles/dashboard.css";

export default function QuotesPage() {
  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <h1>Quotes</h1>
            <p className="muted">Track and manage quotes.</p>
          </div>

          <section className="dashboard-grid page-grid--single">
            <AdminQuotesPanel isElevated={true} />
          </section>
        </div>
      </div>
    </>
  );
}



