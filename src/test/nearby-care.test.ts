import { describe, expect, it } from "vitest";
import { formatDistance, mergeAllKinds, normalizePlaces, todayHours, MAX_ALL_RESULTS, MAX_RESULTS, type RawPlace } from "@/lib/nearby-care";

const origin = { latitude: 1.3343, longitude: 103.8563 };
const place = (id: string, name: string, lat: number, extra: Partial<RawPlace> = {}): RawPlace => ({
  id, displayName: { text: name }, location: { latitude: lat, longitude: 103.8563 },
  types: ["medical_clinic", "health"], primaryType: "medical_clinic", businessStatus: "OPERATIONAL", ...extra,
});

describe("nearby care results", () => {
  it("sorts by distance and reports metres from the user", () => {
    const out = normalizePlaces([place("b", "Far Polyclinic", 1.3523), place("a", "Near Polyclinic", 1.3352)], "polyclinic", origin);
    expect(out.map((p) => p.id)).toEqual(["a", "b"]);
    expect(out[0]?.distanceMeters).toBe(100);
    expect(out[1]?.distanceMeters).toBe(2002);
  });
  it("drops non-medical places such as a bus stop named after a polyclinic", () => {
    const out = normalizePlaces([place("x", "Opp Toa Payoh Polyclinic", 1.335, { types: ["bus_stop"], primaryType: "bus_stop" })], "polyclinic", origin);
    expect(out).toEqual([]);
  });
  it("drops closed-down places and places beyond 10 km", () => {
    const out = normalizePlaces([
      place("c", "Closed Clinic", 1.335, { businessStatus: "CLOSED_PERMANENTLY" }),
      place("d", "Distant Clinic", 1.44),
    ], "clinic", origin);
    expect(out).toEqual([]);
  });
  it("keeps TCM clinics out of medical clinics and in TCM clinics", () => {
    const raw = [place("t", "Ma Kuang TCM Clinic", 1.335), place("g", "Family Medical Clinic", 1.336)];
    expect(normalizePlaces(raw, "clinic", origin).map((p) => p.id)).toEqual(["g"]);
    expect(normalizePlaces(raw, "tcm", origin).map((p) => p.id)).toEqual(["t"]);
  });
  it("lists only hospitals under Hospitals", () => {
    const raw = [
      place("h", "Tan Tock Seng Hospital", 1.32, { primaryType: "general_hospital", types: ["general_hospital", "hospital", "health"] }),
      place("m", "Balestier Medical Clinic", 1.33, { primaryType: "medical_center", types: ["medical_center", "hospital", "health"] }),
    ];
    expect(normalizePlaces(raw, "hospital", origin).map((p) => p.id)).toEqual(["h"]);
  });
  it("returns at most ten places", () => {
    const raw = Array.from({ length: 15 }, (_, i) => place(`p${i}`, `Clinic ${i}`, 1.3343 + i * 0.001));
    expect(normalizePlaces(raw, "clinic", origin)).toHaveLength(MAX_RESULTS);
  });
  it("keeps open-now status and opening hours", () => {
    const hours = ["Monday: 8:00 AM – 4:30 PM", "Tuesday: x", "Wednesday: x", "Thursday: x", "Friday: x", "Saturday: x", "Sunday: Closed"];
    const p = normalizePlaces([place("o", "Open Polyclinic", 1.335, { currentOpeningHours: { openNow: true, weekdayDescriptions: hours } })], "polyclinic", origin)[0]!;
    expect(p.openNow).toBe(true);
    expect(todayHours(p.hours, new Date(2026, 9, 19))).toBe("Monday: 8:00 AM – 4:30 PM");
    expect(todayHours(p.hours, new Date(2026, 9, 25))).toBe("Sunday: Closed");
  });
  it("formats distances in metres and kilometres", () => {
    expect(formatDistance(347)).toBe("350 m");
    expect(formatDistance(2001)).toBe("2.0 km");
  });
  it("All merges every type nearest first and lists a place once", () => {
    const hospital = place("h", "Tan Tock Seng Hospital", 1.34, { primaryType: "general_hospital", types: ["general_hospital", "hospital", "health"] });
    const out = mergeAllKinds({
      hospital: normalizePlaces([hospital], "hospital", origin),
      clinic: normalizePlaces([place("g", "Family Medical Clinic", 1.336), { ...hospital, displayName: { text: "TTSH Clinic" } }], "clinic", origin),
      tcm: normalizePlaces([place("t", "Ma Kuang TCM Clinic", 1.335)], "tcm", origin),
      polyclinic: normalizePlaces([place("p", "Toa Payoh Polyclinic", 1.3345)], "polyclinic", origin),
    });
    expect(out.map((p) => p.id)).toEqual(["p", "t", "g", "h"]);
    expect(out.map((p) => p.kind)).toEqual(["polyclinic", "tcm", "clinic", "hospital"]);
  });
  it("All returns at most twenty places", () => {
    const many = (kind: "clinic" | "tcm", prefix: string) =>
      normalizePlaces(Array.from({ length: 10 }, (_, i) => place(`${prefix}${i}`, `${prefix === "t" ? "TCM" : "Medical"} Clinic ${i}`, 1.3343 + i * 0.001)), kind, origin);
    const out = mergeAllKinds({ clinic: many("clinic", "c"), tcm: many("tcm", "t"), hospital: [], polyclinic: [{ ...many("clinic", "x")[0]!, kind: "polyclinic" }] });
    expect(out).toHaveLength(MAX_ALL_RESULTS);
  });
  it("All keeps the nearest three hospitals even when many clinics are closer", () => {
    const clinics = normalizePlaces(Array.from({ length: 10 }, (_, i) => place(`c${i}`, `Medical Clinic ${i}`, 1.3343 + i * 0.0005)), "clinic", origin);
    const tcm = normalizePlaces(Array.from({ length: 10 }, (_, i) => place(`t${i}`, `TCM Clinic ${i}`, 1.3343 + i * 0.0005)), "tcm", origin);
    const hospitals = normalizePlaces(Array.from({ length: 4 }, (_, i) => place(`h${i}`, `General Hospital ${i}`, 1.36 + i * 0.001, { primaryType: "hospital", types: ["hospital", "health"] })), "hospital", origin);
    const out = mergeAllKinds({ clinic: clinics, tcm, hospital: hospitals, polyclinic: [] });
    expect(out).toHaveLength(MAX_ALL_RESULTS);
    expect(out.filter((p) => p.kind === "hospital").map((p) => p.id)).toEqual(["h0", "h1", "h2"]);
  });
});
