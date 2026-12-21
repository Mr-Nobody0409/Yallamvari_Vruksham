"use client";

import Link from "next/link";
import type { PathResult, PathStep } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { IconRoute } from "./icons";

function stepLabel(step: PathStep, t: (k: string) => string): string {
  if (step.rel_type === "spouse") return t("rel.spouse_of");
  if (step.rel_type === "child_parent") return t("rel.child_of");
  return t("rel.parent_of");
}

export function PathView({ result }: { result: PathResult }) {
  const { t, intercasteHex } = usePrefs();

  if (!result.found) {
    return <div className="panel border-amber-500/25 !bg-amber-500/[0.06] text-sm text-amber-200">{result.note || t("rel.no_path")}</div>;
  }

  return (
    <div className="panel rise">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="display flex items-center gap-2 text-lg text-[#efe7d6]">
          <IconRoute size={16} className="text-[#e7bb6b]" />
          {t("rel.result")}
        </h3>
        <span className="chip border-[#e7bb6b]/30 text-[#e7bb6b]">
          {result.hops} {t("rel.hops")}
        </span>
      </div>
      {result.note && <p className="mb-3 text-sm text-[#8b93a3]">{result.note}</p>}
      <ol className="relative space-y-3 border-l border-dashed border-white/12 pl-5">
        {result.nodes.map((node, i) => {
          const step = result.steps[i];
          return (
            <li key={`${node.id}-${i}`} className="relative">
              <span className="absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full border border-[#e7bb6b]/60 bg-[#0d1016]" />
              <Link href={`/members/${node.id}`} className="text-sm font-semibold text-[#e9e3d6] transition hover:text-[#e7bb6b]">
                {node.name} {node.surname}
              </Link>
              {node.village && <span className="ml-2 text-[11px] text-[#7f879a]">{node.village}</span>}
              {step && (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#98a0ae]">
                  <span className="text-[#6f7787]">↳ {stepLabel(step, t)}</span>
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
