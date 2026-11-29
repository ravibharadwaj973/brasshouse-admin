import type { ProductVariant } from "./api";

export type VariantDraft = { id: string; size: string; design: string; price: string; originalPrice: string; stock: string };

export function variantDrafts(variants: ProductVariant[] = []): VariantDraft[] {
  return variants.map(({ id, size, design, price, originalPrice, stock }) => ({
    id, size: size ?? "", design: design ?? "", price: String(price),
    originalPrice: originalPrice == null ? "" : String(originalPrice), stock: String(stock),
  }));
}

export default function ProductVariants({ variants, onChange, disabled }: {
  variants: VariantDraft[];
  onChange: (variants: VariantDraft[]) => void;
  disabled: boolean;
}) {
  function edit(id: string, key: Exclude<keyof VariantDraft, "id">, value: string) {
    onChange(variants.map((variant) => variant.id === id ? { ...variant, [key]: value } : variant));
  }

  return <fieldset className="wide variant-editor" disabled={disabled}>
    <legend>Product variants</legend>
    <p className="field-help">Add one row per size, design, or combination. Each variant has its own price and stock.</p>
    {variants.map((variant, index) => <fieldset className="variant-row" key={variant.id}>
      <legend>Variant {index + 1}</legend>
      <div className="form-grid">
        <label>Size<input value={variant.size} onChange={(event) => edit(variant.id, "size", event.target.value)} maxLength={80} placeholder="e.g. Large" required={!variant.design.trim()}/></label>
        <label>Design<input value={variant.design} onChange={(event) => edit(variant.id, "design", event.target.value)} maxLength={80} placeholder="e.g. Hammered brass"/></label>
        <label>Current price (₹)<input type="number" value={variant.price} onChange={(event) => edit(variant.id, "price", event.target.value)} min={1} max={10000000} required/></label>
        <label>Original price (₹, optional)<input type="number" value={variant.originalPrice} onChange={(event) => edit(variant.id, "originalPrice", event.target.value)} min={1} max={10000000}/></label>
        <label>Stock<input type="number" value={variant.stock} onChange={(event) => edit(variant.id, "stock", event.target.value)} min={0} max={1000000} required/></label>
      </div>
      <button className="secondary" type="button" aria-label={"Remove variant " + (index + 1)}
        onClick={() => onChange(variants.filter(({ id }) => id !== variant.id))}>Remove variant</button>
    </fieldset>)}
    <button className="secondary" type="button" disabled={variants.length >= 50} onClick={() => onChange([
      ...variants, { id: crypto.randomUUID(), size: "", design: "", price: "", originalPrice: "", stock: "0" },
    ])}>Add variant</button>
  </fieldset>;
}
