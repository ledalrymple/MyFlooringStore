import AdminOrdersPanel from "../components/AdminOrdersPanel";
import "../styles/dashboard.css";

export default function OrdersPage() {
  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <h1>Orders</h1>
            <p className="muted">Manage customer orders.</p>
          </div>

          <section className="dashboard-grid page-grid--single">
            <AdminOrdersPanel isElevated={true} />
          </section>
        </div>
      </div>
    </>
  );
}



