export type VdiMileageRecord = { date: string; mileage: number; source: string };

export type VdiSampleVehicle = {
  registration: string;
  make: string;
  model: string;
  firstRegistered: string;
  year: number;
  fuel: string;
  engineCc: number;
  transmission: string;
  gears: number;
  colour: string;
  previousKeepers: number;
  latestKeeperChange: string;
  latestV5cIssued: string;
  previousRegistration: string;
  previousRegistrationDate: string;
  mileageRecordsReturned: number;
  mileageRecords: VdiMileageRecord[];
  mileageAnomalyDetected: boolean;
  financeRecords: number;
  writtenOff: boolean;
  writeOffRecords: number;
  stolen: boolean;
  stolenRecords: number;
  imported: boolean;
  exported: boolean;
  scrapped: boolean;
  highRiskRecords: number;
  provider: string;
  checkedAt: string;
  sample: true;
};

export const m24bklSample: VdiSampleVehicle = {
  registration: "M24BKL",
  make: "Audi",
  model: "TT S Line TFSI Quattro S tronic",
  firstRegistered: "30/06/2015",
  year: 2015,
  fuel: "Petrol",
  engineCc: 1984,
  transmission: "Semi-automatic",
  gears: 6,
  colour: "Red",
  previousKeepers: 3,
  latestKeeperChange: "01/05/2023",
  latestV5cIssued: "01/05/2023",
  previousRegistration: "HG15PXN",
  previousRegistrationDate: "07/06/2020",
  mileageRecordsReturned: 10,
  mileageRecords: [
    { date: "09/07/2018", mileage: 37885, source: "MOT" },
    { date: "27/02/2019", mileage: 44694, source: "MOT" },
    { date: "07/02/2020", mileage: 47829, source: "MOT" },
    { date: "06/02/2021", mileage: 56271, source: "MOT" },
    { date: "12/02/2022", mileage: 64627, source: "MOT" },
    { date: "20/02/2023", mileage: 72229, source: "MOT" },
    { date: "27/02/2024", mileage: 80747, source: "MOT" },
    { date: "27/02/2024", mileage: 80747, source: "MOT (duplicate record)" },
    { date: "25/02/2025", mileage: 89966, source: "MOT" },
    { date: "20/02/2026", mileage: 98633, source: "MOT" }
  ],
  mileageAnomalyDetected: false,
  financeRecords: 0,
  writtenOff: false,
  writeOffRecords: 0,
  stolen: false,
  stolenRecords: 0,
  imported: false,
  exported: false,
  scrapped: false,
  highRiskRecords: 0,
  provider: "Vehicle Data Global · VdiCheckFull",
  checkedAt: "30/11/2026",
  sample: true
};

export function uniqueMileageRecords(records: VdiMileageRecord[]) {
  const seen = new Set<string>();
  return records.filter((record) => {
    const key = record.date + "|" + record.mileage;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
