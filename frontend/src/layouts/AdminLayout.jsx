// frontend/src/layouts/AdminLayout.jsx
import React from "react";

const AdminLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
