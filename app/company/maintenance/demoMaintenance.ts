/**
 * Sample fleet for the Vehicle maintenance page. There is no odometer or service feed yet,
 * so the page runs on this data; when one exists, replace `DEMO_FLEET` with the API response
 * and keep the schedule maths below.
 *
 * Each vehicle lists the km driven since each service was last done. Days are estimated from the
 * vehicle's average daily km, so nothing here depends on today's date.
 */

export type VehicleKind = "car" | "bike";
export type ServiceKey = "periodic" | "tyres" | "brakeOil" | "gearOil" | "tuning";

export const SERVICE_KEYS: readonly ServiceKey[] = ["periodic", "tyres", "brakeOil", "gearOil", "tuning"];

/** Service intervals in km, per vehicle kind. */
export const SERVICE_INTERVALS_KM: Record<VehicleKind, Record<ServiceKey, number>> = {
  car: { periodic: 5000, tyres: 20000, brakeOil: 10000, gearOil: 40000, tuning: 40000 },
  bike: { periodic: 1500, tyres: 8000, brakeOil: 10000, gearOil: 12000, tuning: 6000 },
};

/** A service is "due soon" once less than this share of its interval is left. */
export const DUE_SOON_SHARE = 0.1;

export interface DemoVehicle {
  id: string;
  kind: VehicleKind;
  plate: string;
  model: string;
  year: number;
  assignee: string;
  city: string;
  odometerKm: number;
  avgDailyKm: number;
  /** Km driven since each service was last done. */
  sinceKm: Record<ServiceKey, number>;
}

type Since = [periodic: number, tyres: number, brakeOil: number, gearOil: number, tuning: number];

const vehicle = (
  id: string,
  kind: VehicleKind,
  plate: string,
  model: string,
  year: number,
  assignee: string,
  city: string,
  odometerKm: number,
  avgDailyKm: number,
  [periodic, tyres, brakeOil, gearOil, tuning]: Since,
): DemoVehicle => ({ id, kind, plate, model, year, assignee, city, odometerKm, avgDailyKm, sinceKm: { periodic, tyres, brakeOil, gearOil, tuning } });

