'use client';

import { useCallback, useState } from 'react';
import { CalendarPlus, Lock, Pencil, Trash2 } from '@/app/components/icons';
import { toast } from 'sonner';
import { PermissionGate } from '@/app/admin/components/PermissionGate';
import { AdminCan } from '@/app/lib/abilities/AdminAbilityProvider';
import {
    Badge,
    Button,
    Card,
    CardContent,
    Checkbox,
    DataTable,
    Dialog,
    DialogContent,
    Field,
    FilterBar,
    FilterField,
    FormGrid,
    InlineError,
    Input,
    PageHeader,
    SearchInput,
    Select,
    StatusBadge,
    type DataTableColumn,
    type StatusEntry,
} from '@/app/admin/ui';
import { apiClient } from '@/app/lib/services/api-client';
import { useAuth } from '@/app/lib/contexts/auth-context';
import { useConfirm } from '@/app/lib/hooks/useConfirm';
import { useCompanyOptions } from '@/app/lib/store/useCompanyOptions';
import { companyLabel } from '@/app/admin/lib/format';
import { addDays, formatRangeLabel, parseYmd } from '@/app/admin/lib/dates';
import { businessTodayYmd, useLoader } from '../daily-overrides/plan-types';

type Holiday = {
    id: number;
    all_companies: boolean;
    companies: { id: number; name: string }[];
    start_date: string;
    end_date: string;
    reason: string;
    created_by_name: string | null;
    cancelled_trips: number;
    state: 'UPCOMING' | 'ONGOING' | 'PAST';
    can_delete: boolean;
};

type HolidayList = { data: Holiday[]; pagination: { page: number; pages: number; total: number } };
type SaveResult = { cancelledTrips: number; restoredTrips: number };
type Period = '' | 'current' | 'past';
type Form = { start: string; end: string; reason: string; allCompanies: boolean; companyIds: number[] };

const PAGE_SIZE = 50;

const STATE_BADGES: Record<string, StatusEntry> = {
    UPCOMING: { tone: 'info', label: 'Upcoming' },
    ONGOING: { tone: 'brand', label: 'Ongoing' },
    PAST: { tone: 'neutral', label: 'Past' },
};

function dayCount(start: string, end: string): number {
    const s = parseYmd(start);
    const e = parseYmd(end);
    return s && e ? Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1 : 0;
}

const trips = (n: number) => `${n} trip${n === 1 ? '' : 's'}`;

function resultNote(r: SaveResult): string | undefined {
    const parts = [
        r.cancelledTrips > 0 ? `${trips(r.cancelledTrips)} cancelled` : '',
        r.restoredTrips > 0 ? `${trips(r.restoredTrips)} restored` : '',
    ].filter(Boolean);
    return parts.length ? parts.join(', ') : undefined;
}

function CompanyNames({ holiday }: { holiday: Holiday }) {
    if (holiday.all_companies) return <>All companies</>;
    if (holiday.companies.length === 0) return <>—</>;
    return (
        <ul className="space-y-0.5">
            {holiday.companies.map((c) => (
                <li key={c.id}>{c.name}</li>
            ))}
        </ul>
    );
}

export default function HolidaysPage() {
    return (
        <PermissionGate permission="ops_shuttle">
            <AdminCan I="read" a="OpsShuttle">
                <HolidaysContent />
            </AdminCan>
        </PermissionGate>
    );
}

