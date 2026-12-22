"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Landlord = {
  id: string;
  company_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
  is_archived: boolean;
};

export default function LandlordsPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [landlords, setLandlords] = useState<Landlord[]>([]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const activeLandlords = landlords.filter(
    (landlord) => !landlord.is_archived
  );

  const archivedLandlords = landlords.filter(
    (landlord) => landlord.is_archived
  );

  const displayedLandlords =
    activeTab === "active" ? activeLandlords : archivedLandlords;

  useEffect(() => {
    loadLandlords();
  }, []);

  async function loadLandlords() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      router.push("/login");
      return;
    }

    const { data: membership, error: membershipError } = await supabase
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

  function resetForm() {
    setFullName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setEditingId(null);
  }

  function startEditing(landlord: Landlord) {
    setEditingId(landlord.id);
    setFullName(landlord.full_name);
    setEmail(landlord.email || "");
    setPhone(landlord.phone || "");
    setAddress(landlord.address || "");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveLandlord(e: React.FormEvent) {
    e.preventDefault();

    if (!fullName.trim()) {
      setMessage("Please enter the landlord's full name.");
      return;
    }

    setSaving(true);
    setMessage("");

    const landlordDetails = {
      full_name: fullName.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
    };

    if (editingId) {
      const { data, error } = await supabase
        .from("landlords")
        .update(landlordDetails)
        .eq("id", editingId)
        .eq("company_id", companyId)
        .eq("is_archived", false)
        .select()
        .single();

      if (error) {
        setMessage(error.message);
      } else {
        setLandlords((previous) =>
          previous.map((item) =>
            item.id === editingId ? (data as Landlord) : item
          )
        );

        resetForm();
        setMessage("Landlord updated successfully!");
      }
    } else {
      const { data, error } = await supabase
        .from("landlords")
        .insert({
          company_id: companyId,
          ...landlordDetails,
        })
        .select()
        .single();

      if (error) {
        setMessage(error.message);
      } else {
        setLandlords((previous) => [data as Landlord, ...previous]);
        resetForm();
        setMessage("Landlord added successfully!");
      }
    }

    setSaving(false);
  }

  async function archiveLandlord(landlord: Landlord) {
    const confirmed = window.confirm(
      `Archive ${landlord.full_name}? Their existing lease history will be preserved.`
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("landlords")
      .update({ is_archived: true })
      .eq("id", landlord.id)
      .eq("company_id", companyId);

    if (error) {
      setMessage(error.message);
    } else {
      setLandlords((previous) =>
        previous.map((item) =>
          item.id === landlord.id
            ? { ...item, is_archived: true }
            : item
        )
      );

      if (editingId === landlord.id) resetForm();

      setMessage("Landlord archived successfully!");
    }
  }

  async function restoreLandlord(landlord: Landlord) {
    const confirmed = window.confirm(
      `Restore ${landlord.full_name}?`
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("landlords")
      .update({ is_archived: false })
      .eq("id", landlord.id)
      .eq("company_id", companyId);

    if (error) {
      setMessage(error.message);
    } else {
      setLandlords((previous) =>
        previous.map((item) =>
          item.id === landlord.id
            ? { ...item, is_archived: false }
            : item
        )
      );

      setMessage("Landlord restored successfully!");
    }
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

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#e5e5d9] bg-white p-5">
            <p className="text-sm text-gray-500">Active landlords</p>
            <p className="mt-1 text-2xl font-bold">
              {activeLandlords.length}
            </p>
          </div>

          <div className="rounded-xl border border-[#e5e5d9] bg-white p-5">
            <p className="text-sm text-gray-500">Archived landlords</p>
            <p className="mt-1 text-2xl font-bold">
              {archivedLandlords.length}
            </p>
          </div>
        </div>

        <form
          onSubmit={saveLandlord}
          className="mt-8 space-y-4 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">
            {editingId ? "Edit landlord" : "Add a landlord"}
          </h2>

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

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || !companyId}
              className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update landlord"
                  : "Save landlord"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border px-6 py-3 font-semibold"
              >
                Cancel editing
              </button>
            )}
          </div>

          {message && <p className="text-sm">{message}</p>}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Registered landlords</h2>

          <div className="mt-5 flex gap-3 border-b pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === "active"
                  ? "bg-[#147d68] text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              Active ({activeLandlords.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("archived")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === "archived"
                  ? "bg-[#147d68] text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              Archived ({archivedLandlords.length})
            </button>
          </div>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading landlords...</p>
          ) : displayedLandlords.length === 0 ? (
            <p className="mt-4 text-gray-500">
              {activeTab === "active"
                ? "No active landlords yet."
                : "No archived landlords."}
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {displayedLandlords.map((landlord) => (
                <div
                  key={landlord.id}
                  className="rounded-xl border border-[#e5e5d9] p-4"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div>
                      <h3 className="font-semibold">
                        {landlord.full_name}
                      </h3>

                      <p className="text-sm text-gray-600">
                        {landlord.email || "No email"} ·{" "}
                        {landlord.phone || "No phone"}
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        {landlord.address || "No address"}
                      </p>

                      {landlord.is_archived && (
                        <p className="mt-2 text-sm font-medium text-amber-700">
                          Archived
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-start gap-2">
                      {landlord.is_archived ? (
                        <button
                          type="button"
                          onClick={() => restoreLandlord(landlord)}
                          className="rounded-lg bg-[#147d68] px-4 py-2 text-sm font-semibold text-white"
                        >
                          Restore
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditing(landlord)}
                            className="rounded-lg border px-4 py-2 text-sm font-semibold"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => archiveLandlord(landlord)}
                            className="rounded-lg bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800"
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}