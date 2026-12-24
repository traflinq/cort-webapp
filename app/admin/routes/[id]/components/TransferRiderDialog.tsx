'use client';

import { Fragment, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge, Button, Dialog, DialogContent, Field, FormGrid, InlineError, Input, Select, focusRing } from '@/app/admin/ui';
import { apiClient } from '@/app/lib/services/api-client';
import type { EmployeeAssignment, Route, RouteStop } from '@/app/lib/store/slices/adminRoutesSlice';
import { getOfficeStops, getPickupStops } from '@/app/lib/utils/routeStops';
import { cn } from '@/lib/utils';
import { format12h, toClockHHmm } from '../../RouteCommandBar';

type Mode = 'existing' | 'with-stop';
type SequenceKey = 'morning_sequence' | 'evening_sequence';

interface TransferRiderDialogProps {
    route: Route;
    rider: EmployeeAssignment;
    /** How many other people board at this rider's pickup. */
    othersAtStop: number;
    onClose: () => void;
    onTransferred: () => void;
}

interface Slot {
    /** Sequence the moved stop takes; stops from here on shift down. */
    value: number;
    before: RouteStop | null;
    after: RouteStop | null;
}

const inOrder = (stops: RouteStop[], key: SequenceKey) =>
    stops.filter((s) => s[key] != null).sort((a, b) => a[key]! - b[key]!);

/** Gaps the stop may go in: pickups before the office in the morning, drop-offs after it in the evening. */
function openSlots(stops: RouteStop[], key: SequenceKey, officeId: number | null): Slot[] {
    const ordered = inOrder(stops, key);
    const officeSeq = ordered.find((s) => s.id === officeId)?.[key] ?? null;
    const last = ordered[ordered.length - 1] ?? null;
    const slots: Slot[] = ordered.map((s, i) => ({ value: s[key]!, after: ordered[i - 1] ?? null, before: s }));
    slots.push({ value: (last?.[key] ?? 0) + 1, after: last, before: null });
    if (officeSeq == null) return slots;
    return slots.filter((slot) => (key === 'morning_sequence' ? slot.value <= officeSeq : slot.value > officeSeq));
}

/** The evening run is the morning in reverse, so sit just before the stop that comes before us in the morning. */
function mirroredEveningSlot(stops: RouteStop[], morning: Slot, officeId: number | null): number | null {
    const slots = openSlots(stops, 'evening_sequence', officeId);
    const match = morning.after
        ? slots.find((slot) => slot.before?.id === morning.after!.id)
        : slots[slots.length - 1];
    return match?.value ?? null;
}

function slotLabel({ after, before }: Slot): string {
    if (after && before) return `Place between ${after.name} and ${before.name}`;
    if (before) return `Place first, before ${before.name}`;
    return after ? `Place last, after ${after.name}` : 'Place as the first stop';
}

