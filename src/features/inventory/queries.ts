import "server-only";

import { z } from "zod";
import {
  getStockStatus,
  INVENTORY_PAGE_SIZE,
  MOVEMENTS_PAGE_SIZE,
  type StockStatus,
} from "@/features/inventory/schemas";
import {
  getCategoryOptions,
  type CategoryOption,
} from "@/features/products/queries";
import { createClient } from "@/lib/supabase/server";
import type { InventoryMovementType } from "@/types/database";

export type StockStatusFilter = "all" | StockStatus;
export type MovementTypeFilter = "all" | InventoryMovementType;

export interface InventoryListFilters {
  query: string;
  category: string;
  stockStatus: StockStatusFilter;
  page: number;
}

export interface InventorySummary {
  totalProducts: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string | null;
  imageUrl: string | null;
  isActive: boolean;
  categoryId: string | null;
  categoryName: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  updatedAt: string;
}

export interface MovementListFilters {
  productId: string;
  movementType: MovementTypeFilter;
  page: number;
}

export interface InventoryProductOption {
  id: string;
  name: string;
  sku: string | null;
}

export interface InventoryMovementItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string | null;
  movementType: InventoryMovementType;
  quantityChange: number;
  previousStock: number;
  resultingStock: number;
  referenceType: "order" | "manual" | null;
  notes: string | null;
  performedByName: string;
  createdAt: string;
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,%()]/g, " ").trim();
}

export function normalizeInventoryFilters(
  raw: Record<string, string | string[] | undefined>
): InventoryListFilters {
  const query = typeof raw.q === "string" ? raw.q.trim().slice(0, 100) : "";
  const category =
    typeof raw.category === "string" ? raw.category.trim() : "all";
  const statusRaw = typeof raw.status === "string" ? raw.status : "all";
  const stockStatus: StockStatusFilter =
    statusRaw === "in_stock" ||
    statusRaw === "low_stock" ||
    statusRaw === "out_of_stock"
      ? statusRaw
      : "all";
  const pageRaw = typeof raw.page === "string" ? Number(raw.page) : 1;
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 1000) : 1;

  return { query, category, stockStatus, page };
}

export function normalizeMovementFilters(
  raw: Record<string, string | string[] | undefined>
): MovementListFilters {
  const productIdRaw =
    typeof raw.product === "string" ? raw.product.trim() : "all";
  const productId =
    productIdRaw !== "all" && z.string().uuid().safeParse(productIdRaw).success
      ? productIdRaw
      : "all";

  const typeRaw = typeof raw.type === "string" ? raw.type : "all";
  const movementType: MovementTypeFilter =
    typeRaw === "initial" ||
    typeRaw === "restock" ||
    typeRaw === "sale" ||
    typeRaw === "adjustment" ||
    typeRaw === "return"
      ? typeRaw
      : "all";

  const pageRaw = typeof raw.page === "string" ? Number(raw.page) : 1;
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 1000) : 1;

  return { productId, movementType, page };
}

