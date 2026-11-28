import { useState } from "react";
import { money, type Product } from "./api";

export default function Sales({ products, deliveredOrders }: { products: Product[]; deliveredOrders: number }) {
  const [sort, setSort] = useState("points");
  const ordered = products.map((product) => ({
    product,
    points: product.salesPoints ?? 0,
    revenue: product.deliveredRevenue ?? 0,
  })).sort((a, b) => b.points - a.points || a.product.name.localeCompare(b.product.name));

  let rank = 0;
  const rows = ordered.map((row, index) => {
    if (row.points > 0 && row.points !== ordered[index - 1]?.points) rank = index + 1;
    return { ...row, rank: row.points > 0 ? rank : undefined };
  });
  if (sort === "revenue") rows.sort((a, b) => b.revenue - a.revenue);
  if (sort === "name") rows.sort((a, b) => a.product.name.localeCompare(b.product.name));

  const units = ordered.reduce((sum, row) => sum + row.points, 0);
  const revenue = ordered.reduce((sum, row) => sum + row.revenue, 0);
  return <section className="section" aria-labelledby="sales-title">
    <h2 id="sales-title">Sales performance</h2>
    <p>Each delivered unit earns its product one sales point.</p>
    <dl className="sales-totals">
      <div className="surface"><dt>Delivered orders</dt><dd>{deliveredOrders.toLocaleString("en-IN")}</dd></div>
      <div className="surface"><dt>Units sold</dt><dd>{units.toLocaleString("en-IN")}</dd></div>
      <div className="surface"><dt>Delivered sales</dt><dd>{money(revenue)}</dd></div>
    </dl>
    <div className="sales-title"><h3>Product rankings</h3><label>Sort by
      <select value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="points">Sales points</option>
        <option value="revenue">Delivered sales</option>
        <option value="name">Product name</option>
      </select>
    </label></div>
    {units === 0 && <p>Rankings appear once products have been delivered.</p>}
    <div className="surface listing"><table>
      <thead><tr><th scope="col">Rank</th><th scope="col">Product</th><th scope="col">Sales points</th><th scope="col">Delivered sales</th></tr></thead>
      <tbody>{rows.map(({ product, points, revenue, rank }) => <tr key={product.id}>
        <td>{rank ?? "—"}</td>
        <th scope="row">{product.name}</th>
        <td>{points.toLocaleString("en-IN")}</td>
        <td>{money(revenue)}</td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}
