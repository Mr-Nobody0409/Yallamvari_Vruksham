"use client";

import Link from "next/link";
import type { PathResult, PathStep } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";

function stepLabel(step: PathStep, t: (k: string) => string): string {
  if (step.rel_type === "spouse") return t("rel.spouse_of");
  if (step.rel_type === "child_parent") return t("rel.child_of");
  return t("rel.parent_of");
}

export function PathView({ result }: { result: PathResult }) {
  const { t, intercasteHex } = usePrefs();

  if (!result.found) {
    return (
      <div className="card border-amber-200 bg-amber-50 text-sm text-amber-800">
        {result.note || t("rel.no_path")}
      </div>
    );
  }

  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">{t("rel.result")}</h3>
        <span className="chip">
          {result.hops} {t("rel.hops")}
        </span>
      </div>
      {result.note && <p className="mb-3 text-sm text-slate-500">{result.note}</p>}
      <ol className="space-y-2">
        {result.nodes.map((node, i) => {
          const step = result.steps[i];
          return (
            <li key={`${node.id}-${i}`}>
              <Link href={`/members/${node.id}`} className="text-sm font-semibold text-indigo-700 hover:underline">
                {node.name} {node.surname}
              </Link>
              {node.village && <span className="ml-2 text-xs text-slate-500">{node.village}</span>}
              {step && (
                <div className="mt-1 flex flex-wrap items-center gap-2 pl-4 text-xs text-slate-600">
                  <span className="text-slate-400">↳ {stepLabel(step, t)}</span>
                  {step.rel_type !== "spouse" && <span className="text-slate-400">→</span>}
                  {step.is_intercaste && (
                    <span
                      className="rounded-full px-2 py-0.5 font-semibold text-white"
                      style={{ backgroundColor: intercasteHex }}
                    >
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
        <p className="mt-3 text-xs text-slate-500">
          {t("tree.legend_intercaste")} · {t("rel.intercaste_tag")}
        </p>
      )}
    </div>
  );
}
