import { useEffect, useRef, useState, type DragEvent } from "react";
import { photoLimit, photoTypes, productImage } from "./api";

export default function ProductPhoto({ image, disabled }: { image: string; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const current = image.startsWith("/images/") ? "" : productImage(image);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function select(files: FileList | null) {
    const selected = files?.[0];
    if (!selected || !input.current) return;
    let message = "";
    if (files.length !== 1) message = "Choose one photo per product.";
    else if (!selected.size || !photoTypes.some((type) => type === selected.type)) message = "Choose a JPEG, PNG or WebP photo.";
    else if (selected.size > photoLimit) message = "Choose a photo that is 8 MB or smaller.";
    setError(message);
    if (message) {
      input.current.value = "";
      setFile(undefined);
      return;
    }
    input.current.files = files;
    setFile(selected);
  }
  function drag(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    if (!disabled) setDragging(true);
  }

  return <fieldset className="photo-field wide" disabled={disabled}>
    <legend>Product photo</legend>
    <div className="photo-drop" data-dragging={dragging} onDragEnter={drag} onDragOver={drag}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) select(event.dataTransfer.files);
      }}>
      {(preview || current) && <img src={preview || current} alt={preview ? "Selected photo preview" : "Current product photo"}/>}
      <div className="photo-copy">
        <p>Drag and drop a photo here</p>
        <p id="photo-help">JPEG, PNG or WebP, up to 8 MB.</p>
        <input ref={input} type="file" name="photo" accept={photoTypes.join(",")} hidden onChange={(event) => select(event.currentTarget.files)}/>
        <div className="photo-actions">
          <button type="button" className="secondary" aria-describedby="photo-help" onClick={() => input.current?.click()}>{file ? "Choose another photo" : "Choose photo"}</button>
          {file && <button type="button" className="secondary" onClick={() => {
            if (input.current) input.current.value = "";
            setFile(undefined);
            setError("");
          }}>Clear selection</button>}
        </div>
        {file && <p role="status" className="photo-filename">{file.name}</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </div>
    <details><summary>Use an image URL or existing image path</summary>
      <label>Image URL or path<input name="image" maxLength={1000} defaultValue={image} placeholder="https://…"/></label>
    </details>
  </fieldset>;
}