export async function getInventoryPageData(
  businessId: string,
  filters: InventoryListFilters
): Promise<{
  summary: InventorySummary;
  items: InventoryItem[];
  categories: CategoryOption[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();

  const [categories, statsRes] = await Promise.all([
    getCategoryOptions(businessId),
    supabase
      .from("products")
      .select("id, stock_quantity, low_stock_threshold")
      .eq("business_id", businessId),
  ]);

  if (statsRes.error) {
    return {
      summary: {
        totalProducts: 0,
        totalUnits: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
      },
      items: [],
      categories,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load inventory summary. Please refresh and try again.",
    };
  }

  const allStats = statsRes.data ?? [];
  const summary: InventorySummary = {
    totalProducts: allStats.length,
    totalUnits: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  };

  const matchingIdsByStatus: string[] = [];

  for (const row of allStats) {
    summary.totalUnits += row.stock_quantity;
    const status = getStockStatus(row.stock_quantity, row.low_stock_threshold);
    if (status === "low_stock") summary.lowStockCount += 1;
    if (status === "out_of_stock") summary.outOfStockCount += 1;

    if (filters.stockStatus === status) {
      matchingIdsByStatus.push(row.id);
    }
  }

  if (filters.stockStatus !== "all" && matchingIdsByStatus.length === 0) {
    return {
      summary,
      items: [],
      categories,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: null,
    };
  }

  let queryBuilder = supabase
    .from("products")
    .select(
      `
      id,
      name,
      sku,
      image_url,
      is_active,
      category_id,
      stock_quantity,
      low_stock_threshold,
      updated_at,
      category:product_categories (
        id,
        name
      )
    `,
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("stock_quantity", { ascending: true })
    .order("name", { ascending: true });

  const cleanSearch = sanitizePostgrestSearch(filters.query);
  if (cleanSearch) {
    queryBuilder = queryBuilder.or(
      `name.ilike.%${cleanSearch}%,sku.ilike.%${cleanSearch}%`
    );
  }

  if (filters.category === "uncategorized") {
    queryBuilder = queryBuilder.is("category_id", null);
  } else if (
    filters.category !== "all" &&
    z.string().uuid().safeParse(filters.category).success
  ) {
    queryBuilder = queryBuilder.eq("category_id", filters.category);
  }

  if (filters.stockStatus === "out_of_stock") {
    queryBuilder = queryBuilder.eq("stock_quantity", 0);
  } else if (filters.stockStatus !== "all") {
    queryBuilder = queryBuilder.in("id", matchingIdsByStatus);
  }

  const from = (filters.page - 1) * INVENTORY_PAGE_SIZE;
  const to = from + INVENTORY_PAGE_SIZE - 1;

  const { data, count, error } = await queryBuilder.range(from, to);

  if (error) {
    return {
      summary,
      items: [],
      categories,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load inventory items right now. Please try again.",
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / INVENTORY_PAGE_SIZE));

  const items: InventoryItem[] = (data ?? []).map((row) => {
    const categoryObj = Array.isArray(row.category)
      ? row.category[0]
      : row.category;

    return {
      id: row.id,
      name: row.name,
      sku: row.sku,
      imageUrl: row.image_url,
      isActive: row.is_active,
      categoryId: row.category_id,
      categoryName: categoryObj?.name ?? null,
      stockQuantity: row.stock_quantity,
      lowStockThreshold: row.low_stock_threshold,
      stockStatus: getStockStatus(row.stock_quantity, row.low_stock_threshold),
      updatedAt: row.updated_at,
    };
  });

  return {
    summary,
    items,
    categories,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}

export async function getInventoryMovementsPageData(
  businessId: string,
  filters: MovementListFilters
): Promise<{
  movements: InventoryMovementItem[];
  productOptions: InventoryProductOption[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();

  const productsRes = await supabase
    .from("products")
    .select("id, name, sku")
    .eq("business_id", businessId)
    .order("name", { ascending: true });

  const productOptions: InventoryProductOption[] = productsRes.data ?? [];

  let queryBuilder = supabase
    .from("inventory_movements")
    .select(
      `
      id,
      product_id,
      movement_type,
      quantity_change,
      stock_after,
      reference_type,
      notes,
      created_at,
      product:products (
        id,
        name,
        sku
      ),
      performer:profiles (
        full_name,
        email
      )
    `,
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });

  if (filters.productId !== "all") {
    queryBuilder = queryBuilder.eq("product_id", filters.productId);
  }

  if (filters.movementType !== "all") {
    queryBuilder = queryBuilder.eq("movement_type", filters.movementType);
  }

  const from = (filters.page - 1) * MOVEMENTS_PAGE_SIZE;
  const to = from + MOVEMENTS_PAGE_SIZE - 1;

  const { data, count, error } = await queryBuilder.range(from, to);

  if (error) {
    return {
      movements: [],
      productOptions,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load stock movement history right now.",
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / MOVEMENTS_PAGE_SIZE));

  const movements: InventoryMovementItem[] = (data ?? []).map((row) => {
    const productObj = Array.isArray(row.product)
      ? row.product[0]
      : row.product;
    const performerObj = Array.isArray(row.performer)
      ? row.performer[0]
      : row.performer;

    const performedByName =
      performerObj?.full_name?.trim() ||
      performerObj?.email ||
      "System";

    return {
      id: row.id,
      productId: row.product_id,
      productName: productObj?.name ?? "Deleted product",
      productSku: productObj?.sku ?? null,
      movementType: row.movement_type,
      quantityChange: row.quantity_change,
      previousStock: row.stock_after - row.quantity_change,
      resultingStock: row.stock_after,
      referenceType: row.reference_type,
      notes: row.notes,
      performedByName,
      createdAt: row.created_at,
    };
  });

  return {
    movements,
    productOptions,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}
