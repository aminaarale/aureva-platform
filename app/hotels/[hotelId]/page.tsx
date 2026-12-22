"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Hotel = {
  id: string;
  name: string;
  city: string | null;
  country: string | null;
  address: string | null;
};

type FinancialRecord = {
  amount: number;
  currency: string;
};

export default function HotelDashboard() {
  const params = useParams();
  const router = useRouter();
  const hotelId = params.hotelId as string;

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [rooms, setRooms] = useState(0);
  const [reservations, setReservations] = useState(0);
  const [checkedIn, setCheckedIn] = useState(0);
  const [income, setIncome] = useState<FinancialRecord[]>([]);
  const [expenses, setExpenses] = useState<FinancialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      setError("");

      const { data: hotelData, error: hotelError } = await supabase
        .from("hotels")
        .select("id, name, city, country, address")
        .eq("id", hotelId)
        .maybeSingle();

      if (hotelError || !hotelData) {
        setError(hotelError?.message || "Hotel not found or access denied.");
        setLoading(false);
        return;
      }

      setHotel(hotelData);

      const [
        roomsResult,
        reservationsResult,
        checkedInResult,
        incomeResult,
        expensesResult,
      ] = await Promise.all([
        supabase
          .from("hotel_rooms")
          .select("id", { count: "exact", head: true })
          .eq("hotel_id", hotelId),

        supabase
          .from("reservations")
          .select("id", { count: "exact", head: true })
          .eq("hotel_id", hotelId),

        supabase
          .from("reservations")
          .select("id", { count: "exact", head: true })
          .eq("hotel_id", hotelId)
          .eq("booking_status", "checked_in"),

        supabase
          .from("income")
          .select("amount, currency")
          .eq("hotel_id", hotelId),

        supabase
          .from("expenses")
          .select("amount, currency")
          .eq("hotel_id", hotelId),
      ]);

      const results = [
        roomsResult,
        reservationsResult,
        checkedInResult,
        incomeResult,
        expensesResult,
      ];

      const failedResult = results.find((result) => result.error);

      if (failedResult?.error) {
        setError(failedResult.error.message);
        setLoading(false);
        return;
      }

      setRooms(roomsResult.count || 0);
      setReservations(reservationsResult.count || 0);
      setCheckedIn(checkedInResult.count || 0);
      setIncome((incomeResult.data || []) as FinancialRecord[]);
      setExpenses((expensesResult.data || []) as FinancialRecord[]);

      setLoading(false);
    }

    if (hotelId) loadDashboard();
  }, [hotelId]);

  function totals(records: FinancialRecord[]) {
    return records.reduce((acc, record) => {
      const currency = record.currency || "KES";
      acc[currency] = (acc[currency] || 0) + Number(record.amount || 0);
      return acc;
    }, {} as Record<string, number>);
  }

  function formatTotals(records: FinancialRecord[]) {
    const values = Object.entries(totals(records));

    if (values.length === 0) return "0.00";

    return values
      .map(([currency, amount]) =>
        `${currency} ${amount.toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      )
      .join(" · ");
  }

  const modules = [
    {
      name: "Rooms & Room Types",
      description: "Manage room numbers, categories, rates and availability.",
      icon: "🛏️",
    },
    {
      name: "Reservations",
      description: "Manage bookings, arrivals, departures and cancellations.",
      icon: "📅",
    },
    {
      name: "Guests",
      description: "Guest profiles, contact information and booking history.",
      icon: "👥",
    },
    {
      name: "Housekeeping",
      description: "Cleaning schedules, room preparation and task assignments.",
      icon: "🧹",
    },
    {
      name: "Maintenance",
      description: "Track repairs, faults and maintenance requests.",
      icon: "🔧",
    },
    {
      name: "Finance",
      description: "Invoices, payments, income, expenses and balances.",
      icon: "💰",
    },
    {
      name: "Facilities & Services",
      description: "Manage restaurants, bars, spas and other hotel facilities.",
      icon: "🏊",
    },
    {
      name: "Staff & Permissions",
      description: "Manage hotel employees, roles and access.",
      icon: "👔",
    },
    {
      name: "Reports & Analytics",
      description: "Review occupancy, revenue and hotel performance.",
      icon: "📊",
    },
  ];

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f8f6] p-8">
        <p className="text-center text-gray-500">Loading hotel dashboard...</p>
      </main>
    );
  }

  if (error || !hotel) {
    return (
      <main className="min-h-screen bg-[#f7f8f6] p-8">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-red-600">{error || "Hotel not found."}</p>
          <button
            onClick={() => router.push("/hotels")}
            className="mt-5 rounded-xl bg-emerald-800 px-5 py-3 text-white"
          >
            Back to Hotels
          </button>
        </div>
      </main>
    );
  }

  const statistics = [
    { label: "Total Rooms", value: rooms, icon: "🛏️" },
    { label: "Total Reservations", value: reservations, icon: "📅" },
    { label: "Currently Checked In", value: checkedIn, icon: "🔑" },
  ];

  return (
    <main className="min-h-screen bg-[#f7f8f6] p-5 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">

        <button
          onClick={() => router.push("/hotels")}
          className="text-sm font-medium text-emerald-800 hover:underline"
        >
          ← All Hotels
        </button>

        <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-800 p-7 text-white md:p-10">
          <p className="text-sm tracking-widest text-emerald-200">
            AURÉVA HOSPITALITY
          </p>

          <h1 className="mt-4 text-3xl font-semibold md:text-4xl">
            {hotel.name}
          </h1>

          <p className="mt-3 text-sm text-emerald-100">
            {[hotel.address, hotel.city, hotel.country]
              .filter(Boolean)
              .join(", ") || "Location not specified"}
          </p>

          <p className="mt-6 text-sm text-emerald-200">
            Hotel Management Dashboard
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Hotel Overview
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {statistics.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{item.label}</p>
                  <span className="text-2xl">{item.icon}</span>
                </div>
                <p className="mt-4 text-3xl font-semibold text-gray-900">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Financial Overview
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <p className="text-sm text-gray-500">Recorded Income</p>
              <p className="mt-4 text-2xl font-semibold text-emerald-800">
                {formatTotals(income)}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <p className="text-sm text-gray-500">Recorded Expenses</p>
              <p className="mt-4 text-2xl font-semibold text-gray-900">
                {formatTotals(expenses)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-xs text-gray-400">
            Figures reflect all income and expenses recorded against this hotel.
          </p>
        </section>

        <section>
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-gray-900">
              Hotel Management Modules
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Your central workspace for hotel operations.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <div
                key={module.name}
                className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-emerald-200 hover:shadow-md"
              >
                <span className="text-3xl">{module.icon}</span>
                <h3 className="mt-4 font-semibold text-gray-900">
                  {module.name}
                </h3>
                <p className="mt-2 text-sm leading-6 text-gray-500">
                  {module.description}
                </p>
              </div>
            ))}
          </div>
        </section>

      </div>
    </main>
  );
}