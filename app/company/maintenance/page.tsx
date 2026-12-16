"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, CalendarClock, Car, CheckCircle2, Clock, Motorbike, Wrench } from "@/app/components/icons";
import { Badge, Button, KpiCard, KpiGrid, SearchInput, Select, Tabs, TabsList, TabsTrigger, type BadgeTone } from "@/app/admin/ui";
import { cn } from "@/lib/utils";
import { Card, SectionTitle } from "../components/Card";
import { PageHeader, TableEmptyState, TABLE_CARD_CLASS, TABLE_CELL_CLASS, TABLE_HEADER_CELL_CLASS, TABLE_TOP_BAR_CLASS } from "../components/PageLayout";
import {
  ageAlerts,
  DEMO_FLEET,
  REPLACEMENT_AGE_YEARS,
  fleetServiceStates,
  maintenanceAlerts,
  SERVICE_INTERVALS_KM,
  SERVICE_KEYS,
  serviceLabelKey,
  type AgeState,
  type DemoVehicle,
  type ServiceKey,
  type ServiceState,
  type ServiceStatus,
  type VehicleKind,
} from "./demoMaintenance";

type KindFilter = "all" | VehicleKind;

const STATUS_TONE: Record<ServiceStatus, BadgeTone> = { overdue: "danger", dueSoon: "warning", ok: "success" };
const STATUS_TEXT: Record<ServiceStatus, string> = { overdue: "text-danger-ink", dueSoon: "text-warning-ink", ok: "text-fg" };
const STATUS_BAR: Record<ServiceStatus, string> = { overdue: "bg-danger", dueSoon: "bg-warning", ok: "bg-success" };

const doneKey = (vehicleId: string, service: ServiceKey) => `${vehicleId}:${service}`;

function KindIcon({ kind, className }: { kind: VehicleKind; className?: string }) {
  const Icon = kind === "car" ? Car : Motorbike;
  return (
    <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-subtle text-fg-muted [&_svg]:size-4", className)}>
      <Icon />
    </span>
  );
}

