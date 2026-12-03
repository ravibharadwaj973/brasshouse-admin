import { useEffect, useState } from "react";
import { api } from "./api";

type Day = {
  date: string; visitors: number; pageViews: number; cartVisitors: number; cartAdds: number;
  placed: number; delivered: number; cancelled: number; activeSeconds: number;
};

type AnalyticsReport = {
  daily: Day[];
  totals: Omit<Day, "date" | "activeSeconds"> & { sessions: number; averageSeconds: number; longestSeconds: number };
  products: { id: string; name: string; views: number; viewers: number; cartAdds: number }[];
};

const counts = new Intl.NumberFormat("en-IN");
const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const showDate = (date: string) => dateLabel.format(new Date(date + "T00:00:00Z"));
function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return (hours ? hours + "h " : "") + (minutes ? minutes + "m " : "") + Math.round(seconds % 60) + "s";
}

export default function Analytics({ refresh, onUnauthorized }: { refresh: number; onUnauthorized: (error: unknown) => void }) {
  const [days, setDays] = useState("30");
  const [report, setReport] = useState<AnalyticsReport>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setReport(undefined);
    setError("");
    void api<AnalyticsReport>("admin/analytics?days=" + days, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setReport(data); })
      .catch((problem: Error) => {
        if (controller.signal.aborted) return;
        if (problem.name === "Unauthorized") onUnauthorized(problem);
        else setError(problem.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [days, refresh, onUnauthorized]);

  const peak = report?.daily.reduce<Day | undefined>((highest, row) => !highest || row.visitors >= highest.visitors ? row : highest, undefined);
  const total = report?.totals;
  const cards = total ? [
    ["Unique browsers", counts.format(total.visitors)],
    ["Page views", counts.format(total.pageViews)],
    ["Browsers that added to bag", counts.format(total.cartVisitors)],
    ["Bag additions", counts.format(total.cartAdds)],
    ["Orders placed", counts.format(total.placed)],
    ["Orders delivered", counts.format(total.delivered)],
    ["Orders cancelled", counts.format(total.cancelled)],
    ["Average active time per session", total.sessions ? duration(total.averageSeconds) : "—"],
  ] : [];

  return <section className="section" aria-labelledby="analytics-title">
    <div className="title-row analytics-heading">
      <h2 id="analytics-title">Storefront analytics</h2>
      <label>Period<select value={days} onChange={(event) => setDays(event.target.value)}>
        <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
      </select></label>
    </div>
    {loading && <p role="status">Loading analytics…</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {report && total && <>
      <dl className="sales-totals">{cards.map(([label, value]) => <div className="surface" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="field-help">Visitors are estimated from browsers. Active time counts visible browsing and pauses after inactivity. Order totals come from the order database.</p>
      {peak && peak.visitors > 0 && <p><strong>Busiest day</strong> {showDate(peak.date)} · {counts.format(peak.visitors)} visitors</p>}
      {total.sessions > 0 && <p><strong>Longest active session</strong> {duration(total.longestSeconds)} · {counts.format(total.sessions)} tracked sessions</p>}
      {!total.visitors && <p className="surface empty">Traffic data will appear as shoppers visit the updated storefront.</p>}

      <h3 id="daily-traffic">Daily traffic and orders</h3>
      <p className="field-help">Dates use India time. Delivered and cancelled orders are grouped by the date they were placed.</p>
      <div className="surface listing analytics-table" tabIndex={0} role="region" aria-labelledby="daily-traffic"><table>
        <thead><tr><th scope="col">Date</th><th scope="col">Visitors</th><th scope="col">Page views</th><th scope="col">Bag visitors</th>
          <th scope="col">Bag adds</th><th scope="col">Orders placed</th><th scope="col">Delivered</th><th scope="col">Cancelled</th><th scope="col">Avg. active per visitor</th></tr></thead>
        <tbody>{[...report.daily].reverse().map((row) => <tr key={row.date}>
          <th scope="row"><time dateTime={row.date}>{showDate(row.date)}</time></th>
          <td><span className="analytics-visitor-count">{counts.format(row.visitors)}
            {peak && peak.visitors > 0 && <span className="analytics-bar" aria-hidden="true">
              <span style={{ width: row.visitors / peak.visitors * 100 + "%" }}/>
            </span>}
          </span></td>
          <td>{counts.format(row.pageViews)}</td><td>{counts.format(row.cartVisitors)}</td><td>{counts.format(row.cartAdds)}</td>
          <td>{counts.format(row.placed)}</td><td>{counts.format(row.delivered)}</td><td>{counts.format(row.cancelled)}</td>
          <td>{row.visitors ? duration(Math.round(row.activeSeconds / row.visitors)) : "—"}</td>
        </tr>)}</tbody>
      </table></div>

      <h3 id="product-traffic">Most viewed products</h3>
      {!report.products.length ? <p className="surface empty">Product activity will appear here after shoppers open product pages or add items to their bags.</p>
        : <div className="surface listing analytics-table" tabIndex={0} role="region" aria-labelledby="product-traffic"><table>
          <thead><tr><th scope="col">Product</th><th scope="col">Product page views</th><th scope="col">Unique viewers</th><th scope="col">Bag additions</th></tr></thead>
          <tbody>{report.products.map((product) => <tr key={product.id}>
            <th scope="row">{product.name}</th><td>{counts.format(product.views)}</td><td>{counts.format(product.viewers)}</td><td>{counts.format(product.cartAdds)}</td>
          </tr>)}</tbody>
        </table></div>}
    </>}
  </section>;
}
