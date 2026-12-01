"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  createCustomerAction,
  updateCustomerAction,
  type CustomerActionState,
} from "@/features/customers/actions";
import type { CustomerDetail } from "@/features/customers/queries";

const initialState: CustomerActionState = { status: "idle" };

interface CustomerFormProps {
  mode: "create" | "edit";
  customer?: CustomerDetail;
}

export function CustomerForm({ mode, customer }: CustomerFormProps) {
  const action =
    mode === "edit" && customer
      ? updateCustomerAction.bind(null, customer.id)
      : createCustomerAction;

  const [state, formAction, isPending] = useActionState(action, initialState);

  const [name, setName] = useState(customer?.name ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(
    customer?.whatsappNumber ?? ""
  );
  const [instagramHandle, setInstagramHandle] = useState(
    customer?.instagramHandle ?? ""
  );
  const [address, setAddress] = useState(customer?.address ?? "");
  const [notes, setNotes] = useState(customer?.notes ?? "");

  const cancelHref =
    mode === "edit" && customer ? `/customers/${customer.id}` : "/customers";

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.status === "error" && state.message ? (
        <AuthAlert variant="error" message={state.message} />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contact Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="customer-name">
                Customer name <span className="text-danger">*</span>
              </Label>
              <Input
                id="customer-name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nadia Hassan"
                required
                aria-invalid={Boolean(state.fieldErrors?.name)}
              />
              {state.fieldErrors?.name ? (
                <p className="text-xs text-danger">{state.fieldErrors.name}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="customer-phone">Phone number</Label>
                <Input
                  id="customer-phone"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+971 50 123 4567"
                  aria-invalid={Boolean(state.fieldErrors?.phone)}
                />
                {state.fieldErrors?.phone ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.phone}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="customer-whatsapp">WhatsApp number</Label>
                <Input
                  id="customer-whatsapp"
                  name="whatsappNumber"
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="Optional if different"
                  aria-invalid={Boolean(state.fieldErrors?.whatsappNumber)}
                />
                {state.fieldErrors?.whatsappNumber ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.whatsappNumber}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="customer-email">Email</Label>
                <Input
                  id="customer-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nadia@example.com"
                  aria-invalid={Boolean(state.fieldErrors?.email)}
                />
                {state.fieldErrors?.email ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.email}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="customer-instagram">Instagram handle</Label>
                <Input
                  id="customer-instagram"
                  name="instagramHandle"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="@nadia.shop"
                  aria-invalid={Boolean(state.fieldErrors?.instagramHandle)}
                />
                {state.fieldErrors?.instagramHandle ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.instagramHandle}
                  </p>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delivery & Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="customer-address">Address / Location</Label>
              <Textarea
                id="customer-address"
                name="address"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, apartment, city, delivery landmarks..."
                aria-invalid={Boolean(state.fieldErrors?.address)}
              />
              {state.fieldErrors?.address ? (
                <p className="text-xs text-danger">
                  {state.fieldErrors.address}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customer-notes">Internal notes</Label>
              <Textarea
                id="customer-notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred delivery window, sizing preferences..."
                aria-invalid={Boolean(state.fieldErrors?.notes)}
              />
              {state.fieldErrors?.notes ? (
                <p className="text-xs text-danger">{state.fieldErrors.notes}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>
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
              {mode === "edit" ? "Saving changes..." : "Creating customer..."}
            </>
          ) : mode === "edit" ? (
            "Save changes"
          ) : (
            "Create customer"
          )}
        </Button>
      </div>
    </form>
  );
}
