import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import south from "../data/southbound.json";
import north from "../data/northbound.json";
import prior from "../data/existing.json";
import layers from "../data/layers.json";
import photos from "../data/photos.json";
import type { Photo, Sheet } from "./review";
import signals from "../data/signals.json";
import { loadSite, type Condition } from "./site";
import {
  createViewer,
  views,
  isPerspective,
  type View,
  type Display,
} from "./viewer";
import type { Lighting } from "./lighting";
import { moveKeys, type Travel } from "./movement";
import { LocationInset } from "./location";
import { Schedule, findEquipment, schedule } from "./schedule";
import { approachFt } from "./review";
import "./style.css";

const captions: Record<View, [string, string, string]> = {
  "Pole A": [
    "Southbound junction",
    "Mast arm A",
    "Sheet 26 · 55 ft · Heads R, S, T",
  ],
  "WB stop": [
    "Westbound stop bar",
    "Spring Cypress Rd",
    "Looking west · 3 ft 6 in eye height",
  ],
  "EB stop": [
    "Eastbound stop bar",
    "Spring Cypress Rd",
    "Looking east · 3 ft 6 in eye height",
  ],
  "SB stop": [
    "Southbound stop bar",
    "SH 249 frontage road",
    "Looking south · 3 ft 6 in eye height",
  ],
  "NB stop": [
    "Northbound stop bar",
    "SH 249 frontage road",
    "Looking north · 3 ft 6 in eye height",
  ],
  Crosswalk: [
    "Southbound junction",
    "West crosswalk",
    "Island toward the median",
  ],
  Channel: [
    "Southbound junction",
    "Right-turn channel",
    "Sidewalk toward the island",
  ],
  "NB walk": [
    "Northbound junction",
    "East crosswalk",
    "North curb toward the median",
  ],
  Island: ["Southbound junction", "Channel island", "Sheet 40 · Type 22 ramp"],
  Southbound: [
    "Southbound junction",
    "SH 249 frontage road",
    "Sheet 26 · Poles A, B, C",
  ],
  Northbound: [
    "Northbound junction",
    "SH 249 frontage road",
    "Sheet 27 · Poles K, L, M",
  ],
  Overview: ["Both junctions", "Interchange overview", ""],
  Plan: ["Both junctions", "Plan view", ""],
};
const modes = ["existing", "proposed", "changes", "split"] as const;
const query = new URLSearchParams(location.search);
const initial = views.find((v) => v === query.get("view")) ?? "Overview";
const phase = modes.find((m) => m === query.get("layout")) ?? "proposed";
const primary: View[] = [
  "Overview",
  "Southbound",
  "Northbound",
  "WB stop",
  "Crosswalk",
  "Pole A",
  "Island",
  "Plan",
];
const names: Partial<Record<View, string>> = {
  "WB stop": "Driver",
  "SB stop": "Southbound stop",
  "EB stop": "Eastbound stop",
  "NB stop": "Northbound stop",
  "NB walk": "East crossing",
  Channel: "Turn lane",
  Crosswalk: "Pedestrian",
  "Pole A": "Pole A",
  Plan: "Site plan",
};
const tour: [View, Display, string][] = [
  [
    "Overview",
    "proposed",
    "The bridge carries SH 249 over Spring Cypress Road. The two frontage roads meet it at separate traffic lights.",
  ],
  [
    "Southbound",
    "existing",
    "Two mast poles support the existing signals at the southbound junction in the plans.",
  ],
  [
    "Southbound",
    "changes",
    "Three proposed poles form a new arrangement. Coral marks existing equipment and teal marks proposed equipment.",
  ],
  [
    "Island",
    "proposed",
    "Striped crossings link the sidewalk to the island. The yellow panels mark the curb ramps.",
  ],
  [
    "WB stop",
    "split",
    "Drag the divider to compare what a westbound driver sees from the same stop.",
  ],
  [
    "Northbound",
    "proposed",
    "At the other junction, three new mast poles carry ten vehicle signals.",
  ],
  [
    "Crosswalk",
    "proposed",
    "Look across Spring Cypress Road from the island. The median divides the walk into two parts.",
  ],
];
declare const __SOURCE_URL__: string;
declare const __SITE_URL__: string;
const live = __SITE_URL__;
const initialPhoto = Object.keys(photos).find(
  (k) => k === query.get("photo"),
) as Photo | undefined;
const initialSheet = Object.keys(layers).find(
  (k) => k === query.get("sheet"),
) as Sheet | undefined;
// Each junction has one existing and one proposed sheet per subject.
const sheetPairs: [Sheet, Sheet][] = [
  ["24", "26"],
  ["25", "27"],
  ["38", "40"],
  ["39", "41"],
];
function sheetCondition(id: Sheet): Condition {
  return sheetPairs.some(([existing]) => existing === id)
    ? "existing"
    : "proposed";
}
// Compare and Changes mix both layouts, so neither sheet applies there.
function matchingSheet(id: Sheet, mode: Display): Sheet | "" {
  if (mode !== "existing" && mode !== "proposed") return "";
  const pair = sheetPairs.find((ids) => ids.includes(id))!;
  return pair[mode === "existing" ? 0 : 1];
}
function junction(v: View) {
  if (v === "Plan" || v === "Overview") return;
  return ["NB stop", "NB walk", "Northbound"].includes(v) ? "north" : "south";
}
// Northbound sheets are odd and follow their southbound counterpart.
function sheetFor(v: View, id: Sheet): Sheet {
  const place = junction(v);
  if (!place) return id;
  const south = +id - (+id % 2);
  return String(place === "north" ? south + 1 : south) as Sheet;
}
const groups: [string, View[]][] = [
  ["Driver approaches", ["WB stop", "EB stop", "SB stop", "NB stop"]],
  ["Pedestrian crossings", ["Channel", "Crosswalk", "NB walk"]],
];
const summaries = [24, 25].map((sheet) => {
  function totals(n: number) {
    const poles = signals[n < 26 ? "existing" : "proposed"].filter(
      (p) => p.sheet === n,
    );
    return (
      "Sheet " +
      n +
      " · " +
      poles.map((p) => p.id).join(", ") +
      " · " +
      poles.flatMap((p) => p.heads).length +
      " heads"
    );
  }
  return (
    <div key={sheet} className="summary">
      <b>{sheet === 24 ? "Southbound" : "Northbound"} · 2 → 3 mast poles</b>
      <span>{totals(sheet)}</span>
      <span>{totals(sheet + 2)}</span>
    </div>
  );
});
const more = views.filter((v) => !primary.includes(v));
const shortcuts = [
  ["W A S D", "Move"],
  ["Drag / arrows", "Look around"],
  ["Shift", "Go faster"],
  ["F", "Walk or fly"],
  ["Space / C", "Fly up / down"],
  ["R", "Back to start"],
  ["Scroll", "Zoom"],
  ["V", "Hold for Existing"],
  ["H", "Hide this list"],
];
type Selected = { condition: Condition; id: string };

