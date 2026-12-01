"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  createProductAction,
  updateProductAction,
  type ProductActionState,
} from "@/features/products/actions";
import type {
  CategoryOption,
  ProductDetail,
} from "@/features/products/queries";
import {
  ALLOWED_PRODUCT_IMAGE_TYPES,
  MAX_PRODUCT_IMAGE_BYTES,
} from "@/features/products/schemas";

const initialState: ProductActionState = { status: "idle" };

interface ProductFormProps {
  mode: "create" | "edit";
  categories: CategoryOption[];
  currency: string;
  product?: ProductDetail;
}

export function ProductForm({
  mode,
  categories,
  currency,
  product,
}: ProductFormProps) {
  const action =
    mode === "edit" && product
      ? updateProductAction.bind(null, product.id)
      : createProductAction;

  const [state, formAction, isPending] = useActionState(action, initialState);

  const [name, setName] = useState(product?.name ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [price, setPrice] = useState(
    product ? String(product.price) : ""
  );
  const [costPrice, setCostPrice] = useState(
    product?.costPrice !== null && product?.costPrice !== undefined
      ? String(product.costPrice)
      : ""
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [isActive, setIsActive] = useState(product?.isActive ?? true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [clientImageError, setClientImageError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setClientImageError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_PRODUCT_IMAGE_TYPES.includes(
        file.type as (typeof ALLOWED_PRODUCT_IMAGE_TYPES)[number]
      )
    ) {
      setClientImageError("Image must be a JPEG, PNG, WebP, or GIF file.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      setClientImageError("Image file size must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    setLocalPreviewUrl(URL.createObjectURL(file));
    setRemoveImage(false);
  }

  function handleRemoveImage() {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setClientImageError(null);
    setRemoveImage(true);
  }

  const displayedRemoteUrl =
    !localPreviewUrl && !removeImage ? product?.imageUrl ?? null : null;
  const imageError = clientImageError ?? state.fieldErrors?.image;
  const cancelHref =
    mode === "edit" && product ? `/products/${product.id}` : "/products";

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input
        type="hidden"
        name="removeImage"
        value={removeImage ? "true" : "false"}
      />
      <input
        type="hidden"
        name="isActive"
        value={isActive ? "true" : "false"}
      />

      {state.status === "error" && state.message ? (
        <AuthAlert variant="error" message={state.message} />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Product Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="product-name">
                Product name <span className="text-danger">*</span>
              </Label>
              <Input
                id="product-name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Linen Tote Bag"
                required
                aria-invalid={Boolean(state.fieldErrors?.name)}
              />
              {state.fieldErrors?.name ? (
                <p className="text-xs text-danger">{state.fieldErrors.name}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-sku">SKU</Label>
                <Input
                  id="product-sku"
                  name="sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="e.g. TOTE-LIN-01"
                  aria-invalid={Boolean(state.fieldErrors?.sku)}
                />
                {state.fieldErrors?.sku ? (
                  <p className="text-xs text-danger">{state.fieldErrors.sku}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="product-category">Category</Label>
                  <Link
                    href="/products/categories"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Manage categories
                  </Link>
                </div>
                <Select
                  id="product-category"
                  name="categoryId"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  aria-invalid={Boolean(state.fieldErrors?.categoryId)}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
                {state.fieldErrors?.categoryId ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.categoryId}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-price">
                  Selling price ({currency}) <span className="text-danger">*</span>
                </Label>
                <Input
                  id="product-price"
                  name="price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  required
                  className="tabular-nums"
                  aria-invalid={Boolean(state.fieldErrors?.price)}
                />
                {state.fieldErrors?.price ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.price}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-cost-price">
                  Cost price ({currency})
                </Label>
                <Input
                  id="product-cost-price"
                  name="costPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="Optional"
                  className="tabular-nums"
                  aria-invalid={Boolean(state.fieldErrors?.costPrice)}
                />
                {state.fieldErrors?.costPrice ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.costPrice}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-description">Description</Label>
              <Textarea
                id="product-description"
                name="description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Material, dimensions, care notes, or variations..."
                aria-invalid={Boolean(state.fieldErrors?.description)}
              />
              {state.fieldErrors?.description ? (
                <p className="text-xs text-danger">
                  {state.fieldErrors.description}
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Product Image</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-border-strong bg-surface-muted">
                {localPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={localPreviewUrl}
                    alt="Selected product preview"
                    className="h-full w-full object-cover"
                  />
                ) : displayedRemoteUrl ? (
                  <Image
                    src={displayedRemoteUrl}
                    alt={product?.name ?? "Product image"}
                    fill
                    sizes="(max-width: 1024px) 100vw, 320px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 px-4 text-center text-muted-foreground">
                    <ImagePlus className="h-7 w-7" aria-hidden="true" />
                    <span className="text-xs">
                      JPEG, PNG, WebP or GIF up to 5 MB
                    </span>
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="product-image"
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="sr-only"
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {localPreviewUrl || displayedRemoteUrl
                    ? "Replace image"
                    : "Upload image"}
                </Button>

                {localPreviewUrl || displayedRemoteUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveImage}
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>

              {imageError ? (
                <p className="text-xs text-danger">{imageError}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Visibility & Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="product-status">Catalog status</Label>
                <Select
                  id="product-status"
                  value={isActive ? "active" : "inactive"}
                  onChange={(e) => setIsActive(e.target.value === "active")}
                >
                  <option value="active">Active (available to sell)</option>
                  <option value="inactive">Inactive (archived)</option>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                Inactive products stay preserved for historical orders and
                invoices.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <Link
          href={cancelHref}
          className="inline-flex h-9 items-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
        >
          Cancel
        </Link>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {mode === "edit" ? "Saving changes..." : "Creating product..."}
            </>
          ) : mode === "edit" ? (
            "Save changes"
          ) : (
            "Create product"
          )}
        </Button>
      </div>
    </form>
  );
}
