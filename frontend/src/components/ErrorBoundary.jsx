import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("UI error caught by boundary", error, info);
  }

  handleReload = () => window.location.reload();
  handleBack = () => window.history.back();

  render() {
    if (this.state.hasError) {
      return (
        <div className="panel" style={{ margin: "1rem", textAlign: "center" }}>
          <h3>Something went wrong</h3>
          <p className="muted" style={{ marginBottom: "0.75rem" }}>
            An unexpected error occurred. You can try reloading the page or going back.
          </p>
          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button className="btn auth-submit" onClick={this.handleReload} style={{ minWidth: "120px" }}>
              Reload
            </button>
            <button className="btn" onClick={this.handleBack} style={{ minWidth: "120px" }}>
              Go Back
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
