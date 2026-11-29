import { useState } from "react";
import { money, type InventoryAction, type Product } from "./api";

const filters = ["All products", "Visible", "Hidden", "Sold out", "Trash"] as const;
type Filter = typeof filters[number];

function status(product: Product) {
  if (product.archivedAt) return "Trash";
  if (!product.stock || product.soldOut) return "Sold out";
  return product.active ? "Visible" : "Hidden";
}

export default function Inventory({ products, pending, editing, onEdit, onAction }: {
  products: Product[];
  pending: boolean;
  editing: boolean;
  onEdit: (product: Product) => void;
  onAction: (product: Product, action: InventoryAction) => Promise<boolean>;
}) {
  const [filter, setFilter] = useState<Filter>("All products");
  const [query, setQuery] = useState("");
  const [confirmTrash, setConfirmTrash] = useState<string>();
  const search = query.trim().toLowerCase();
  const shown = products.filter((product) => {
    const state = status(product);
    return (filter === "All products" ? state !== "Trash" : state === filter)
      && [product.name, product.category, product.subcategory].some((text) => text?.toLowerCase().includes(search));
  });
  const disabled = pending || editing;

  return <>
    <div className="inventory-filters">
      <label>Search products<input type="search" value={query} onChange={(event) => setQuery(event.target.value)}/></label>
      <label>Status<select value={filter} onChange={(event) => { setFilter(event.target.value as Filter); setConfirmTrash(undefined); }}>
        {filters.map((value) => <option key={value}>{value}</option>)}
      </select></label>
    </div>
    {filter === "Trash" && <p>Restore a product to edit it again. Restored products stay hidden until you show them.</p>}
    {!shown.length ? <p className="surface empty">{filter === "Trash" && !search ? "Trash is empty." : "No products match these filters."}</p>
      : <div className="surface listing"><table>
        <thead><tr><th scope="col">Product</th><th scope="col">Position</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
        <tbody>{shown.map((product) => {
          const state = status(product);
          return <tr key={product.id}>
            <th scope="row">{product.name}{product.bestseller && <small className="inventory-bestseller">Bestseller</small>}</th><td>{product.displayPosition ?? "Auto"}</td>
            <td>{[product.category, product.subcategory].filter(Boolean).join(" / ")}</td>
            <td>{money(product.price)}</td><td>{product.stock}</td><td><span className="pill">{state}</span></td>
            <td><div className="inventory-actions">
              {state === "Trash" ? <button type="button" className="secondary" disabled={disabled} onClick={() => void onAction(product, "restore")}>Restore</button>
                : confirmTrash === product.id ? <div className="trash-confirm">
                  <p>Move {product.name} to Trash?</p>
                  <div className="reorder-actions">
                    <button type="button" className="secondary danger" disabled={disabled} onClick={async () => {
                      if (await onAction(product, "trash")) setConfirmTrash(undefined);
                    }}>Move to Trash</button>
                    <button type="button" className="secondary" disabled={disabled} onClick={() => setConfirmTrash(undefined)}>Cancel</button>
                  </div>
                </div> : <>
                  <button type="button" className="secondary" disabled={disabled} onClick={() => onEdit(product)} aria-label={"Edit " + product.name}>{product.stock ? "Edit" : "Restock / edit"}</button>
                  {(state === "Visible" || state === "Hidden") && <button type="button" className="secondary" disabled={disabled} onClick={() => void onAction(product, product.active ? "hide" : "show")}>{product.active ? "Hide" : "Show"}</button>}
                  {(product.stock > 0 || product.soldOut) && <button type="button" className="secondary" disabled={disabled} onClick={() => void onAction(product, product.soldOut ? "clearSoldOut" : "sellOut")}>{product.soldOut ? "Clear sold-out status" : "Mark sold out"}</button>}
                  <button type="button" className="secondary danger" disabled={disabled} onClick={() => setConfirmTrash(product.id)}>Move to Trash</button>
                </>}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>}
  </>;
}
