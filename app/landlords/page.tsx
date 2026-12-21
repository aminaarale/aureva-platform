"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Landlord = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
};

export default function LandlordsPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [landlords, setLandlords] = useState<Landlord[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadLandlords();
  }, []);

  async function loadLandlords() {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      router.push("/login");
      return;
    }

    const { data: membership, error: membershipError } =
      await supabase
        .from("company_members")
        .select("company_id")
        .eq("user_id", userData.user.id)
        .limit(1)
        .single();

    if (membershipError || !membership) {
      setMessage("Could not find your company.");
      setLoading(false);
      return;
    }

    setCompanyId(membership.company_id);

    const { data, error } = await supabase
      .from("landlords")
      .select("*")
      .eq("company_id", membership.company_id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setLandlords(data || []);
    }

    setLoading(false);
  }

  async function addLandlord(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const { data, error } = await supabase
      .from("landlords")
      .insert({
        company_id: companyId,
        full_name: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
      })
      .select()
      .single();

    if (error) {
      setMessage(error.message);
    } else {
      setLandlords((previous) => [data as Landlord, ...previous]);
      setFullName("");
      setEmail("");
      setPhone("");
      setAddress("");
      setMessage("Landlord added successfully!");
    }

    setSaving(false);
  }

  return (
    <main className="min-h-screen bg-[#f7f7f0] p-6 text-[#183d35] md:p-10">
      <div className="mx-auto max-w-5xl">
        <button
          onClick={() => router.push("/")}
          className="mb-6 text-sm font-semibold text-[#147d68]"
        >
          ← Back to dashboard
        </button>

        <h1 className="text-3xl font-bold">Landlords</h1>
        <p className="mt-2 text-sm text-gray-600">
          Manage the property owners your company works with.
        </p>

        <form
          onSubmit={addLandlord}
          className="mt-8 space-y-4 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">Add a landlord</h2>

          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className="w-full rounded-lg border p-3"
          />

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-lg border p-3"
          />

          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            className="w-full rounded-lg border p-3"
          />

          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            rows={3}
            className="w-full rounded-lg border p-3"
          />

          <button
            disabled={saving || !companyId}
            className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save landlord"}
          </button>

          {message && <p className="text-sm">{message}</p>}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Registered landlords</h2>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading landlords...</p>
          ) : landlords.length === 0 ? (
            <p className="mt-4 text-gray-500">
              No landlords have been added yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {landlords.map((landlord) => (
                <div
                  key={landlord.id}
                  className="rounded-xl border border-[#e5e5d9] p-4"
                >
                  <h3 className="font-semibold">{landlord.full_name}</h3>
                  <p className="text-sm text-gray-600">
                    {landlord.email || "No email"} ·{" "}
                    {landlord.phone || "No phone"}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    {landlord.address || "No address"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}