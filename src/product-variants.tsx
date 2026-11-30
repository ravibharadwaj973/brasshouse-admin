import { useRef, useState, type DragEvent } from "react";
import { photoLimit, photoTypes, type ProductVariant } from "./api";
import { MediaPreview } from "./product-media";

type VariantPhoto = { file: File } | { url: string } | null;
export type VariantDraft = { id: string; size: string; design: string; price: string; originalPrice: string; stock: string; photo?: VariantPhoto };

export function variantDrafts(variants: ProductVariant[] = []): VariantDraft[] {
  return variants.map(({ id, size, design, price, originalPrice, stock, image }) => ({
    id, size: size ?? "", design: design ?? "", price: String(price),
    originalPrice: originalPrice == null ? "" : String(originalPrice), stock: String(stock),
    ...(image ? { photo: { url: image } } : {}),
  }));
}

function VariantPhotoField({ variant, number, disabled, onChange }: {
  variant: VariantDraft;
  number: number;
  disabled: boolean;
  onChange: (photo: VariantPhoto) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const photo = variant.photo;
  const helpId = "variant-photo-" + variant.id;

  function choose(files: FileList | null) {
    if (disabled || !files?.length) return;
    const file = files[0];
    if (files.length !== 1 || !file.size || !photoTypes.some((type) => type === file.type)) {
      setError("Choose one JPEG, PNG, or WebP photo.");
      return;
    }
    if (file.size > photoLimit) {
      setError("Choose a photo that is 8 MB or smaller.");
      return;
    }
    setError("");
    onChange({ file });
  }

  function drag(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    if (!disabled) setDragging(true);
  }

  return <div className="wide">
    <div className="photo-drop" data-dragging={dragging} onDragEnter={drag} onDragOver={drag}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }} onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        choose(event.dataTransfer.files);
      }}>
      {photo && <MediaPreview item={{ id: variant.id, kind: "image", ...photo }}/>}
      <div className="photo-copy">
        <p>Variant photo (optional)</p>
        <p className="field-help" id={helpId}>Drag one JPEG, PNG, or WebP here. Up to 8 MB.</p>
        {photo && "file" in photo && <p className="photo-filename">{photo.file.name}</p>}
        <input ref={input} type="file" accept={photoTypes.join(",")} hidden onChange={(event) => {
          choose(event.currentTarget.files);
          event.currentTarget.value = "";
        }}/>
        <div className="photo-actions">
          <button className="secondary" type="button" aria-describedby={helpId}
            aria-label={(photo ? "Replace photo for variant " : "Choose photo for variant ") + number}
            onClick={() => input.current?.click()}>{photo ? "Replace photo" : "Choose photo"}</button>
          {photo && <button className="secondary" type="button" aria-label={"Remove photo for variant " + number}
            onClick={() => { setError(""); onChange(null); }}>Remove photo</button>}
        </div>
      </div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}

export default function ProductVariants({ variants, onChange, disabled }: {
  variants: VariantDraft[];
  onChange: (variants: VariantDraft[]) => void;
  disabled: boolean;
}) {
  function edit(id: string, changes: Partial<Omit<VariantDraft, "id">>) {
    onChange(variants.map((variant) => variant.id === id ? { ...variant, ...changes } : variant));
  }

  return <fieldset className="wide variant-editor" disabled={disabled}>
    <legend>Product variants</legend>
    <p className="field-help">Add one row per size, design, or combination. Each variant has its own price and stock.</p>
    {variants.map((variant, index) => <fieldset className="variant-row" key={variant.id}>
      <legend>Variant {index + 1}</legend>
      <div className="form-grid">
        <label>Size<input value={variant.size} onChange={(event) => edit(variant.id, { size: event.target.value })} maxLength={80} placeholder="e.g. Large" required={!variant.design.trim()}/></label>
        <label>Design<input value={variant.design} onChange={(event) => edit(variant.id, { design: event.target.value })} maxLength={80} placeholder="e.g. Hammered brass"/></label>
        <label>Current price (₹)<input type="number" value={variant.price} onChange={(event) => edit(variant.id, { price: event.target.value })} min={1} max={10000000} required/></label>
        <label>Original price (₹, optional)<input type="number" value={variant.originalPrice} onChange={(event) => edit(variant.id, { originalPrice: event.target.value })} min={1} max={10000000}/></label>
        <label>Stock<input type="number" value={variant.stock} onChange={(event) => edit(variant.id, { stock: event.target.value })} min={0} max={1000000} required/></label>
        <VariantPhotoField variant={variant} number={index + 1} disabled={disabled} onChange={(photo) => edit(variant.id, { photo })}/>
      </div>
      <button className="secondary" type="button" aria-label={"Remove variant " + (index + 1)}
        onClick={() => onChange(variants.filter(({ id }) => id !== variant.id))}>Remove variant</button>
    </fieldset>)}
    <button className="secondary" type="button" disabled={variants.length >= 50} onClick={() => onChange([
      ...variants, { id: crypto.randomUUID(), size: "", design: "", price: "", originalPrice: "", stock: "0" },
    ])}>Add variant</button>
  </fieldset>;
}
