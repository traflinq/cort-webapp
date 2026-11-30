"use client";

import { useEffect, useState, useCallback } from "react";
import { apiClient } from "../../lib/services/api-client";
import { BookingVendorRequest, VendorVehicle, VendorDriver } from "../../lib/services/types/multi-mode";
import { useVendorContext } from "../layout";
import { toast } from "sonner";

function cx(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(" ");
}

const STATUS_COLORS: Record<string, string> = {
    PENDING: "bg-warning-soft text-warning-ink",
    ACCEPTED: "bg-success-soft text-success-ink",
    REJECTED: "bg-danger-soft text-danger-ink",
    EXPIRED: "bg-subtle text-fg-muted",
};

export default function VendorRequestsPage() {
    const { selectedLink } = useVendorContext();
    const [requests, setRequests] = useState<BookingVendorRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<string>("PENDING");

    // Assign modal state
    const [assigningReq, setAssigningReq] = useState<BookingVendorRequest | null>(null);
    const [vehicles, setVehicles] = useState<VendorVehicle[]>([]);
    const [drivers, setDrivers] = useState<VendorDriver[]>([]);
    const [assignForm, setAssignForm] = useState({ vehicle_id: 0, driver_user_id: "" });
    const [assigning, setAssigning] = useState(false);

    const load = useCallback(async () => {
        if (!selectedLink) return;
        setLoading(true);
        try {
            const res = await apiClient.getVendorRequests({ link_id: selectedLink.id, status: statusFilter || undefined });
            setRequests(res.data.data ?? []);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to load requests");
        } finally {
            setLoading(false);
        }
    }, [selectedLink, statusFilter]);

    useEffect(() => { load(); }, [load]);

    // Poll every 30s when viewing PENDING
    useEffect(() => {
        if (statusFilter !== "PENDING") return;
        const timer = setInterval(load, 30_000);
        return () => clearInterval(timer);
    }, [statusFilter, load]);

    const openAssign = async (req: BookingVendorRequest) => {
        setAssigningReq(req);
        setAssignForm({ vehicle_id: 0, driver_user_id: "" });
        if (selectedLink) {
            try {
                const [vRes, dRes] = await Promise.all([
                    apiClient.getVendorVehicles(selectedLink.id),
                    apiClient.getVendorDrivers(selectedLink.id),
                ]);
                setVehicles(vRes?.data ?? []);
                setDrivers(dRes?.data ?? []);
            } catch (err) { toast.error(err instanceof Error ? err.message : "Failed to load fleet"); }
        }
    };

    const handleAssign = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!assigningReq || !assignForm.vehicle_id || !assignForm.driver_user_id) {
            toast.error("Please select both a vehicle and driver");
            return;
        }
        setAssigning(true);
        try {
            await apiClient.assignVendorRequest(assigningReq.id, {
                vehicle_id: assignForm.vehicle_id,
                driver_user_id: assignForm.driver_user_id,
            });
            toast.success("Booking request accepted");
            setAssigningReq(null);
            load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to assign");
        } finally {
            setAssigning(false);
        }
    };

    const handleReject = async (req: BookingVendorRequest) => {
        if (!confirm("Reject this booking request?")) return;
        try {
            await apiClient.rejectVendorRequest(req.id);
            toast.success("Request rejected");
            load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to reject request");
        }
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-fg">Booking Requests</h1>
                    <p className="text-sm text-fg-muted mt-1">
                        {selectedLink ? `For: ${selectedLink.companies?.name ?? `Link #${selectedLink.id}`}` : "Select a company from the sidebar"}
                    </p>
                </div>
                <div className="flex gap-2">
                    {["PENDING", "ACCEPTED", "REJECTED", "EXPIRED"].map((s) => (
                        <button
                            key={s}
                            onClick={() => setStatusFilter(s)}
                            className={cx(
                                "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                                statusFilter === s ? "bg-primary text-white" : "bg-subtle text-fg-secondary hover:bg-line"
                            )}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-card rounded-xl border border-line overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-subtle border-b border-line">
                        <tr>
                            {["Booking Date", "Pickup", "Package", "Passenger", "Status", "Actions"].map((h) => (
                                <th key={h} className="px-4 py-3 text-left text-xs font-medium text-fg-muted uppercase">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {loading ? (
                            <tr><td colSpan={6} className="px-4 py-8 text-center text-fg-muted">Loading…</td></tr>
                        ) : requests.length === 0 ? (
                            <tr><td colSpan={6} className="px-4 py-8 text-center text-fg-muted">No {statusFilter.toLowerCase()} requests</td></tr>
                        ) : requests.map((req) => {
                            const booking = req.chauffeur_bookings;
                            return (
                                <tr key={req.id} className="hover:bg-row-hover">
                                    <td className="px-4 py-3 text-fg-secondary whitespace-nowrap">
                                        {booking?.scheduled_for ? new Date(booking.scheduled_for).toLocaleDateString() : "—"}
                                    </td>
                                    <td className="px-4 py-3 text-fg-secondary max-w-[180px] truncate">
                                        {booking?.pickup_address ?? "—"}
                                    </td>
                                    <td className="px-4 py-3 text-fg-secondary">
                                        {booking?.package_selected ?? "—"}
                                    </td>
                                    <td className="px-4 py-3 text-fg-secondary">
                                        {booking?.users_chauffeur_bookings_passenger_idTousers?.full_name ?? "—"}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={cx("inline-flex px-2 py-0.5 rounded-full text-xs font-semibold", STATUS_COLORS[req.status] ?? "bg-subtle text-fg-muted")}>
                                            {req.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        {req.status === "PENDING" && (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => openAssign(req)}
                                                    className="text-xs bg-primary text-white px-3 py-1.5 rounded-lg font-medium hover:bg-primary-hover"
                                                >
                                                    Assign & Accept
                                                </button>
                                                <button
                                                    onClick={() => handleReject(req)}
                                                    className="text-xs border border-danger-line text-danger-ink px-3 py-1.5 rounded-lg font-medium hover:bg-danger-soft"
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Assign Modal */}
            {assigningReq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay">
                    <div className="bg-card rounded-xl shadow-xl w-full max-w-md p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-fg">Assign & Accept Request</h2>
                            <button onClick={() => setAssigningReq(null)} className="text-fg-muted hover:text-fg-secondary text-xl">×</button>
                        </div>
                        <p className="text-xs text-fg-muted mb-4">
                            Booking #{assigningReq.booking_id} · {assigningReq.chauffeur_bookings?.pickup_address ?? ""}
                        </p>
                        <form onSubmit={handleAssign} className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-fg-secondary mb-1">Select Vehicle *</label>
                                <select required value={assignForm.vehicle_id} onChange={(e) => setAssignForm((f) => ({ ...f, vehicle_id: Number(e.target.value) }))} className={inputCls}>
                                    <option value={0}>— Choose Vehicle —</option>
                                    {vehicles.map((v) => (
                                        <option key={v.id} value={v.id}>{v.plate_number} — {v.make} {v.model}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-fg-secondary mb-1">Select Driver *</label>
                                <select required value={assignForm.driver_user_id} onChange={(e) => setAssignForm((f) => ({ ...f, driver_user_id: e.target.value }))} className={inputCls}>
                                    <option value="">— Choose Driver —</option>
                                    {drivers.map((d) => (
                                        <option key={d.user_id} value={d.user_id}>{d.users.full_name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setAssigningReq(null)} className={cancelBtnCls}>Cancel</button>
                                <button type="submit" disabled={assigning} className={saveBtnCls}>{assigning ? "Assigning…" : "Confirm Assignment"}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

const inputCls = "w-full border border-line-strong rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
const saveBtnCls = "bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-hover disabled:opacity-50";
const cancelBtnCls = "border border-line-strong text-fg-secondary px-4 py-2 rounded-lg text-sm font-medium hover:bg-row-hover";
