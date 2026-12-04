import type { VoyagerState } from "./types";

const TRIP_ID = "trip-anz";
const ALEX = "mem-alex";
const SARAH = "mem-sarah";
const NOA = "mem-noa";

export function createSeedState(): VoyagerState {
  return {
    version: 1,
    activeTripId: TRIP_ID,
    currentUserId: ALEX,
    settlements: [],
    trips: [
      {
        id: TRIP_ID,
        name: "Australia & New Zealand",
        destination: "Sydney → Queenstown",
        startDate: "2026-03-02",
        endDate: "2026-03-16",
        baseCurrency: "NZD",
        adminId: ALEX,
        members: [
          { id: ALEX, name: "Alex Mercer", avatar: "AM", role: "admin" },
          { id: SARAH, name: "Sarah Chen", avatar: "SC", role: "member" },
          { id: NOA, name: "Noa Levi", avatar: "NL", role: "member" },
        ],
      },
    ],
    expenses: [
      {
        id: "exp-1",
        tripId: TRIP_ID,
        description: "Queenstown lakeside apartment (4 nights)",
        category: "Lodging",
        date: "2026-03-09",
        originalCost: 1240,
        originalCurrency: "NZD",
        splits: [
          { memberId: ALEX, paidAmount: 1240, owedAmount: 413.34 },
          { memberId: SARAH, paidAmount: 0, owedAmount: 413.33 },
          { memberId: NOA, paidAmount: 0, owedAmount: 413.33 },
        ],
      },
      {
        id: "exp-2",
        tripId: TRIP_ID,
        description: "Sydney harbour dinner",
        category: "Food & Dining",
        date: "2026-03-03",
        originalCost: 286.5,
        originalCurrency: "AUD",
        splits: [
          { memberId: ALEX, paidAmount: 150, owedAmount: 95.5 },
          { memberId: SARAH, paidAmount: 136.5, owedAmount: 95.5 },
          { memberId: NOA, paidAmount: 0, owedAmount: 95.5 },
        ],
      },
      {
        id: "exp-3",
        tripId: TRIP_ID,
        description: "Milford Sound cruise tickets",
        category: "Activities",
        date: "2026-03-11",
        originalCost: 597,
        originalCurrency: "NZD",
        splits: [
          { memberId: ALEX, paidAmount: 0, owedAmount: 199 },
          { memberId: SARAH, paidAmount: 597, owedAmount: 199 },
          { memberId: NOA, paidAmount: 0, owedAmount: 199 },
        ],
      },
      {
        id: "exp-4",
        tripId: TRIP_ID,
        description: "Campervan fuel & tolls",
        category: "Transport",
        date: "2026-03-07",
        originalCost: 412.8,
        originalCurrency: "AUD",
        splits: [
          { memberId: ALEX, paidAmount: 212.8, owedAmount: 137.6 },
          { memberId: SARAH, paidAmount: 0, owedAmount: 137.6 },
          { memberId: NOA, paidAmount: 200, owedAmount: 137.6 },
        ],
      },
      {
        id: "exp-5",
        tripId: TRIP_ID,
        description: "Supermarket run in Wanaka",
        category: "Groceries",
        date: "2026-03-10",
        originalCost: 184.25,
        originalCurrency: "NZD",
        splits: [
          { memberId: ALEX, paidAmount: 0, owedAmount: 46.06 },
          { memberId: SARAH, paidAmount: 0, owedAmount: 46.06 },
          { memberId: NOA, paidAmount: 184.25, owedAmount: 92.13 },
        ],
      },
      {
        id: "exp-6",
        tripId: TRIP_ID,
        description: "Travel gear bought before flight",
        category: "Shopping",
        date: "2026-03-01",
        originalCost: 940,
        originalCurrency: "ILS",
        splits: [
          { memberId: ALEX, paidAmount: 0, owedAmount: 282 },
          { memberId: SARAH, paidAmount: 0, owedAmount: 188 },
          { memberId: NOA, paidAmount: 940, owedAmount: 470 },
        ],
      },
    ],
  };
}
