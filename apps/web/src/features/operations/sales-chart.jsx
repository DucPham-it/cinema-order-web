import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { money } from "./shared.jsx";

const compact = n => n.toLocaleString("vi-VN", { notation: "compact" });

export default function SalesChart({ items }) {
  return (
    <ResponsiveContainer width="100%" height={275} minWidth={0}>
      <BarChart data={items} margin={{ top: 16, right: 10, bottom: 8 }}>
        <XAxis dataKey="label" tickFormatter={text => text.length > 12 ? text.slice(0, 11) + "…" : text} />
        <YAxis width={68} tickFormatter={compact} />
        <Tooltip formatter={money} />
        <Bar dataKey="netRevenueVnd" name="Doanh thu ròng" fill="#145787" radius={[4,4,0,0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