function App() {
  const marker = useRef<SVGGElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null);
  const [mode, setMode] = useState<Display>(phase);
  const [view, setView] = useState<View>(initial);
  const [status, setStatus] = useState("Loading plans…");
  const [labels, setLabels] = useState(query.get("labels") !== "off");
  const [tools, openTools] = useState(false);
  const [light, setLight] = useState<Lighting>(
    initialPhoto
      ? "day"
      : query.has("night")
        ? "night"
        : query.has("low")
          ? "low"
          : "day",
  );
  const [damp, setDamp] = useState(
    import.meta.env.MODE !== "procedural" &&
      light !== "day" &&
      query.has("damp"),
  );
  const showFilm =
    import.meta.env.MODE !== "procedural" &&
    light !== "day" &&
    isPerspective(view) &&
    mode !== "changes";
  function changeLighting(next: Lighting, wet = next !== "day" && damp) {
    setDamp(wet);
    setLight(next);
    viewer.current?.setLighting(next, wet);
  }
  const [walking, setWalking] = useState(false);
  const [travel, setTravel] = useState<Travel>("");
  const [help, openHelp] = useState(true);
  const [demo, setDemo] = useState(false);
  const [photo, setPhoto] = useState<Photo | "">(initialPhoto ?? "");
  const [sheet, setSheet] = useState<Sheet | "">(
    initialPhoto ? "" : (initialSheet ?? ""),
  );
  const [opacity, setOpacity] = useState(
    Math.min(1, Math.max(0, Number(query.get("opacity") ?? 0.58) || 0)),
  );
  const [measuring, setMeasure] = useState(false);
  const [reading, setReading] = useState("");
  const [picked, pick] = useState("");
  const [result, setResult] = useState<
    ReturnType<ReturnType<typeof createViewer>["visibility"]>
  >([]);
  const [profile, setProfile] = useState<
    ReturnType<ReturnType<typeof createViewer>["approachLines"]>
  >([]);
  const [step, setStep] = useState(query.has("tour") ? 0 : -1);
  const [auto, setAuto] = useState(query.has("tour"));
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const [split, setSplit] = useState(
    Math.max(0.01, Math.min(0.99, Number(query.get("divider")) || 0.5)),
  );
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [previewing, setPreview] = useState(false);
  const previewAllowed =
    !status &&
    !demo &&
    !sheet &&
    !measuring &&
    !picked &&
    !result.length &&
    step < 0 &&
    mode !== "existing";
  const preview = previewAllowed && previewing;
  const down = useRef([0, 0]);
  const [selected, select] = useState<Selected | null>(null);
  const [listing, openSchedule] = useState(false);
  const [finding, setFinding] = useState("");
  const [missing, setMissing] = useState("");
  const [expanded, expand] = useState(false);
  const [area, title, note] = captions[view];
  const wide = view === "Plan" || view === "Overview";
  const close = isPerspective(view);
  const inspected =
    selected && signals[selected.condition].find((p) => p.id === selected.id);
  const poles = signals[mode === "existing" ? "existing" : "proposed"];
  const condition = mode === "existing" ? "existing" : "proposed";
  const pedestrians =
    condition === "existing"
      ? prior.pedestals
      : [...south.pedestals, ...north.pedestals];
  const inventory = [
    ...poles.flatMap((p) =>
      p.heads.map((h) => ({
        key: condition + "/head/" + h.id,
        label: "Signal " + h.id,
        detail: "Pole " + p.id + " · Sheet " + p.sheet + " · " + h.facing + "°",
        xy: h.xy,
      })),
    ),
    ...pedestrians.map((p) => ({
      key:
        condition +
        ("mast" in p && p.mast ? "/mast-ped/" : "/pedestal/") +
        p.id,
      label: "Pedestrian " + p.id,
      detail:
        "Sheet " +
        ((condition === "existing" ? 24 : 26) + Number(p.xyFt[0] > 0)) +
        ("faces" in p ? " · Faces " + p.faces.join(", ") : " · Existing"),
      xy: p.xyFt,
    })),
  ];
  const item = inventory.find((e) => e.key === picked);
  const description = wide
    ? poles.length +
      " mast poles · " +
      poles.flatMap((p) => p.heads).length +
      " vehicle heads"
    : mode !== "existing" || (close && view !== "Pole A")
      ? note
      : view === "Island"
        ? "Sheet 38 · Existing curb"
        : view === "Northbound"
          ? "Sheet 25 · Poles K, H"
          : "Sheet 24 · Poles C, E";

  useEffect(() => {
    let active = true;
    loadSite()
      .then((site) => {
        if (!active) return;
        const scene = createViewer(
          host.current!,
          site,
          marker.current!,
          (condition, id) => select({ condition, id }),
          (next) => {
            setTravel(next);
            if (next) {
              setResult([]);
              setProfile([]);
            }
          },
        );
        viewer.current = scene;
        if (phase !== "proposed") scene.show(phase, false);
        scene.goto(initial);
        if (!labels) scene.toggleLabels(false);
        if (phase === "split" && split !== 0.5) scene.divide(split);
        if (light !== "day") scene.setLighting(light, damp);
        if (sheet) {
          if (!query.has("pose") && initial === "Plan")
            scene.locate(
              +sheet % 2 ? "north" : "south",
              window.innerWidth < 600 ? 3.5 : 2.15,
            );
          scene.sheet(sheet, opacity);
        }
        if (photo) scene.setPhoto(photo);
        else {
          const shared = query.get("travel");
          scene.pose(
            query.get("pose") ?? undefined,
            shared === "walk" || shared === "fly" ? shared : "",
          );
        }
        setStatus("");
      })
      .catch((error) => {
        console.error(error);
        setStatus("Unable to open scene. Check WebGL 2 and reload.");
      });
    return () => {
      active = false;
      viewer.current?.dispose();
    };
  }, []);
  useEffect(() => {
    if (location.protocol === "file:") return;
    history.replaceState(null, "", shareUrl(false));
  }, [mode, view, light, damp, photo, sheet, labels, opacity, split]);
  function shareUrl(exact: boolean) {
    const url = new URL(location.protocol === "file:" ? live : location.href);
    url.search = "";
    const params = url.searchParams;
    params.set("layout", mode);
    params.set("view", view);
    if (photo) params.set("photo", photo);
    if (sheet) {
      params.set("sheet", sheet);
      params.set("opacity", String(opacity));
    }
    if (mode === "split") params.set("divider", String(split));
    if (!labels) params.set("labels", "off");
    if (light !== "day") params.set(light, "1");
    if (damp) params.set("damp", "1");
    if (exact && viewer.current && !photo) {
      params.set("pose", viewer.current.pose());
      if (travel) params.set("travel", travel);
    }
    return url.href;
  }
  async function share() {
    const url = shareUrl(true);
    try {
      await navigator.clipboard.writeText(url);
      setNotice("View link copied");
      setTimeout(() => setNotice(""), 2400);
    } catch {
      setLink(url);
    }
  }
  function fullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (full) {
      setFull(false);
      return;
    }
    const root = document.querySelector("main")!;
    if (root.requestFullscreen)
      root.requestFullscreen().catch(() => setFull(true));
    else setFull(true);
  }
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!full) return;
    let timer: ReturnType<typeof setTimeout>;
    function wake() {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), 3200);
    }
    const events = ["pointermove", "pointerdown", "keydown", "focusin"];
    events.forEach((name) => window.addEventListener(name, wake));
    wake();
    return () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, wake));
      setIdle(false);
    };
  }, [full]);
  const wasPreviewing = useRef(false);
  useEffect(() => {
    if (preview || wasPreviewing.current)
      viewer.current?.show(preview ? "existing" : mode);
    wasPreviewing.current = preview;
  }, [preview, mode]);
  // Accept movement keys in the same commit that enables the controls.
  // A late texture upload can delay passive effects past the first keydown.
  useLayoutEffect(() => {
    function release() {
      setPreview(false);
      viewer.current?.release();
    }
    function keys(e: KeyboardEvent) {
      if (
        status ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLInputElement && e.target.type !== "range")
      )
        return;
      if (e.key.toLowerCase() === "v" && previewAllowed) setPreview(true);
      if (e.code === "KeyH" && !e.repeat) openHelp((on) => !on);
      // Return focus to the scene so Space flies instead of pressing the
      // last button used.
      if (moveKeys.includes(e.code) || e.code === "KeyF")
        document.querySelector("main")!.focus({ preventScroll: true });
      if (!photo && moveKeys.includes(e.code)) {
        if (!close && (measuring || sheet || picked)) {
          // Keep the overhead review in place and pan across it.
          viewer.current?.navigate(
            ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"][
              moveKeys.indexOf(e.code)
            ],
          );
          return;
        }
        if (e.repeat) return;
        stopTour();
        if (!close) {
          // Step down to the nearest sidewalk. The traffic demo keeps running.
          const start = view === "Northbound" ? "NB walk" : "Crosswalk";
          select(null);
          expand(false);
          setView(start);
          viewer.current?.goto(start);
        }
        viewer.current?.press(e.code);
      }
      if (!photo && close && !e.repeat) {
        const control =
          e.target instanceof Element && e.target.closest("button, a, summary");
        if (
          /^(Shift(Left|Right)|KeyC)$/.test(e.code) ||
          (e.code === "Space" && !control)
        )
          viewer.current?.press(e.code);
        if (e.code === "KeyF" || e.code === "KeyR") {
          stopTour();
          if (e.code === "KeyF") viewer.current?.fly();
          else viewer.current?.returnHome();
        }
      }
      if (
        !(e.target instanceof HTMLInputElement) &&
        !photo &&
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "+",
          "=",
          "-",
        ].includes(e.key)
      ) {
        e.preventDefault();
        const turning = close && e.key.startsWith("Arrow");
        // Respond to a tap at once, then turn smoothly while held.
        if (!turning || !e.repeat) viewer.current?.navigate(e.key);
        if (turning && !e.repeat) viewer.current?.press(e.code);
      }
    }
    function up(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "v") setPreview(false);
      viewer.current?.release(e.code);
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
    };
  }, [status, photo, previewAllowed, close, view, measuring, sheet, picked]);
  function reset() {
    setPreview(false);
    select(null);
    expand(false);
    pick("");
    setReading("");
    setMeasure(false);
    setResult([]);
    setProfile([]);
    setSheet("");
    setPhoto("");

    if (demo) {
      viewer.current?.traffic(false);
      setDemo(false);
    }
  }
  function stopTour() {
    setStep(-1);
    setAuto(false);
  }
  function go(v: View, m: Display = mode, smooth = false) {
    reset();
    setView(v);
    setMode(m);
    viewer.current?.show(m, false);
    viewer.current?.goto(v, smooth);
  }
  // Camera changes keep an active sheet, using the one for that junction.
  function goWithSheet(v: View) {
    const next = sheet && sheetFor(v, sheet);
    go(v);
    if (next) {
      setSheet(next);
      viewer.current?.sheet(next, opacity);
    }
  }
  // Street views stay where they are when the sheet covers that junction.
  function openSheet(id: Sheet) {
    const layout = sheetCondition(id);
    if (!close || photo) {
      go("Plan", layout);
      viewer.current?.locate(
        +id % 2 ? "north" : "south",
        window.innerWidth < 600 ? 3.5 : 2.15,
      );
    } else if (sheetFor(view, id) !== id) {
      go(+id % 2 ? "NB stop" : "SB stop", layout);
    } else if (layout !== mode) {
      if (demo) {
        viewer.current?.traffic(false);
        setDemo(false);
      }
      setResult([]);
      setProfile([]);
      setMode(layout);
      viewer.current?.show(layout);
    }
  }
  // Shows a schedule row in the plan view: pole details, or the
  // equipment panel for signals and pedestrian equipment.
  function inspect(key: string) {
    const row = schedule.find((r) => r.key === key);
    if (!row) return;
    go("Plan", row.condition);
    if (row.type === "Pole") {
      select({ condition: row.condition, id: row.id });
      viewer.current?.locate(row.xy);
    } else {
      pick(key);
      viewer.current?.locate(key);
    }
    openTools(false);
    openSchedule(false);
  }
  function visit(i: number) {
    if (i >= tour.length || i < 0) {
      stopTour();
      return;
    }
    const [v, m] = tour[i];
    setStep(i);
    openTools(false);
    go(v, m, true);
  }
  useEffect(() => {
    if (!auto || step < 0 || status) return;
    const timer = setTimeout(() => visit(step + 1), 7500);
    return () => clearTimeout(timer);
  }, [step, auto, status]);
  function cameraButton(v: View, grouped = false) {
    return (
      <button
        key={v}
        disabled={!!status}
        aria-pressed={view === v && !photo && !travel}
        title={captions[v][0]}
        onClick={() => {
          stopTour();
          openTools(false);
          goWithSheet(v);
        }}
      >
        {grouped
          ? v === "Crosswalk"
            ? "West crossing"
            : v === "WB stop"
              ? "Westbound stop"
              : names[v]
          : (names[v] ?? v)}
      </button>
    );
  }
  return (
    <main
      tabIndex={-1}
      className={
        (preview ? "existing" : mode) +
        (full ? " fullscreen" : "") +
        (full && idle && !tools && !expanded && !link ? " idle" : "") +
        (preview ? " preview" : "")
      }
      onPointerDownCapture={() => setPreview(false)}
      onClick={(e) => {
        // After a mouse click, hand the keyboard back to the scene.
        if (e.detail && (e.target as Element).closest("button"))
          e.currentTarget.focus({ preventScroll: true });
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setPreview(false);
          viewer.current?.stopMotion();
          stopTour();
          setFull(false);
          expand(false);
          openTools(false);
          setLink("");
          if (measuring) {
            setMeasure(false);
            viewer.current?.clearMeasure();
          }
          select(null);
        }
      }}
    >
      <header>
        <div>
          <small>HARRIS COUNTY, TX &nbsp; / &nbsp; 0720-03-153</small>
          <h1>
            SH 249 <i>×</i> Spring Cypress Rd
          </h1>
        </div>
        <nav aria-label="Condition">
          {modes.map((m) => (
            <button
              key={m}
              disabled={!!status}
              aria-pressed={m === (preview ? "existing" : mode)}
              onClick={() => {
                stopTour();
                setPreview(false);
                pick("");
                setResult([]);
                setProfile([]);
                if (demo) {
                  viewer.current?.traffic(false);
                  setDemo(false);
                }
                if (sheet) {
                  const next = matchingSheet(sheet, m);
                  viewer.current?.sheet(next, opacity);
                  setSheet(next);
                }
                setMode(m);
                select(null);
                expand(false);
                openTools(false);
                setLink("");
                if (measuring) {
                  setMeasure(false);
                  viewer.current?.clearMeasure();
                }
                viewer.current?.show(m);
              }}
            >
              {m === "split" ? "Compare" : m}
            </button>
          ))}
        </nav>
        <div className="actions">
          <button
            disabled={!!status}
            aria-pressed={step >= 0}
            onClick={() => (step >= 0 ? stopTour() : visit(0))}
          >
            ▷ Tour
          </button>
          <button
            disabled={!!status}
            aria-pressed={tools}
            onClick={() => {
              stopTour();
              expand(false);
              openSchedule(false);
              openTools(!tools);
            }}
          >
            Tools
          </button>
          <button disabled={!!status} onClick={share}>
            Share
          </button>
          <button
            className="help-toggle"
            disabled={!!status}
            aria-label="Controls"
            aria-pressed={help}
            title="Show or hide the controls list (H)"
            onClick={() => openHelp(!help)}
          >
            Controls
          </button>
          <button
            onClick={fullscreen}
            aria-label={full ? "Exit fullscreen" : "Fullscreen"}
          >
            {full ? "↙" : "⛶"}
          </button>
        </div>
      </header>
      <section>
        <div
          ref={host}
          className={
            "stage" +
            (measuring ? " measure" : "") +
            (close && !photo ? " street" : "")
          }
          onPointerDown={(e) => (down.current = [e.clientX, e.clientY])}
          onPointerUp={(e) => {
            if (
              measuring &&
              Math.hypot(
                e.clientX - down.current[0],
                e.clientY - down.current[1],
              ) < 5
            )
              setReading(
                viewer.current?.measure(e.clientX, e.clientY) ||
                  "Pick the second point",
              );
          }}
        />
        <LocationInset
          marker={marker}
          visible={close && !photo && !tools}
          left={mode === "split" && split > 0.7}
          jump={(x, y) => {
            stopTour();
            viewer.current?.jump(x, y);
          }}
        />
        {help && !photo && (
          <div className="legend" role="region" aria-label="Controls list">
            <small>Getting around</small>
            <dl>
              {shortcuts.map(([keys, action]) => (
                <div key={keys}>
                  <dt>{keys}</dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {preview && (
          <div className="preview-note">Existing · Release to return</div>
        )}
        {mode === "split" && !preview && (
          <div
            className="splitter"
            style={{ background: "transparent", width: "100%" }}
          >
            <i style={{ left: split * 100 + "%" }} />
            <div
              style={{ left: Math.min(78, Math.max(22, split * 100)) + "%" }}
            >
              Existing <b>↔</b> Proposed
            </div>
            <input
              aria-label="Comparison divider"
              type="range"
              min="1"
              max="99"
              value={Math.round(split * 100)}
              onChange={(e) => {
                const amount = Number(e.target.value) / 100;
                setSplit(amount);
                viewer.current?.divide(amount);
              }}
            />
          </div>
        )}
        {notice && <output>{notice}</output>}
        {link && (
          <div className="copy">
            <input
              aria-label="View URL"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
            <button onClick={() => setLink("")}>Close</button>
          </div>
        )}
        {listing && (
          <Schedule
            onClose={() => openSchedule(false)}
            onInspect={(r) => inspect(r.key)}
          />
        )}
        {tools && (
          <div className="tools" role="region" aria-label="Viewer tools">
            <button
              className="dismiss"
              aria-label="Close tools"
              onClick={() => openTools(false)}
            >
              ×
            </button>
            <small>Explore</small>
            <div className="row">
              {(["low", "night"] as const).map((preset) => (
                <button
                  key={preset}
                  disabled={!!photo}
                  aria-pressed={light === preset}
                  onClick={() =>
                    changeLighting(light === preset ? "day" : preset)
                  }
                >
                  {preset === "low" ? "Low sun" : "Night"}
                </button>
              ))}
              <button
                aria-pressed={demo}
                onClick={() => {
                  if (demo) {
                    viewer.current?.traffic(false);
                    setDemo(false);
                  } else {
                    go(view === "Overview" ? "Southbound" : view, "proposed");
                    viewer.current?.traffic(true);
                    setDemo(true);
                    openTools(false);
                  }
                }}
              >
                {demo ? "Stop demo" : "Traffic demo"}
              </button>
            </div>
            {showFilm && (
              <button
                aria-pressed={damp}
                onClick={() => changeLighting(light, !damp)}
              >
                Damp pavement
              </button>
            )}
            <div className="row">
              <button
                disabled={!previewAllowed}
                title="Hold V from the scene to preview Existing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setPreview(true);
                }}
                onLostPointerCapture={() => setPreview(false)}
                onKeyDown={(e) => {
                  if ([" ", "Enter"].includes(e.key)) setPreview(true);
                }}
                onKeyUp={() => setPreview(false)}
                onBlur={() => setPreview(false)}
              >
                Hold for Existing
              </button>
              <button
                onClick={() => {
                  const label =
                    mode === "split"
                      ? "Existing | Proposed"
                      : mode === "changes"
                        ? "Changes · coral existing / teal proposed"
                        : mode;
                  viewer.current?.screenshot(
                    [
                      "SH 249",
                      photo ? "Street photo" : travel ? "Explore" : view,
                      label,
                      sheet && "Sheet " + sheet,
                      light === "night" && "Illustrative night",
                      light === "low" && "Illustrative low sun",
                      showFilm && damp && "Damp pavement",
                      walking && "Illustrative walk",
                      demo && "Example timing · H/R held red",
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  );
                  openTools(false);
                }}
              >
                Save PNG
              </button>
            </div>
            <button
              onClick={() => {
                openTools(false);
                if (walking) viewer.current?.stopMotion();
                else {
                  goWithSheet("Crosswalk");
                  setWalking(true);
                  viewer.current?.walk(() => setWalking(false));
                }
              }}
            >
              {walking ? "End walk" : "Walk to island"}
            </button>
            <details>
              <summary>Changes by junction</summary>
              {summaries}
            </details>
            <button
              onClick={() => {
                openTools(false);
                openSchedule(true);
              }}
            >
              Equipment schedule
            </button>
            <label>
              Street photo
              <select
                value={photo}
                onChange={(e) => {
                  const id = e.target.value as Photo | "";
                  go(view);
                  setPhoto(id);
                  if (id) {
                    if (light !== "day") changeLighting("day");
                    viewer.current?.setPhoto(id);
                  }
                  openTools(false);
                }}
              >
                <option value="">No photo</option>
                <option value="1503912631573961">Southbound junction</option>
                <option value="28581715364843976">Northbound junction</option>
              </select>
            </label>
            <small>Engineering review</small>
            <label>
              Plan overlay
              <select
                value={sheet}
                onChange={(e) => {
                  const id = e.target.value as Sheet | "";
                  if (id) openSheet(id);
                  setSheet(id);
                  viewer.current?.sheet(id, opacity);
                }}
              >
                <option value="">No sheet</option>
                {(["existing", "proposed"] as const).map((layout, i) => (
                  <optgroup
                    key={layout}
                    label={layout === "existing" ? "Existing" : "Proposed"}
                  >
                    {sheetPairs.map((pair) => (
                      <option key={pair[i]} value={pair[i]}>
                        {pair[i]} · {+pair[i] < 30 ? "Signals" : "Paint"} ·{" "}
                        {+pair[i] % 2 ? "Northbound" : "Southbound"}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {sheet && (
              <label>
                Opacity · {Math.round(opacity * 100)}%
                <input
                  type="range"
                  min="0"
                  max="1"
                  step=".01"
                  value={opacity}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setOpacity(n);
                    viewer.current?.sheet(sheet, n);
                  }}
                />
              </label>
            )}
            <button
              aria-pressed={measuring}
              onClick={() => {
                if (view !== "Plan" || photo || demo || item)
                  go("Plan", condition);
                viewer.current?.clearMeasure();
                setReading("");
                setMeasure(!measuring);
                openTools(false);
              }}
            >
              Measure distance
            </button>
            <form
              className="find"
              onSubmit={(e) => {
                e.preventDefault();
                // Look in the current layout first, then the other one.
                const other =
                  condition === "existing" ? "proposed" : "existing";
                const hit =
                  findEquipment(finding, condition) ??
                  findEquipment(finding, other);
                if (!hit) {
                  setMissing("No equipment matches “" + finding.trim() + "”");
                  return;
                }
                setFinding("");
                setMissing("");
                inspect(hit.key);
              }}
            >
              <label>
                Find by ID
                <input
                  value={finding}
                  list="equipment-ids"
                  placeholder="Pole C, Signal R or Pedestrian F"
                  onChange={(e) => {
                    setFinding(e.target.value);
                    setMissing("");
                  }}
                />
              </label>
              <datalist id="equipment-ids">
                {[
                  ...new Set(
                    schedule
                      .filter((r) => r.condition === condition)
                      .map((r) => r.label),
                  ),
                ].map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
              {missing && <span className="fine">{missing}</span>}
            </form>
            <label>
              Inspect equipment
              <select
                value={picked}
                onChange={(e) => {
                  const key = e.target.value;
                  if (!key) {
                    pick("");
                    return;
                  }
                  inspect(key);
                }}
              >
                <option value="">Choose a pole, signal or crossing</option>
                {schedule
                  .filter((r) => r.condition === condition && r.type === "Pole")
                  .map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                {inventory.map((it) => (
                  <option key={it.key} value={it.key}>
                    {it.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Driver sight lines
              <select
                value={result.length ? view : ""}
                onChange={(e) => {
                  const v = e.target.value as View;
                  if (!v) {
                    setResult([]);
                    setProfile([]);
                    return;
                  }
                  go(v, condition);
                  setResult(viewer.current!.visibility());
                  setProfile(viewer.current!.approachLines());
                }}
              >
                <option value="">Check a stop position</option>
                {["WB", "EB", "SB", "NB"].map((v, i) => (
                  <option key={v} value={v + " stop"}>
                    {["Westbound", "Eastbound", "Southbound", "Northbound"][i]}
                  </option>
                ))}
              </select>
            </label>
            {!!result.length && (
              <div className="results">
                <span>At preset · distance and angle from center</span>
                {result.map((r) => (
                  <div key={r.id}>
                    {r.id} · {r.range} ft · {r.angle}° · {r.result}
                    {r.by && " by " + r.by}
                  </div>
                ))}
                <span>Model rays only. No compliance assessment.</span>
              </div>
            )}
            {!!profile.length && (
              <div className="results approach">
                <span>Same heads from behind the stop bar · ft</span>
                <table aria-label="Approach sight lines">
                  <thead>
                    <tr>
                      <th>Head</th>
                      {approachFt.map((d) => (
                        <th key={d}>{d}</th>
                      ))}
                      <th>Clear from</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.map((row) => {
                      // Furthest point from which the head stays clear
                      // all the way to the stop bar.
                      const gap = row.results.findIndex((r) => r !== "Clear");
                      const from =
                        gap === 0
                          ? "–"
                          : approachFt[
                              (gap < 0 ? row.results.length : gap) - 1
                            ] + " ft";
                      return (
                        <tr key={row.id}>
                          <th>{row.id}</th>
                          {row.results.map((r, i) => (
                            <td
                              key={i}
                              className={
                                r === "Clear"
                                  ? "clear"
                                  : r === "Beyond model"
                                    ? ""
                                    : "blocked"
                              }
                              title={row.by[i] ? r + " by " + row.by[i] : r}
                            >
                              {r === "Clear"
                                ? "✓"
                                : r === "Obstructed"
                                  ? "✕"
                                  : r === "Outside view"
                                    ? "–"
                                    : "·"}
                            </td>
                          ))}
                          <td>{from}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {profile
                  .flatMap((row) =>
                    row.by.flatMap((by, i) =>
                      by
                        ? [row.id + " at " + approachFt[i] + " ft · " + by]
                        : [],
                    ),
                  )
                  .map((line) => (
                    <span key={line} className="blocker">
                      {line}
                    </span>
                  ))}
                <span>
                  ✓ clear · ✕ obstructed · – outside the view · · beyond the
                  model. Points step back along the lane at the same eye height.
                  Past the plan sheets the road is illustrative. Model rays
                  only.
                </span>
              </div>
            )}
            {location.protocol !== "file:" && (
              <a
                href={
                  import.meta.env.DEV ? live + "SH249.html" : "./SH249.html"
                }
                download
              >
                Download offline viewer ↓
              </a>
            )}
            <a
              target="_blank"
              rel="noreferrer"
              href={__SOURCE_URL__ + "#downloads"}
            >
              Downloads &amp; sources ↗
            </a>
            <a
              href={
                location.protocol === "file:"
                  ? "#credits"
                  : (import.meta.env.DEV ? live : "./") + "credits.txt"
              }
              onClick={(e) => {
                if (location.protocol === "file:") {
                  e.preventDefault();
                  const w = window.open();
                  if (w) {
                    const pre = w.document.createElement("pre");
                    pre.textContent =
                      document.querySelector("details pre")?.textContent ?? "";
                    w.document.body.appendChild(pre);
                  }
                }
              }}
              target="_blank"
              rel="noreferrer"
            >
              Credits &amp; licenses
            </a>
          </div>
        )}
        {status && <output>{status}</output>}
        <aside
          aria-live="polite"
          className={
            step >= 0 ||
            walking ||
            photo ||
            measuring ||
            item ||
            demo ||
            inspected ||
            sheet
              ? "active"
              : ""
          }
        >
          {step >= 0 ? (
            <div className="tour">
              <small>
                Tour · {step + 1} / {tour.length}
              </small>
              <strong>{title}</strong>
              <span>{tour[step][2]}</span>
              <div className="row">
                <button disabled={!step} onClick={() => visit(step - 1)}>
                  Back
                </button>
                <button onClick={() => setAuto(!auto)}>
                  {auto ? "Pause" : "Play"}
                </button>
                <button onClick={() => visit(step + 1)}>
                  {step === tour.length - 1 ? "Finish" : "Next"}
                </button>
                <button onClick={stopTour}>Exit</button>
              </div>
            </div>
          ) : photo ? (
            <>
              <small>Street photo · Nov 2026</small>
              <strong>
                {photo === "1503912631573961" ? "Southbound" : "Northbound"}{" "}
                junction
              </strong>
              <span>Signal locations from the plans</span>
              <button
                className="dismiss"
                aria-label="Exit photo"
                onClick={() => go(view)}
              >
                ×
              </button>
            </>
          ) : measuring ? (
            <>
              <small>Horizontal distance {sheet && " · Sheet " + sheet}</small>
              <strong>{reading || "Pick two points"}</strong>
              <span>Plan plane · approximate</span>
              <button
                className="dismiss"
                aria-label="End measurement"
                onClick={() => {
                  setMeasure(false);
                  viewer.current?.clearMeasure();
                }}
              >
                ×
              </button>
            </>
          ) : item ? (
            <>
              <small>{condition}</small>
              <strong>{item.label}</strong>
              <span>{item.detail}</span>
              <span>Plan XY ({item.xy.join(", ")}) ft</span>
              <button
                className="dismiss"
                aria-label="Close equipment"
                onClick={() => pick("")}
              >
                ×
              </button>
            </>
          ) : walking ? (
            <>
              <small>Illustrative walk</small>
              <strong>Turn lane to island</strong>
              <span>Drag to stop and look around</span>
              <button
                className="dismiss"
                aria-label="Stop walk"
                onClick={() => viewer.current?.stopMotion()}
              >
                ×
              </button>
            </>
          ) : demo ? (
            <>
              <small>Illustrative traffic</small>
              <strong>Example timing</strong>
              <span>Through traffic and crossings · H/R held red</span>
              <button
                className="dismiss"
                aria-label="Stop demo"
                onClick={() => {
                  viewer.current?.traffic(false);
                  setDemo(false);
                }}
              >
                ×
              </button>
            </>
          ) : inspected && selected ? (
            <>
              <button
                className="dismiss"
                aria-label="Close details"
                onClick={() => select(null)}
              >
                ×
              </button>
              <small>
                {selected.condition} · Sheet {inspected.sheet}
              </small>
              <strong>Mast pole {inspected.id}</strong>
              <span>
                {inspected.arms
                  .map(
                    (end) =>
                      Math.hypot(
                        end[0] - inspected.xy[0],
                        end[1] - inspected.xy[1],
                      ).toFixed(1) + " ft",
                  )
                  .join(" + ")}{" "}
                drawn
              </span>
              <span>Heads {inspected.heads.map((h) => h.id).join(", ")}</span>
              <span>Plan XY ({inspected.xy.join(", ")}) ft</span>
            </>
          ) : travel ? (
            <>
              <small>Exploring</small>
              <strong>{travel === "fly" ? "Flying" : "Walking"}</strong>
              <span>
                {travel === "fly"
                  ? "Space up · C down · F to walk"
                  : "5 ft 6 in eye height · F to fly"}
              </span>
              <span>R to return to the start</span>
            </>
          ) : (
            <>
              <small>{sheet ? "Sheet " + sheet + " · TxDOT" : area}</small>
              <strong>
                {view === "Pole A" && mode === "existing"
                  ? "Before pole A"
                  : title}
              </strong>
              {mode === "split" ? (
                <span>Drag to compare both layouts</span>
              ) : mode === "changes" ? (
                <>
                  <span className="key">
                    <b>− Existing</b> <b>+ Proposed</b>
                  </span>
                  <span>Equipment on proposed pavement</span>
                  {view === "Southbound" && summaries[0]}
                  {view === "Northbound" && summaries[1]}
                </>
              ) : (
                <span>{description}</span>
              )}
            </>
          )}
        </aside>
        {light !== "day" && (
          <div className="night-note">
            Illustrative {light === "night" ? "night lighting" : "low sun"}
            {showFilm && damp && " · Damp pavement"}
          </div>
        )}
        {photo ? (
          <div className="credits">
            <a href={"https://www.mapillary.com/app/?pKey=" + photo}>
              graharg · Mapillary
            </a>{" "}
            · cropped ·{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/">
              CC BY-SA 4.0
            </a>
          </div>
        ) : (
          (close || view === "Overview") && (
            <a
              className="credits"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap contributors · USGS · USDA
            </a>
          )
        )}
        {!close && !photo && mode !== "split" && !measuring && (
          <button
            className="labels"
            aria-pressed={labels}
            onClick={() => {
              viewer.current?.toggleLabels(!labels);
              setLabels(!labels);
            }}
          >
            Labels
          </button>
        )}
        <nav aria-label="Camera">
          {primary.map((v) => cameraButton(v))}
          <button
            aria-expanded={expanded}
            aria-controls="extra"
            aria-pressed={more.includes(view) && !travel}
            onClick={() => expand(!expanded)}
          >
            More ▴
          </button>
          <div id="extra" hidden={!expanded}>
            {groups.map(([label, entries]) => (
              <div role="group" aria-label={label} key={label}>
                <small>{label}</small>
                {entries.map((v) => cameraButton(v, true))}
              </div>
            ))}
          </div>
        </nav>
      </section>
      <footer>
        <span>
          {photo
            ? "Photo registration is approximate · Select a camera to leave"
            : (close
                ? "WASD to move · Drag or arrows to look"
                : "Select a pole · Drag to orbit · Right-drag or arrows to pan · " +
                  (measuring || sheet || picked
                    ? "WASD to pan"
                    : "WASD to walk")) +
              " · Scroll or ± to zoom" +
              (help ? "" : " · H for controls") +
              (previewAllowed ? " · Hold V for Existing" : "")}
        </span>
        <span className="disclaimer">
          {demo ? "Illustrative animation" : "Static signals"} · For
          illustration only
        </span>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
