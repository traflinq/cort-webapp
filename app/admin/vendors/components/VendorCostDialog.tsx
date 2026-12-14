"use client";

import * as React from "react";
import { toast } from "sonner";
import { Pencil } from "@/app/components/icons";
import { apiClient } from "../../../lib/services/api-client";
import { Button, Dialog, DialogContent, Field, InlineError, Input } from "../../ui";
import { formatCurrency } from "../../lib/format";
import type { VendorLogRow } from "./types";

/**
 * "Edit vendor cost" for shuttle-invoice rows, shared by the vendor trip logs page
 * and the vendor detail page. Returns the row action and the dialog to render once.
 */
export function useVendorCostEdit({ canEdit, onSaved }: { canEdit: boolean; onSaved: () => void }) {
  const [log, setLog] = React.useState<VendorLogRow | null>(null);
  const [open, setOpen] = React.useState(false);

  const rowAction = (row: VendorLogRow) => ({
    label: "Edit vendor cost",
    icon: <Pencil />,
    hidden: row.type !== "SHUTTLE" || !row.invoice_id || !row.vendor_id,
    disabled: !canEdit,
    onSelect: () => {
      setLog(row);
      setOpen(true);
    },
  });

  const dialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="sm" title="Edit vendor cost" description={log ? `Invoice #${log.invoice_id} · ${log.vendor_name || "—"}` : undefined}>
        {log && (
          <CostForm
            key={String(log.id)}
            log={log}
            onCancel={() => setOpen(false)}
            onSaved={() => {
              setOpen(false);
              onSaved();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );

  return { rowAction, dialog };
}

function CostForm({ log, onCancel, onSaved }: { log: VendorLogRow; onCancel: () => void; onSaved: () => void }) {
  const paid = Number(log.amount_paid || 0);
  const [amount, setAmount] = React.useState(log.cost != null ? String(Number(log.cost)) : "");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!log.invoice_id || !log.vendor_id) return;
    const value = parseFloat(amount);
    if (Number.isNaN(value) || value <= 0) {
      setError("Enter a vendor cost greater than zero.");
      return;
    }
    if (value < paid) {
      setError(`Vendor cost can't be less than the ${formatCurrency(paid)} already paid.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiClient.updateInvoiceVendorCost(log.invoice_id, log.vendor_id, value);
      toast.success("Vendor cost updated");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Vendor cost"
        hint={paid > 0 ? `Already paid ${formatCurrency(paid)}. Remaining and status update from the payments.` : "What Cort owes this vendor for this invoice."}
        required
      >
        <Input type="number" min={paid > 0 ? paid : 0.01} step="0.01" required mono value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
      </Field>
      {error && <InlineError>{error}</InlineError>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          Save vendor cost
        </Button>
      </div>
    </form>
  );
}
