"use client";

import Link from "next/link";
import type { PathResult } from "@/lib/api";
import { genderHex } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconRoute } from "./icons";

const BOX_W = 112;
const BOX_H = 44;
const ROW_H = 96;
const COL_W = 136;

const STEP_WORD: Record<string, string> = {
  parent: "Parent",
  child: "Child",
  spouse: "Spouse",
  child_parent: "Parent",
};

/** Show only the chain of the path as a small tree, one row per generation. */
export function PathView({ result }: { result: PathResult }) {
  const { t, intercasteHex, theme } = usePrefs();
  const light = theme === "light";
  const boxFill = light ? "#ffffff" : "#0c1410";
  const edgeFill = light ? "#eef6f0" : "#0f1c13";
  const nameFill = light ? "#16241b" : "#e8f5ec";
  const metaFill = light ? "#5f6b64" : "#98a0ae";

  if (!result.found) {
    return (
      <div className="panel border-amber-500/25 !bg-amber-500/[0.06] text-sm text-amber-200">
        {result.note || t("rel.no_path")}
      </div>
    );
  }

  const levels: number[] = [0];
  let level = 0;
  for (const step of result.steps) {
    if (step.rel_type === "spouse") level += 0;
    else if (step.rel_type === "child_parent") level += 1;
    else level -= 1;
    levels.push(level);
  }
  const top = Math.max(...levels);
  const bottom = Math.min(...levels);
  const rows = top - bottom + 1;
  const width = Math.max(300, result.nodes.length * COL_W);
  const height = rows * ROW_H + 20;

  const points = result.nodes.map((node, i) => {
    const lvl = levels[i] ?? 0;
    return {
      node,
      x: 58 + i * ((width - 116) / Math.max(1, result.nodes.length - 1)),
      y: 26 + (top - lvl) * ROW_H + BOX_H / 2,
    };
  });

  return (
    <div className="panel rise">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="display flex items-center gap-2 text-lg text-[#e6efe9]">
          <IconRoute size={16} className="text-[#4ade80]" />
          {t("rel.result")}
        </h3>
        <span className="chip border-[#4ade80]/30 text-[#4ade80]">
          {result.hops} {t("rel.hops")}
        </span>
      </div>

      {result.relation_phonetic && result.hops > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#4ade80]/25 bg-[#4ade80]/[0.06] px-3.5 py-2.5">
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#7f879a]">{t("rel.relation")}</span>
          <span className="display text-lg text-[#bbf7d0]">{result.relation_phonetic}</span>
          <span className="text-xs text-[#7f879a]">{result.relation_en}</span>
        </div>
      )}

      <div
        className="max-w-xl overflow-x-auto rounded-xl border border-white/8"
        style={{ backgroundColor: light ? "rgba(16,40,25,0.03)" : "rgba(8,16,11,0.7)" }}
      >
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={t("rel.result")}>
          {points.map((point, i) => {
            const next = points[i + 1];
            if (!next) return null;
            const step = result.steps[i];
            const stroke = step?.is_intercaste ? intercasteHex : "#4ade80";
            const midX = (point.x + next.x) / 2;
            const midY = (point.y + next.y) / 2;
            return (
              <g key={`e-${i}`}>
                <line
                  x1={point.x}
                  y1={point.y}
                  x2={next.x}
                  y2={next.y}
                  stroke={stroke}
                  strokeWidth={step?.is_intercaste ? 3 : 2}
                  strokeDasharray={step?.is_intercaste ? "8 5" : undefined}
                />
                <rect
                  x={midX - 25}
                  y={midY - 8}
                  width={50}
                  height={16}
                  rx={8}
                  fill={light ? "#ffffff" : "#0b120e"}
                  stroke={stroke}
                  strokeWidth={1}
                />
                <text x={midX} y={midY + 4} fontSize={9} fill={stroke} textAnchor="middle">
                  {STEP_WORD[step?.rel_type ?? ""] ?? ""}
                </text>
              </g>
            );
          })}

          {points.map(({ node, x, y }, i) => {
            const isEdge = i === 0 || i === points.length - 1;
            const tone = genderHex(node.gender);
            return (
              <g key={node.id} transform={`translate(${x - BOX_W / 2} ${y - BOX_H / 2})`}>
                <rect
                  width={BOX_W}
                  height={BOX_H}
                  rx={10}
                  fill={isEdge ? edgeFill : boxFill}
                  stroke={tone}
                  strokeWidth={isEdge ? 2 : 1.2}
                />
                <text x={9} y={18} fontSize={9.5} fontWeight={600} fill={nameFill}>
                  {(node.name.length > 14 ? node.name.slice(0, 13) + "…" : node.name)}
                </text>
                <text x={9} y={31} fontSize={7.5} fill={metaFill}>
                  {[node.surname, node.village].filter(Boolean).join(" · ").slice(0, 20) || "—"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {result.nodes.map((node, i) => (
          <Link
            key={`${node.id}-${i}`}
            href={`/members/${node.id}`}
            className="chip hover:border-[#4ade80]/40 hover:text-[#4ade80]"
          >
            {node.name} {node.surname}
          </Link>
        ))}
      </div>

    </div>
  );
}
