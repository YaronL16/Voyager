import {
  Bus,
  Camera,
  Hotel,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "./types";

export const CATEGORY_META: Record<Category, { icon: LucideIcon; color: string }> = {
  "Food & Dining": { icon: UtensilsCrossed, color: "var(--chart-1)" },
  Transport: { icon: Bus, color: "var(--chart-2)" },
  Lodging: { icon: Hotel, color: "var(--chart-3)" },
  Activities: { icon: Camera, color: "var(--chart-4)" },
  Shopping: { icon: ShoppingBag, color: "var(--chart-5)" },
  Groceries: { icon: ShoppingCart, color: "var(--chart-6)" },
  "Fees & Insurance": { icon: ShieldCheck, color: "var(--chart-8)" },
  Other: { icon: Sparkles, color: "var(--chart-7)" },
};
