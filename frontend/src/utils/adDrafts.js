const DEFAULT_AD_SETTINGS = {
  pickupCity: "Belleville, MI",
  pickupLocationLine: "",
  hoursLine: "",
  deliveryAvailable: false,
  installAvailable: false,
  taxLine: "",
  paymentMethodsLine: "",
};

const formatCurrency = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "n/a";
  return `$${number.toFixed(2)}`;
};

const formatPricePerSqFt = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "n/a";
  return `$${number.toFixed(2)}/sf`;
};

const getAvailabilityLabel = (palletsAvailable) => {
  if (!Number.isFinite(palletsAvailable) || palletsAvailable < 1) {
    return "Limited boxes";
  }
  if (palletsAvailable <= 2) {
    return "1-2 pallets available";
  }
  if (palletsAvailable <= 5) {
    return "3-5 pallets available";
  }
  return "Multiple pallets available";
};

const buildCopyText = (copy) =>
  [copy.headline, copy.body, ...copy.lines].filter(Boolean).join("\n");

const buildAdCopy = ({
  item,
  adType,
  availabilityLabel,
  boxesPerPallet,
  sqFtPerBox,
  palletsAvailable,
  isRemnant,
  settings = DEFAULT_AD_SETTINGS,
}) => {
  const headlineBase = item?.name || item?.sku || "Flooring";
  const pricePerBox = Number(item?.retailPricePerBox);
  const contractorPrice = Number(item?.contractorPalletPrice);
  const remnantPrice = Number(item?.remnantPricePerSqFt);

  let headline = headlineBase;
  let body = "Ready for pickup. Fast turn, consistent color, solid wear layer.";
  const lines = [];

  if (adType === "homeowner") {
    headline = `${headlineBase} in stock - sold by the box`;
    if (Number.isFinite(pricePerBox) && pricePerBox >= 0) {
      const pricePerSqFt =
        Number.isFinite(sqFtPerBox) && sqFtPerBox > 0
          ? pricePerBox / sqFtPerBox
          : null;
      lines.push(`Price: ${formatCurrency(pricePerBox)}/box`);
      if (pricePerSqFt !== null) {
        lines.push(`Approx: ${formatPricePerSqFt(pricePerSqFt)}`);
      }
    }
  }

  if (adType === "contractor") {
    headline = `${headlineBase} pallet pricing for pros`;
    if (Number.isFinite(contractorPrice) && contractorPrice >= 0) {
      lines.push(`Price: ${formatCurrency(contractorPrice)}/pallet`);
      if (
        Number.isFinite(boxesPerPallet) &&
        boxesPerPallet > 0 &&
        Number.isFinite(sqFtPerBox) &&
        sqFtPerBox > 0
      ) {
        const pricePerSqFt = contractorPrice / (boxesPerPallet * sqFtPerBox);
        lines.push(`Approx: ${formatPricePerSqFt(pricePerSqFt)}`);
      }
    }
    const minPallets = Number.isFinite(Number(item?.contractorMinPallets))
      ? Number(item.contractorMinPallets)
      : 1;
    lines.push(`Min order: ${minPallets} pallet(s)`);
  }

  if (adType === "remnant") {
    headline = `ODD LOT / LAST CHANCE - ${headlineBase}`;
    body = "First come first serve. Limited stock. No holds.";
    if (Number.isFinite(remnantPrice) && remnantPrice >= 0) {
      lines.push(`Price: ${formatPricePerSqFt(remnantPrice)}`);
    }
  }

  if (Number.isFinite(palletsAvailable) && palletsAvailable >= 1) {
    lines.push(`Availability: ${availabilityLabel}`);
  } else {
    lines.push("Availability: Limited boxes");
  }

  const pickupParts = [settings.pickupCity, settings.pickupLocationLine]
    .filter(Boolean)
    .join(" - ");
  if (pickupParts) {
    lines.push(`Pickup: ${pickupParts}`);
  }
  if (settings.hoursLine) {
    lines.push(`Hours: ${settings.hoursLine}`);
  }
  if (settings.deliveryAvailable) {
    lines.push("Delivery available");
  }
  if (settings.installAvailable) {
    lines.push("Install available");
  }
  if (settings.taxLine) {
    lines.push(settings.taxLine);
  }
  if (settings.paymentMethodsLine) {
    lines.push(`Payment: ${settings.paymentMethodsLine}`);
  }

  if (isRemnant && adType !== "remnant") {
    lines.unshift("Odd lot / last chance pricing");
  }

  return { headline, body, lines };
};

export {
  buildAdCopy,
  buildCopyText,
  DEFAULT_AD_SETTINGS,
  formatCurrency,
  formatPricePerSqFt,
  getAvailabilityLabel,
};
