"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  createBusinessAction,
  type BusinessActionState,
} from "@/features/businesses/actions";
import {
  BusinessFormFields,
  type BusinessFormValues,
} from "@/features/businesses/components/business-form-fields";
import { isValidTimeZone } from "@/features/businesses/schemas";

const initialState: BusinessActionState = { status: "idle" };
const emptySubscribe = () => () => {};

function getBrowserTimezone(): string {
  try {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return detected && isValidTimeZone(detected) ? detected : "UTC";
  } catch {
    return "UTC";
  }
}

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

  const detectedTimezone = useSyncExternalStore(
    emptySubscribe,
    getBrowserTimezone,
    () => "UTC"
  );

  const [values, setValues] = useState<
    Omit<BusinessFormValues, "timezone"> & { timezone: string | null }
  >({
    name: "",
    businessType: "",
    currency: "USD",
    timezone: null,
    email: "",
    phone: "",
    description: "",
  });

  function handleChange<K extends keyof BusinessFormValues>(
    field: K,
    value: BusinessFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <AuthAlert variant="error" message={state.message} />
      ) : null}

      <BusinessFormFields
        idPrefix="business"
        values={{
          ...values,
          timezone: values.timezone ?? detectedTimezone,
        }}
        onChange={handleChange}
        fieldErrors={state.fieldErrors}
      />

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
