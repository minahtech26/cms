import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export const CHART_COLORS = ["#2563eb", "#14b8a6", "#38bdf8", "#8b5cf6", "#f59e0b", "#10b981", "#f43f5e"];

const tooltipStyle = {
  background: "var(--app-card)",
  border: "1px solid var(--app-line)",
  borderRadius: 12,
  boxShadow: "0 20px 40px -20px rgba(7,15,32,.35)",
  fontSize: 12,
  color: "var(--app-ink)",
  padding: "8px 12px",
};

const axis = {
  tick: { fill: "var(--app-muted)", fontSize: 10.5 },
  axisLine: false as const,
  tickLine: false as const,
};

export function AreaTrend({
  data,
  height = 240,
  dataKey = "attendance",
  label = "Attendance",
  color = "#2563eb",
}: {
  data: Record<string, string | number>[];
  height?: number;
  dataKey?: string;
  label?: string;
  color?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id={`area-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...axis} />
        <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} {...axis} width={40} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "var(--app-line-strong)" }} formatter={(value) => [`${value}%`, label]} />
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={2.4}
          fill={`url(#area-${dataKey})`}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function GroupedBars({
  data,
  height = 260,
  series,
}: {
  data: Record<string, string | number>[];
  height?: number;
  series: { key: string; label: string; color: string }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }} barGap={2}>
        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="name" {...axis} />
        <YAxis {...axis} width={36} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--app-elevated)" }} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, color: "var(--app-muted)", paddingTop: 8 }} />
        {series.map((item) => (
          <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} radius={[5, 5, 0, 0]} maxBarSize={22} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({
  data,
  height = 210,
  innerRadius = 58,
  outerRadius = 82,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number; color?: string }[];
  height?: number;
  innerRadius?: number;
  outerRadius?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={innerRadius} outerRadius={outerRadius} paddingAngle={3} stroke="none">
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={entry.color ?? CHART_COLORS[index % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
      {centerValue ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-extrabold tracking-tight text-ink">{centerValue}</span>
          {centerLabel ? <span className="text-[9.5px] font-semibold tracking-wide text-muted uppercase">{centerLabel}</span> : null}
        </div>
      ) : null}
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1.5 px-1">
        {data.map((entry, index) => (
          <div key={entry.name} className="flex items-center gap-1.5 text-[11px] text-muted">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: entry.color ?? CHART_COLORS[index % CHART_COLORS.length] }} />
            <span className="truncate">{entry.name}</span>
            <span className="ml-auto font-semibold text-ink">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBars({
  data,
  height = 250,
  color = "#2563eb",
  max = 100,
  suffix = "%",
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  max?: number;
  suffix?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="4 4" horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" domain={[0, max]} tickFormatter={(value) => `${value}${suffix}`} {...axis} />
        <YAxis type="category" dataKey="label" width={92} {...axis} tick={{ fill: "var(--app-muted)", fontSize: 10.5 }} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--app-elevated)" }} formatter={(value) => [`${value}${suffix}`, "Value"]} />
        <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} maxBarSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PerformanceLine({
  data,
  height = 230,
}: {
  data: { label: string; percentage: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...axis} />
        <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} {...axis} width={40} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, "Average"]} />
        <Line type="monotone" dataKey="percentage" stroke="#0f766e" strokeWidth={2.4} dot={{ r: 3, fill: "#0f766e", strokeWidth: 0 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function RadialBars({
  data,
  height = 210,
}: {
  data: { name: string; value: number; fill: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadialBarChart data={data} innerRadius="28%" outerRadius="100%" startAngle={90} endAngle={-270} barSize={10}>
        <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
        <RadialBar background={{ fill: "var(--app-elevated)" }} dataKey="value" cornerRadius={6} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, "Score"]} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, color: "var(--app-muted)" }} />
      </RadialBarChart>
    </ResponsiveContainer>
  );
}
