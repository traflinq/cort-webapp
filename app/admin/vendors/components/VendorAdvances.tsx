"use client";

import * as React from "react";
import { Link2, Plus, Trash2 } from "@/app/components/icons";
import { toast } from "sonner";
import { apiClient, type ShuttleInvoiceLinkOption, type VendorPaymentTransaction } from "../../../lib/services/api-client";
import { useConfirm } from "../../../lib/hooks/useConfirm";
import { Badge, Button, Card, CardHeader, DataTable, Dialog, DialogContent, Field, IconButton, InlineError, Input, Select, Textarea, type DataTableColumn } from "../../ui";
import { formatCurrency, formatDateTime } from "../../lib/format";
import { costedShare, ShuttleInvoicePicker } from "./ShuttleInvoicePicker";

interface VendorAdvancesProps {
  vendorId: number;
  /** Bumped by the parent after invoices change so the list reloads. */
  refreshKey: number;
  canEdit: boolean;
  /** Called after an advance is recorded/linked/deleted so the page refreshes logs and stats. */
  onChanged: () => void;
}

/**
 * Advances paid to a shuttle vendor before the invoice exists.
 * Recorded against the vendor first, then linked to an invoice later.
 */
export function VendorAdvances({ vendorId, refreshKey, canEdit, onChanged }: VendorAdvancesProps) {
  const confirm = useConfirm();
  const [advances, setAdvances] = React.useState<VendorPaymentTransaction[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [recordOpen, setRecordOpen] = React.useState(false);
  const [linkTargets, setLinkTargets] = React.useState<VendorPaymentTransaction[]>([]);
  const [selected, setSelected] = React.useState<(string | number)[]>([]);

  const [retryTick, setRetryTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res: unknown = await apiClient.getVendorAdvances(vendorId);
        const rows = Array.isArray(res) ? res : ((res as { data?: unknown })?.data ?? []);
        if (!cancelled) {
          setAdvances(Array.isArray(rows) ? (rows as VendorPaymentTransaction[]) : []);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load advances");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vendorId, refreshKey, retryTick]);

  // onChanged refreshes the page, which bumps refreshKey and reloads this list.
  const changed = onChanged;

  const remove = async (a: VendorPaymentTransaction) => {
    const ok = await confirm({
      title: "Delete this advance?",
      message: `The ${formatCurrency(Number(a.amount))} advance will be removed.`,
      consequences: ["It no longer counts as paid to this vendor"],
      confirmLabel: "Delete advance",
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiClient.deleteVendorAdvance(a.id);
      toast.success("Advance deleted");
      changed();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete advance");
    }
  };

  const columns: DataTableColumn<VendorPaymentTransaction>[] = [
    { key: "date", header: "Paid on", cell: (a) => <span className="whitespace-nowrap text-fg-secondary">{formatDateTime(a.payment_date)}</span> },
    { key: "amount", header: "Amount", align: "right", mono: true, cell: (a) => <span className="font-medium text-fg">{formatCurrency(Number(a.amount))}</span> },
    { key: "method", header: "Method", hideBelow: "md", cell: (a) => <span className="text-fg-secondary">{a.payment_method || "—"}</span> },
    { key: "notes", header: "Notes", hideBelow: "md", cell: (a) => <span className="line-clamp-1 text-fg-secondary">{a.notes || "—"}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      width: "1%",
      cell: (a) => (
        <div className="flex items-center justify-end gap-1">
          <Button size="sm" variant="outline" leftIcon={<Link2 />} disabled={!canEdit} onClick={() => setLinkTargets([a])}>
            Link to invoice
          </Button>
          <IconButton label="Delete advance" variant="ghost" disabled={!canEdit} onClick={() => void remove(a)}>
            <Trash2 />
          </IconButton>
        </div>
      ),
    },
  ];

  const total = advances.reduce((sum, a) => sum + Number(a.amount || 0), 0);

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            Advances not yet linked to an invoice
            <Badge tone={advances.length ? "warning" : "neutral"} size="sm">
              {advances.length ? formatCurrency(total) : "None"}
            </Badge>
          </span>
        }
        description="Record what you pay a shuttle vendor upfront, then link it to any Cort shuttle invoice once it's generated."
        actions={
          <Button size="sm" leftIcon={<Plus />} disabled={!canEdit} onClick={() => setRecordOpen(true)}>
            Record advance
          </Button>
        }
      />
      <DataTable<VendorPaymentTransaction>
        caption="Unlinked vendor advances"
        rows={advances}
        rowKey={(a) => a.id}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={() => setRetryTick((t) => t + 1)}
        density="compact"
        empty={{ title: "No unlinked advances" }}
        selectable={canEdit}
        selectedKeys={selected}
        onSelectedKeysChange={setSelected}
        bulkActions={(keys) => (
          <Button
            size="sm"
            leftIcon={<Link2 />}
            onClick={() => setLinkTargets(advances.filter((a) => keys.includes(a.id)))}
          >
            Link {keys.length} selected to invoice
          </Button>
        )}
      />
      <RecordAdvanceDialog vendorId={vendorId} open={recordOpen} onOpenChange={setRecordOpen} onDone={changed} />
      <LinkAdvanceDialog vendorId={vendorId} advances={linkTargets} onOpenChange={(o) => !o && setLinkTargets([])} onDone={() => { setSelected([]); changed(); }} />
    </Card>
  );
}

function RecordAdvanceDialog({ vendorId, open, onOpenChange, onDone }: { vendorId: number; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title="Record advance" description="Paid to the vendor before an invoice exists.">
        {open && <RecordAdvanceForm vendorId={vendorId} onCancel={() => onOpenChange(false)} onDone={() => { onOpenChange(false); onDone(); }} />}
      </DialogContent>
    </Dialog>
  );
}

function RecordAdvanceForm({ vendorId, onCancel, onDone }: { vendorId: number; onCancel: () => void; onDone: () => void }) {
  const [amount, setAmount] = React.useState("");
  const [method, setMethod] = React.useState("CASH");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (Number.isNaN(value) || value <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.createVendorAdvance({ vendor_id: vendorId, amount: value, payment_method: method || undefined, notes: notes || undefined });
      toast.success("Advance recorded");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record advance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Amount (PKR)" required>
        <Input type="number" min={1} step="0.01" required mono value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
      </Field>
      <Field label="Payment method">
        <Select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="CASH">Cash</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
          <option value="CHEQUE">Cheque</option>
        </Select>
      </Field>
      <Field label="Notes" hint="Optional. Reference numbers, who received it, etc.">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </Field>
      {error && <InlineError>{error}</InlineError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          Record advance
        </Button>
      </div>
    </form>
  );
}

function LinkAdvanceDialog({ vendorId, advances, onOpenChange, onDone }: { vendorId: number; advances: VendorPaymentTransaction[]; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const total = advances.reduce((sum, a) => sum + Number(a.amount), 0);
  const many = advances.length > 1;
  return (
    <Dialog open={advances.length > 0} onOpenChange={onOpenChange}>
      <DialogContent
        size="sm"
        title="Link advance to invoice"
        description={advances.length ? (many ? `${advances.length} advances · ${formatCurrency(total)} in total` : `Advance of ${formatCurrency(total)}`) : undefined}
      >
        {advances.length > 0 && (
          <LinkAdvanceForm
            key={advances.map((a) => a.id).join("-")}
            vendorId={vendorId}
            advances={advances}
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

function LinkAdvanceForm({ vendorId, advances, onCancel, onDone }: { vendorId: number; advances: VendorPaymentTransaction[]; onCancel: () => void; onDone: () => void }) {
  const many = advances.length > 1;
  const advanceAmount = advances.reduce((sum, a) => sum + Number(a.amount), 0);
  const [selected, setSelected] = React.useState<ShuttleInvoiceLinkOption | null>(null);
  const [amount, setAmount] = React.useState(String(advanceAmount));
  const [vendorCost, setVendorCost] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const share = costedShare(selected ?? undefined, vendorId);
  const needsCost = !!selected && !share;
  const enteredCost = parseFloat(vendorCost);
  const room = share ? Number(share.vendor_amount_remaining || 0) : Number.isNaN(enteredCost) ? 0 : enteredCost;

  const onSelect = (inv: ShuttleInvoiceLinkOption | null) => {
    setSelected(inv);
    setError(null);
    const s = costedShare(inv ?? undefined, vendorId);
    if (inv && !s) setVendorCost(String(advanceAmount));
    if (inv && !many) setAmount(String(s ? Math.min(advanceAmount, Number(s.vendor_amount_remaining || 0)) : advanceAmount));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return setError("Choose an invoice.");
    if (needsCost && (Number.isNaN(enteredCost) || enteredCost <= 0)) return setError("Enter this vendor's cost on the invoice.");
    const cost = needsCost ? enteredCost : undefined;
    setSubmitting(true);
    setError(null);
    try {
      if (many) {
        if (advanceAmount > room) {
          setError(`The selected advances total ${formatCurrency(advanceAmount)}, more than the ${formatCurrency(room)} owed to this vendor on the invoice.`);
          return;
        }
        await apiClient.linkVendorAdvancesBulk({ advance_ids: advances.map((a) => a.id), invoice_id: selected.id, vendor_cost: cost });
        toast.success(`${advances.length} advances linked to invoice`);
      } else {
        const value = parseFloat(amount);
        if (Number.isNaN(value) || value <= 0) return setError("Enter a valid amount greater than zero.");
        if (value > advanceAmount) return setError(`Amount can't exceed the advance of ${formatCurrency(advanceAmount)}.`);
        if (value > room) return setError(`Amount can't exceed the ${formatCurrency(room)} owed to this vendor on the invoice.`);
        await apiClient.linkVendorAdvance(advances[0].id, { invoice_id: selected.id, amount: value, vendor_cost: cost });
        toast.success("Advance linked to invoice");
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to link advance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ShuttleInvoicePicker
        vendorId={vendorId}
        value={selected}
        onChange={onSelect}
        // Invoices where this vendor is already fully paid have nothing left to apply to.
        isAvailable={(i) => {
          const s = costedShare(i, vendorId);
          return !s || Number(s.vendor_amount_remaining || 0) > 0;
        }}
        hint="Any Cort shuttle invoice, with or without vendors on it."
      />
      {needsCost && (
        <Field label="This vendor's cost on the invoice (PKR)" required hint="This vendor isn't on the invoice yet. Linking adds it with this cost; the advance counts as paid against it.">
          <Input type="number" min={1} step="0.01" required mono value={vendorCost} onChange={(e) => setVendorCost(e.target.value)} />
        </Field>
      )}
      {many ? (
        <ul className="space-y-1 rounded-lg border border-line bg-subtle p-3 text-sm">
          {advances.map((a) => (
            <li key={a.id} className="flex justify-between gap-3">
              <span className="text-fg-secondary">{formatDateTime(a.payment_date)}</span>
              <span className="font-mono tabular-nums text-fg">{formatCurrency(Number(a.amount))}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 border-t border-line pt-1 font-medium">
            <span>Total applied</span>
            <span className="font-mono tabular-nums">{formatCurrency(advanceAmount)}</span>
          </li>
        </ul>
      ) : (
        <Field label="Amount to apply (PKR)" hint={amount && Number(amount) < advanceAmount ? `The remaining ${formatCurrency(advanceAmount - Number(amount))} stays as an advance.` : undefined}>
          <Input type="number" min={1} step="0.01" mono value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      )}
      {error && <InlineError>{error}</InlineError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting} disabled={!selected}>
          {many ? `Link ${advances.length} advances` : "Link advance"}
        </Button>
      </div>
    </form>
  );
}

