import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import signals from "../data/signals.json";
import { loadSite, type Condition } from "./site";
import {
  createViewer,
  views,
  isPerspective,
  type View,
  type Display,
} from "./viewer";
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
const modes = ["existing", "proposed", "changes"] as const;
const query = new URLSearchParams(location.search);
const initial = views.find((v) => v === query.get("view")) ?? "Pole A";
const phase = modes.find((m) => m === query.get("layout")) ?? "proposed";
const primary: View[] = [
  "Pole A",
  "WB stop",
  "SB stop",
  "Crosswalk",
  "Island",
  "Southbound",
  "Northbound",
  "Overview",
  "Plan",
];
const more = views.filter((v) => !primary.includes(v));
type Selected = { condition: Condition; id: string };

function App() {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null);
  const [mode, setMode] = useState<Display>(phase);
  const [view, setView] = useState<View>(initial);
  const [status, setStatus] = useState("Loading plans…");
  const [labels, setLabels] = useState(true);
  const [selected, select] = useState<Selected | null>(null);
  const [expanded, expand] = useState(false);
  const [area, title, note] = captions[view];
  const wide = view === "Plan" || view === "Overview";
  const close = isPerspective(view);
  const inspected =
    selected && signals[selected.condition].find((p) => p.id === selected.id);
  const poles = signals[mode === "existing" ? "existing" : "proposed"];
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
        const scene = createViewer(host.current!, site, (condition, id) =>
          select({ condition, id }),
        );
        viewer.current = scene;
        scene.goto(initial);
        if (phase !== "proposed") scene.show(phase);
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
    const url = new URL(location.href);
    url.searchParams.set("layout", mode);
    url.searchParams.set("view", view);
    history.replaceState(null, "", url);
  }, [mode, view]);
  function cameraButton(v: View) {
    return (
      <button
        key={v}
        disabled={!!status}
        aria-pressed={view === v}
        onClick={() => {
          setView(v);
          select(null);
          expand(false);
          viewer.current?.goto(v);
        }}
      >
        {v}
      </button>
    );
  }
  return (
    <main
      className={mode}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          expand(false);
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
              aria-pressed={m === mode}
              onClick={() => {
                setMode(m);
                select(null);
                expand(false);
                viewer.current?.show(m);
              }}
            >
              {m}
            </button>
          ))}
        </nav>
      </header>
      <section>
        <div ref={host} className="stage" />
        {status && <output>{status}</output>}
        <aside aria-live="polite">
          {inspected && selected ? (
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
          ) : (
            <>
              <small>{area}</small>
              <strong>
                {view === "Pole A" && mode === "existing"
                  ? "Before pole A"
                  : title}
              </strong>
              {mode === "changes" ? (
                <>
                  <span className="key">
                    <b>− Existing</b> <b>+ Proposed</b>
                  </span>
                  <span>Equipment on proposed pavement</span>
                </>
              ) : (
                <span>{description}</span>
              )}
            </>
          )}
        </aside>
        {close ? (
          <a
            className="credits"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap contributors · USGS · USDA
          </a>
        ) : (
          <button
            className="labels"
            aria-pressed={labels}
            onClick={() => {
              viewer.current?.toggleLabels(!labels);
              setLabels(!labels);
              select(null);
            }}
          >
            Labels
          </button>
        )}
        <nav aria-label="Camera">
          {primary.map(cameraButton)}
          <button
            aria-expanded={expanded}
            aria-controls="extra"
            aria-pressed={more.includes(view)}
            onClick={() => expand(!expanded)}
          >
            More ▴
          </button>
          <div id="extra" hidden={!expanded}>
            {more.map(cameraButton)}
          </div>
        </nav>
      </section>
      <footer>
        <span>
          {!close && "Select a pole · "}Drag to orbit · Right-drag to pan ·
          Scroll to zoom
        </span>
        <span className="disclaimer">
          Static signals · For illustration only
        </span>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