/** The route's stops in travel order. Click a gap and the moved stop appears there. */
function StopOrderPicker({ title, hint, stops, sequenceKey, officeId, stopName, value, disabled, onChange }: {
    title: string;
    hint: string;
    stops: RouteStop[];
    sequenceKey: SequenceKey;
    officeId: number | null;
    stopName: string;
    value: number | null;
    disabled: boolean;
    onChange: (slot: Slot) => void;
}) {
    const slots = openSlots(stops, sequenceKey, officeId);

    const renderSlot = (slot: Slot | undefined) => {
        if (!slot) return null;
        if (slot.value === value) {
            return (
                <li aria-current="true" className="my-1 rounded-lg border border-brand bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-ink">
                    {stopName} <span className="text-xs font-normal">(moving here)</span>
                </li>
            );
        }
        return (
            <li>
                <button
                    type="button"
                    aria-label={slotLabel(slot)}
                    disabled={disabled}
                    onClick={() => onChange(slot)}
                    className={cn(
                        'my-0.5 w-full cursor-pointer rounded-md border border-dashed border-line py-0.5 text-xs text-fg-muted hover:border-brand hover:bg-brand-soft hover:text-brand-ink disabled:cursor-not-allowed disabled:opacity-60',
                        focusRing,
                    )}
                >
                    + Place here
                </button>
            </li>
        );
    };

    return (
        <div role="group" aria-label={title} className="min-w-0">
            <h3 className="text-sm font-medium text-fg">{title}</h3>
            <p className="mb-2 text-xs text-fg-muted">{hint}</p>
            <ol className="max-h-72 overflow-y-auto rounded-lg border border-line p-2">
                {inOrder(stops, sequenceKey).map((s) => {
                    const time = format12h(sequenceKey === 'morning_sequence' ? s.morning_eta : s.evening_eta);
                    return (
                        <Fragment key={s.id}>
                            {renderSlot(slots.find((slot) => slot.before?.id === s.id))}
                            <li className="flex items-center gap-2 px-3 py-1.5 text-sm text-fg">
                                <span className="min-w-0 flex-1 truncate" title={s.name}>{s.name}</span>
                                {s.stop_type === 'OFFICE' && <Badge tone="neutral" size="sm">Office</Badge>}
                                {time && <span className="shrink-0 text-xs tabular-nums text-fg-muted">{time}</span>}
                            </li>
                        </Fragment>
                    );
                })}
                {renderSlot(slots.find((slot) => slot.before == null))}
            </ol>
        </div>
    );
}