export default function CompanyMaintenancePage() {
  const t = useTranslations("company.maintenance");
  const locale = useLocale();
  const km = (n: number) => t("km", { value: Math.abs(n).toLocaleString(locale) });

  /** Services marked done in this session: their km-since resets to zero. */
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [alertKind, setAlertKind] = useState<KindFilter>("all");
  const [fleetKind, setFleetKind] = useState<VehicleKind>("car");
  const [statusFilter, setStatusFilter] = useState<"all" | ServiceStatus>("all");
  const [search, setSearch] = useState("");

  const serviceLabel = (kind: VehicleKind, service: ServiceKey) => t(serviceLabelKey(kind, service));

  const fleet = useMemo(() => fleetServiceStates((vehicleId, s) => done.has(doneKey(vehicleId, s))), [done]);
  const allServices = useMemo(() => fleet.flatMap((v) => v.services), [fleet]);
  const { overdue, dueSoon } = useMemo(() => maintenanceAlerts(fleet), [fleet]);
  const { replaceNow, replaceNextYear } = useMemo(() => ageAlerts(fleet), [fleet]);
  const ageList = [...replaceNow, ...replaceNextYear];
  const onSchedulePct = Math.round(((allServices.length - overdue.length) / allServices.length) * 100);
  const carCount = DEMO_FLEET.filter((v) => v.kind === "car").length;
  const bikeCount = DEMO_FLEET.length - carCount;

  const alerts = [...overdue, ...dueSoon].filter((s) => alertKind === "all" || s.vehicle.kind === alertKind);

  const recentlyServiced = [...allServices].sort((a, b) => a.sinceKm / a.vehicle.avgDailyKm - b.sinceKm / b.vehicle.avgDailyKm).slice(0, 6);

  const query = search.trim().toLowerCase();
  const fleetRows = fleet.filter(
    (v) =>
      v.vehicle.kind === fleetKind &&
      (statusFilter === "all" || v.status === statusFilter) &&
      (!query || [v.vehicle.plate, v.vehicle.model, v.vehicle.assignee, v.vehicle.city].some((f) => f.toLowerCase().includes(query))),
  );

  const markDone = (state: ServiceState) => {
    setDone((prev) => new Set(prev).add(doneKey(state.vehicle.id, state.service)));
    toast.success(t("markedDone", { service: serviceLabel(state.vehicle.kind, state.service), plate: state.vehicle.plate }));
  };

  const dueText = (s: ServiceState) =>
    s.status === "overdue" ? t("overdueBy", { km: km(s.remainingKm) }) : t("dueIn", { km: km(s.remainingKm) });
  const ageAction = (a: AgeState) =>
    a.ageYears > a.limitYears
      ? t("age.pastLimit", { years: a.ageYears - a.limitYears })
      : a.status === "overdue"
        ? t("age.replaceThisYear")
        : t("age.replaceIn", { year: a.replaceYear });
  const daysText = (s: ServiceState) =>
    s.days < 0 ? t("daysLate", { count: Math.abs(s.days) }) : s.days === 0 ? t("dueToday") : t("daysLeft", { count: s.days });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <KpiGrid cols={5}>
        <KpiCard label={t("kpi.overdue")} value={overdue.length} icon={<AlertTriangle />} tone="danger" emphasis={overdue.length ? "danger" : "none"} hint={t("kpi.overdueHint")} />
        <KpiCard label={t("kpi.dueSoon")} value={dueSoon.length} icon={<Clock />} tone="warning" hint={t("kpi.dueSoonHint")} />
        <KpiCard
          label={t("kpi.replacement")}
          value={replaceNow.length}
          icon={<CalendarClock />}
          tone="danger"
          hint={t("kpi.replacementHint", { count: replaceNextYear.length })}
        />
        <KpiCard label={t("kpi.vehicles")} value={DEMO_FLEET.length} icon={<Wrench />} tone="brand" hint={t("kpi.vehiclesHint", { cars: carCount, bikes: bikeCount })} />
        <KpiCard label={t("kpi.onSchedule")} value={`${onSchedulePct}%`} icon={<CheckCircle2 />} tone="success" hint={t("kpi.onScheduleHint")} />
      </KpiGrid>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="flex flex-col xl:col-span-2 !p-0">
          <div className={cn(TABLE_TOP_BAR_CLASS, "flex flex-wrap items-center justify-between gap-3")}>
            <div>
              <h2 className="text-sm font-semibold text-fg">{t("alerts.title")}</h2>
              <p className="text-xs text-fg-muted">{t("alerts.subtitle", { count: alerts.length })}</p>
            </div>
            <Tabs value={alertKind} onValueChange={(v) => setAlertKind(v as KindFilter)}>
              <TabsList>
                <TabsTrigger value="all">{t("filters.all")}</TabsTrigger>
                <TabsTrigger value="car">{t("filters.cars")}</TabsTrigger>
                <TabsTrigger value="bike">{t("filters.bikes")}</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-12 text-sm text-fg-muted">
              <CheckCircle2 className="size-6 text-success" aria-hidden="true" />
              {t("alerts.empty")}
            </div>
          ) : (
            // The list scrolls inside the card, so the card takes the height of the column beside it.
            <div className="relative min-h-[420px] flex-1">
            <ul className="absolute inset-0 divide-y divide-line overflow-y-auto">
              {alerts.map((s) => (
                <li key={doneKey(s.vehicle.id, s.service)} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
                  <KindIcon kind={s.vehicle.kind} className={s.status === "overdue" ? "bg-danger-soft text-danger-ink" : "bg-warning-soft text-warning-ink"} />
                  <div className="min-w-[12rem] flex-1">
                    <p className="truncate text-sm font-medium text-fg">
                      {serviceLabel(s.vehicle.kind, s.service)}
                      <span className="font-normal text-fg-muted"> · {s.vehicle.plate}</span>
                    </p>
                    <p className="truncate text-xs text-fg-muted">
                      {s.vehicle.model} · {s.vehicle.assignee} · {s.vehicle.city}
                    </p>
                  </div>
                  <div className="flex w-full items-center justify-between gap-3 ps-12 sm:w-auto sm:ps-0">
                    <div className="flex flex-col items-start gap-1 sm:items-end sm:text-end">
                      <Badge tone={STATUS_TONE[s.status]} size="sm" dot>
                        {dueText(s)}
                      </Badge>
                      <span className="text-xs text-fg-muted tabular-nums">
                        {t("odometer", { km: km(s.vehicle.odometerKm) })} · {daysText(s)}
                      </span>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => markDone(s)}>
                      {t("markDone")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="h-auto">
            <SectionTitle icon={<Wrench />}>{t("schedule.title")}</SectionTitle>
            <p className="-mt-1 mb-2 text-xs text-fg-muted">{t("schedule.subtitle")}</p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-fg-muted">
                  <th className="py-2 text-start font-medium">{t("schedule.service")}</th>
                  <th className="py-2 ps-3 text-end font-medium">{t("filters.cars")}</th>
                  <th className="py-2 ps-3 text-end font-medium">{t("filters.bikes")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {SERVICE_KEYS.map((s) => (
                  <tr key={s}>
                    <td className="py-2 text-fg">{s === "tyres" ? t("services.tyres") : t(`services.${s}`)}</td>
                    <td className="whitespace-nowrap py-2 ps-3 text-end tabular-nums text-fg-secondary">{km(SERVICE_INTERVALS_KM.car[s])}</td>
                    <td className="whitespace-nowrap py-2 ps-3 text-end tabular-nums text-fg-secondary">{km(SERVICE_INTERVALS_KM.bike[s])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-fg-muted">{t("schedule.note")}</p>
          </Card>

          <Card className="h-auto">
            <SectionTitle icon={<CheckCircle2 />}>{t("recent.title")}</SectionTitle>
            <ul className="space-y-3">
              {recentlyServiced.map((s) => (
                <li key={doneKey(s.vehicle.id, s.service)} className="flex items-center gap-3">
                  <KindIcon kind={s.vehicle.kind} className="size-8" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-fg">{serviceLabel(s.vehicle.kind, s.service)}</p>
                    <p className="truncate text-xs text-fg-muted">
                      {s.vehicle.plate} · {s.vehicle.model}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-fg-muted">
                    {s.daysSinceDone === 0 ? t("recent.today") : t("recent.daysAgo", { count: s.daysSinceDone })}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card className={TABLE_CARD_CLASS}>
        <div className={TABLE_TOP_BAR_CLASS}>
          <h2 className="text-sm font-semibold text-fg">{t("age.title")}</h2>
          <p className="text-xs text-fg-muted">
            {t("age.subtitle", { car: REPLACEMENT_AGE_YEARS.car, bike: REPLACEMENT_AGE_YEARS.bike })}
          </p>
        </div>
        {ageList.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-fg-muted sm:px-5">{t("age.empty")}</p>
        ) : (
          <ul className="grid grid-cols-1 divide-y divide-line lg:grid-cols-2 lg:divide-y-0">
            {ageList.map((a) => (
              <li key={a.vehicle.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-line px-4 py-3 sm:px-5 lg:border-b lg:odd:border-e">
                <KindIcon kind={a.vehicle.kind} className={a.status === "overdue" ? "bg-danger-soft text-danger-ink" : "bg-warning-soft text-warning-ink"} />
                <div className="min-w-[12rem] flex-1">
                  <p className="truncate text-sm font-medium text-fg">
                    {a.vehicle.model} {a.vehicle.year}
                    <span className="font-normal text-fg-muted"> · {a.vehicle.plate}</span>
                  </p>
                  <p className="truncate text-xs text-fg-muted">
                    {a.vehicle.assignee} · {a.vehicle.city} · {t("odometer", { km: km(a.vehicle.odometerKm) })}
                  </p>
                </div>
                <div className="flex w-full items-center justify-between gap-2 ps-12 sm:w-auto sm:flex-col sm:items-end sm:gap-1 sm:ps-0 sm:text-end">
                  <Badge tone={STATUS_TONE[a.status]} size="sm" dot>
                    {t("age.years", { count: a.ageYears })}
                  </Badge>
                  <span className="text-xs text-fg-muted">{ageAction(a)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className={TABLE_CARD_CLASS}>
        <div className={cn(TABLE_TOP_BAR_CLASS, "flex flex-wrap items-center gap-3")}>
          <Tabs value={fleetKind} onValueChange={(v) => setFleetKind(v as VehicleKind)}>
            <TabsList>
              <TabsTrigger value="car">{t("fleet.cars", { count: carCount })}</TabsTrigger>
              <TabsTrigger value="bike">{t("fleet.bikes", { count: bikeCount })}</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <Select
              aria-label={t("fleet.statusFilter")}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | ServiceStatus)}
              width="auto"
            >
              <option value="all">{t("fleet.allStatuses")}</option>
              <option value="overdue">{t("status.overdue")}</option>
              <option value="dueSoon">{t("status.dueSoon")}</option>
              <option value="ok">{t("status.ok")}</option>
            </Select>
            <div className="w-full sm:w-60">
              <SearchInput value={search} onChange={setSearch} placeholder={t("fleet.search")} />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className={cn(TABLE_HEADER_CELL_CLASS, "text-start")}>{t("fleet.vehicle")}</th>
                <th className={cn(TABLE_HEADER_CELL_CLASS, "px-3 text-end")}>{t("fleet.odometer")}</th>
                <th className={cn(TABLE_HEADER_CELL_CLASS, "px-3 text-start")}>
                  {t("fleet.age")}
                  <span className="block font-normal">{t("fleet.ageLimit", { count: REPLACEMENT_AGE_YEARS[fleetKind] })}</span>
                </th>
                {SERVICE_KEYS.map((s) => (
                  <th key={s} className={cn(TABLE_HEADER_CELL_CLASS, "px-3 text-start")}>
                    {serviceLabel(fleetKind, s)}
                    <span className="block font-normal">{t("every", { km: km(SERVICE_INTERVALS_KM[fleetKind][s]) })}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {fleetRows.length === 0 ? (
                <TableEmptyState message={t("fleet.empty")} />
              ) : (
                fleetRows.map(({ vehicle, services, status, age }) => (
                  <tr key={vehicle.id} className="hover:bg-subtle/60">
                    <td className={TABLE_CELL_CLASS}>
                      <VehicleCell vehicle={vehicle} badge={<Badge tone={STATUS_TONE[status]} size="sm" dot>{t(`status.${status}`)}</Badge>} />
                    </td>
                    <td className={cn(TABLE_CELL_CLASS, "whitespace-nowrap px-3 text-end text-fg-secondary")}>{km(vehicle.odometerKm)}</td>
                    <td className={cn(TABLE_CELL_CLASS, "whitespace-nowrap px-3")} title={t("fleet.replaceYear", { year: age.replaceYear })}>
                      <span className={cn("text-xs font-medium", STATUS_TEXT[age.status])}>{t("fleet.ageShort", { count: age.ageYears })}</span>
                    </td>
                    {services.map((s) => (
                      <td key={s.service} className={cn(TABLE_CELL_CLASS, "px-3")}>
                        <div className="min-w-[6rem]">
                          <p className={cn("text-xs font-medium", STATUS_TEXT[s.status])}>
                            {s.status === "overdue" ? t("over", { km: km(s.remainingKm) }) : t("left", { km: km(s.remainingKm) })}
                          </p>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle">
                            <div className={cn("h-full rounded-full", STATUS_BAR[s.status])} style={{ width: `${Math.min(100, (s.sinceKm / s.intervalKm) * 100)}%` }} />
                          </div>
                        </div>
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function VehicleCell({ vehicle, badge }: { vehicle: DemoVehicle; badge: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <KindIcon kind={vehicle.kind} className="size-8" />
      <div className="min-w-0">
        <p className="flex items-center gap-2 whitespace-nowrap font-medium text-fg">
          {vehicle.plate}
          {badge}
        </p>
        <p className="whitespace-nowrap text-xs text-fg-muted">
          {vehicle.model} {vehicle.year} · {vehicle.assignee}
        </p>
      </div>
    </div>
  );
}
