export default function OwnerSettings({ isOwner, onNavigate }) {
  if (!isOwner) {
    return (
      <div className="panel panel--full-width">
        <h3>Owner Access Required</h3>
        <p style={{ margin: 0 }}>You need owner permissions to manage app settings.</p>
      </div>
    );
  }

  return (
    <div className="panel panel--full-width">


      <div className="owner-settings-grid">
        <div className="owner-settings-card">
          <div className="panel-heading">
            <h3>People &amp; Access</h3>
            <p className="muted">Manage users, roles, and permissions from a single place.</p>
          </div>
          <div className="owner-actions-grid">
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/users")}
            >
              Manage Users
            </button>
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/roles")}
            >
              Manage Roles
            </button>
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/permissions")}
            >
              Manage Permissions
            </button>
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/settings/owner?tab=customers")}
            >
              Customer Settings
            </button>
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/settings/owner?tab=company")}
            >
              Owner Control Panel
            </button>
          </div>
        </div>

        <div className="owner-settings-card">
          <div className="panel-heading">
            <h3>Business Settings</h3>
            <p className="muted">Configure orders, quotes, and company info.</p>
          </div>
          <div className="owner-actions-grid">
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/settings/owner?tab=sales")}
            >
              Orders &amp; Quotes
            </button>
            <button
              type="button"
              className="btn auth-submit owner-action-btn"
              onClick={() => onNavigate?.("/dashboard/settings/company")}
            >
              Company Info
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


