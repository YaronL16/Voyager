import { useEffect, useRef, useState } from "react";
import { Download, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ReceiptLightbox({
  open,
  onOpenChange,
  url,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string | null;
  title: string;
}) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (open) {
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [open, url]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl gap-0 p-0">
        <DialogHeader className="border-b border-border px-6 py-4 text-left">
          <DialogTitle className="font-display text-2xl">Receipt</DialogTitle>
          <DialogDescription className="truncate">{title}</DialogDescription>
        </DialogHeader>

        <div
          className="relative h-[60vh] overflow-hidden bg-muted/40"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            setOffset({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y });
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
        >
          {url ? (
            <img
              src={url}
              alt={`Receipt for ${title}`}
              draggable={false}
              className="absolute left-1/2 top-1/2 max-h-none select-none"
              style={{
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                transformOrigin: "center",
                maxWidth: "100%",
                cursor: zoom > 1 ? "grab" : "default",
              }}
            />
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
              This receipt hasn&apos;t been uploaded yet.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-6 py-3">
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="w-14 text-center text-sm tnum text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(5, Number((z + 0.25).toFixed(2))))}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
          {url ? (
            <a
              href={url}
              download
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-secondary"
            >
              <Download className="h-4 w-4" /> Download
            </a>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
