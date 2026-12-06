"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  BUSINESS_CURRENCIES,
  BUSINESS_TIMEZONES,
  BUSINESS_TYPES,
} from "@/features/businesses/schemas";

export interface BusinessFormValues {
  name: string;
  businessType: string;
  currency: string;
  timezone: string;
  email: string;
  phone: string;
  description: string;
}

interface BusinessFormFieldsProps {
  idPrefix: string;
  values: BusinessFormValues;
  onChange: <K extends keyof BusinessFormValues>(
    field: K,
    value: BusinessFormValues[K]
  ) => void;
  fieldErrors?: Record<string, string>;
  disabled?: boolean;
}

/**
 * Shared business profile, currency, and timezone fields for onboarding and settings forms.
 */
export function BusinessFormFields({
  idPrefix,
  values,
  onChange,
  fieldErrors,
  disabled = false,
}: BusinessFormFieldsProps) {
  const hasPresetCurrency = BUSINESS_CURRENCIES.some(
    (c) => c.code === values.currency
  );
  const hasPresetTimezone = BUSINESS_TIMEZONES.some(
    (tz) => tz.value === values.timezone
  );

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-name`}>
          Business name <span className="text-danger">*</span>
        </Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          type="text"
          value={values.name}
          onChange={(e) => onChange("name", e.target.value)}
          placeholder="e.g. Bloom Studio"
          required
          disabled={disabled}
          aria-invalid={Boolean(fieldErrors?.name)}
        />
        {fieldErrors?.name ? (
          <p className="text-xs text-danger">{fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-type`}>
          Business category <span className="text-danger">*</span>
        </Label>
        <Select
          id={`${idPrefix}-type`}
          name="businessType"
          value={values.businessType}
          onChange={(e) => onChange("businessType", e.target.value)}
          required
          disabled={disabled}
          aria-invalid={Boolean(fieldErrors?.businessType)}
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
        {fieldErrors?.businessType ? (
          <p className="text-xs text-danger">{fieldErrors.businessType}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-currency`}>
            Currency <span className="text-danger">*</span>
          </Label>
          <Select
            id={`${idPrefix}-currency`}
            name="currency"
            value={values.currency}
            onChange={(e) => onChange("currency", e.target.value)}
            required
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors?.currency)}
          >
            {!hasPresetCurrency && values.currency ? (
              <option value={values.currency}>{values.currency}</option>
            ) : null}
            {BUSINESS_CURRENCIES.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {currency.label}
              </option>
            ))}
          </Select>
          {fieldErrors?.currency ? (
            <p className="text-xs text-danger">{fieldErrors.currency}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-timezone`}>
            Timezone <span className="text-danger">*</span>
          </Label>
          <Select
            id={`${idPrefix}-timezone`}
            name="timezone"
            value={values.timezone}
            onChange={(e) => onChange("timezone", e.target.value)}
            required
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors?.timezone)}
          >
            {!hasPresetTimezone && values.timezone ? (
              <option value={values.timezone}>{values.timezone}</option>
            ) : null}
            {BUSINESS_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </Select>
          {fieldErrors?.timezone ? (
            <p className="text-xs text-danger">{fieldErrors.timezone}</p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-email`}>Business email</Label>
          <Input
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            value={values.email}
            onChange={(e) => onChange("email", e.target.value)}
            placeholder="orders@bloomstudio.com"
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors?.email)}
          />
          {fieldErrors?.email ? (
            <p className="text-xs text-danger">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-phone`}>Phone / WhatsApp</Label>
          <Input
            id={`${idPrefix}-phone`}
            name="phone"
            type="tel"
            value={values.phone}
            onChange={(e) => onChange("phone", e.target.value)}
            placeholder="+1 555 010 2030"
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors?.phone)}
          />
          {fieldErrors?.phone ? (
            <p className="text-xs text-danger">{fieldErrors.phone}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-description`}>Description</Label>
        <Textarea
          id={`${idPrefix}-description`}
          name="description"
          rows={3}
          value={values.description}
          onChange={(e) => onChange("description", e.target.value)}
          placeholder="Tell us what you sell (e.g. handmade candles via Instagram and WhatsApp)"
          disabled={disabled}
          aria-invalid={Boolean(fieldErrors?.description)}
        />
        {fieldErrors?.description ? (
          <p className="text-xs text-danger">{fieldErrors.description}</p>
        ) : null}
      </div>
    </>
  );
}