export const DEMO_FLEET: readonly DemoVehicle[] = [
  vehicle("c1", "car", "BRL-417", "Toyota Corolla Altis", 2022, "Imran Siddiqui", "Karachi", 68420, 95, [5260, 8420, 3100, 28420, 28420]),
  vehicle("c2", "car", "BTF-208", "Honda City", 2023, "Sana Qureshi", "Karachi", 41870, 80, [4640, 1870, 1870, 1870, 1870]),
  vehicle("c3", "car", "LEC-4410", "Suzuki Cultus", 2021, "Bilal Ahmed", "Lahore", 92300, 110, [2300, 12300, 10450, 12300, 12300]),
  vehicle("c4", "car", "BPX-731", "Toyota Hilux Revo", 2020, "Distribution pool", "Karachi", 138900, 140, [1200, 19300, 8900, 38900, 41200]),
  vehicle("c5", "car", "BVA-562", "Suzuki Alto", 2023, "Hira Naveed", "Karachi", 22140, 60, [2140, 2140, 2140, 22140, 22140]),
  vehicle("c6", "car", "ICT-2291", "Toyota Yaris", 2022, "Usman Tariq", "Islamabad", 55610, 85, [610, 15610, 5610, 15610, 15610]),
  vehicle("c7", "car", "BSM-118", "Honda Civic", 2021, "Management pool", "Karachi", 74050, 70, [4050, 14050, 4050, 34050, 34050]),
  vehicle("c8", "car", "LED-7735", "Suzuki Cultus", 2022, "Ayesha Malik", "Lahore", 61780, 120, [5780, 21780, 1780, 21780, 21780]),
  vehicle("c9", "car", "BNK-904", "Toyota Corolla", 2021, "Faisal Raza", "Karachi", 103400, 100, [3400, 3400, 9600, 23400, 23400]),
  vehicle("c10", "car", "BWR-350", "Kia Sportage", 2023, "Management pool", "Karachi", 33900, 75, [3900, 13900, 3900, 33900, 37200]),
  vehicle("c11", "car", "MNA-6624", "Honda City", 2022, "Kamran Iqbal", "Multan", 49320, 90, [4320, 9320, 9320, 9320, 9320]),
  vehicle("c12", "car", "BKH-281", "Suzuki Wagon R", 2021, "Admin pool", "Karachi", 81560, 65, [1560, 1560, 1560, 41560, 1560]),

  vehicle("b1", "bike", "KMR-4512", "Honda CG 125", 2023, "Ali Hassan", "Karachi", 18640, 90, [1610, 2640, 8640, 6640, 640]),
  vehicle("b2", "bike", "KNB-2087", "Honda CD 70", 2024, "Zeeshan Ali", "Karachi", 12320, 85, [1380, 4320, 2320, 320, 320]),
  vehicle("b3", "bike", "LEA-9031", "Yamaha YBR 125", 2022, "Hamza Javed", "Lahore", 31900, 100, [700, 7500, 1900, 7900, 6350]),
  vehicle("b4", "bike", "KMT-6648", "Honda CD 70", 2023, "Asad Mehmood", "Karachi", 22480, 80, [480, 6480, 2480, 10480, 4480]),
  vehicle("b5", "bike", "ICT-5170", "Suzuki GD 110S", 2023, "Waqas Khan", "Islamabad", 26150, 95, [1150, 8350, 6150, 2150, 2150]),
  vehicle("b6", "bike", "KLP-3305", "Honda CG 125", 2022, "Noman Shah", "Karachi", 40770, 110, [1770, 770, 10770, 4770, 4770]),
  vehicle("b7", "bike", "KNC-7712", "Honda CD 70", 2024, "Danish Rehman", "Karachi", 9860, 70, [860, 1860, 9860, 9860, 3860]),
  vehicle("b8", "bike", "LEB-2264", "Yamaha YBR 125G", 2023, "Shahzaib Akram", "Lahore", 19430, 90, [430, 3430, 9430, 11430, 1430]),
  vehicle("b9", "bike", "KMS-5590", "Honda CD 70", 2022, "Fahad Anwar", "Karachi", 35210, 85, [1210, 3210, 5210, 11210, 5210]),
  vehicle("b10", "bike", "MNB-1148", "Honda CG 125", 2024, "Rizwan Saleem", "Multan", 7640, 75, [640, 7640, 7640, 7640, 1640]),
  vehicle("b11", "bike", "KLR-8823", "Suzuki GD 110S", 2022, "Adnan Yousuf", "Karachi", 28900, 90, [1450, 4900, 8900, 4900, 5650]),
  vehicle("b12", "bike", "ICT-6035", "Honda CD 70", 2023, "Junaid Abbasi", "Islamabad", 16300, 80, [300, 300, 6300, 4300, 4300]),
  vehicle("b13", "bike", "KNA-4471", "Yamaha YBR 125", 2024, "Tahir Hussain", "Karachi", 11050, 95, [1050, 3050, 1050, 11050, 5050]),
  vehicle("b14", "bike", "LEC-3392", "Honda CG 125", 2023, "Owais Farooq", "Lahore", 24700, 100, [1700, 700, 4700, 700, 700]),
];

export type ServiceStatus = "overdue" | "dueSoon" | "ok";

export interface ServiceState {
  vehicle: DemoVehicle;
  service: ServiceKey;
  intervalKm: number;
  sinceKm: number;
  /** Km left before the service is due; negative when overdue. */
  remainingKm: number;
  status: ServiceStatus;
  /** Estimated days until due (negative = days overdue). */
  days: number;
  /** Estimated days since the service was last done. */
  daysSinceDone: number;
}

