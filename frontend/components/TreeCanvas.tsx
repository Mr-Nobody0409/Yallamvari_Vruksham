"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { genderHex, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

const NODE_W = 168;
const NODE_H = 148;
const GAP_X = 34;
const GAP_Y = 104;
const PAD = 56;
const R = 30;
const CX = NODE_W / 2;
const CY = 38;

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
  const { t } = usePrefs();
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

  const partnerOrder = (rel: TreeData["edges"][number]) => {
    const a = data.nodes.find((n) => n.id === rel.from_id);
    const female = a ? a.gender === "female" : false;
    const n = rel.spouse_order || 0;
    if (!n) return "";
    return female ? `H${n}` : `W${n}`;
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#08100b]/85 shadow-2xl">
      <div className="absolute right-3 top-3 z-10 flex gap-1 rounded-xl border border-white/10 bg-[#08100b]/90 p-1 backdrop-blur">
        <button type="button" className="btn-ghost px-2.5 text-[#a1a8b5]" onClick={() => zoom(1.2)} aria-label={t("tree.zoom_in")}>
          +
        </button>
        <button type="button" className="btn-ghost px-2.5 text-[#a1a8b5]" onClick={() => zoom(0.8)} aria-label={t("tree.zoom_out")}>
          −
        </button>
        <button
          type="button"
          className="btn-ghost px-2 text-xs text-[#a1a8b5]"
          onClick={() => setView({ tx: 0, ty: 0, scale: 1 })}
          aria-label={t("tree.reset")}
        >
          ⟳
        </button>
      </div>
      <div
        ref={wrapRef}
        className="cursor-grab touch-none select-none active:cursor-grabbing"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(74,222,128,0.10) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: 0 };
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
          style={{ height: Math.min(720, Math.max(440, layout.canvasH)) }}
          role="img"
          aria-label="Family tree"
        >
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
            {data.edges.map((edge, idx) => {
              const a = layout.pos.get(edge.from_id);
              const b = layout.pos.get(edge.to_id);
              if (!a || !b) return null;
              if (edge.rel_type === "parent_child") {
                const x1 = a.x + CX;
                const y1 = a.y + CY + R;
                const x2 = b.x + CX;
                const y2 = b.y + CY - R;
                return (
                  <path
                    key={`pc-${idx}`}
                    d={`M ${x1} ${y1} C ${x1} ${y1 + 46}, ${x2} ${y2 - 46}, ${x2} ${y2}`}
                    fill="none"
                    stroke="#7d9a86"
                    strokeWidth={1.8}
                    strokeDasharray={edge.is_adopted ? "6 5" : undefined}
                  />
                );
              }
              const left = a.x <= b.x ? a : b;
              const right = a.x <= b.x ? b : a;
              const x1 = left.x + CX + R;
              const y1 = left.y + CY;
              const x2 = right.x + CX - R;
              const y2 = right.y + CY;
              const color = edge.is_intercaste ? intercasteHex : "#4ade80";
              const midX = (x1 + x2) / 2;
              const label = partnerOrder(edge);
              return (
                <g key={`sp-${idx}`}>
                  <path
                    d={`M ${x1} ${y1} C ${x1 + 30} ${y1}, ${x2 - 30} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={edge.is_intercaste ? 3 : 2}
                    strokeDasharray={edge.is_intercaste ? "8 5" : undefined}
                  />
                  <circle cx={midX} cy={(y1 + y2) / 2} r={edge.is_intercaste ? 5 : 3} fill={color} />
                  {label && (
                    <text x={midX} y={(y1 + y2) / 2 - 9} fontSize={10} fill={color} textAnchor="middle">
                      {label}
                    </text>
                  )}
                </g>
              );
            })}

            {data.nodes.map((node) => {
              const p = layout.pos.get(node.id);
              if (!p) return null;
              const isRoot = data.family.root_member_id === node.id;
              const tone = genderHex(node.gender);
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
                  {isRoot && (
                    <circle cx={CX} cy={CY} r={R + 4} fill="none" stroke="#4ade80" strokeWidth={1.4} strokeDasharray="3 4" />
                  )}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={R}
                    fill={node.is_alive ? "#0e1a12" : "#121416"}
                    stroke={tone}
                    strokeWidth={3}
                    opacity={node.is_alive ? 1 : 0.8}
                  />
                  <text x={CX} y={CY + 5} fontSize={17} fontWeight={600} fill={tone} textAnchor="middle">
                    {node.name.slice(0, 1).toUpperCase()}
                  </text>
                  <text
                    x={CX + R - 3}
                    y={CY - R + 9}
                    fontSize={13}
                    fill={node.is_alive ? "#4ade80" : "#9ca3af"}
                    textAnchor="middle"
                  >
                    {node.is_alive ? "✿" : "†"}
                  </text>
                  {node.relation_unknown && (
                    <text x={CX - R + 1} y={CY - R + 10} fontSize={12} fill="#fbbf24" textAnchor="middle">
                      ⚑
                    </text>
                  )}
                  <text x={CX} y={84} fontSize={12.5} fontWeight={600} fill="#e8f5ec" textAnchor="middle">
                    {node.name.length > 18 ? node.name.slice(0, 17) + "…" : node.name}
                  </text>
                  <text x={CX} y={99} fontSize={10} fill="#98a0ae" textAnchor="middle">
                    {[node.surname, node.village].filter(Boolean).join(" · ").slice(0, 24) || "—"}
                  </text>
                  {node.married_from && (
                    <text x={CX} y={113} fontSize={9.5} fill="#8fc9a8" textAnchor="middle">
                      ⌂ {node.married_from.slice(0, 22)}
                    </text>
                  )}
                  <text x={CX} y={127} fontSize={8} fill="#6f8a78" letterSpacing={1} textAnchor="middle">
                    GEN {node.generation + 1}
                  </text>
                  {node.is_adopted && (
                    <text x={CX} y={140} fontSize={8.5} fill="#c4b5fd" textAnchor="middle">
                      {t("member.adopted")}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
