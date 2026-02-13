import React from "react";
import { Outlet } from "react-router-dom";
import GlobalNav from "../components/GlobalNav";
import Footer from "../components/Footer";

export default function CustomerLayout() {
  return (
    <div id="layout-root" className="app-wrapper">
      <GlobalNav />
      <main className="dashboard-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
