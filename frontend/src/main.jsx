// src/main.jsx
import React from "react";
import axios from "axios";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles/tailwind.css";
import "./global.css";
import "./index.css";
import "./styles/layout.css";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import GlobalStatusBar from "./components/GlobalStatusBar.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { UserProvider } from './context/UserContext';
import { CustomerProvider } from './context/CustomerContext';
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { applyThemeBootstrap } from "./context/themeUtils";

axios.defaults.withCredentials = true;

applyThemeBootstrap();


// 🔹 NOTE:
// You already load external-link-bypass.js from index.html (public folder).
// So you DO NOT need to import or install it again here.

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ToastProvider>
      <ErrorBoundary>
        <GlobalStatusBar />
        <ThemeProvider>
          <UserProvider>
            <CustomerProvider>
              <App />
            </CustomerProvider>
          </UserProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </ToastProvider>
  </React.StrictMode>
);