/** Moves a rider to another stop or route, optionally taking their pickup stop along. Mount per rider. */
export default function TransferRiderDialog({ route, rider, othersAtStop, onClose, onTransferred }: TransferRiderDialogProps) {
    const name = rider.users?.full_name ?? 'Employee';
    const sourceStop = (route.route_stops ?? []).find((s) => s.id === rider.pickup_stop_id);

    const [mode, setMode] = useState<Mode>('existing');
    const [routes, setRoutes] = useState<Route[] | null>(null);
    const [targetId, setTargetId] = useState('');
    const [target, setTarget] = useState<Route | null>(null);
    const [stopId, setStopId] = useState('');
    const [officeId, setOfficeId] = useState('');
    const [morningPosition, setMorningPosition] = useState<number | null>(null);
    const [eveningPosition, setEveningPosition] = useState<number | null>(null);
    // Until ops picks an evening spot themselves, it follows the morning one.
    const [eveningPicked, setEveningPicked] = useState(false);
    const [morningEta, setMorningEta] = useState(toClockHHmm(sourceStop?.morning_eta));
    const [eveningEta, setEveningEta] = useState(toClockHHmm(sourceStop?.evening_eta));
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fetched here, not through the slice: a company-filtered list there would be
    // cached and shown as the full list on the routes page.
    useEffect(() => {
        let cancelled = false;
        apiClient
            .request<Route[]>(`/routes?company_id=${route.company_id}`)
            .then((list) => { if (!cancelled) setRoutes(list); })
            .catch(() => { if (!cancelled) setError('Could not load routes. Close this and try again.'); });
        return () => { cancelled = true; };
    }, [route.company_id]);

    useEffect(() => {
        if (!targetId) return;
        let cancelled = false;
        apiClient
            .request<Route>(`/routes/${targetId}`)
            .then((r) => { if (!cancelled) setTarget(r); })
            .catch(() => { if (!cancelled) setError('Could not load the stops of that route. Pick it again.'); });
        return () => { cancelled = true; };
    }, [targetId]);

    const resetPositions = () => {
        setMorningPosition(null);
        setEveningPosition(null);
        setEveningPicked(false);
    };

    const resetPlacement = () => {
        setStopId('');
        resetPositions();
        setError(null);
    };

    const chooseRoute = (id: string) => {
        setTargetId(id);
        setTarget(null);
        setOfficeId('');
        resetPlacement();
    };

    const chooseMode = (next: Mode) => {
        setMode(next);
        resetPlacement();
        // A stop can only travel to a different route.
        if (next === 'with-stop' && targetId === String(route.id)) chooseRoute('');
    };

    const targetStops = target?.route_stops ?? [];
    const officeStops = getOfficeStops(targetStops);
    const needsOffice = officeStops.length > 1;
    const resolvedOfficeId = needsOffice ? (officeId ? Number(officeId) : null) : officeStops[0]?.id ?? null;
    const officeReady = !needsOffice || resolvedOfficeId != null;

    const noDirection = sourceStop?.morning_sequence == null && sourceStop?.evening_sequence == null;
    const runsMorning = noDirection || sourceStop?.morning_sequence != null;
    const runsEvening = noDirection || sourceStop?.evening_sequence != null;

    const pickupOptions = getPickupStops(targetStops)
        .filter((s) => s.id !== rider.pickup_stop_id)
        .sort((a, b) => (a.morning_sequence ?? a.sequence_order) - (b.morning_sequence ?? b.sequence_order));

    const canSubmit =
        !!target && officeReady && !submitting &&
        (mode === 'existing' ? !!stopId : (!runsMorning || morningPosition != null) && (!runsEvening || eveningPosition != null));

    const pickMorning = (slot: Slot) => {
        setMorningPosition(slot.value);
        if (runsEvening && !eveningPicked) setEveningPosition(mirroredEveningSlot(targetStops, slot, resolvedOfficeId));
    };

    const submit = async () => {
        if (!target || !canSubmit) return;
        setSubmitting(true);
        setError(null);
        const base = {
            user_id: rider.user_id,
            route_id: target.id,
            ...(needsOffice ? { office_stop_id: resolvedOfficeId } : {}),
        };
        try {
            if (mode === 'existing') {
                await apiClient.request('/employee-route-assignments/assign', {
                    method: 'POST',
                    body: JSON.stringify({ ...base, pickup_stop_id: Number(stopId) }),
                });
            } else {
                await apiClient.request('/employee-route-assignments/transfer-with-stop', {
                    method: 'POST',
                    body: JSON.stringify({
                        ...base,
                        ...(runsMorning ? { morning_position: morningPosition, ...(morningEta ? { morning_eta: morningEta } : {}) } : {}),
                        ...(runsEvening ? { evening_position: eveningPosition, ...(eveningEta ? { evening_eta: eveningEta } : {}) } : {}),
                    }),
                });
            }
            toast.success(target.id === route.id ? `${name} moved to a new pickup` : `${name} transferred to ${target.name}`);
            onTransferred();
            onClose();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not transfer this person');
        } finally {
            setSubmitting(false);
        }
    };

    const modes: { value: Mode; title: string; description: string; disabled?: boolean }[] = [
        { value: 'existing', title: 'To an existing stop', description: 'Board at a stop already on the route.' },
        {
            value: 'with-stop',
            title: 'With their stop',
            description: sourceStop ? 'Add their current stop to the other route.' : 'They have no pickup stop to move.',
            disabled: !sourceStop,
        },
    ];

    return (
        <Dialog open onOpenChange={(open) => !open && !submitting && onClose()}>
            <DialogContent
                size="lg"
                title={`Transfer ${name}`}
                description={`Now on ${route.name}${sourceStop ? `, boarding at ${sourceStop.name}` : ''}.`}
                footer={
                    <>
                        <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
                        <Button onClick={() => void submit()} loading={submitting} disabled={!canSubmit}>Transfer</Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <legend className="sr-only">How to transfer</legend>
                        {modes.map((m) => (
                            <label
                                key={m.value}
                                className={cn(
                                    'flex items-start gap-3 rounded-lg border p-3',
                                    mode === m.value ? 'border-brand bg-brand-soft' : 'border-line',
                                    m.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                                )}
                            >
                                <input
                                    type="radio"
                                    name="transfer-mode"
                                    className="mt-0.5 accent-[var(--cort-orange)]"
                                    checked={mode === m.value}
                                    disabled={m.disabled || submitting}
                                    onChange={() => chooseMode(m.value)}
                                />
                                <span>
                                    <span className="block text-sm font-medium text-fg">{m.title}</span>
                                    <span className="block text-xs text-fg-muted">{m.description}</span>
                                </span>
                            </label>
                        ))}
                    </fieldset>

                    <Field label="Route" required>
                        <Select
                            placeholder={routes ? 'Select route' : 'Loading routes…'}
                            value={targetId}
                            disabled={!routes || submitting}
                            onChange={(e) => chooseRoute(e.target.value)}
                        >
                            {(routes ?? [])
                                .filter((r) => mode === 'existing' || r.id !== route.id)
                                .map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.name}{r.id === route.id ? ' (current route)' : ''}{r.is_active === false ? ' (inactive)' : ''}
                                    </option>
                                ))}
                        </Select>
                    </Field>

                    {needsOffice && (
                        <Field label="Office" required hint="This route serves more than one office.">
                            <Select
                                placeholder="Select office"
                                value={officeId}
                                disabled={submitting}
                                onChange={(e) => {
                                    setOfficeId(e.target.value);
                                    // Allowed positions depend on the office.
                                    resetPositions();
                                }}
                            >
                                {officeStops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </Select>
                        </Field>
                    )}

                    {mode === 'existing' ? (
                        <Field
                            label="Pickup"
                            required
                            hint={target && pickupOptions.length === 0 ? 'This route has no other pickup stops.' : undefined}
                        >
                            <Select
                                placeholder={targetId && !target ? 'Loading stops…' : 'Select pickup'}
                                value={stopId}
                                disabled={!target || submitting}
                                onChange={(e) => setStopId(e.target.value)}
                            >
                                {pickupOptions.map((s) => {
                                    const time = format12h(s.morning_eta);
                                    return <option key={s.id} value={s.id}>{s.name}{time ? ` · ${time}` : ''}</option>;
                                })}
                            </Select>
                        </Field>
                    ) : (
                        <>
                            {targetId && !target && !error && <p className="text-sm text-fg-muted">Loading stops…</p>}
                            {target && officeReady && (
                                <FormGrid cols={runsMorning && runsEvening ? 2 : 1}>
                                    {runsMorning && (
                                        <div className="min-w-0 space-y-3">
                                            <StopOrderPicker
                                                title="Morning order"
                                                hint={`Click where ${sourceStop?.name} should go.`}
                                                stops={targetStops}
                                                sequenceKey="morning_sequence"
                                                officeId={resolvedOfficeId}
                                                stopName={sourceStop?.name ?? ''}
                                                value={morningPosition}
                                                disabled={submitting}
                                                onChange={pickMorning}
                                            />
                                            <Field label="Pickup time">
                                                <Input type="time" value={morningEta} disabled={submitting} onChange={(e) => setMorningEta(e.target.value)} />
                                            </Field>
                                        </div>
                                    )}
                                    {runsEvening && (
                                        <div className="min-w-0 space-y-3">
                                            <StopOrderPicker
                                                title="Evening order"
                                                hint={runsMorning ? 'Filled in from the morning. Click to change.' : `Click where ${sourceStop?.name} should go.`}
                                                stops={targetStops}
                                                sequenceKey="evening_sequence"
                                                officeId={resolvedOfficeId}
                                                stopName={sourceStop?.name ?? ''}
                                                value={eveningPosition}
                                                disabled={submitting}
                                                onChange={(slot) => {
                                                    setEveningPosition(slot.value);
                                                    setEveningPicked(true);
                                                }}
                                            />
                                            <Field label="Drop-off time">
                                                <Input type="time" value={eveningEta} disabled={submitting} onChange={(e) => setEveningEta(e.target.value)} />
                                            </Field>
                                        </div>
                                    )}
                                </FormGrid>
                            )}
                            <p className="text-xs text-fg-muted">
                                {othersAtStop > 0
                                    ? `${othersAtStop} other ${othersAtStop === 1 ? 'person boards' : 'people board'} at ${sourceStop?.name}, so it also stays on ${route.name}.`
                                    : `No one else boards at ${sourceStop?.name}, so it will be removed from ${route.name}.`}
                            </p>
                        </>
                    )}

                    {error && <InlineError>{error}</InlineError>}
                </div>
            </DialogContent>
        </Dialog>
    );
}
