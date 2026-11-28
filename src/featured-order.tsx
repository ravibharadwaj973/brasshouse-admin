import { useState } from "react";
import type { Product } from "./api";
import { moveListItem, useListDrag } from "./list-drag";

export default function FeaturedOrder({ products, pending, onCancel, onSave }: {
  products: Product[];
  pending: boolean;
  onCancel: () => void;
  onSave: (ordered: Product[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState(products);
  const [announcement, setAnnouncement] = useState("");
  const changed = draft.some((item, index) => item.id !== products[index]?.id);

  function move(from: number, to: number) {
    setDraft(moveListItem(draft, from, to));
    setAnnouncement(draft[from].name + " moved to position " + (to + 1) + ".");
  }
  const drag = useListDrag(move, pending);

  return <section className="surface order-editor" aria-labelledby="featured-order-title">
    <h3 id="featured-order-title">Reorder Featured products</h3>
    <p>Drag by the handle or use the move buttons. Saving assigns positions in this order, including hidden products.</p>
    <p className="visually-hidden" role="status">{announcement}</p>
    <ol className="media-list">
      {draft.map((product, index) => <li key={product.id} {...drag.row(index)}>
        <span {...drag.grip(index)}>⠿</span>
        <div><strong>{index + 1}. {product.name}</strong>{!product.active && <p>Hidden</p>}</div>
        <div className="reorder-actions">
          <button className="secondary" type="button" disabled={pending || index === 0} onClick={() => move(index, index - 1)} aria-label={"Move " + product.name + " earlier"}>Move earlier</button>
          <button className="secondary" type="button" disabled={pending || index === draft.length - 1} onClick={() => move(index, index + 1)} aria-label={"Move " + product.name + " later"}>Move later</button>
        </div>
      </li>)}
    </ol>
    <div className="reorder-actions">
      <button disabled={pending || !changed} onClick={() => onSave(draft)}>Save order</button>
      <button className="secondary" type="button" disabled={pending} onClick={onCancel}>Cancel</button>
    </div>
  </section>;
}
