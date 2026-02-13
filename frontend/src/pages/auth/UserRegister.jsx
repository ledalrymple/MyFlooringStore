import { useState } from "react";
export default function UserRegister() {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log("Staff registration:", formData);
    // TODO: Add staff registration API call
  };

  return (
    <div className="register-page">
      <main className="page-shell">
        <div className="page-stack page-stack--center">
          <div className="page-card">
            <div className="page-content">
              <h1>Create Staff Account</h1>
              <p>Join the 734 Floors team - create your staff account to access the Sales Portal.</p>

              <form className="login-form" onSubmit={handleSubmit}>
                <label htmlFor="fullName">Full Name</label>
                <input
                  type="text"
                  id="fullName"
                  placeholder="John Smith"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                />

                <label htmlFor="email">Email</label>
                <input
                  type="email"
                  id="email"
                  placeholder="you@734floors.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />

                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  placeholder="********"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />

                <label htmlFor="confirmPassword">Confirm Password</label>
                <input
                  type="password"
                  id="confirmPassword"
                  placeholder="********"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                />

                <div className="btn-group">
                  <button type="submit" className="btn btn-outline">
                    Create Account
                  </button>
                </div>
              </form>

              <div className="extra-links">
                <a href="/login" className="link-md">Already have an account? Sign In</a>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}


