"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FolderTree, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
  type ProductActionState,
} from "@/features/products/actions";
import type { CategoryWithCount } from "@/features/products/queries";

const initialState: ProductActionState = { status: "idle" };

interface CategoryFormDialogProps {
  open: boolean;
  onClose: () => void;
  category?: CategoryWithCount | null;
}

function CategoryFormDialog({
  open,
  onClose,
  category,
}: CategoryFormDialogProps) {
  const router = useRouter();
  const isEdit = Boolean(category);
  const action =
    isEdit && category
      ? updateCategoryAction.bind(null, category.id)
      : createCategoryAction;

  const [state, formAction, isPending] = useActionState(action, initialState);
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    }
  }, [state.status, onClose, router]);

  return (
    <Dialog
      open={open}
      onClose={() => !isPending && onClose()}
      title={isEdit ? "Edit category" : "New category"}
      description="Organize your catalog for faster filtering and reporting."
    >
      <form action={formAction} className="space-y-4" noValidate>
        {state.status === "error" && state.message ? (
          <AuthAlert variant="error" message={state.message} />
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="category-name">
            Category name <span className="text-danger">*</span>
          </Label>
          <Input
            id="category-name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Candles & Home"
            required
            aria-invalid={Boolean(state.fieldErrors?.name)}
          />
          {state.fieldErrors?.name ? (
            <p className="text-xs text-danger">{state.fieldErrors.name}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="category-description">Description</Label>
          <Textarea
            id="category-description"
            name="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes for this category..."
            aria-invalid={Boolean(state.fieldErrors?.description)}
          />
          {state.fieldErrors?.description ? (
            <p className="text-xs text-danger">
              {state.fieldErrors.description}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : isEdit ? (
              "Save changes"
            ) : (
              "Create category"
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

interface CategoriesManagerProps {
  categories: CategoryWithCount[];
  canDelete: boolean;
}

export function CategoriesManager({
  categories,
  canDelete,
}: CategoriesManagerProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<CategoryWithCount | null>(null);
  const [deletingCategory, setDeletingCategory] =
    useState<CategoryWithCount | null>(null);

  const [reassignMode, setReassignMode] = useState<"move" | "uncategorized">(
    "uncategorized"
  );
  const [reassignTargetId, setReassignTargetId] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  function openDeleteDialog(category: CategoryWithCount) {
    setDeleteError(null);
    const otherCategories = categories.filter((c) => c.id !== category.id);
    if (category.productCount > 0 && otherCategories.length > 0) {
      setReassignMode("move");
      setReassignTargetId(otherCategories[0].id);
    } else {
      setReassignMode("uncategorized");
      setReassignTargetId("");
    }
    setDeletingCategory(category);
  }

  function handleConfirmDelete() {
    if (!deletingCategory) return;
    setDeleteError(null);

    startDeleteTransition(async () => {
      const result = await deleteCategoryAction({
        categoryId: deletingCategory.id,
        reassignMode:
          deletingCategory.productCount > 0 ? reassignMode : undefined,
        reassignToCategoryId:
          deletingCategory.productCount > 0 && reassignMode === "move"
            ? reassignTargetId
            : undefined,
      });

      if (!result.ok) {
        setDeleteError(result.error ?? "Unable to delete category.");
        return;
      }

      setDeletingCategory(null);
      router.refresh();
    });
  }

  const alternativeCategories = deletingCategory
    ? categories.filter((c) => c.id !== deletingCategory.id)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {categories.length}{" "}
          {categories.length === 1 ? "category" : "categories"} in your active
          business
        </p>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New category
        </Button>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-5 w-5" aria-hidden="true" />}
          title="No categories created yet"
          description="Create product categories to organize your catalog and filter inventory cleanly."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create first category
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Category</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Description
                  </TableHead>
                  <TableHead className="text-right">Products</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {cat.description ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Badge variant="neutral">{cat.productCount}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${cat.name}`}
                          onClick={() => setEditingCategory(cat)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        {canDelete ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${cat.name}`}
                            onClick={() => openDeleteDialog(cat)}
                            className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {createOpen ? (
        <CategoryFormDialog
          key="create-category"
          open={createOpen}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}

      {editingCategory ? (
        <CategoryFormDialog
          key={editingCategory.id}
          open={Boolean(editingCategory)}
          category={editingCategory}
          onClose={() => setEditingCategory(null)}
        />
      ) : null}

      <Dialog
        open={Boolean(deletingCategory)}
        onClose={() => !isDeleting && setDeletingCategory(null)}
        title="Delete category"
        description={
          deletingCategory?.productCount
            ? `${deletingCategory.productCount} product(s) are currently assigned to this category.`
            : "This action permanently removes the category."
        }
      >
        {deletingCategory ? (
          <div className="space-y-4">
            {deleteError ? (
              <AuthAlert variant="error" message={deleteError} />
            ) : null}

            {deletingCategory.productCount > 0 ? (
              <div className="space-y-3 rounded-md border border-warning/40 bg-warning-soft p-3 text-sm">
                <p className="font-medium text-foreground">
                  Choose how to handle {deletingCategory.productCount} assigned{" "}
                  {deletingCategory.productCount === 1 ? "product" : "products"}{" "}
                  before deleting{" "}
                  <span className="font-semibold">{deletingCategory.name}</span>:
                </p>

                <div className="space-y-2">
                  {alternativeCategories.length > 0 ? (
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="reassignMode"
                        checked={reassignMode === "move"}
                        onChange={() => setReassignMode("move")}
                        className="mt-1"
                      />
                      <div className="flex-1 space-y-1.5">
                        <span className="font-medium text-foreground">
                          Move products to another category
                        </span>
                        {reassignMode === "move" ? (
                          <Select
                            value={reassignTargetId}
                            onChange={(e) => setReassignTargetId(e.target.value)}
                            aria-label="Destination category"
                          >
                            {alternativeCategories.map((alt) => (
                              <option key={alt.id} value={alt.id}>
                                {alt.name}
                              </option>
                            ))}
                          </Select>
                        ) : null}
                      </div>
                    </label>
                  ) : null}

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="reassignMode"
                      checked={reassignMode === "uncategorized"}
                      onChange={() => setReassignMode("uncategorized")}
                    />
                    <span className="font-medium text-foreground">
                      Move products to Uncategorized
                    </span>
                  </label>
                </div>
              </div>
            ) : (
              <p className="text-sm text-foreground">
                Are you sure you want to delete{" "}
                <span className="font-semibold">{deletingCategory.name}</span>?
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setDeletingCategory(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
              >
                {isDeleting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Deleting...
                  </>
                ) : deletingCategory.productCount > 0 ? (
                  "Reassign & delete"
                ) : (
                  "Delete category"
                )}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
