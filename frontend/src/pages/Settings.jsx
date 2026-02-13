import { useState } from "react";
import { useUser } from "../context/UserContext";
import Sidebar from "../components/Sidebar";

export default function Settings() {
  const { user, isAuthenticated } = useUser() || {};

  if (!isAuthenticated || !user) {
    return <p>Please log in to access settings.</p>;
  }

  const profile = user || {};
  const [peopleSettings, setPeopleSettings] = useState({ allowRegistration: true, maxUsers: 10 });
  const [businessSettings, setBusinessSettings] = useState({ companyName: "", companyAddress: "" });

  const handlePeopleChange = (e) => {
    const { name, type, checked, value } = e.target;
    setPeopleSettings((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleBusinessChange = (e) => {
    const { name, value } = e.target;
    setBusinessSettings((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <MainLayout>
      <div className="dashboard-shell">
        <Sidebar
          name={profile.name || profile.email || "User"}
          email={profile.email || ""}
          roleLabel={(Array.isArray(profile.roles) ? profile.roles : []).join(", ")}
          links={[]}
        />
        <main className="dashboard-main">
          <div className="dashboard-header">
            <h1>Settings</h1>
            <p className="muted">Manage people and business settings.</p>
          </div>

          <section className="dashboard-panel">
            <h3>People Settings</h3>
            <label>
              <input
                type="checkbox"
                name="allowRegistration"
                checked={peopleSettings.allowRegistration}
                onChange={handlePeopleChange}
              />
              Allow user registration
            </label>
            <div>
              <label>
                Max number of users: 
                <input
                  type="number"
                  name="maxUsers"
                  value={peopleSettings.maxUsers}
                  onChange={handlePeopleChange}
                  min={1}
                />
              </label>
            </div>
          </section>

          <section className="panel">
            <h3>Business Settings</h3>
            <label>
              Company Name:
              <input
                type="text"
                name="companyName"
                value={businessSettings.companyName}
                onChange={handleBusinessChange}
              />
            </label>
            <label>
              Company Address:
              <input
                type="text"
                name="companyAddress"
                value={businessSettings.companyAddress}
                onChange={handleBusinessChange}
              />
            </label>
          </section>
        </main>
      </div>
    </MainLayout>
  );
}


