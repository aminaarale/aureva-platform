"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function NewHotelPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    address: "",
    city: "",
    country: "",
    time_zone: "Africa/Nairobi",
    description: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateField(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const { data: { user }, error: authError } =
      await supabase.auth.getUser();

    if (authError || !user) {
      setError("Please sign in before adding a hotel.");
      setSaving(false);
      return;
    }

    const { data: membership, error: memberError } = await supabase
      .from("company_members")
      .select("company_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (memberError || !membership) {
      setError("We could not find your company membership.");
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("hotels")
      .insert({
        company_id: membership.company_id,
        name: form.name.trim(),
        address: form.address.trim() || null,
        city: form.city.trim() || null,
        country: form.country.trim() || null,
        time_zone: form.time_zone,
        description: form.description.trim() || null,
      });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    router.push("/hotels");
    router.refresh();
  }

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-700";

  return (
    <main className="min-h-screen bg-[#f7f8f6] p-5 md:p-8">
      <div className="mx-auto max-w-3xl">

        <button
          onClick={() => router.push("/hotels")}
          className="mb-6 text-sm font-medium text-emerald-800 hover:underline"
        >
          ← Back to Hotels
        </button>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-9">
          <p className="text-sm font-medium tracking-widest text-emerald-700">
            AURÉVA HOSPITALITY
          </p>

          <h1 className="mt-3 text-3xl font-semibold text-gray-900">
            Register a Hotel
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Add a hotel or resort to your management portfolio.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-6">

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Hotel Name *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={updateField}
                placeholder="e.g. Aureva Grand Hotel"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Street Address
              </label>
              <input
                name="address"
                value={form.address}
                onChange={updateField}
                placeholder="Hotel street address"
                className={inputClass}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  City
                </label>
                <input
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  placeholder="City"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Country
                </label>
                <input
                  name="country"
                  value={form.country}
                  onChange={updateField}
                  placeholder="Country"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Time Zone *
              </label>
              <select
                name="time_zone"
                value={form.time_zone}
                onChange={(e) =>
                  setForm({ ...form, time_zone: e.target.value })
                }
                required
                className={inputClass}
              >
                <option value="Africa/Nairobi">East Africa (Nairobi)</option>
                <option value="Africa/Mogadishu">East Africa (Mogadishu)</option>
                <option value="Africa/Dar_es_Salaam">East Africa (Dar es Salaam)</option>
                <option value="Africa/Kampala">East Africa (Kampala)</option>
                <option value="Europe/London">United Kingdom (London)</option>
                <option value="Asia/Dubai">UAE (Dubai)</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                rows={4}
                placeholder="Briefly describe the hotel, facilities and services..."
                className={inputClass}
              />
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => router.push("/hotels")}
                className="rounded-xl border border-gray-200 px-6 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-800 px-7 py-3 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                {saving ? "Saving Hotel..." : "Register Hotel"}
              </button>
            </div>

          </form>
        </div>
      </div>
    </main>
  );
}