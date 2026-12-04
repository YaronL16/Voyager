import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { searchPlaces, type PlaceResult } from "@/lib/voyager/geo";

export function PlaceSearchInput({
  id,
  value,
  onTextChange,
  onSelect,
  onClear,
  placeholder,
}: {
  id?: string;
  value: string;
  /** Free typing — coordinates should be dropped by the parent. */
  onTextChange: (text: string) => void;
  onSelect: (result: PlaceResult) => void;
  onClear: () => void;
  placeholder?: string;
}) {
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapper = useRef<HTMLDivElement | null>(null);
  const typing = useRef(false);

  useEffect(() => {
    if (!typing.current) return;
    const query = value.trim();
    if (query.length < 3) {
      setResults([]);
      setSearched(false);
      setOpen(false);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      void searchPlaces(query, controller.signal).then((found) => {
        if (controller.signal.aborted) return;
        setResults(found);
        setSearched(true);
        setActive(-1);
        setOpen(true);
        setLoading(false);
      });
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function choose(result: PlaceResult) {
    typing.current = false;
    onSelect(result);
    setOpen(false);
    setResults([]);
    setLoading(false);
  }

  const showDropdown = open && (loading || results.length > 0 || searched);

  return (
    <div ref={wrapper} className="relative">
      <Input
        id={id}
        value={value}
        role="combobox"
        aria-expanded={showDropdown}
        aria-autocomplete="list"
        aria-controls={id ? `${id}-listbox` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        className="pr-16"
        onChange={(e) => {
          typing.current = true;
          onTextChange(e.target.value);
        }}
        onFocus={() => {
          if (results.length > 0) setOpen(true);
        }}
        onKeyDown={(e) => {
          if (!showDropdown || results.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((prev) => (prev + 1) % results.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            const picked = results[active];
            if (picked) choose(picked);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {loading ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
        ) : null}
        {value ? (
          <button
            type="button"
            aria-label="Clear place"
            className="rounded-sm p-1 text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => {
              typing.current = false;
              onClear();
              setResults([]);
              setSearched(false);
              setOpen(false);
              setLoading(false);
            }}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {loading ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" aria-hidden /> Searching places…
        </p>
      ) : null}

      {showDropdown ? (
        <ul
          id={id ? `${id}-listbox` : undefined}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-xs text-muted-foreground">
              {loading ? "Searching places…" : "No locations found"}
            </li>
          ) : (
            results.map((result, index) => (
              <li key={result.id} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  className={cn(
                    "w-full rounded-md px-3 py-2 text-left transition",
                    index === active ? "bg-accent" : "hover:bg-accent",
                  )}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(result)}
                >
                  <span className="block truncate text-sm font-medium">{result.title}</span>
                  {result.subtitle ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {result.subtitle}
                    </span>
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
