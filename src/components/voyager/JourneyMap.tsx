import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { ReceiptLightbox } from "@/components/voyager/ReceiptLightbox";
import { CATEGORY_META } from "@/lib/voyager/categories";
import { convertAmount, formatMoneyWithCode } from "@/lib/voyager/currencies";
import { formatDateLong } from "@/lib/voyager/dates";
import { useVoyagerTrip } from "@/lib/voyager/store";
import { formatShortName } from "@/lib/voyager/name";
import type { Expense } from "@/lib/voyager/types";

function markerIcon(color: string) {
  return L.divIcon({
    className: "voyager-pin",
    html: `<span style="display:block;width:18px;height:18px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0]!, 13);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
  }, [map, points]);
  return null;
}

export default function JourneyMap() {
  const { trip, expenses, rates } = useVoyagerTrip();
  const base = trip.baseCurrency;
  const [showPath, setShowPath] = useState(true);
  const [receipt, setReceipt] = useState<Expense | null>(null);

  const geotagged = useMemo(
    () =>
      expenses
        .filter(
          (e) =>
            typeof e.latitude === "number" &&
            typeof e.longitude === "number" &&
            Number.isFinite(e.latitude) &&
            Number.isFinite(e.longitude),
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [expenses],
  );

  const points = useMemo(
    () => geotagged.map((e) => [e.latitude as number, e.longitude as number] as [number, number]),
    [geotagged],
  );

  if (geotagged.length === 0) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <p className="font-display text-2xl">No places pinned yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add expenses with location enabled to view your voyage route on the map.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <div>
          <p className="text-sm font-medium">Show Travel Path</p>
          <p className="text-xs text-muted-foreground">
            Connects {geotagged.length} pinned {geotagged.length === 1 ? "expense" : "expenses"} in
            date order.
          </p>
        </div>
        <Switch checked={showPath} onCheckedChange={setShowPath} aria-label="Show travel path" />
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <MapContainer
          center={points[0]}
          zoom={12}
          scrollWheelZoom
          style={{ height: "clamp(360px, 62vh, 680px)", width: "100%" }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <FitBounds points={points} />
          {showPath && points.length > 1 ? (
            <Polyline
              positions={points}
              pathOptions={{ color: "var(--chart-2)", weight: 3, dashArray: "8 8", opacity: 0.85 }}
            />
          ) : null}
          {geotagged.map((expense) => {
            const meta = CATEGORY_META[expense.category];
            const converted = convertAmount(
              expense.originalCost,
              expense.originalCurrency,
              base,
              rates,
            );
            const payers = expense.splits.filter((s) => s.paidAmount > 0);
            const payerText =
              payers.length === 0
                ? "No payer recorded"
                : payers
                    .map((s) =>
                      formatShortName(trip.members.find((m) => m.id === s.memberId)?.name),
                    )
                    .join(", ");
            return (
              <Marker
                key={expense.id}
                position={[expense.latitude as number, expense.longitude as number]}
                icon={markerIcon(meta.color)}
              >
                <Popup>
                  <div className="min-w-[13rem] space-y-1.5">
                    <p className="font-semibold">{expense.description}</p>
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: `color-mix(in oklab, ${meta.color} 20%, transparent)`,
                          color: meta.color,
                        }}
                      >
                        {expense.category}
                      </span>
                      {expense.locationName ? (
                        <span className="text-xs text-muted-foreground">
                          {expense.locationName}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDateLong(expense.date)}</p>
                    <p className="text-sm font-medium tnum">
                      {formatMoneyWithCode(expense.originalCost, expense.originalCurrency)}
                      {expense.originalCurrency !== base
                        ? ` · ≈ ${formatMoneyWithCode(converted, base)}`
                        : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">Paid by {payerText}</p>
                    {expense.receiptUrl ? (
                      <button
                        type="button"
                        onClick={() => setReceipt(expense)}
                        aria-label={`View receipt for ${expense.description}`}
                        className="mt-1 block"
                      >
                        <img
                          src={expense.receiptUrl}
                          alt=""
                          className="size-16 rounded-md border border-border object-cover"
                        />
                      </button>
                    ) : null}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      <ReceiptLightbox
        open={receipt !== null}
        onOpenChange={(open) => !open && setReceipt(null)}
        url={receipt?.receiptUrl ?? null}
        title={receipt?.description ?? "Receipt"}
      />
    </>
  );
}
