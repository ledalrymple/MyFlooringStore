import { useNavigate } from "react-router-dom";
import DashboardToolbar from "../components/DashboardToolbar";
import "../styles/dashboard.css";

const BACK_BTN_CLASS = "btn admin-back-btn admin-cta--small toolbar-action";

export default function SpecialOrdersPage() {
  const navigate = useNavigate();

  return (
    <div className="page-shell">
      <div className="page-stack">
        <div className="dashboard-header">
          <h1>Special Orders</h1>
          <p className="muted">This module is not set up yet.</p>
        </div>

        <section className="dashboard-grid page-grid--single">
          <div className="panel panel--full-width">
            <DashboardToolbar
              controls={
                <>
                  <button
                    type="button"
                    className={BACK_BTN_CLASS}
                    onClick={() => navigate(-1)}
                    title="Back"
                    aria-label="Go back"
                  >
                    <span aria-hidden="true">{"\u21A9"}</span>
                    <span>Back</span>
                  </button>
                  <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}></h3>
                </>
              }
            />

            <div className="panel-body">
              <p className="muted m-0">Special Orders has its own module and data flow.</p>
              <p className="muted m-0">Setup is pending, so no Purchase Orders list is shown here.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
