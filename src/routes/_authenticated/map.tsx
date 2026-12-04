import { lazy, Suspense } from "react";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading } from "@/components/voyager/PageHeading";

const JourneyMap = lazy(() => import("@/components/voyager/JourneyMap"));

export const Route = createFileRoute("/_authenticated/map")({
  head: () => ({
    meta: [
      { title: "Journey map — Voyager" },
      {
        name: "description",
        content:
          "See every geotagged voyage expense on an interactive map and trace your travel path in date order.",
      },
      { property: "og:title", content: "Journey map — Voyager" },
      {
        property: "og:description",
        content: "Interactive map of your voyage spending, colour-coded by category.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapPage,
});

function MapPage() {
  return (
    <>
      <PageHeading title="Journey map" subtitle="Where the money went, pinned by location" />
      <ClientOnly fallback={<Skeleton className="h-[420px] w-full rounded-xl" />}>
        <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-xl" />}>
          <JourneyMap />
        </Suspense>
      </ClientOnly>
    </>
  );
}
