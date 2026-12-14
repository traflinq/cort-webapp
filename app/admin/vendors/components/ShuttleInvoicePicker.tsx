"use client";

import * as React from "react";
import { apiClient, type ShuttleInvoiceLinkOption, type ShuttleInvoiceVendorShare } from "../../../lib/services/api-client";
import { Field, InlineError, SearchInput, Select } from "../../ui";
import { formatCurrency, formatDate } from "../../lib/format";

/** The vendor's share of an invoice, only when its cost is set (without one nothing is owed yet). */
export function costedShare(inv: ShuttleInvoiceLinkOption | undefined, vendorId: number): ShuttleInvoiceVendorShare | undefined {
  const share = inv?.vendors.find((v) => v.vendor_id === vendorId);
  return share && Number(share.vendor_cost || 0) > 0 ? share : undefined;
}

function invoicePeriod(i: ShuttleInvoiceLinkOption): string | null {
  if (i.billing_period === "WEEKLY" && i.period_start && i.period_end) return `${formatDate(i.period_start)} – ${formatDate(i.period_end)}`;
  return i.billing_month;
}

interface ShuttleInvoicePickerProps {
  vendorId: number;
  value: ShuttleInvoiceLinkOption | null;
  onChange: (invoice: ShuttleInvoiceLinkOption | null) => void;
  /** Which invoices can be picked for this action. */
  isAvailable: (invoice: ShuttleInvoiceLinkOption) => boolean;
  hint: string;
}

/**
 * Searchable picker over every non-cancelled Cort shuttle invoice, whichever vendors
 * (if any) are already on it. Shows what this vendor is owed, or who else is on it.
 */
export function ShuttleInvoicePicker({ vendorId, value, onChange, isAvailable, hint }: ShuttleInvoicePickerProps) {
  const [invoices, setInvoices] = React.useState<ShuttleInvoiceLinkOption[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res: unknown = await apiClient.getShuttleInvoiceLinkOptions();
        const rows = Array.isArray(res) ? res : ((res as { data?: unknown })?.data ?? []);
        if (!cancelled) setInvoices(Array.isArray(rows) ? (rows as ShuttleInvoiceLinkOption[]) : []);
      } catch (e) {
        if (!cancelled) {
          setInvoices([]);
          setError(e instanceof Error ? e.message : "Failed to load invoices");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const q = search.trim().toLowerCase();
  const visible = (invoices ?? []).filter(
    (i) =>
      i.id === value?.id ||
      (isAvailable(i) && (!q || [i.invoice_number, i.company, invoicePeriod(i), ...i.vendors.map((v) => v.vendor_name)].some((t) => t?.toLowerCase().includes(q)))),
  );
  const others = value?.vendors.filter((v) => v.vendor_id !== vendorId) ?? [];

  return (
    <div className="space-y-2">
      <Field label="Invoice" required hint={invoices && invoices.length === 0 ? "No Cort shuttle invoices yet." : hint}>
        <div className="space-y-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by number, company, month or vendor…" disabled={!invoices} />
          <Select
            value={value ? String(value.id) : ""}
            onChange={(e) => onChange(invoices?.find((i) => String(i.id) === e.target.value) ?? null)}
            placeholder={invoices ? `Select an invoice (${visible.length})` : "Loading…"}
            disabled={!invoices}
          >
            {visible.map((i) => {
              const share = costedShare(i, vendorId);
              const vendorsLabel = i.vendors.length ? `vendors: ${i.vendors.map((v) => v.vendor_name).join(", ")}` : "no vendor yet";
              return (
                <option key={i.id} value={i.id}>
                  {[i.invoice_number, i.company, invoicePeriod(i), share ? `owed ${formatCurrency(Number(share.vendor_amount_remaining || 0))}` : vendorsLabel].filter(Boolean).join(" · ")}
                </option>
              );
            })}
          </Select>
        </div>
      </Field>
      {others.length > 0 && (
        <p className="text-sm text-fg-secondary">
          Also on this invoice: {others.map((v) => `${v.vendor_name} (${v.vendor_cost != null ? formatCurrency(Number(v.vendor_cost)) : "cost not set"})`).join(", ")}
        </p>
      )}
      {error && <InlineError>{error}</InlineError>}
    </div>
  );
}
