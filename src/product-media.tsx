import { useEffect, useRef, useState, type DragEvent } from "react";
import { photoLimit, photoTypes, productImage, type ProductMedia } from "./api";
import { moveListItem, useListDrag } from "./list-drag";

export type MediaDraft = { id: string; kind: ProductMedia["kind"] } & ({ url: string } | { file: File });
export const mediaLimit = 40 * 1024 * 1024;
const videoLimit = 20 * 1024 * 1024;
const maxItems = 8;
const videoTypes = ["video/mp4", "video/webm"];

export function MediaPreview({ item }: { item: MediaDraft }) {
  const [preview, setPreview] = useState("");
  const file = "file" in item ? item.file : undefined;
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = "file" in item ? preview : item.url.startsWith("/images/") ? "" : productImage(item.url);
  if (!src) return null;
  return item.kind === "image" ? <img src={src} alt=""/> : <video src={src} controls playsInline preload="none" aria-label="Product video preview"/>;
}

export default function ProductMediaEditor({ items, onChange, disabled }: {
  items: MediaDraft[];
  onChange: (items: MediaDraft[]) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const cover = items.find(({ kind }) => kind === "image");

  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    if (items.length + files.length > maxItems) {
      setError("A product can have up to eight photos and videos.");
      return;
    }
    const additions: MediaDraft[] = [];
    let bytes = items.reduce((sum, item) => sum + ("file" in item ? item.file.size : 0), 0);
    for (const file of files) {
      const video = videoTypes.includes(file.type);
      if (!file.size || (!video && !photoTypes.some((type) => type === file.type))) {
        setError("Choose JPEG, PNG, WebP, MP4 or WebM files.");
        return;
      }
      if (file.size > (video ? videoLimit : photoLimit)) {
        setError(video ? "Videos can be up to 20 MB each." : "Photos can be up to 8 MB each.");
        return;
      }
      bytes += file.size;
      additions.push({ id: crypto.randomUUID(), kind: video ? "video" : "image", file });
    }
    if (bytes > mediaLimit) {
      setError("Upload up to 40 MB per save. Save these files before adding more.");
      return;
    }
    onChange([...items, ...additions]);
    setError("");
  }
  function addUrl() {
    const source = productImage(url.trim());
    if (!source) {
      setError("Enter an HTTPS image URL or a storefront /images/ path.");
      return;
    }
    if (items.length >= maxItems) {
      setError("A product can have up to eight photos and videos.");
      return;
    }
    onChange([...items, { id: crypto.randomUUID(), kind: "image", url: source }]);
    setUrl("");
    setError("");
  }
  function move(from: number, to: number) {
    onChange(moveListItem(items, from, to));
    setAnnouncement("Media item moved from position " + (from + 1) + " to " + (to + 1) + ".");
  }
  const reorder = useListDrag(move, disabled);
  function drag(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    if (!disabled) setDragging(true);
  }

  return <fieldset className="photo-field wide" disabled={disabled}>
    <legend>Product media</legend>
    <div className="photo-drop" data-dragging={dragging} onDragEnter={drag} onDragOver={drag}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) addFiles(event.dataTransfer.files);
      }}>
      <div className="photo-copy">
        <p>Drag photos and videos here</p>
        <p id="photo-help">Up to 8 items. Photos up to 8 MB and MP4 or WebM videos up to 20 MB each.</p>
        <input ref={input} type="file" multiple accept={[...photoTypes, ...videoTypes].join(",")} hidden onChange={(event) => {
          addFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }}/>
        <div className="photo-actions">
          <button type="button" className="secondary" aria-describedby="photo-help" onClick={() => input.current?.click()}>Choose files</button>
        </div>
      </div>
    </div>
    {items.length > 0 && <>
      <h3>Storefront media order</h3>
      <p className="media-help">The product page starts at position 1. Choose a position, drag by the handle, or use the move buttons. The first photo is the cover on product cards.</p>
      <p className="visually-hidden" role="status">{announcement}</p>
      <ol className="media-list">{items.map((item, index) => <li key={item.id} {...reorder.row(index)}>
        <span {...reorder.grip(index)}>⠿</span>
        <MediaPreview item={item}/>
        <div>
          <strong>{index + 1}. {item.kind === "video" ? "Video" : item === cover ? "Cover photo" : "Photo"}</strong>
          <p className="photo-filename">{"file" in item ? item.file.name : "Saved image or video URL"}</p>
          <div className="photo-actions">
            <label>Position
              <select value={index + 1} disabled={items.length === 1} aria-label={"Position of media item " + (index + 1)}
                onChange={(event) => move(index, Number(event.currentTarget.value) - 1)}>
                {items.map(({ id }, position) => <option key={id} value={position + 1}>{position + 1}</option>)}
              </select>
            </label>
            <button className="secondary" type="button" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={"Move item " + (index + 1) + " earlier"}>Move earlier</button>
            <button className="secondary" type="button" disabled={index === items.length - 1} onClick={() => move(index, index + 1)} aria-label={"Move item " + (index + 1) + " later"}>Move later</button>
            <button className="secondary" type="button" onClick={() => onChange(items.filter(({ id }) => id !== item.id))} aria-label={"Remove item " + (index + 1)}>Remove</button>
          </div>
        </div>
      </li>)}</ol>
    </>}
    <details><summary>Add a photo by URL</summary>
      <label>Image URL or path<input value={url} onChange={(event) => setUrl(event.target.value)} maxLength={1000} placeholder="https://…" onKeyDown={(event) => {
        if (event.key === "Enter") { event.preventDefault(); addUrl(); }
      }}/></label>
      <button className="secondary" type="button" onClick={addUrl}>Add photo URL</button>
    </details>
    {error && <p role="alert" className="error">{error}</p>}
  </fieldset>;
}
