"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  createBusinessAction,
  type BusinessActionState,
} from "@/features/businesses/actions";
import { BUSINESS_TYPES } from "@/features/businesses/schemas";

const initialState: BusinessActionState = { status: "idle" };

interface BusinessOnboardingFormProps {
  submitLabel?: string;
}

export function BusinessOnboardingForm({
  submitLabel = "Create business",
}: BusinessOnboardingFormProps) {
  const [state, formAction, isPending] = useActionState(
    createBusinessAction,
    initialState
  );

  const [name, setName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <AuthAlert variant="error" message={state.message} />
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="business-name">
          Business name <span className="text-danger">*</span>
        </Label>
        <Input
          id="business-name"
          name="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Bloom Studio"
          required
          aria-invalid={Boolean(state.fieldErrors?.name)}
        />
        {state.fieldErrors?.name ? (
          <p className="text-xs text-danger">{state.fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="business-type">
          Business category <span className="text-danger">*</span>
        </Label>
        <Select
          id="business-type"
          name="businessType"
          value={businessType}
          onChange={(e) => setBusinessType(e.target.value)}
          required
          aria-invalid={Boolean(state.fieldErrors?.businessType)}
        >
          <option value="" disabled>
            Select a category
          </option>
          {BUSINESS_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </Select>
        {state.fieldErrors?.businessType ? (
          <p className="text-xs text-danger">
            {state.fieldErrors.businessType}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="business-email">Business email</Label>
          <Input
            id="business-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="orders@bloomstudio.com"
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
          {state.fieldErrors?.email ? (
            <p className="text-xs text-danger">{state.fieldErrors.email}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="business-phone">Phone / WhatsApp</Label>
          <Input
            id="business-phone"
            name="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 010 2030"
            aria-invalid={Boolean(state.fieldErrors?.phone)}
          />
          {state.fieldErrors?.phone ? (
            <p className="text-xs text-danger">{state.fieldErrors.phone}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="business-description">Description</Label>
        <Textarea
          id="business-description"
          name="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tell us what you sell (e.g. handmade candles via Instagram and WhatsApp)"
          aria-invalid={Boolean(state.fieldErrors?.description)}
        />
        {state.fieldErrors?.description ? (
          <p className="text-xs text-danger">{state.fieldErrors.description}</p>
        ) : null}
      </div>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Creating workspace...
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