function HolidaysContent() {
    const { hasCrud } = useAuth();
    const canCreate = hasCrud('ops_shuttle', 'create');
    const canUpdate = hasCrud('ops_shuttle', 'update');
    const canDelete = hasCrud('ops_shuttle', 'delete');
    const confirm = useConfirm();
    const { companies } = useCompanyOptions();

    const [period, setPeriod] = useState<Period>('');
    const [companyId, setCompanyId] = useState('');
    const [page, setPage] = useState(1);
    const [list, setList] = useState<HolidayList | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    /** null = closed; holiday null = adding a new one. */
    const [dialog, setDialog] = useState<{ holiday: Holiday | null } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
            if (period) params.set('period', period);
            if (companyId) params.set('company_id', companyId);
            setList(await apiClient.request<HolidayList>(`/shuttle-holidays?${params.toString()}`));
        } catch (e) {
            setList(null);
            setError(e instanceof Error ? e.message : 'Failed to load holidays');
        } finally {
            setLoading(false);
        }
    }, [page, period, companyId]);
    useLoader(load);

    const handleDelete = async (h: Holiday) => {
        const ok = await confirm({
            title: 'Remove this holiday?',
            message: `Remove "${h.reason}" (${formatRangeLabel({ start: h.start_date, end: h.end_date })}).`,
            consequences: [
                'Trips can be scheduled on these days again',
                h.cancelled_trips > 0
                    ? `${trips(h.cancelled_trips)} cancelled by this holiday will be restored, unless another holiday covers them`
                    : 'No trips were cancelled by this holiday',
            ],
            destructive: true,
            confirmLabel: 'Remove holiday',
        });
        if (!ok) return;
        try {
            const result = await apiClient.request<SaveResult>(`/shuttle-holidays/${h.id}`, { method: 'DELETE' });
            toast.success('Holiday removed', { description: resultNote(result) });
            await load();
        } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Could not remove the holiday');
        }
    };

    const columns: DataTableColumn<Holiday>[] = [
        {
            key: 'dates',
            header: 'Dates',
            cell: (h) => {
                const days = dayCount(h.start_date, h.end_date);
                return (
                    <div className="whitespace-nowrap">
                        <span className="font-medium text-fg">{formatRangeLabel({ start: h.start_date, end: h.end_date })}</span>
                        <span className="ml-2 text-xs text-fg-muted">{days} day{days === 1 ? '' : 's'}</span>
                    </div>
                );
            },
        },
        { key: 'reason', header: 'Reason', cell: (h) => h.reason },
        { key: 'company', header: 'Applies to', cell: (h) => <CompanyNames holiday={h} /> },
        {
            key: 'state',
            header: 'Status',
            cell: (h) => (
                <span className="inline-flex items-center gap-1.5">
                    <StatusBadge status={h.state} overrides={STATE_BADGES} />
                    {h.state === 'PAST' && <Badge icon={<Lock />} variant="outline">Locked</Badge>}
                </span>
            ),
        },
        { key: 'trips', header: 'Trips cancelled', align: 'right', mono: true, hideBelow: 'md', cell: (h) => h.cancelled_trips },
        { key: 'by', header: 'Added by', hideBelow: 'lg', cell: (h) => h.created_by_name ?? '—' },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Holidays"
                description="No shuttle trips are scheduled on these days, so employees and drivers get no trip reminders. Chauffeur bookings are not affected."
                back={{ href: '/admin/routes', label: 'Back to routes' }}
                actions={
                    <Button onClick={() => setDialog({ holiday: null })} disabled={!canCreate} leftIcon={<CalendarPlus />}>
                        Add holiday
                    </Button>
                }
            />

            <Card>
                <CardContent className="border-b border-line py-3">
                    <FilterBar
                        activeCount={(period ? 1 : 0) + (companyId ? 1 : 0)}
                        onClear={() => {
                            setPeriod('');
                            setCompanyId('');
                            setPage(1);
                        }}
                    >
                        <FilterField label="Show">
                            <Select
                                width="auto"
                                className="h-8 text-xs"
                                value={period}
                                onChange={(e) => {
                                    setPeriod(e.target.value as Period);
                                    setPage(1);
                                }}
                            >
                                <option value="">All</option>
                                <option value="current">Ongoing and upcoming</option>
                                <option value="past">Past</option>
                            </Select>
                        </FilterField>
                        <FilterField label="Company">
                            <Select
                                width="auto"
                                className="h-8 text-xs"
                                value={companyId}
                                onChange={(e) => {
                                    setCompanyId(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Any company</option>
                                {companies.map((c) => (
                                    <option key={c.id} value={c.id}>{companyLabel(c)}</option>
                                ))}
                            </Select>
                        </FilterField>
                    </FilterBar>
                </CardContent>

                <DataTable<Holiday>
                    caption="Shuttle holidays"
                    columns={columns}
                    rows={list?.data ?? []}
                    rowKey={(h) => h.id}
                    loading={loading}
                    error={error}
                    onRetry={() => void load()}
                    empty={{ title: 'No holidays', description: 'Add a day or a range to stop shuttle trips from being scheduled.' }}
                    rowActions={(h) => [
                        { label: 'Edit', icon: <Pencil />, hidden: !canUpdate || h.state === 'PAST', onSelect: () => setDialog({ holiday: h }) },
                        { label: 'Remove', icon: <Trash2 />, destructive: true, hidden: !canDelete || !h.can_delete, onSelect: () => void handleDelete(h) },
                    ]}
                    pagination={
                        list
                            ? { page: list.pagination.page, totalPages: list.pagination.pages, total: list.pagination.total, pageSize: PAGE_SIZE, onPageChange: setPage }
                            : undefined
                    }
                />
            </Card>

            {dialog && (
                <HolidayDialog
                    holiday={dialog.holiday}
                    companies={companies}
                    onClose={() => setDialog(null)}
                    onSaved={() => {
                        setDialog(null);
                        void load();
                    }}
                />
            )}
        </div>
    );
}

function HolidayDialog({
    holiday,
    companies,
    onClose,
    onSaved,
}: {
    holiday: Holiday | null;
    companies: ReturnType<typeof useCompanyOptions>['companies'];
    onClose: () => void;
    onSaved: () => void;
}) {
    const today = businessTodayYmd();
    // Days that have passed are locked: only the end of an ongoing holiday can still move.
    const started = !!holiday && holiday.start_date < today;
    const [form, setForm] = useState<Form>({
        start: holiday?.start_date ?? today,
        end: holiday?.end_date ?? today,
        reason: holiday?.reason ?? '',
        allCompanies: holiday?.all_companies ?? false,
        companyIds: holiday?.companies.map((c) => c.id) ?? [],
    });
    const [companySearch, setCompanySearch] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const minEnd = started ? addDays(today, -1) : form.start || today;
    const validDates = !!form.start && !!form.end && (started || form.start >= today) && form.end >= minEnd;
    const days = validDates ? dayCount(form.start, form.end) : 0;

    const query = companySearch.trim().toLowerCase();
    const shownCompanies = companies.filter((c) => companyLabel(c).toLowerCase().includes(query));
    const toggleCompany = (id: number, checked: boolean) =>
        setForm((f) => ({ ...f, companyIds: checked ? [...f.companyIds, id] : f.companyIds.filter((x) => x !== id) }));

    const save = async () => {
        if (!validDates || !form.reason.trim()) {
            setError(!validDates ? 'Pick valid dates. Days that have passed are locked.' : 'Enter a reason.');
            return;
        }
        if (!form.allCompanies && form.companyIds.length === 0) {
            setError('Select at least one company, or all companies.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const result = await apiClient.request<SaveResult>(holiday ? `/shuttle-holidays/${holiday.id}` : '/shuttle-holidays', {
                method: holiday ? 'PATCH' : 'POST',
                body: JSON.stringify({
                    start_date: form.start,
                    end_date: form.end,
                    reason: form.reason.trim(),
                    all_companies: form.allCompanies,
                    company_ids: form.allCompanies ? [] : form.companyIds,
                }),
            });
            toast.success(holiday ? 'Holiday updated' : 'Holiday added', { description: resultNote(result) });
            onSaved();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not save the holiday');
            setSaving(false);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
            <DialogContent
                title={holiday ? 'Edit holiday' : 'Add holiday'}
                description="Trips already scheduled on these days are cancelled. Trips that have started are not touched."
                footer={
                    <>
                        <Button variant="outline" onClick={onClose} disabled={saving}>
                            Cancel
                        </Button>
                        <Button onClick={() => void save()} loading={saving}>
                            {holiday ? 'Save changes' : 'Add holiday'}
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <FormGrid cols={2}>
                        <Field label="From" required hint={started ? 'Locked: this holiday has started.' : undefined}>
                            <Input
                                type="date"
                                value={form.start}
                                min={started ? undefined : today}
                                disabled={started}
                                onChange={(e) => {
                                    const start = e.target.value;
                                    setForm((f) => ({ ...f, start, end: f.end < start ? start : f.end }));
                                }}
                            />
                        </Field>
                        <Field label="To" required hint={days > 0 ? `${days} day${days === 1 ? '' : 's'}, both dates included` : 'Same as From for a single day'}>
                            <Input type="date" value={form.end} min={minEnd} onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))} />
                        </Field>
                    </FormGrid>
                    <fieldset disabled={started} className="space-y-2">
                        <legend className="text-sm font-medium text-fg-secondary">
                            Applies to<span aria-hidden="true" className="ml-0.5 text-danger-ink">*</span>
                        </legend>
                        <Checkbox
                            label="All companies"
                            description="Includes companies added later"
                            checked={form.allCompanies}
                            disabled={started}
                            onCheckedChange={(v) => setForm((f) => ({ ...f, allCompanies: v === true }))}
                        />
                        {!form.allCompanies && (
                            <div className="rounded-lg border border-line">
                                <div className="border-b border-line p-2">
                                    <SearchInput value={companySearch} onChange={setCompanySearch} placeholder="Search companies…" />
                                </div>
                                <div className="max-h-48 space-y-2 overflow-y-auto p-3">
                                    {shownCompanies.map((c) => (
                                        <Checkbox
                                            key={c.id}
                                            label={companyLabel(c)}
                                            checked={form.companyIds.includes(c.id)}
                                            disabled={started}
                                            onCheckedChange={(v) => toggleCompany(c.id, v === true)}
                                        />
                                    ))}
                                    {shownCompanies.length === 0 && <p className="text-sm text-fg-muted">No companies found</p>}
                                </div>
                            </div>
                        )}
                        <p className="text-xs text-fg-muted" aria-live="polite">
                            {started
                                ? 'Locked: this holiday has started.'
                                : form.allCompanies
                                    ? 'Every company'
                                    : `${form.companyIds.length} selected`}
                        </p>
                    </fieldset>
                    <Field label="Reason" required>
                        <Input value={form.reason} maxLength={150} placeholder="Eid-ul-Fitr" onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
                    </Field>
                    {error && <InlineError>{error}</InlineError>}
                </div>
            </DialogContent>
        </Dialog>
    );
}
