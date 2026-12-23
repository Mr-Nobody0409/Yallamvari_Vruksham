"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { genderHex, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

const NODE_W = 204;
const NODE_H = 190;
const GAP_X = 42;
const UNIT_GAP = 38;
const GAP_Y = 136;
const PAD = 68;
const R = 35;
const CX = NODE_W / 2;
const CY = 43;

type View = { tx: number; ty: number; scale: number };
type Pos = { x: number; y: number };

export function TreeCanvas({
  data,
  intercasteHex,
  onPick,
  arrange = false,
  onMove,
}: {
  data: TreeData;
  intercasteHex: string;
  onPick: (id: number) => void;
  arrange?: boolean;
  onMove?: (id: number, generation: number) => void;
}) {
  const { t, theme } = usePrefs();
  const palette =
    theme === "light"
      ? {
          frame: "#ffffff",
          frameBorder: "rgba(15,40,25,0.12)",
          dot: "rgba(34,197,94,0.22)",
          nodeAlive: "#ffffff",
          nodeDead: "#f1f3f1",
          name: "#13251a",
          meta: "#4f5d55",
          tiny: "#5f7d6a",
          edge: "#587a63",
          band: "rgba(16,40,25,0.04)",
          bandActive: "rgba(34,197,94,0.14)",
          bandBorder: "rgba(16,40,25,0.10)",
          bandActiveBorder: "rgba(34,197,94,0.45)",
          bandText: "#4b6b57",
        }
      : {
          frame: "#08100b",
          frameBorder: "rgba(255,255,255,0.10)",
          dot: "rgba(74,222,128,0.10)",
          nodeAlive: "#0e1a12",
          nodeDead: "#121416",
          name: "#e8f5ec",
          meta: "#98a0ae",
          tiny: "#6f8a78",
          edge: "#7d9a86",
          band: "rgba(255,255,255,0.025)",
          bandActive: "rgba(74,222,128,0.10)",
          bandBorder: "rgba(255,255,255,0.05)",
          bandActiveBorder: "rgba(74,222,128,0.35)",
          bandText: "#4d6b57",
        };
  const [view, setView] = useState<View>({ tx: 0, ty: 0, scale: 1 });
  const [dragMember, setDragMember] = useState<{ id: number; gen: number } | null>(null);
  const [hiddenSpouse, setHiddenSpouse] = useState<Set<number>>(new Set());
  const [hiddenChild, setHiddenChild] = useState<Set<number>>(new Set());
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: number } | null>(null);
  const lastMoved = useRef(0);

  useEffect(() => {
    setHiddenSpouse(new Set());
    setHiddenChild(new Set());
    setFocusedId(null);
    setView({ tx: 0, ty: 0, scale: 1 });
  }, [data]);

  const nodeById = useMemo(() => {
    const map = new Map<number, TreeData["nodes"][number]>();
    for (const node of data.nodes) map.set(node.id, node);
    return map;
  }, [data.nodes]);

  const layout = useMemo(() => {
    const byGen = new Map<number, typeof data.nodes>();
    for (const n of data.nodes) {
      const list = byGen.get(n.generation) ?? [];
      list.push(n);
      byGen.set(n.generation, list);
    }
    const gens = [...byGen.keys()].sort((a, b) => a - b);
    const partner = new Map<number, number>();
    for (const edge of data.edges) {
      if (edge.rel_type !== "spouse" || partner.has(edge.from_id) || partner.has(edge.to_id)) continue;
      const a = nodeById.get(edge.from_id);
      const b = nodeById.get(edge.to_id);
      if (a && b && a.generation === b.generation) {
        partner.set(edge.from_id, edge.to_id);
        partner.set(edge.to_id, edge.from_id);
      }
    }

    type Unit = { ids: number[]; width: number; key: number; order: number };
    const makeUnits = (gen: number): Unit[] => {
      const nodes = (byGen.get(gen) ?? []).slice().sort((a, b) => {
        const ao = a.birth_order || 0;
        const bo = b.birth_order || 0;
        if (ao !== bo) return (ao || 999) - (bo || 999);
        return a.id - b.id;
      });
      const seen = new Set<number>();
      const units: Unit[] = [];
      for (const node of nodes) {
        if (seen.has(node.id)) continue;
        const mateId = partner.get(node.id);
        const mate = mateId ? nodes.find((n) => n.id === mateId) : undefined;
        const ids = mate && !seen.has(mate.id) ? [node.id, mate.id] : [node.id];
        ids.forEach((id) => seen.add(id));
        units.push({
          ids,
          width: ids.length * NODE_W + (ids.length - 1) * GAP_X,
          key: node.id,
          order: node.birth_order || 999,
        });
      }
      return units;
    };

    const pos = new Map<number, Pos>();
    let maxRowW = 1;
    for (const gen of gens) {
      const units = makeUnits(gen);
      const rowW = units.reduce((sum, u) => sum + u.width, 0) + Math.max(0, units.length - 1) * UNIT_GAP;
      maxRowW = Math.max(maxRowW, rowW);
    }

    // Place rows, then move each row to sit under its parents. Three passes
    // give a clear, centred tree without a layout library.
    for (let pass = 0; pass < 3; pass += 1) {
      for (const gen of gens) {
        const units = makeUnits(gen);
        for (const unit of units) {
          const parentXs: number[] = [];
          for (const id of unit.ids) {
            for (const edge of data.edges) {
              if (edge.rel_type === "parent_child" && edge.to_id === id) {
                const p = pos.get(edge.from_id);
                if (p) parentXs.push(p.x + CX);
              }
            }
          }
          unit.key = parentXs.length
            ? parentXs.reduce((a, b) => a + b, 0) / parentXs.length
            : Math.min(...unit.ids);
        }
        units.sort(
          (a, b) => a.key - b.key || a.order - b.order || Math.min(...a.ids) - Math.min(...b.ids)
        );
        const rowW = units.reduce((sum, u) => sum + u.width, 0) + Math.max(0, units.length - 1) * UNIT_GAP;
        let x = PAD + (maxRowW - rowW) / 2;
        for (const unit of units) {
          for (const id of unit.ids) {
            pos.set(id, { x, y: PAD + gen * (NODE_H + GAP_Y) });
            x += NODE_W + GAP_X;
          }
          x += UNIT_GAP - GAP_X;
        }
      }
    }

    const canvasH = Math.max(1, gens.length) * (NODE_H + GAP_Y) + PAD * 2;
    return { pos, canvasW: maxRowW + PAD * 2, canvasH };
  }, [data, nodeById]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      // A plain wheel or swipe must scroll the page. Only Ctrl/⌘ + wheel (and
      // a trackpad pinch) zooms the tree.
      if (!e.ctrlKey && !e.metaKey) return;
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
    const a = nodeById.get(rel.from_id);
    const female = a ? a.gender === "female" : false;
    const n = rel.spouse_order || 0;
    if (!n) return "";
    return female ? `H${n}` : `W${n}`;
  };

  // One branch per child. Two parents share a middle branch, so the line does
  // not look like it comes from only the mother or only the father.
  const childLines = useMemo(() => {
    const byChild = new Map<number, number[]>();
    for (const edge of data.edges) {
      if (edge.rel_type !== "parent_child") continue;
      const list = byChild.get(edge.to_id) ?? [];
      list.push(edge.from_id);
      byChild.set(edge.to_id, list);
    }
    return byChild;
  }, [data.edges]);

  const hiddenCount = hiddenSpouse.size + hiddenChild.size;
  const generations = useMemo(
    () => [...new Set(data.nodes.map((n) => n.generation))].sort((a, b) => a - b),
    [data.nodes]
  );

  const generationAt = (clientY: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const localY = (clientY - rect.top - view.ty) / view.scale;
    return Math.max(0, Math.round((localY - PAD - CY) / (NODE_H + GAP_Y)));
  };

  return (
    <div
      className="relative overflow-hidden rounded-2xl border shadow-2xl"
      style={{ backgroundColor: palette.frame, borderColor: palette.frameBorder }}
    >
      <div
        className="absolute right-3 top-3 z-10 flex gap-1 rounded-xl border p-1 backdrop-blur"
        style={{ backgroundColor: palette.frame, borderColor: palette.frameBorder }}
      >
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
      {hiddenCount > 0 && (
        <button
          type="button"
          className="absolute left-3 top-3 z-10 chip border-[#4ade80]/40 text-[#4ade80]"
          onClick={() => {
            setHiddenSpouse(new Set());
            setHiddenChild(new Set());
          }}
        >
          {t("tree.show_all")} ({hiddenCount})
        </button>
      )}
      <div
        ref={wrapRef}
        className={`select-none active:cursor-grabbing ${
          arrange ? "cursor-grab touch-none" : "cursor-grab touch-pan-y"
        }`}
        style={{
          backgroundImage: `radial-gradient(circle, ${palette.dot} 1px, transparent 1px)`,
          backgroundSize: "26px 26px",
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
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <svg
          width="100%"
          viewBox={`0 0 ${layout.canvasW} ${layout.canvasH}`}
          style={{ height: Math.min(760, Math.max(460, layout.canvasH)) }}
          role="group"
          aria-label={t("tree.title")}
        >
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
            {data.edges.map((edge, idx) => {
              if (edge.rel_type === "parent_child") return null;
              const a = layout.pos.get(edge.from_id);
              const b = layout.pos.get(edge.to_id);
              if (!a || !b || hiddenSpouse.has(idx)) return null;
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
                  <path
                    d={`M ${x1} ${y1} C ${x1 + 30} ${y1}, ${x2 - 30} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    className="cursor-pointer"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setHiddenSpouse((prev) => new Set(prev).add(idx));
                    }}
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

            {[...childLines.entries()].map(([childId, parentIds]) => {
              if (hiddenChild.has(childId)) return null;
              const child = layout.pos.get(childId);
              if (!child) return null;
              const parentPos = parentIds.map((id) => layout.pos.get(id)).filter(Boolean) as Pos[];
              if (parentPos.length === 0) return null;
              const startX =
                parentPos.reduce((sum, p) => sum + p.x + CX, 0) / parentPos.length;
              const startY =
                parentPos.reduce((sum, p) => sum + p.y + CY + R, 0) / parentPos.length;
              const x2 = child.x + CX;
              const y2 = child.y + CY - R;
              const d = `M ${startX} ${startY} C ${startX} ${startY + 54}, ${x2} ${y2 - 54}, ${x2} ${y2}`;
              return (
                <g key={`pc-${childId}`}>
                  {parentPos.length > 1 && (
                    <circle cx={startX} cy={startY} r={3.4} fill={palette.edge} />
                  )}
                  <path
                    d={d}
                    fill="none"
                    stroke={palette.edge}
                    strokeWidth={1.9}
                    strokeDasharray={data.edges.some((e) => e.rel_type === "parent_child" && e.to_id === childId && e.is_adopted) ? "6 5" : undefined}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    className="cursor-pointer"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setHiddenChild((prev) => new Set(prev).add(childId));
                    }}
                  />
                </g>
              );
            })}

            {arrange &&
              generations.map((gen) => (
                <g key={`band-${gen}`}>
                  <rect
                    x={0}
                    y={PAD + gen * (NODE_H + GAP_Y) - CY + 6}
                    width={layout.canvasW}
                    height={NODE_H + GAP_Y - CY - 6}
                    fill={dragMember?.gen === gen ? palette.bandActive : palette.band}
                    stroke={dragMember?.gen === gen ? palette.bandActiveBorder : palette.bandBorder}
                  />
                  <text x={10} y={PAD + gen * (NODE_H + GAP_Y) + 6} fontSize={11} fill={palette.bandText}>
                    {t("tree.generation_short").toUpperCase()} {gen + 1}
                  </text>
                </g>
              ))}

            {data.nodes.map((node) => {
              const p = layout.pos.get(node.id);
              if (!p) return null;
              const dragging = dragMember?.id === node.id;
              const offsetY = dragging ? (dragMember.gen - node.generation) * (NODE_H + GAP_Y) : 0;
              const isRoot =
                data.family.root_member_id === node.id || (data.head_ids ?? []).includes(node.id);
              const tone = genderHex(node.gender);
              return (
                <g
                  key={node.id}
                  transform={`translate(${p.x} ${p.y + offsetY})`}
                  className={`outline-none ${arrange ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
                  opacity={dragging ? 0.92 : 1}
                  tabIndex={0}
                  role="link"
                  aria-label={`${[node.name, node.surname].filter(Boolean).join(" ")}, ${t(
                    "tree.generation_short"
                  )} ${node.generation + 1}`}
                  onFocus={() => setFocusedId(node.id)}
                  onBlur={() => setFocusedId((id) => (id === node.id ? null : id))}
                  onKeyDown={(e) => {
                    if (arrange) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onPick(node.id);
                    }
                  }}
                  onClick={() => {
                    if (arrange) return;
                    if (lastMoved.current < 5) onPick(node.id);
                    lastMoved.current = 0;
                  }}
                  onPointerDown={(e) => {
                    if (!arrange) return;
                    e.stopPropagation();
                    try {
                      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                    } catch {
                      /* synthetic event without a live pointer */
                    }
                    setDragMember({ id: node.id, gen: node.generation });
                  }}
                  onPointerMove={(e) => {
                    if (!arrange || !dragging) return;
                    const gen = generationAt(e.clientY);
                    if (gen !== dragMember?.gen) setDragMember({ id: node.id, gen });
                  }}
                  onPointerUp={() => {
                    if (!arrange || !dragging) return;
                    const target = dragMember.gen;
                    setDragMember(null);
                    if (target !== node.generation) onMove?.(node.id, target);
                  }}
                >
                  {focusedId === node.id && (
                    <circle
                      cx={CX}
                      cy={CY}
                      r={R + 8}
                      fill="none"
                      stroke="#22c55e"
                      strokeWidth={2.5}
                    />
                  )}
                  {isRoot && (
                    <>
                      <circle cx={CX} cy={CY} r={R + 4} fill="none" stroke="#4ade80" strokeWidth={1.4} strokeDasharray="3 4" />
                      <text x={CX} y={CY - R - 12} fontSize={9} fill="#4ade80" textAnchor="middle" fontWeight={700}>
                        ★ {t("member.head").toUpperCase()}
                      </text>
                    </>
                  )}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={R}
                    fill={node.is_alive ? palette.nodeAlive : palette.nodeDead}
                    stroke={tone}
                    strokeWidth={3}
                    opacity={node.is_alive ? 1 : 0.8}
                  />
                  <text x={CX} y={CY + 6} fontSize={19} fontWeight={700} fill={tone} textAnchor="middle">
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
                  <text x={CX} y={100} fontSize={15} fontWeight={600} fill={palette.name} textAnchor="middle">
                    {node.name.length > 18 ? node.name.slice(0, 17) + "…" : node.name}
                  </text>
                  <text x={CX} y={120} fontSize={12} fill={palette.meta} textAnchor="middle">
                    {[node.surname, node.village].filter(Boolean).join(" · ").slice(0, 26) || "—"}
                  </text>
                  {node.married_from && (
                    <text x={CX} y={138} fontSize={11} fill="#3f8f63" textAnchor="middle">
                      ⌂ {node.married_from.slice(0, 22)}
                    </text>
                  )}
                  {node.married_to && (
                    <text x={CX} y={155} fontSize={11} fill="#c0568d" textAnchor="middle">
                      → {node.married_to.slice(0, 22)}
                    </text>
                  )}
                  <text x={CX} y={172} fontSize={9.5} fill={palette.tiny} letterSpacing={0.7} textAnchor="middle">
                    {t("tree.generation_short").toUpperCase()} {node.generation + 1}
                    {node.birth_order ? ` · #${node.birth_order}` : ""}
                  </text>
                  {node.is_adopted && (
                    <text x={CX} y={186} fontSize={10} fill="#7c5cd6" textAnchor="middle">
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
