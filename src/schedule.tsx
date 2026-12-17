// Equipment schedule: one row per pole, vehicle head and pedestrian
// signal, in both conditions, traced to its plan sheet.
import { useState } from "react";
import south from "../data/southbound.json";
import north from "../data/northbound.json";
import prior from "../data/existing.json";
import signals from "../data/signals.json";
import type { Condition } from "./site";

export type Equipment = {
  key: string;
  condition: Condition;
  type: "Pole" | "Signal" | "Pedestrian";
  id: string;
  label: string;
  sheet: number;
  pole: string;
  detail: string;
  facing: string;
  xy: [number, number];
};

const ft = (n: number) => n.toFixed(1);

// Codes from signals.json, e.g. h3, v4, h3_oneway_L.
function headKind(kind: string) {
  const text =
    kind[1] + "-section " + (kind[0] === "v" ? "vertical" : "horizontal");
  return kind.includes("oneway")
    ? text + " · One Way sign " + (kind.endsWith("L") ? "left" : "right")
    : text;
}

function build(condition: Condition): Equipment[] {
  const rows: Equipment[] = [];
  for (const p of signals[condition]) {
    const xy = p.xy as [number, number];
    const arms = p.arms
      .map((end) => ft(Math.hypot(end[0] - xy[0], end[1] - xy[1])) + " ft")
      .join(" + ");
    rows.push({
      key: condition + "/pole/" + p.id,
      condition,
      type: "Pole",
      id: p.id,
      label: "Pole " + p.id,
      sheet: p.sheet,
      pole: p.id,
      detail:
        "Mast arm " +
        arms +
        " drawn · Heads " +
        p.heads.map((h) => h.id).join(", "),
      facing: "",
      xy,
    });
    for (const h of p.heads)
      rows.push({
        key: condition + "/head/" + h.id,
        condition,
        type: "Signal",
        id: h.id,
        label: "Signal " + h.id,
        sheet: p.sheet,
        pole: p.id,
        detail: headKind(h.kind),
        facing: String(h.facing),
        xy: h.xy as [number, number],
      });
  }
  const walkers =
    condition === "existing"
      ? prior.pedestals
      : [...south.pedestals, ...north.pedestals];
  for (const p of walkers) {
    const mast = "mast" in p && p.mast;
    rows.push({
      key: condition + (mast ? "/mast-ped/" : "/pedestal/") + p.id,
      condition,
      type: "Pedestrian",
      id: p.id,
      label: "Pedestrian " + p.id,
      // Same sheet rule as the Tools list: east of the bridge is northbound.
      sheet: (condition === "existing" ? 24 : 26) + Number(p.xyFt[0] > 0),
      pole: "",
      detail:
        "faces" in p
          ? "Faces " + p.faces.join(", ")
          : mast
            ? "On mast pole"
            : "Pedestal",
      facing: "facingDeg" in p ? p.facingDeg.join(" / ") : "",
      xy: p.xyFt as [number, number],
    });
  }
  return rows;
}

export const schedule: Equipment[] = [
  ...build("existing"),
  ...build("proposed"),
];

export const junctionOf = (sheet: number) =>
  sheet % 2 ? "Northbound" : "Southbound";

const columns = [
  "Condition",
  "Junction",
  "Sheet",
  "Type",
  "ID",
  "Pole",
  "Detail",
  "Facing (deg)",
  "Plan X (ft)",
  "Plan Y (ft)",
];

function cells(r: Equipment) {
  return [
    r.condition,
    junctionOf(r.sheet),
    String(r.sheet),
    r.type,
    r.id,
    r.pole,
    r.detail,
    r.facing,
    String(r.xy[0]),
    String(r.xy[1]),
  ];
}

export function toCsv(rows: Equipment[]) {
  const quote = (s: string) =>
    /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  return [columns, ...rows.map(cells)]
    .map((line) => line.map(quote).join(","))
    .join("\r\n");
}

function download(rows: Equipment[]) {
  const note =
    "# SH 249 at Spring Cypress Road (CSJ 0720-03-153). Positions from the plan sheets in plan feet. Not survey data.\r\n";
  const blob = new Blob([note + toCsv(rows) + "\r\n"], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "SH249-equipment.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Counts per junction and condition for the header line.
function counts(rows: Equipment[], junction: string) {
  const at = (c: Condition, t: Equipment["type"]) =>
    rows.filter(
      (r) =>
        r.condition === c && r.type === t && junctionOf(r.sheet) === junction,
    ).length;
  return (
    junction +
    " · poles " +
    at("existing", "Pole") +
    " → " +
    at("proposed", "Pole") +
    " · vehicle heads " +
    at("existing", "Signal") +
    " → " +
    at("proposed", "Signal")
  );
}

export function Schedule({
  onClose,
  onInspect,
}: {
  onClose: () => void;
  onInspect: (row: Equipment) => void;
}) {
  const [filter, setFilter] = useState<Condition | "">("");
  const rows = filter
    ? schedule.filter((r) => r.condition === filter)
    : schedule;
  return (
    <div className="schedule" role="dialog" aria-label="Equipment schedule">
      <button className="dismiss" aria-label="Close schedule" onClick={onClose}>
        ×
      </button>
      <small>Equipment schedule</small>
      <span>{counts(schedule, "Southbound")}</span>
      <span>{counts(schedule, "Northbound")}</span>
      <div className="row">
        {(["", "existing", "proposed"] as const).map((c) => (
          <button
            key={c}
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
          >
            {c ? c[0].toUpperCase() + c.slice(1) : "Both"}
          </button>
        ))}
        <button onClick={() => download(rows)}>Download CSV ↓</button>
      </div>
      <div className="table">
        <table>
          <thead>
            <tr>
              {columns.slice(0, 8).map((c) => (
                <th key={c}>{c.replace(" (deg)", "°")}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.key}
                className={r.condition}
                tabIndex={0}
                title="Show in the plan view"
                onClick={() => onInspect(r)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onInspect(r);
                }}
              >
                {cells(r)
                  .slice(0, 8)
                  .map((c, i) => (
                    <td key={i}>{c}</td>
                  ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <span className="fine">
        Select a row to show it in the plan view. Positions and facings come
        from the plan sheets. Not survey data.
      </span>
    </div>
  );
}

// Finds equipment typed as "Pole C", "signal r", "ped F" or just "C".
// A bare ID prefers a pole, then a signal, then pedestrian equipment.
export function findEquipment(text: string, condition: Condition) {
  const q = text.trim().toLowerCase().replace(/\s+/g, " ");
  const m = q.match(/^(?:([a-z]+) ?)?([a-z0-9]+)$/);
  if (!m) return undefined;
  const [, word, id] = m;
  const aliases: Record<string, Equipment["type"]> = {
    pole: "Pole",
    mast: "Pole",
    signal: "Signal",
    sig: "Signal",
    head: "Signal",
    pedestrian: "Pedestrian",
    ped: "Pedestrian",
    pedestal: "Pedestrian",
  };
  const type = word ? aliases[word] : undefined;
  if (word && !type) return undefined;
  const order: Equipment["type"][] = ["Pole", "Signal", "Pedestrian"];
  return schedule
    .filter(
      (r) =>
        r.condition === condition &&
        r.id.toLowerCase() === id &&
        (!type || r.type === type),
    )
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))[0];
}
