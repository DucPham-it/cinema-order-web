import { useId } from "react";
import { BarChart, Bar, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { money } from "./shared.jsx";
import { useLanguage } from "../../lib/i18n.js";

const shortLabel = text => /^\d{4}-\d{2}-\d{2}$/.test(text)
  ? text.slice(8) + "/" + text.slice(5, 7)
  : text.length > 14 ? text.slice(0, 13) + "…" : text;

export default function SalesChart({ items }) {
  const { t, locale } = useLanguage();
  const compact = n => Number(n).toLocaleString(locale, { notation: "compact", maximumFractionDigits: 2 });
  const gradient = useId();
  return <div className="report-chart-scroll">
    <div style={{ minWidth: items.length * 78 }}>
    <ResponsiveContainer width="100%" height={275} minWidth={0}>
      <BarChart data={items} margin={{ top: 23, right: 8, left: 8, bottom: 8 }}>
        <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-red, #a52c20)" />
          <stop offset="100%" stopColor="var(--chart-light, #c66b4c)" />
        </linearGradient></defs>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="label" tickFormatter={shortLabel} tickLine={false} axisLine={false}
          tick={{ fill: "var(--muted-ink)", fontSize: 13 }} />
        <YAxis hide />
        <Tooltip formatter={money} contentStyle={{ background: "var(--white)", color: "var(--ink)", borderColor: "var(--line)" }} />
        <Bar dataKey="netRevenueVnd" name={t("Doanh thu ròng")} fill={`url(#${gradient})`}
          radius={[5, 5, 0, 0]} maxBarSize={54} isAnimationActive={false}>
          <LabelList dataKey="netRevenueVnd" position="top" formatter={compact} fill="var(--navy)" fontSize={13} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    </div>
  </div>;
}
