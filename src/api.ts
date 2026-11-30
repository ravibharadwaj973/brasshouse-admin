export type CatalogCategory = { name: string; subcategories: string[] };
export type ProductMedia = { kind: "image" | "video"; url: string };
export type ProductVariant = {
  id: string;
  size?: string;
  design?: string;
  image?: string | null;
  price: number;
  originalPrice?: number | null;
  stock: number;
};

export type ProductInput = {
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  shortDescription?: string;
  size?: string;
  price: number;
  originalPrice?: number | null;
  bestseller?: boolean;
  stock: number;
  image: string;
  media?: ProductMedia[];
  variants?: ProductVariant[];
  displayPosition?: number | null;
  active: boolean;
};
export type Product = ProductInput & {
  id: string; salesPoints?: number; deliveredRevenue?: number; soldOut?: boolean; archivedAt?: string;
};
export type InventoryAction = "hide" | "show" | "sellOut" | "clearSoldOut" | "trash" | "restore";

export const orderStatuses = ["Placed", "Confirmed", "Shipped", "Delivered", "Cancelled"] as const;
export type OrderStatus = typeof orderStatuses[number];
export const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  Placed: ["Confirmed", "Cancelled"],
  Confirmed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

export type DeliveryLocation = { latitude: number; longitude: number; accuracy: number };

export type Customer = {
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  location?: DeliveryLocation;
};

export type Order = {
  id: string;
  createdAt: string;
  status: OrderStatus;
  payment: "Cash on delivery";
  total: number;
  customer: Customer;
  items: { productId: string; variantId?: string; variantLabel?: string; name: string; price: number; quantity: number }[];
};

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export function money(amount: number) {
  return rupees.format(amount);
}

export const photoLimit = 8 * 1024 * 1024;

export const photoTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export const photoIdPattern = /^[a-f0-9]{64}\.webp$/;
const photoPrefix = "/api/product-photos/";
export function uploadedPhotoId(image: string) {
  const id = image.slice(photoPrefix.length);
  return image.startsWith(photoPrefix) && photoIdPattern.test(id) ? id : undefined;
}

export function productImage(image: string) {
  if (uploadedPhotoId(image)) return image;
  if (/^\/images\/(?:[\w-]+\/)*[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(image)) return image;
  try {
    const url = new URL(image);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (path.startsWith("admin/") && init?.method && !["GET", "HEAD"].includes(init.method.toUpperCase())) {
    headers.set("X-Brasshouse-CSRF", "1");
  }
  const response = await fetch("/api/" + path, { ...init, headers, cache: "no-store" });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || "The service is unavailable. Please try again.");
    if (response.status === 401) error.name = "Unauthorized";
    if (response.status === 409) error.name = "Conflict";
    throw error;
  }
  return data as T;
}
export function json(method: string, value: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) };
}
