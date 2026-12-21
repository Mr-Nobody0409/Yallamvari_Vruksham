"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TreeData } from "@/lib/api";

const NODE_W = 176;
const NODE_H = 64;
const GAP_X = 36;
const GAP_Y = 110;
const PAD = 50;

type View = { tx: number; ty: number; scale: number };

export function TreeCanvas({
  data,
  intercasteHex,
  onPick,
}: {
  data: TreeData;
  intercasteHex: string;
  onPick: (id: number) => void;
}) {
  const [view, setView] = useState<View>({ tx: 0, ty: 0, scale: 1 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: number } | null>(null);
  const lastMoved = useRef(0);

  const layout = useMemo(() => {
    const byGen = new Map<number, typeof data.nodes>();
    for (const n of data.nodes) {
      const list = byGen.get(n.generation) ?? [];
      list.push(n);
      byGen.set(n.generation, list);
    }
    const gens = [...byGen.keys()].sort((a, b) => a - b);
    let maxCount = 1;
    byGen.forEach((list) => (maxCount = Math.max(maxCount, list.length)));
    const totalW = maxCount * (NODE_W + GAP_X) - GAP_X;
    const pos = new Map<number, { x: number; y: number }>();
    for (const gen of gens) {
      const list = (byGen.get(gen) ?? []).slice().sort((a, b) => a.id - b.id);
      const rowW = list.length * (NODE_W + GAP_X) - GAP_X;
      const startX = PAD + (totalW - rowW) / 2;
      list.forEach((n, i) => {
        pos.set(n.id, { x: startX + i * (NODE_W + GAP_X), y: PAD + gen * (NODE_H + GAP_Y) });
      });
    }
    const canvasH = (gens.length || 1) * (NODE_H + GAP_Y) + PAD * 2;
    return { pos, canvasW: totalW + PAD * 2, canvasH };
  }, [data.nodes]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      setView((v) => ({
        ...v,
        scale: Math.min(2.5, Math.max(0.3, v.scale * (e.deltaY < 0 ? 1.1 : 0.9))),
      }));
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  const zoom = (factor: number) =>
    setView((v) => ({ ...v, scale: Math.min(2.5, Math.max(0.3, v.scale * factor)) }));

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="absolute right-3 top-3 z-10 flex gap-1">
        <button type="button" className="btn-outline bg-white px-2.5" onClick={() => zoom(1.2)} aria-label="Zoom in">
          +
        </button>
        <button type="button" className="btn-outline bg-white px-2.5" onClick={() => zoom(0.8)} aria-label="Zoom out">
          −
        </button>
        <button
          type="button"
          className="btn-outline bg-white text-xs"
          onClick={() => setView({ tx: 0, ty: 0, scale: 1 })}
        >
          ⟳
        </button>
      </div>
      <div
        ref={wrapRef}
        className="cursor-grab touch-none select-none active:cursor-grabbing"
        style={{
          backgroundImage:
            "radial-gradient(circle, #e2e8f0 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
        onPointerDown={(e) => {
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            tx: view.tx,
            ty: view.ty,
            moved: 0,
          };
          (e.target as Element).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(dy));
          lastMoved.current = d.moved;
          setView((v) => ({ ...v, tx: d.tx + dx, ty: d.ty + dy }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerLeave={() => {
          drag.current = null;
        }}
      >
        <svg
          width="100%"
          viewBox={`0 0 ${layout.canvasW} ${layout.canvasH}`}
          style={{ height: Math.min(680, Math.max(420, layout.canvasH)) }}
          role="img"
          aria-label="Family tree"
        >
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
            {data.edges.map((edge, idx) => {
              const a = layout.pos.get(edge.from_id);
              const b = layout.pos.get(edge.to_id);
              if (!a || !b) return null;
              if (edge.rel_type === "parent_child") {
                const x1 = a.x + NODE_W / 2;
                const y1 = a.y + NODE_H;
                const x2 = b.x + NODE_W / 2;
                const y2 = b.y;
                return (
                  <path
                    key={`pc-${idx}`}
                    d={`M ${x1} ${y1} C ${x1} ${y1 + 46}, ${x2} ${y2 - 46}, ${x2} ${y2}`}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth={2}
                  />
                );
              }
              const left = a.x <= b.x ? a : b;
              const right = a.x <= b.x ? b : a;
              const x1 = left.x + NODE_W;
              const y1 = left.y + NODE_H / 2;
              const x2 = right.x;
              const y2 = right.y + NODE_H / 2;
              const color = edge.is_intercaste ? intercasteHex : "#0ea5e9";
              const midX = (x1 + x2) / 2;
              return (
                <g key={`sp-${idx}`}>
                  <path
                    d={`M ${x1} ${y1} C ${x1 + 30} ${y1}, ${x2 - 30} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={edge.is_intercaste ? 3.5 : 2}
                    strokeDasharray={edge.is_intercaste ? "8 5" : undefined}
                  />
                  <circle cx={midX} cy={(y1 + y2) / 2} r={edge.is_intercaste ? 5 : 3} fill={color} />
                </g>
              );
            })}

            {data.nodes.map((node) => {
              const p = layout.pos.get(node.id);
              if (!p) return null;
              const isRoot = data.family.root_member_id === node.id;
              return (
                <g
                  key={node.id}
                  transform={`translate(${p.x} ${p.y})`}
                  className="cursor-pointer"
                  onClick={() => {
                    if (lastMoved.current < 5) onPick(node.id);
                    lastMoved.current = 0;
                  }}
                >
                  <rect
                    width={NODE_W}
                    height={NODE_H}
                    rx={10}
                    fill="white"
                    stroke={isRoot ? "#4f46e5" : "#cbd5e1"}
                    strokeWidth={isRoot ? 2.5 : 1.5}
                  />
                  <text x={12} y={25} fontSize={13} fontWeight={600} fill="#0f172a">
                    {node.name.length > 18 ? node.name.slice(0, 17) + "…" : node.name}
                  </text>
                  <text x={12} y={43} fontSize={11} fill="#64748b">
                    {[node.surname, node.village].filter(Boolean).join(" · ").slice(0, 24) || "—"}
                  </text>
                  <text x={12} y={57} fontSize={9} fill="#94a3b8">
                    G{node.generation + 1}
                  </text>
                  {isRoot && <text x={NODE_W - 20} y={22} fontSize={14} fill="#f59e0b">★</text>}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
