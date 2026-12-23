"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { genderHex, type TreeData } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

const NODE_W = 214;
const NODE_H = 104;
const GAP_X = 30;
const UNIT_GAP = 58;
const GAP_Y = 120;
const PAD = 64;
const CX = NODE_W / 2;

type View = { tx: number; ty: number; scale: number };
type Pos = { x: number; y: number };

const STEP_X = 24;
const STEP_Y = 20;

export function TreeCanvas({
  data,
  intercasteHex,
  onPick,
  moveMode = false,
  onNudge,
}: {
  data: TreeData;
  intercasteHex: string;
  onPick: (id: number) => void;
  moveMode?: boolean;
  onNudge?: (id: number, x: number, y: number) => void;
}) {
  const { t, theme } = usePrefs();
  const palette =
    theme === "light"
      ? {
          frame: "#ffffff",
          frameBorder: "rgba(15,30,20,0.28)",
          dot: "rgba(20,60,35,0.16)",
          nodeAlive: "#ffffff",
          nodeDead: "#eceff0",
          stroke: "rgba(15,30,20,0.35)",
          name: "#0d1f15",
          meta: "#2f4038",
          tiny: "#465a50",
          edge: "#2f5a42",
          dead: "#8a8f94",
          tool: "#f4f7f4",
        }
      : {
          frame: "#000000",
          frameBorder: "rgba(255,255,255,0.18)",
          dot: "rgba(255,255,255,0.10)",
          nodeAlive: "#0b0b0b",
          nodeDead: "#0e0e0e",
          stroke: "rgba(255,255,255,0.22)",
          name: "#f2f7f3",
          meta: "#a7b3ac",
          tiny: "#8a998f",
          edge: "#7f9d8b",
          dead: "#6b7075",
          tool: "#0b0b0b",
        };

  const [view, setView] = useState<View>({ tx: 0, ty: 0, scale: 1 });
  const [selected, setSelected] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);

  useEffect(() => {
    setCollapsed(new Set());
    setSelected(null);
    setView({ tx: 0, ty: 0, scale: 1 });
  }, [data]);

  const nodeById = useMemo(() => {
    const map = new Map<number, TreeData["nodes"][number]>();
    for (const node of data.nodes) map.set(node.id, node);
    return map;
  }, [data.nodes]);

  // parent -> children, for branch collapse.
  const childrenOf = useMemo(() => {
    const map = new Map<number, number[]>();
    for (const edge of data.edges) {
      if (edge.rel_type !== "parent_child") continue;
      const list = map.get(edge.from_id) ?? [];
      if (!list.includes(edge.to_id)) list.push(edge.to_id);
      map.set(edge.from_id, list);
    }
    return map;
  }, [data.edges]);

  const descendantsOf = (id: number): Set<number> => {
    const out = new Set<number>();
    const stack = [...(childrenOf.get(id) ?? [])];
    while (stack.length) {
      const current = stack.pop()!;
      if (out.has(current) || current === id) continue;
      out.add(current);
      stack.push(...(childrenOf.get(current) ?? []));
    }
    return out;
  };

  const hidden = useMemo(() => {
    const out = new Set<number>();
    for (const id of collapsed) for (const d of descendantsOf(id)) out.add(d);
    return out;
  }, [collapsed, childrenOf]);

  const visibleNodes = useMemo(
    () => data.nodes.filter((n) => !hidden.has(n.id)),
    [data.nodes, hidden]
  );

  const visibleEdges = useMemo(
    () =>
      data.edges.filter(
        (e) => !hidden.has(e.from_id) && !hidden.has(e.to_id)
      ),
    [data.edges, hidden]
  );

  const layout = useMemo(() => {
    const byGen = new Map<number, typeof visibleNodes>();
    for (const n of visibleNodes) {
      const list = byGen.get(n.generation) ?? [];
      list.push(n);
      byGen.set(n.generation, list);
    }
    const gens = [...byGen.keys()].sort((a, b) => a - b);
    const partner = new Map<number, number>();
    for (const edge of visibleEdges) {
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
      const rowW =
        units.reduce((sum, u) => sum + u.width, 0) + Math.max(0, units.length - 1) * UNIT_GAP;
      maxRowW = Math.max(maxRowW, rowW);
    }

    for (let pass = 0; pass < 3; pass += 1) {
      for (const gen of gens) {
        const units = makeUnits(gen);
        for (const unit of units) {
          const parentXs: number[] = [];
          for (const id of unit.ids) {
            for (const edge of visibleEdges) {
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
        const rowW =
          units.reduce((sum, u) => sum + u.width, 0) + Math.max(0, units.length - 1) * UNIT_GAP;
        let x = PAD;
        for (const unit of units) {
          for (const id of unit.ids) {
            const node = nodeById.get(id);
            pos.set(id, {
              x: x + (node?.x_offset || 0),
              y: PAD + gen * (NODE_H + GAP_Y) + (node?.y_offset || 0),
            });
            x += NODE_W + GAP_X;
          }
          x += UNIT_GAP - GAP_X;
        }
      }
    }

    const canvasW = maxRowW + PAD * 2;
    const canvasH = Math.max(1, gens.length) * (NODE_H + GAP_Y) + PAD * 2;
    return { pos, canvasW, canvasH };
  }, [visibleNodes, visibleEdges, nodeById]);

  const zoom = (factor: number) =>
    setView((v) => ({ ...v, scale: Math.min(2.2, Math.max(0.4, v.scale * factor)) }));

  // Keep text readable: it grows a little as the tree shrinks.
  const fontScale = Math.max(0.85, Math.min(1.45, 1 / view.scale));
  const fs = (size: number) => Number((size * fontScale).toFixed(2));

  const spouseLines = useMemo(() => {
    const out: {
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      divorced: boolean;
      intercaste: boolean;
    }[] = [];
    visibleEdges.forEach((edge, idx) => {
      if (edge.rel_type !== "spouse") return;
      const a = layout.pos.get(edge.from_id);
      const b = layout.pos.get(edge.to_id);
      if (!a || !b) return;
      const left = a.x <= b.x ? a : b;
      const right = a.x <= b.x ? b : a;
      out.push({
        key: `sp-${idx}`,
        x1: left.x + NODE_W,
        y1: left.y + NODE_H / 2,
        x2: right.x,
        y2: right.y + NODE_H / 2,
        color: edge.is_divorced ? "#f87171" : edge.is_intercaste ? intercasteHex : palette.edge,
        divorced: Boolean(edge.is_divorced),
        intercaste: Boolean(edge.is_intercaste),
      });
    });
    return out;
  }, [visibleEdges, layout, intercasteHex, palette.edge]);

  // Orthogonal child routing: one bus line per parent set, children drop down.
  const childRoutes = useMemo(() => {
    const groups = new Map<string, { parents: number[]; children: number[]; adopted: boolean }>();
    for (const edge of visibleEdges) {
      if (edge.rel_type !== "parent_child") continue;
      const child = layout.pos.get(edge.to_id);
      if (!child) continue;
      const key = `${edge.to_id}`;
      const group = groups.get(key) ?? { parents: [], children: [], adopted: false };
      if (!group.parents.includes(edge.from_id)) group.parents.push(edge.from_id);
      if (!group.children.includes(edge.to_id)) group.children.push(edge.to_id);
      group.adopted = group.adopted || edge.is_adopted;
      groups.set(key, group);
    }

    // Merge children that share the same parents, so they share one bus line.
    const merged = new Map<
      string,
      { parents: number[]; children: number[]; adopted: boolean; busY: number }
    >();
    for (const group of groups.values()) {
      const parentPos = group.parents
        .map((id) => layout.pos.get(id))
        .filter(Boolean) as Pos[];
      if (parentPos.length === 0) continue;
      const pKey = [...group.parents].sort((a, b) => a - b).join(",");
      const entry =
        merged.get(pKey) ??
        ({ parents: group.parents, children: [], adopted: false, busY: 0 } as {
          parents: number[];
          children: number[];
          adopted: boolean;
          busY: number;
        });
      for (const childId of group.children) {
        if (!entry.children.includes(childId)) entry.children.push(childId);
      }
      entry.adopted = entry.adopted || group.adopted;
      entry.busY = Math.max(...parentPos.map((p) => p.y + NODE_H)) + 30;
      merged.set(pKey, entry);
    }
    return [...merged.entries()].map(([key, group]) => {
      const parentPos = group.parents
        .map((id) => layout.pos.get(id))
        .filter(Boolean) as Pos[];
      const childPos = group.children
        .map((id) => layout.pos.get(id))
        .filter(Boolean) as Pos[];
      if (parentPos.length === 0 || childPos.length === 0) return null;
      const busY = group.busY;
      const xs = [
        ...parentPos.map((p) => p.x + CX),
        ...childPos.map((c) => c.x + CX),
      ];
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const path = [
        ...parentPos.map((p) => `M ${p.x + CX} ${p.y + NODE_H} V ${busY}`),
        `M ${minX} ${busY} H ${maxX}`,
        ...childPos.map((c) => `M ${c.x + CX} ${busY} V ${c.y}`),
      ].join(" ");
      return { key, path, adopted: group.adopted };
    });
  }, [visibleEdges, layout]);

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

      {moveMode && (
        <div
          className="absolute left-3 top-3 z-10 space-y-2 rounded-xl border p-2.5 text-xs backdrop-blur"
          style={{ backgroundColor: palette.frame, borderColor: palette.frameBorder, color: palette.meta }}
        >
          <p className="font-semibold" style={{ color: palette.name }}>
            {selected ? nodeById.get(selected)?.name : t("tree.move_pick")}
          </p>
          <div className="flex items-center gap-1">
            <button type="button" className="btn-outline px-2 py-1" disabled={!selected}
              onClick={() => selected && nudge(selected, 0, -STEP_Y)} aria-label={t("tree.move_up")}>↑</button>
            <button type="button" className="btn-outline px-2 py-1" disabled={!selected}
              onClick={() => selected && nudge(selected, 0, STEP_Y)} aria-label={t("tree.move_down")}>↓</button>
            <button type="button" className="btn-outline px-2 py-1" disabled={!selected}
              onClick={() => selected && nudge(selected, -STEP_X, 0)} aria-label={t("tree.move_left")}>←</button>
            <button type="button" className="btn-outline px-2 py-1" disabled={!selected}
              onClick={() => selected && nudge(selected, STEP_X, 0)} aria-label={t("tree.move_right")}>→</button>
            <button type="button" className="btn-outline px-2 py-1" disabled={!selected}
              onClick={() => selected && nudge(selected, 0, 0, true)} aria-label={t("tree.move_reset")}>⟳</button>
          </div>
          {selected && (
            <p className="text-[10.5px]">
              x {nodeById.get(selected)?.x_offset ?? 0} · y {nodeById.get(selected)?.y_offset ?? 0}
            </p>
          )}
        </div>
      )}

      <div
        ref={wrapRef}
        className="select-none cursor-grab touch-pan-y overflow-auto active:cursor-grabbing"
        style={{
          maxHeight: "78vh",
          backgroundImage: `radial-gradient(circle, ${palette.dot} 1px, transparent 1px)`,
          backgroundSize: "28px 28px",
        }}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty };
          (e.target as Element).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          setView((v) => ({ ...v, tx: d.tx + (e.clientX - d.x), ty: d.ty + (e.clientY - d.y) }));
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
          width={layout.canvasW}
          height={layout.canvasH}
          viewBox={`0 0 ${layout.canvasW} ${layout.canvasH}`}
          role="group"
          aria-label={t("tree.title")}
        >
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.scale})`}>
            {spouseLines.map((line) => (
              <g key={line.key}>
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke={line.color}
                  strokeWidth={line.divorced ? 2.4 : line.intercaste ? 3 : 2}
                  strokeDasharray={line.divorced || line.intercaste ? "7 5" : undefined}
                />
                {line.divorced && (
                  <g stroke={line.color} strokeWidth={2.4}>
                    <line x1={(line.x1 + line.x2) / 2 - 6} y1={line.y1 - 7} x2={(line.x1 + line.x2) / 2 + 1} y2={line.y1 + 4} />
                    <line x1={(line.x1 + line.x2) / 2 + 1} y1={line.y1 - 7} x2={(line.x1 + line.x2) / 2 + 8} y2={line.y1 + 4} />
                  </g>
                )}
              </g>
            ))}

            {childRoutes.map(
              (route) =>
                route && (
                  <path
                    key={`pc-${route.key}`}
                    d={route.path}
                    fill="none"
                    stroke={palette.edge}
                    strokeWidth={1.7}
                    strokeLinejoin="miter"
                    strokeDasharray={route.adopted ? "6 5" : undefined}
                  />
                )
            )}

            {visibleNodes.map((node) => {
              const p = layout.pos.get(node.id);
              if (!p) return null;
              const tone = genderHex(node.gender);
              const dead = !node.is_alive;
              const isRoot =
                data.family.root_member_id === node.id || (data.head_ids ?? []).includes(node.id);
              const childCount = (childrenOf.get(node.id) ?? []).length;
              const isCollapsed = collapsed.has(node.id);
              const isSelected = selected === node.id;
              const title = [
                `${node.name} ${node.surname}`.trim(),
                node.village,
                `${t("tree.generation_short")} ${node.generation + 1}`,
                node.dob ? `${t("member.dob")}: ${node.dob}` : "",
                dead ? t("member.deceased") : t("member.alive"),
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <g
                  key={node.id}
                  transform={`translate(${p.x} ${p.y})`}
                  opacity={dead ? 0.62 : 1}
                  tabIndex={0}
                  role="link"
                  aria-label={title}
                  className={moveMode ? "cursor-pointer" : "cursor-pointer outline-none"}
                  onClick={() => {
                    if (moveMode) {
                      setSelected(node.id);
                      return;
                    }
                    onPick(node.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (moveMode) setSelected(node.id);
                      else onPick(node.id);
                    }
                  }}
                >
                  <title>{title}</title>
                  <rect
                    x={0}
                    y={0}
                    width={NODE_W}
                    height={NODE_H}
                    rx={10}
                    fill={dead ? palette.nodeDead : palette.nodeAlive}
                    stroke={isSelected ? "#4ade80" : dead ? palette.dead : palette.stroke}
                    strokeWidth={isSelected ? 2.6 : 1.4}
                    strokeDasharray={dead ? "5 4" : undefined}
                  />
                  <rect x={0} y={0} width={5} height={NODE_H} rx={2.5} fill={dead ? palette.dead : tone} />

                  {isRoot && (
                    <text x={NODE_W - 14} y={16} fontSize={fs(11)} fill="#4ade80" textAnchor="middle" fontWeight={700}>
                      ★
                    </text>
                  )}
                  {node.relation_unknown && (
                    <text x={NODE_W - 32} y={16} fontSize={fs(11)} fill="#fbbf24" textAnchor="middle">
                      ⚑
                    </text>
                  )}

                  <text
                    x={14}
                    y={24}
                    fontSize={fs(15)}
                    fontWeight={700}
                    fill={dead ? palette.meta : palette.name}
                  >
                    {node.name.length > 18 ? node.name.slice(0, 17) + "…" : node.name}
                  </text>
                  <text x={14} y={42} fontSize={fs(11.5)} fill={dead ? palette.dead : palette.meta}>
                    {[node.surname, node.village].filter(Boolean).join(" · ").slice(0, 28) || "—"}
                  </text>
                  {node.married_from && (
                    <text x={14} y={60} fontSize={fs(10.5)} fill={dead ? palette.dead : "#3f8f63"}>
                      ⌂ {node.married_from.slice(0, 22)}
                    </text>
                  )}
                  {node.married_to && (
                    <text x={14} y={node.married_from ? 76 : 60} fontSize={fs(10.5)} fill={dead ? palette.dead : "#c0568d"}>
                      → {node.married_to.slice(0, 22)}
                    </text>
                  )}

                  <text x={14} y={NODE_H - 8} fontSize={fs(9.5)} fill={palette.tiny} letterSpacing={0.6}>
                    {t("tree.generation_short").toUpperCase()} {node.generation + 1}
                    {node.birth_order ? ` · #${node.birth_order}` : ""}
                  </text>
                  <text x={NODE_W - 12} y={NODE_H - 8} fontSize={fs(11)} textAnchor="end" fill={dead ? palette.dead : palette.tiny}>
                    {dead ? "†" : "✿"}
                    {node.is_adopted ? ` · ${t("member.adopted")}` : ""}
                  </text>

                  {childCount > 0 && (
                    <g
                      transform={`translate(${CX} ${NODE_H + 13})`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCollapsed((prev) => {
                          const next = new Set(prev);
                          if (next.has(node.id)) next.delete(node.id);
                          else next.add(node.id);
                          return next;
                        });
                      }}
                    >
                      <rect x={-20} y={-9} width={40} height={18} rx={9} fill={palette.frame} stroke={palette.stroke} strokeWidth={1.2} />
                      <text x={0} y={4} fontSize={fs(10.5)} textAnchor="middle" fill={palette.meta}>
                        {isCollapsed ? `+${childCount}` : `−${childCount}`}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );

  function nudge(id: number, dx: number, dy: number, reset = false) {
    const node = nodeById.get(id);
    if (!node || !onNudge) return;
    if (reset) {
      onNudge(id, 0, 0);
      return;
    }
    onNudge(id, (node.x_offset || 0) + dx, (node.y_offset || 0) + dy);
  }
}
