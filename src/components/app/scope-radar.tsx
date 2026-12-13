"use client";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import type { DimensionScore } from "@/lib/scoring";

export function ScopeRadar({ dimensions, onSelect, dark = false, selected }: { dimensions: DimensionScore[]; onSelect?: (d: DimensionScore["dimension"]) => void; dark?: boolean; selected?: DimensionScore["dimension"] }) {
  const data = dimensions.map((d) => ({ key: d.dimension, label: d.label, score: d.score }));
  return (
    <div className="h-[340px] w-full" role="img" aria-label={`Radar chart of scope clarity: ${dimensions.map((d) => `${d.label} ${d.score}%`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="70%" margin={{ top: 14, right: 56, bottom: 14, left: 56 }}>
          <PolarGrid stroke={dark ? "rgba(255,255,255,0.12)" : "#e9ded5"} />
          <PolarAngleAxis
            dataKey="label"
            tick={(props: { x?: number | string; y?: number | string; payload?: { value: string; index: number }; textAnchor?: string }) => {
              const { x = 0, y = 0, payload, textAnchor } = props;
              const d = dimensions[payload?.index ?? 0];
              return (
                <g transform={`translate(${x},${y})`} style={{ cursor: onSelect ? "pointer" : undefined }} onClick={() => onSelect?.(d.dimension)}>
                  <text textAnchor={textAnchor as "start" | "middle" | "end"} fill={dark ? (d.dimension === selected ? "#EBD6BD" : "rgba(255,255,255,0.9)") : "#291d20"} fontSize={13} fontWeight={600} dy={-2}>
                    {payload?.value}
                  </text>
                  <text textAnchor={textAnchor as "start" | "middle" | "end"} fill={dark ? "rgba(255,255,255,0.5)" : "#796d6a"} fontSize={11.5} fontFamily="IBM Plex Mono, monospace" dy={14}>
                    {d.score}%
                  </text>
                </g>
              );
            }}
          />
          <PolarRadiusAxis domain={[0, 100]} tickCount={5} tick={false} axisLine={false} />
          <Tooltip
            formatter={(v) => [`${v}%`, "Clarity"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #e9ded5", fontSize: 12.5, boxShadow: "0 12px 32px -8px rgba(16,17,22,.18)" }}
          />
          <Radar dataKey="score" stroke={dark ? "#C78C86" : "#95504a"} strokeWidth={2} fill="#c78c86" fillOpacity={dark ? 0.32 : 0.22} dot={{ r: 4, fill: dark ? "#EBD6BD" : "#95504a", strokeWidth: 0 }} isAnimationActive animationDuration={700} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
