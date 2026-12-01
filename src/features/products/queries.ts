import "server-only";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const PRODUCTS_PAGE_SIZE = 10;

export type ProductStatusFilter = "all" | "active" | "inactive";

export interface ProductListFilters {
  query: string;
  category: string;
  status: ProductStatusFilter;
  page: number;
}

export interface CategoryOption {
  id: string;
  name: string;
  description: string | null;
}

export interface ProductListItem {
  id: string;
  name: string;
  sku: string | null;
  price: number;
  costPrice: number | null;
  imageUrl: string | null;
  isActive: boolean;
  categoryId: string | null;
  categoryName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDetail extends ProductListItem {
  description: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
}

export interface CategoryWithCount extends CategoryOption {
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

function sanitizePostgrestSearch(input: string): string {
  return input.replace(/[,%()]/g, " ").trim();
}

export function normalizeProductFilters(
  raw: Record<string, string | string[] | undefined>
): ProductListFilters {
  const query = typeof raw.q === "string" ? raw.q.trim().slice(0, 100) : "";
  const category =
    typeof raw.category === "string" ? raw.category.trim() : "all";
  const statusRaw = typeof raw.status === "string" ? raw.status : "all";
  const status: ProductStatusFilter =
    statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all";
  const pageRaw = typeof raw.page === "string" ? Number(raw.page) : 1;
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 1000) : 1;

  return { query, category, status, page };
}

export async function getCategoryOptions(
  businessId: string
): Promise<CategoryOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_categories")
    .select("id, name, description")
    .eq("business_id", businessId)
    .order("name", { ascending: true });

  if (error || !data) {
    return [];
  }

  return data;
}

export async function getProductsPageData(
  businessId: string,
  filters: ProductListFilters
): Promise<{
  products: ProductListItem[];
  categories: CategoryOption[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  error: string | null;
}> {
  const supabase = await createClient();
  const categories = await getCategoryOptions(businessId);

  let queryBuilder = supabase
    .from("products")
    .select(
      `
      id,
      name,
      sku,
      price,
      cost_price,
      image_url,
      is_active,
      category_id,
      created_at,
      updated_at,
      category:product_categories (
        id,
        name
      )
    `,
      { count: "exact" }
    )
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });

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

  if (filters.status === "active") {
    queryBuilder = queryBuilder.eq("is_active", true);
  } else if (filters.status === "inactive") {
    queryBuilder = queryBuilder.eq("is_active", false);
  }

  const from = (filters.page - 1) * PRODUCTS_PAGE_SIZE;
  const to = from + PRODUCTS_PAGE_SIZE - 1;

  const { data, count, error } = await queryBuilder.range(from, to);

  if (error) {
    return {
      products: [],
      categories,
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      error: "Unable to load products right now. Please refresh and try again.",
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PRODUCTS_PAGE_SIZE));

  const products: ProductListItem[] = (data ?? []).map((row) => {
    const categoryObj = Array.isArray(row.category)
      ? row.category[0]
      : row.category;

    return {
      id: row.id,
      name: row.name,
      sku: row.sku,
      price: Number(row.price),
      costPrice: row.cost_price !== null ? Number(row.cost_price) : null,
      imageUrl: row.image_url,
      isActive: row.is_active,
      categoryId: row.category_id,
      categoryName: categoryObj?.name ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  return {
    products,
    categories,
    totalCount,
    totalPages,
    currentPage: Math.min(filters.page, totalPages),
    error: null,
  };
}

export async function getProductById(
  businessId: string,
  productId: string
): Promise<ProductDetail | null> {
  if (!z.string().uuid().safeParse(productId).success) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      `
      id,
      name,
      sku,
      description,
      price,
      cost_price,
      stock_quantity,
      low_stock_threshold,
      image_url,
      is_active,
      category_id,
      created_at,
      updated_at,
      category:product_categories (
        id,
        name
      )
    `
    )
    .eq("id", productId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const categoryObj = Array.isArray(data.category)
    ? data.category[0]
    : data.category;

  return {
    id: data.id,
    name: data.name,
    sku: data.sku,
    description: data.description,
    price: Number(data.price),
    costPrice: data.cost_price !== null ? Number(data.cost_price) : null,
    stockQuantity: data.stock_quantity,
    lowStockThreshold: data.low_stock_threshold,
    imageUrl: data.image_url,
    isActive: data.is_active,
    categoryId: data.category_id,
    categoryName: categoryObj?.name ?? null,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function getCategoriesWithCounts(businessId: string): Promise<{
  categories: CategoryWithCount[];
  error: string | null;
}> {
  const supabase = await createClient();

  const [categoriesRes, productRefsRes] = await Promise.all([
    supabase
      .from("product_categories")
      .select("id, name, description, created_at, updated_at")
      .eq("business_id", businessId)
      .order("name", { ascending: true }),
    supabase
      .from("products")
      .select("category_id")
      .eq("business_id", businessId)
      .not("category_id", "is", null),
  ]);

  if (categoriesRes.error) {
    return {
      categories: [],
      error: "Unable to load categories right now. Please refresh and try again.",
    };
  }

  const counts = new Map<string, number>();
  for (const row of productRefsRes.data ?? []) {
    if (row.category_id) {
      counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
    }
  }

  const categories: CategoryWithCount[] = (categoriesRes.data ?? []).map(
    (cat) => ({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      productCount: counts.get(cat.id) ?? 0,
      createdAt: cat.created_at,
      updatedAt: cat.updated_at,
    })
  );

  return { categories, error: null };
}
