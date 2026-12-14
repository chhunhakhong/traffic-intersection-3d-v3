import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import signals from "../data/signals.json";
import { loadSite, type Condition } from "./site";
import { createViewer, views, type View } from "./viewer";
import "./style.css";

function App() {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null);
  const [mode, setMode] = useState<Condition>("proposed");
  const [view, setView] = useState<View>("Overview");
  const [status, setStatus] = useState("Loading plans…");
  const poles = signals[mode];
  useEffect(() => {
    let active = true;
    loadSite()
      .then((site) => {
        if (!active) return;
        viewer.current = createViewer(host.current!, site);
        viewer.current.goto("Overview");
        viewer.current.show("proposed");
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
  return (
    <main className={mode}>
      <header>
        <div>
          <small>HARRIS COUNTY, TX &nbsp; / &nbsp; 0720-03-153</small>
          <h1>
            SH 249 <i>×</i> Spring Cypress Rd
          </h1>
        </div>
        <nav>
          {(["existing", "proposed"] as const).map((m) => (
            <button
              key={m}
              disabled={!!status}
              aria-pressed={m === mode}
              onClick={() => {
                setMode(m);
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
        <aside>
          <b>{poles.length} mast poles</b> ·{" "}
          {poles.flatMap((p) => p.heads).length} vehicle heads
        </aside>
        <nav>
          {views.map((v) => (
            <button
              key={v}
              disabled={!!status}
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                viewer.current?.goto(v);
              }}
            >
              {v}
            </button>
          ))}
        </nav>
      </section>
      <footer>
        <span>Drag to orbit · Right-drag to pan · Scroll to zoom</span>Concept
        preview · For illustration only
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
