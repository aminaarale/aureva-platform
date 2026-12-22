"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Hotel = {
  id: string;
  company_id: string;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  time_zone: string | null;
  description: string | null;
  created_at: string;
};

export default function HotelsPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [companyId, setCompanyId] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  async function loadHotels() {
    setLoading(true);
    setError("");

    const { data: { user }, error: authError } =
      await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in to view your hotels.");
      setLoading(false);
      return;
    }

    const { data: membership, error: memberError } = await supabase
      .from("company_members")
      .select("company_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (memberError || !membership) {
      setError("No company membership was found.");
      setLoading(false);
      return;
    }

    setCompanyId(membership.company_id);

    const { data, error: hotelError } = await supabase
      .from("hotels")
      .select("*")
      .eq("company_id", membership.company_id)
      .order("created_at", { ascending: false });

    if (hotelError) {
      setError(hotelError.message);
    } else {
      setHotels(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadHotels();
  }, []);

  const filteredHotels = hotels.filter((hotel) =>
    `${hotel.name} ${hotel.city || ""} ${hotel.country || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#f7f8f6] p-5 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-medium tracking-widest text-emerald-700">
              AURÉVA HOSPITALITY
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-gray-900">
              Hotels
            </h1>
            <p className="mt-2 text-gray-500">
              Manage your hotels and hospitality operations.
            </p>
          </div>

          <button
            onClick={() => window.location.href = "/hotels/new"}
            className="rounded-xl bg-emerald-800 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-emerald-900"
          >
            + Add Hotel
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Total Hotels</p>
            <p className="mt-3 text-3xl font-semibold text-gray-900">
              {hotels.length}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Registered Locations</p>
            <p className="mt-3 text-3xl font-semibold text-gray-900">
              {new Set(hotels.map((h) => h.city).filter(Boolean)).size}
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm md:p-7">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Your Hotels
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                View and manage your registered properties.
              </p>
            </div>

            <input
              type="text"
              placeholder="Search hotels..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-emerald-700 md:max-w-xs"
            />
          </div>

          {loading ? (
            <p className="py-12 text-center text-gray-500">
              Loading hotels...
            </p>
          ) : error ? (
            <div className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : filteredHotels.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">
                🏨
              </div>
              <h3 className="mt-5 text-lg font-semibold text-gray-900">
                {search ? "No hotels found" : "No hotels yet"}
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                {search
                  ? "Try another search."
                  : "Add your first hotel to get started."}
              </p>
              {!search && (
                <button
                  onClick={() => window.location.href = "/hotels/new"}
                  className="mt-5 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-medium text-white hover:bg-emerald-900"
                >
                  Add your first hotel
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredHotels.map((hotel) => (
                <div
                  key={hotel.id}
                  className="rounded-2xl border border-gray-100 p-5 transition hover:border-emerald-200 hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-2xl">
                    🏨
                  </div>

                  <h3 className="mt-4 text-lg font-semibold text-gray-900">
                    {hotel.name}
                  </h3>

                  <p className="mt-1 text-sm text-gray-500">
                    {[hotel.city, hotel.country].filter(Boolean).join(", ") ||
                      "Location not specified"}
                  </p>

                  {hotel.description && (
                    <p className="mt-3 line-clamp-2 text-sm text-gray-500">
                      {hotel.description}
                    </p>
                  )}

                  <button
                    onClick={() =>
                      window.location.href = `/hotels/${hotel.id}`
                    }
                    className="mt-5 w-full rounded-xl border border-emerald-800 px-4 py-2.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-800 hover:text-white"
                  >
                    Manage Hotel →
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}