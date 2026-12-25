import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { money } from "./shared.jsx";

const compact = n => n.toLocaleString("vi-VN", { notation: "compact" });

export default function SalesChart({ items }) {
  return (
    <ResponsiveContainer width="100%" height={275} minWidth={0}>
      <BarChart data={items} margin={{ top: 16, right: 10, bottom: 8 }}>
        <XAxis
          dataKey="label"
          stroke="#716B75"
          tick={{ fill: "#24213D", fontSize: 12 }}
          tickFormatter={text => text.length > 12 ? text.slice(0, 11) + "…" : text}
        />
        <YAxis
          width={68}
          stroke="#716B75"
          tick={{ fill: "#24213D", fontSize: 12 }}
          tickFormatter={compact}
        />
        <Tooltip
          formatter={money}
          contentStyle={{
            backgroundColor: "#FFFAF5",
            border: "1px solid #DED1C5",
            borderRadius: "6px",
            color: "#212156",
          }}
        />
        <Bar dataKey="netRevenueVnd" name="Doanh thu ròng" fill="#A52C20" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
