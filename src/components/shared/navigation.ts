export interface NavItem {
  label: string;
  href: string;
  section: "Workspace" | "Commerce" | "Finance & Insights" | "System";
  iconName:
    | "overview"
    | "products"
    | "inventory"
    | "customers"
    | "orders"
    | "invoices"
    | "payments"
    | "analytics"
    | "settings";
}

export const DASHBOARD_NAV_ITEMS: readonly NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    section: "Workspace",
    iconName: "overview",
  },
  {
    label: "Products",
    href: "/products",
    section: "Commerce",
    iconName: "products",
  },
  {
    label: "Inventory",
    href: "/inventory",
    section: "Commerce",
    iconName: "inventory",
  },
  {
    label: "Customers",
    href: "/customers",
    section: "Commerce",
    iconName: "customers",
  },
  {
    label: "Orders",
    href: "/orders",
    section: "Commerce",
    iconName: "orders",
  },
  {
    label: "Invoices",
    href: "/invoices",
    section: "Finance & Insights",
    iconName: "invoices",
  },
  {
    label: "Payments",
    href: "/payments",
    section: "Finance & Insights",
    iconName: "payments",
  },
  {
    label: "Analytics",
    href: "/analytics",
    section: "Finance & Insights",
    iconName: "analytics",
  },
  {
    label: "Settings",
    href: "/settings",
    section: "System",
    iconName: "settings",
  },
];

export const NAV_SECTIONS: readonly NavItem["section"][] = [
  "Workspace",
  "Commerce",
  "Finance & Insights",
  "System",
];
