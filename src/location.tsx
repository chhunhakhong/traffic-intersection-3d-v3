import { type Ref, useState } from "react";
import bridge from "../data/bridge.json";
import curbs from "../data/curbs.json";
import { roadFt } from "./finishes";

const { west, south, width, height } = roadFt;
const grass = curbs.grass
  .flat()
  .map((ring) => "M" + ring.map(([x, y]) => x + "," + -y).join(" ") + "Z")
  .join("");
const [east, north] = bridge.axis;

// The marker follows camera updates directly, without rendering the UI each frame.
export function LocationInset({
  marker,
  visible,
  left,
  jump,
}: {
  marker: Ref<SVGGElement>;
  visible: boolean;
  left: boolean;
  jump: (xFt: number, yFt: number) => void;
}) {
  const [open, setOpen] = useState(
    () => matchMedia("(min-width: 900px) and (min-height: 650px)").matches,
  );
  return (
    <div hidden={!visible} className={"inset" + (left ? " left" : "")}>
      <button
        aria-expanded={open}
        aria-label="Location map"
        onClick={() => setOpen(!open)}
      >
        <span>
          Location <b>{open ? "−" : "+"}</b>
        </span>
      </button>
      <svg
        onClick={(e) => {
          const svg = e.currentTarget;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            svg.getScreenCTM()!.inverse(),
          );
          jump(p.x, -p.y);
        }}
        style={{ display: open ? "block" : "none" }}
        viewBox={[west, -south - height, width, height].join(" ")}
        aria-hidden="true"
      >
        <title>Click to jump here</title>
        <path fill="#24443e" fillRule="evenodd" d={grass} />
        <path
          stroke="#25384a"
          strokeWidth={bridge.widthFt}
          d={`M${east * 400},${-north * 400} L${-east * 400},${north * 400}`}
        />
        <path
          stroke="#92a6ac"
          strokeDasharray="20 12"
          strokeWidth="4"
          d={`M${east * 400},${-north * 400} L${-east * 400},${north * 400}`}
        />
        <g fill="#fff" fontSize="47" textAnchor="middle">
          <text x="-282" y="-150">
            SB
          </text>
          <text x="317" y="190">
            NB
          </text>
          <text x="505" y="-130">
            N
          </text>
          <path d="M505 -210 l-18 34 18 -7 18 7Z" />
        </g>
        <g ref={marker} fill="#ffcb64">
          <path d="M0 0 L-62 -113 Q0 -145 62 -113Z" opacity=".48" />
          <path
            d="M0 -57 L-25 24 0 13 25 24Z"
            stroke="#101e2b"
            strokeWidth="8"
          />
        </g>
      </svg>
    </div>
  );
}
