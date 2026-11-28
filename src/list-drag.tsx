import { useRef, useState, type PointerEvent } from "react";

export function moveListItem<T>(items: T[], from: number, to: number) {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function useListDrag(onMove: (from: number, to: number) => void, disabled: boolean) {
  const source = useRef<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);

  function stop(to?: number) {
    const from = source.current;
    source.current = null;
    setTarget(null);
    if (!disabled && from !== null && to !== undefined && from !== to) onMove(from, to);
  }
  function touchTarget(event: PointerEvent<HTMLSpanElement>) {
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-sort-index]");
    const list = event.currentTarget.closest("ol");
    return hit && list?.contains(hit) ? Number(hit.dataset.sortIndex) : undefined;
  }

  return {
    grip(index: number): React.HTMLAttributes<HTMLSpanElement> {
      return {
        className: "drag-grip",
        "aria-hidden": true,
        draggable: !disabled,
        onDragStart(event) {
          event.dataTransfer.setData("text/plain", String(index + 1));
          event.dataTransfer.effectAllowed = "move";
          source.current = index;
          setTarget(index);
        },
        onDragEnd: () => stop(),
        onPointerDown(event) {
          if (disabled || event.pointerType === "mouse") return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          source.current = index;
          setTarget(index);
        },
        onPointerMove(event) {
          if (source.current !== null && event.currentTarget.hasPointerCapture(event.pointerId)) {
            setTarget(touchTarget(event) ?? null);
          }
        },
        onPointerUp(event) {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) stop(touchTarget(event));
        },
        onPointerCancel(event) { if (event.pointerType !== "mouse") stop(); },
        onLostPointerCapture(event) { if (event.pointerType !== "mouse") stop(); },
      };
    },
    row(index: number): React.HTMLAttributes<HTMLLIElement> & { "data-sort-index": number; "data-drop-target": boolean } {
      return {
        "data-sort-index": index,
        "data-drop-target": index === target,
        onDragOver(event) {
          if (source.current === null || disabled) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setTarget(index);
        },
        onDrop(event) {
          if (source.current === null || disabled) return;
          event.preventDefault();
          stop(index);
        },
      };
    },
  };
}
