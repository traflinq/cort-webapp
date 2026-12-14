"use client";

import * as React from "react";
import { toast } from "sonner";
import { apiClient, type ShuttleInvoiceLinkOption } from "../../../lib/services/api-client";
import { Button, Dialog, DialogContent, Field, InlineError, Input } from "../../ui";
import { costedShare, ShuttleInvoicePicker } from "./ShuttleInvoicePicker";

/**
 * Add this vendor, with what Cort owes it, to a Cort shuttle invoice that was
 * generated without it. No payment needed; settle or link advances afterwards.
 */
export function AttachShuttleInvoiceDialog({ vendorId, open, onOpenChange, onDone }: { vendorId: number; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title="Attach shuttle invoice" description="Add this vendor to an invoice generated without it.">
        {open && (
          <AttachForm
            vendorId={vendorId}
            onCancel={() => onOpenChange(false)}
            onDone={() => {
              onOpenChange(false);
              onDone();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AttachForm({ vendorId, onCancel, onDone }: { vendorId: number; onCancel: () => void; onDone: () => void }) {
  const [selected, setSelected] = React.useState<ShuttleInvoiceLinkOption | null>(null);
  const [cost, setCost] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return setError("Choose an invoice.");
    const value = parseFloat(cost);
    if (Number.isNaN(value) || value <= 0) return setError("Enter this vendor's cost on the invoice.");
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.attachShuttleInvoice({ vendor_id: vendorId, invoice_id: selected.id, vendor_cost: value });
      toast.success(`Vendor added to ${selected.invoice_number}`);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to attach invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ShuttleInvoicePicker
        vendorId={vendorId}
        value={selected}
        onChange={(inv) => {
          setSelected(inv);
          setError(null);
        }}
        // Once the vendor is on an invoice with a cost, its row's "Edit vendor cost" changes it.
        isAvailable={(i) => !costedShare(i, vendorId)}
        hint="Invoices this vendor isn't on yet. Any Cort shuttle invoice, including ones with other vendors."
      />
      <Field label="This vendor's cost on the invoice (PKR)" required hint="What Cort owes this vendor for the invoice. It then shows in the logs below, ready to settle or link advances to.">
        <Input type="number" min={1} step="0.01" required mono value={cost} onChange={(e) => setCost(e.target.value)} />
      </Field>
      {error && <InlineError>{error}</InlineError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting} disabled={!selected}>
          Attach invoice
        </Button>
      </div>
    </form>
  );
}