export function serviceState(vehicle: DemoVehicle, service: ServiceKey, sinceKm = vehicle.sinceKm[service]): ServiceState {
  const intervalKm = SERVICE_INTERVALS_KM[vehicle.kind][service];
  const remainingKm = intervalKm - sinceKm;
  const status: ServiceStatus = remainingKm < 0 ? "overdue" : remainingKm <= intervalKm * DUE_SOON_SHARE ? "dueSoon" : "ok";
  return {
    vehicle,
    service,
    intervalKm,
    sinceKm,
    remainingKm,
    status,
    days: Math.round(remainingKm / vehicle.avgDailyKm),
    daysSinceDone: Math.round(sinceKm / vehicle.avgDailyKm),
  };
}

const STATUS_RANK: Record<ServiceStatus, number> = { overdue: 0, dueSoon: 1, ok: 2 };

/** The worst status among a vehicle's services. */
export function worstStatus(states: readonly ServiceState[]): ServiceStatus {
  return states.reduce<ServiceStatus>((worst, s) => (STATUS_RANK[s.status] < STATUS_RANK[worst] ? s.status : worst), "ok");
}

/** Alerts first by severity, then by how far past (or close to) the due km they are. */
export function compareAlerts(a: ServiceState, b: ServiceState): number {
  return STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.remainingKm / a.intervalKm - b.remainingKm / b.intervalKm;
}

/** Translation key (under `company.maintenance`) for a service's name; tyres are rotated on cars and checked on bikes. */
export function serviceLabelKey(kind: VehicleKind, service: ServiceKey): string {
  if (service === "tyres") return kind === "car" ? "services.tyresCar" : "services.tyresBike";
  return `services.${service}`;
}

/** A vehicle is due for replacement once it is this many years past its model year. */
export const REPLACEMENT_AGE_YEARS: Record<VehicleKind, number> = { car: 5, bike: 5 };

export interface AgeState {
  vehicle: DemoVehicle;
  ageYears: number;
  limitYears: number;
  /** overdue = at or past the replacement age; dueSoon = reaches it next year. */
  status: ServiceStatus;
  /** The year the vehicle reaches the replacement age. */
  replaceYear: number;
}

export function vehicleAge(vehicle: DemoVehicle, currentYear = new Date().getFullYear()): AgeState {
  const limitYears = REPLACEMENT_AGE_YEARS[vehicle.kind];
  const ageYears = currentYear - vehicle.year;
  const status: ServiceStatus = ageYears >= limitYears ? "overdue" : ageYears === limitYears - 1 ? "dueSoon" : "ok";
  return { vehicle, ageYears, limitYears, status, replaceYear: vehicle.year + limitYears };
}

export interface VehicleServiceStates {
  vehicle: DemoVehicle;
  services: ServiceState[];
  /** Worst service status; the vehicle's age is reported separately in `age`. */
  status: ServiceStatus;
  age: AgeState;
}

/** Every vehicle with the state of each service. `isDone` marks services just logged, which restart from zero km. */
export function fleetServiceStates(isDone: (vehicleId: string, service: ServiceKey) => boolean = () => false): VehicleServiceStates[] {
  return DEMO_FLEET.map((vehicle) => {
    const services = SERVICE_KEYS.map((s) => serviceState(vehicle, s, isDone(vehicle.id, s) ? 0 : undefined));
    return { vehicle, services, status: worstStatus(services), age: vehicleAge(vehicle) };
  });
}

/** Overdue and due-soon services across the fleet, most urgent first. */
export function maintenanceAlerts(fleet: readonly VehicleServiceStates[] = fleetServiceStates()) {
  const all = fleet.flatMap((v) => v.services).sort(compareAlerts);
  return { overdue: all.filter((s) => s.status === "overdue"), dueSoon: all.filter((s) => s.status === "dueSoon") };
}

/** Vehicles at or past the replacement age (oldest first), and those reaching it next year. */
export function ageAlerts(fleet: readonly VehicleServiceStates[] = fleetServiceStates()) {
  const byAge = fleet.map((v) => v.age).sort((a, b) => b.ageYears - a.ageYears);
  return { replaceNow: byAge.filter((a) => a.status === "overdue"), replaceNextYear: byAge.filter((a) => a.status === "dueSoon") };
}
