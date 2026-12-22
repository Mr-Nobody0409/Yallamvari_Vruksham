"use client";

import Link from "next/link";
import type { PathResult, PathStep } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconRoute } from "./icons";

function stepLabel(step: PathStep): string {
  if (step.relation_phonetic) return step.relation_phonetic;
  if (step.rel_type === "spouse") return "Spouse";
  if (step.rel_type === "child_parent") return "Parent";
  return "Child";
}

export function PathView({ result }: { result: PathResult }) {
  const { t, intercasteHex } = usePrefs();

  if (!result.found) {
    return <div className="panel border-amber-500/25 !bg-amber-500/[0.06] text-sm text-amber-200">{result.note || t("rel.no_path")}</div>;
  }

  return (
    <div className="panel rise">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="display flex items-center gap-2 text-lg text-[#e6efe9]">
          <IconRoute size={16} className="text-[#4ade80]" />
          {t("rel.result")}
        </h3>
        <span className="chip border-[#4ade80]/30 text-[#4ade80]">
          {result.hops} {t("rel.hops")}
        </span>
      </div>
      {result.note && <p className="mb-3 text-sm text-[#8b93a3]">{result.note}</p>}
      {result.relation_phonetic && result.hops > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#4ade80]/25 bg-[#4ade80]/[0.06] px-3.5 py-2.5">
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#7f879a]">{t("rel.relation")}</span>
          <span className="display text-lg text-[#bbf7d0]">{result.relation_phonetic}</span>
          <span className="text-sm text-[#8fc9a8]">{result.relation_te}</span>
          <span className="text-xs text-[#7f879a]">{result.relation_en}</span>
        </div>
      )}
      <ol className="relative space-y-3 border-l border-dashed border-white/12 pl-5">
        {result.nodes.map((node, i) => {
          const step = result.steps[i];
          return (
            <li key={`${node.id}-${i}`} className="relative">
              <span className="absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full border border-[#4ade80]/60 bg-[#0d1016]" />
              <Link href={`/members/${node.id}`} className="text-sm font-semibold text-[#e9e3d6] transition hover:text-[#4ade80]">
                {node.name} {node.surname}
              </Link>
              {node.village && <span className="ml-2 text-[11px] text-[#7f879a]">{node.village}</span>}
              {step && (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#98a0ae]">
                  <span className="text-[#8fc9a8]">↳ {stepLabel(step)}</span>
                  {step.rel_type !== "spouse" && <span className="text-[#6f7787]">→</span>}
                  {step.is_intercaste && (
                    <span className="rounded-full px-2 py-0.5 font-semibold text-[#1a1207]" style={{ backgroundColor: intercasteHex }}>
                      {t("rel.intercaste_tag")}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {result.steps.some((s) => s.is_intercaste) && (
        <p className="mt-4 border-t border-white/8 pt-3 text-xs text-[#7f879a]">
          {t("tree.legend_intercaste")} · {t("rel.intercaste_tag")}
        </p>
      )}
    </div>
  );
}
