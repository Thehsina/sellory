import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, Pencil, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteCustomerDialog } from "@/features/customers/components/delete-customer-dialog";
import type {
  CustomerListFilters,
  CustomerListItem,
} from "@/features/customers/queries";
import { CUSTOMERS_PAGE_SIZE } from "@/features/customers/schemas";
import { formatDate } from "@/lib/utils/format";

interface CustomersTableProps {
  customers: CustomerListItem[];
  canDelete: boolean;
  filters: CustomerListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
}

function buildPageHref(filters: CustomerListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/customers?${qs}` : "/customers";
}

export function CustomersTable({
  customers,
  canDelete,
  filters,
  totalCount,
  currentPage,
  totalPages,
}: CustomersTableProps) {
  const hasFilter = Boolean(filters.query);

  if (customers.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" aria-hidden="true" />}
        title={hasFilter ? "No matching customers" : "No customers added yet"}
        description={
          hasFilter
            ? "Try searching with a different name, phone number, email, or handle."
            : "Add your first customer to keep contact details, social handles, and order history organized."
        }
        action={
          hasFilter ? (
            <Link
              href="/customers"
              className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Reset search
            </Link>
          ) : (
            <Link
              href="/customers/new"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Add customer
            </Link>
          )
        }
      />
    );
  }

  const startItem = (currentPage - 1) * CUSTOMERS_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * CUSTOMERS_PAGE_SIZE, totalCount);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Customer</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead className="hidden lg:table-cell">Location</TableHead>
              <TableHead className="hidden sm:table-cell">Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((customer) => (
              <TableRow key={customer.id}>
                <TableCell>
                  <Link
                    href={`/customers/${customer.id}`}
                    className="block font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {customer.name}
                  </Link>
                  {customer.instagramHandle ? (
                    <span className="text-xs text-muted-foreground">
                      @{customer.instagramHandle}
                    </span>
                  ) : null}
                </TableCell>

                <TableCell className="tabular-nums text-foreground">
                  {customer.phone ?? customer.whatsappNumber ?? "—"}
                </TableCell>

                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {customer.email ?? "—"}
                </TableCell>

                <TableCell className="hidden max-w-xs truncate text-muted-foreground lg:table-cell">
                  {customer.address ?? "—"}
                </TableCell>

                <TableCell className="hidden whitespace-nowrap tabular-nums text-xs text-muted-foreground sm:table-cell">
                  {formatDate(customer.createdAt)}
                </TableCell>

                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/customers/${customer.id}`}
                      aria-label={`View ${customer.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/customers/${customer.id}/edit`}
                      aria-label={`Edit ${customer.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    {canDelete ? (
                      <DeleteCustomerDialog
                        customerId={customer.id}
                        customerName={customer.name}
                      />
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 text-xs text-muted-foreground sm:flex-row">
          <p className="tabular-nums">
            Showing{" "}
            <span className="font-medium text-foreground">{startItem}</span>–
            <span className="font-medium text-foreground">{endItem}</span> of{" "}
            <span className="font-medium text-foreground">{totalCount}</span>{" "}
            customers
          </p>

          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildPageHref(filters, currentPage - 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 font-medium text-foreground hover:bg-surface-muted"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 opacity-50">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </span>
            )}

            <span className="px-1 tabular-nums">
              Page {currentPage} of {totalPages}
            </span>

            {currentPage < totalPages ? (
              <Link
                href={buildPageHref(filters, currentPage + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 font-medium text-foreground hover:bg-surface-muted"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 opacity-50">
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
