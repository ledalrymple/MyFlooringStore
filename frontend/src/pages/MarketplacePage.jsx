import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DashboardToolbar from "../components/DashboardToolbar";
import { useUser } from "../context/UserContext";
import * as inventoryService from "../services/inventoryService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import {
  buildAdCopy,
  buildCopyText,
  DEFAULT_AD_SETTINGS,
  getAvailabilityLabel,
} from "../utils/adDrafts";
import MarketplaceDraftModal from "../components/MarketplaceDraftModal";
import "../styles/dashboard.css";

const AD_SETTINGS_KEY = "marketplaceAdSettings";

export default function MarketplacePage() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const roleLabel = roles.length ? roles.join(", ") : "Staff";
  const isOwner = lowerRoles.includes("owner");
  const isAdmin = lowerRoles.includes("admin");
  const canManageMarketplace = isOwner || isAdmin;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [adSettings, setAdSettings] = useState(DEFAULT_AD_SETTINGS);
  const [draftModalVisible, setDraftModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadItems = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await inventoryService.fetchInventoryItems();
        if (!cancelled) {
          setItems(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to load inventory");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadItems();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = window.localStorage.getItem(AD_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === "object") {
          setAdSettings((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch (err) {
      // ignore parse errors
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(AD_SETTINGS_KEY, JSON.stringify(adSettings));
    } catch (err) {
      // ignore storage errors
    }
  }, [adSettings]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.marketplaceEnabled) return false;
      if (!term) return true;
      const nameMatch = item.name?.toLowerCase().includes(term);
      const skuMatch = item.sku?.toLowerCase().includes(term);
      return Boolean(nameMatch || skuMatch);
    });
  }, [items, search]);

  const SidebarComponent = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roleLabel}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() =>
        logout?.().finally(() => {
          navigate("/login", { replace: true });
        })
      }
    />
  );

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
      <div className="dashboard-header">
        <h1>Marketplace</h1>
        <p className="muted">Inventory-driven ad drafts for marketplace listings.</p>
      </div>

      {error && (
        <p className="muted" style={{ color: "#f87171" }}>
          {error}
        </p>
      )}
      {feedback && !error && (
        <p className="muted" style={{ color: "#4ade80" }}>
          {feedback}
        </p>
      )}

      <section className="dashboard-grid">
        <div className="panel panel--full-width">
          <DashboardToolbar
            controls={
              <>
                <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
                  Marketplace ads
                </h3>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Search inventory"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </>
            }
          />

          <div className="panel-body panel-body--scroll">
                {loading && <p className="muted">Loading marketplace inventory.</p>}
                {!loading && (
                  <div className="inventory-list">
                    {!filteredItems.length && (
                      <p className="muted">No marketplace-enabled items yet.</p>
                    )}
                    {!!filteredItems.length &&
                      filteredItems.map((item) => {
                        const boxesOnHand = Number(item.quantityOnHand) || 0;
                        const sqFtPerBox = Number(item.sqFtPerBox);
                        const boxesPerPallet = Number(item.boxesPerPallet);
                        const palletsAvailable =
                          Number.isFinite(boxesPerPallet) && boxesPerPallet > 0
                            ? Math.floor(boxesOnHand / boxesPerPallet)
                            : null;
                        const availabilityLabel = getAvailabilityLabel(palletsAvailable);
                        const isRemnant =
                          Boolean(item.isRemnant) ||
                          (Number.isFinite(palletsAvailable) && palletsAvailable < 1);

                        return (
                          <div
                            key={item._id}
                            className="inventory-row"
                            style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}
                          >
                            <div className="customer-main" style={{ minWidth: 0 }}>
                              <span className="customer-name">{item.name || item.sku || "Inventory item"}</span>
                              <div className="inventory-row-meta">
                                {item.sku && <span>SKU {item.sku}</span>}
                                <span>Boxes: {boxesOnHand.toLocaleString()}</span>
                                <span>
                                  Pallets:{" "}
                                  {Number.isFinite(palletsAvailable)
                                    ? palletsAvailable
                                    : "n/a"}
                                </span>
                                <span>Availability: {availabilityLabel}</span>
                                {isRemnant && <span>Remnant</span>}
                              </div>
                            </div>
                            {canManageMarketplace && (
                              <div className="inventory-row-actions">
                                <button
                                  type="button"
                                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                                  onClick={() => {
                                    setSelectedItem(item);
                                    setDraftModalVisible(true);
                                  }}
                                >
                                  Generate Draft
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    {canManageMarketplace && (
                      <MarketplaceDraftModal
                        visible={draftModalVisible}
                        item={selectedItem}
                        onClose={() => {
                          setDraftModalVisible(false);
                          setSelectedItem(null);
                        }}
                        adSettings={adSettings}
                        setAdSettings={setAdSettings}
                      />
                    )}
                  </div>
                )}
          </div>
        </div>
      </section>
        </div>
      </div>
    </>
  );
}




