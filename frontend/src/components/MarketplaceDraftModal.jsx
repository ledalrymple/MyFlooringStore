import PopupTemplate from "./layout/PopupTemplate";
import {
  buildAdCopy,
  buildCopyText,
  getAvailabilityLabel,
} from "../utils/adDrafts";

function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "n/a";
  return number.toLocaleString();
}

export default function MarketplaceDraftModal({
  visible,
  item,
  onClose,
  adSettings,
  setAdSettings,
}) {
  if (!item) return null;

  const boxesOnHand = Number(item.quantityOnHand) || 0;
  const sqFtPerBox = Number(item.sqFtPerBox);
  const boxesPerPallet = Number(item.boxesPerPallet);
  const totalSqFt =
    Number.isFinite(boxesOnHand) && Number.isFinite(sqFtPerBox) && sqFtPerBox > 0
      ? boxesOnHand * sqFtPerBox
      : null;
  const palletsAvailable =
    Number.isFinite(boxesPerPallet) && boxesPerPallet > 0
      ? Math.floor(boxesOnHand / boxesPerPallet)
      : null;
  const availabilityLabel = getAvailabilityLabel(palletsAvailable);
  const isRemnant =
    Boolean(item.isRemnant) ||
    (Number.isFinite(palletsAvailable) && palletsAvailable < 1);

  const drafts = [
    {
      label: "Homeowner ad",
      copy: buildAdCopy({
        item,
        adType: "homeowner",
        availabilityLabel,
        boxesPerPallet,
        sqFtPerBox,
        palletsAvailable,
        isRemnant,
        settings: adSettings,
      }),
    },
    {
      label: "Contractor ad",
      copy: buildAdCopy({
        item,
        adType: "contractor",
        availabilityLabel,
        boxesPerPallet,
        sqFtPerBox,
        palletsAvailable,
        isRemnant,
        settings: adSettings,
      }),
    },
  ];

  if (isRemnant) {
    drafts.push({
      label: "Remnant ad",
      copy: buildAdCopy({
        item,
        adType: "remnant",
        availabilityLabel,
        boxesPerPallet,
        sqFtPerBox,
        palletsAvailable,
        isRemnant,
        settings: adSettings,
      }),
    });
  }

  return (
    <PopupTemplate title="Generate ad drafts" visible={visible} onClose={onClose} maxWidth="640">
      <div className="inventory-row" style={{ flexDirection: "column", gap: "0.5rem" }}>
        <div>
          <strong>{item.name || "Inventory item"}</strong>
          {item.sku && <span> • SKU {item.sku}</span>}
          {item.colorName && <span> • {item.colorName}</span>}
        </div>
        <div className="inventory-row-meta" style={{ flexWrap: "wrap", gap: "0.65rem" }}>
          <span>Boxes: {formatNumber(boxesOnHand)}</span>
          <span>
            Pallets:{" "}
            {Number.isFinite(palletsAvailable) ? formatNumber(palletsAvailable) : "n/a"}
          </span>
          <span>
            Total sq ft: {totalSqFt !== null ? formatNumber(totalSqFt) : "n/a"}
          </span>
          {boxesPerPallet > 0 && (
            <span>Boxes/pallet: {formatNumber(boxesPerPallet)}</span>
          )}
        </div>
      </div>

      {drafts.map((draft) => (
        <div
          key={draft.label}
          className="inventory-row ad-draft-card"
          style={{ flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}
        >
          <div
            className="inventory-row-head ad-draft-block__header"
            style={{ justifyContent: "space-between" }}
          >
            <strong className="ad-draft-block__title">{draft.label}</strong>
            <button
              type="button"
              className="action-btn action-btn--small ad-draft-copy"
              onClick={() => navigator.clipboard?.writeText(buildCopyText(draft.copy))}
            >
              Copy
            </button>
          </div>
          <span className="customer-name ad-draft-headline">
            {draft.copy.headline}
          </span>
          <p className="muted ad-draft-body" style={{ margin: 0 }}>
            {draft.copy.body}
          </p>
          <div className="inventory-row-meta ad-draft-lines">
            {draft.copy.lines.map((line) => (
              <span key={`${draft.label}-${line}`}>{line}</span>
            ))}
          </div>
        </div>
      ))}

      {drafts.length > 0 && (
        <div className="inventory-form-grid ad-draft-settings" style={{ marginTop: "0.75rem" }}>
          <div className="ad-draft-settings__header">
            <strong>Ad settings</strong>
            <span className="muted">Applies to every draft</span>
          </div>
          <label>
            <span>Pickup city</span>
            <input
              type="text"
              value={adSettings.pickupCity}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, pickupCity: e.target.value }))
              }
            />
          </label>
          <label>
            <span>Pickup location line</span>
            <input
              type="text"
              value={adSettings.pickupLocationLine}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, pickupLocationLine: e.target.value }))
              }
            />
          </label>
          <label>
            <span>Hours line</span>
            <input
              type="text"
              value={adSettings.hoursLine}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, hoursLine: e.target.value }))
              }
            />
          </label>
          <label className="ad-draft-settings__toggle">
            <input
              type="checkbox"
              checked={adSettings.deliveryAvailable}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, deliveryAvailable: e.target.checked }))
              }
            />
            <span>Delivery available</span>
          </label>
          <label className="ad-draft-settings__toggle">
            <input
              type="checkbox"
              checked={adSettings.installAvailable}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, installAvailable: e.target.checked }))
              }
            />
            <span>Install available</span>
          </label>
          <label>
            <span>Tax line</span>
            <input
              type="text"
              value={adSettings.taxLine}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, taxLine: e.target.value }))
              }
            />
          </label>
          <label>
            <span>Payment methods line</span>
            <input
              type="text"
              value={adSettings.paymentMethodsLine}
              onChange={(e) =>
                setAdSettings((prev) => ({ ...prev, paymentMethodsLine: e.target.value }))
              }
            />
          </label>
        </div>
      )}
    </PopupTemplate>
  );
}
