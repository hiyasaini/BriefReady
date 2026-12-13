"use client";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ClarityLevel } from "@/lib/scoring";

const COLOR: Record<ClarityLevel, string> = { high: "#5F9E7C", partial: "#D6A24E", low: "#A94F48", insufficient: "#796d6a" };

export function ClarityBars({ data }: { data: Array<{ name: string; score: number; level: ClarityLevel }> }) {
  return (
    <div className="w-full" style={{ height: Math.max(120, data.length * 40 + 20) }} role="img" aria-label={`Scope clarity by project: ${data.map((d) => `${d.name} ${d.score}%`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }} barCategoryGap={10}>
          <XAxis type="number" domain={[0, 100]} hide />
          <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 12.5 }} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} formatter={(v) => [`${v}%`, "Clarity"]} contentStyle={{ borderRadius: 8, border: "1px solid #e9ded5", fontSize: 12.5 }} />
          <Bar dataKey="score" radius={[4, 4, 4, 4]} background={{ fill: "rgba(255,255,255,0.06)", radius: 4 }} label={{ position: "right", fill: "rgba(255,255,255,0.75)", fontSize: 12, formatter: (v: unknown) => `${v}%` }}>
            {data.map((d, i) => <Cell key={i} fill={COLOR[d.level]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
