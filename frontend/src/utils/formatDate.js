export function normalizeRoleEntry(entry) {
  if (!entry) return "";
  if (typeof entry === "string") return entry.toLowerCase();
  return (entry.name || entry.role || entry.label || "").toLowerCase();
}

export function buildDashboardSidebarLinks(path, roleEntries = []) {
  const normalizedPath = path.endsWith("/") ? path.slice(0, -1) : path;
  const roles = Array.isArray(roleEntries)
    ? roleEntries.map(normalizeRoleEntry).filter(Boolean)
    : [];
  const isOwner = Array.isArray(roleEntries) ? roles.includes("owner") : Boolean(roleEntries);
  const isAdmin = roles.includes("admin");
  const isModerator = roles.includes("moderator");
  const canSeeMarketplace = isOwner || isAdmin || isModerator;
  const canManageTheme = isOwner || isAdmin;

  return [
    {
      section: "Home",
      label: "Overview",
      href: "/dashboard",
      active: normalizedPath === "/dashboard",
    },
    {
      section: "Sales",
      label: "Customers",
      href: "/dashboard/customers",
      active: normalizedPath.startsWith("/dashboard/customers"),
    },
    {
      section: "Sales",
      label: "Quotes",
      href: "/dashboard/quotes",
      active: normalizedPath.startsWith("/dashboard/quotes"),
    },
    {
      section: "Sales",
      label: "Orders",
      href: "/dashboard/orders",
      active: normalizedPath.startsWith("/dashboard/orders"),
    },
    {
      section: "Stock",
      label: "Purchase Orders",
      href: "/dashboard/purchase-orders",
      active: normalizedPath.startsWith("/dashboard/purchase-orders"),
    },
    ...(canSeeMarketplace
      ? [
          {
            section: "Stock",
            label: "Marketplace",
            href: "/dashboard/marketplace",
            active: normalizedPath.startsWith("/dashboard/marketplace"),
          },
        ]
      : []),
    {
      section: "Stock",
      label: "Inventory",
      href: "/dashboard/inventory",
      active: normalizedPath.startsWith("/dashboard/inventory"),
    },
    {
      section: "Stock",
      label: "Special Orders",
      href: "/dashboard/special-orders",
      active: normalizedPath.startsWith("/dashboard/special-orders"),
    },
    {
      section: "Partners",
      label: "Vendors",
      href: "/dashboard/vendors",
      active: normalizedPath.startsWith("/dashboard/vendors"),
    },
    ...(isOwner
      ? [
          {
            section: "Admin",
            label: "Business Settings",
            href: "/dashboard/settings/owner",
            active: normalizedPath.startsWith("/dashboard/settings/owner"),
          },
        ]
      : []),
    ...(canManageTheme
      ? [
          {
            section: "Admin",
            label: "Appearance Settings",
            href: "/dashboard/settings/appearance",
            active: normalizedPath.startsWith("/dashboard/settings/appearance"),
          },
        ]
      : []),
  ];
}

export function getDashboardLinks({ path, user, customer }) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const normalizedRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const links = buildDashboardSidebarLinks(path, normalizedRoles);

  if (customer) {
    const normalizedPath = path.endsWith("/") ? path.slice(0, -1) : path;
    links.push({
      section: "Customer",
      label: "Customer Portal",
      href: "/customer/portal",
      active: normalizedPath.startsWith("/customer/portal"),
    });
  }

  return links;
}

