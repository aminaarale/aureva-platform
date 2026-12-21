"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Property = {
  id: string;
  name: string;
};

type Income = {
  id: string;
  description: string;
  category: string;
  amount: number;
  currency: string;
  income_date: string;
  property_id: string | null;
};

export default function IncomePage() {
  const [companyId, setCompanyId] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Rent");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("KES");
  const [propertyId, setPropertyId] = useState("");
  const [incomeDate, setIncomeDate] = useState(
    "2026-12-18"
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function loadData() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      window.location.href = "/login";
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

    const { data: propertyData, error: propertyError } = await supabase
      .from("properties")
      .select("id, name")
      .eq("company_id", membership.company_id)
      .order("created_at", { ascending: false });

    if (propertyError) {
      setMessage(propertyError.message);
    } else {
      setProperties(propertyData || []);
    }

    const { data: incomeData, error: incomeError } = await supabase
      .from("income")
      .select("id, description, category, amount, currency, income_date, property_id")
      .eq("company_id", membership.company_id)
      .order("income_date", { ascending: false });

    if (incomeError) {
      setMessage(incomeError.message);
    } else {
      setIncomes(incomeData || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function addIncome(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    if (!description.trim() || !amount || Number(amount) <= 0) {
      setMessage("Enter a description and a valid amount.");
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("income").insert({
      company_id: companyId,
      property_id: propertyId || null,
      description: description.trim(),
      category,
      amount: Number(amount),
      currency,
      income_date: incomeDate,
      hotel_id: null,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Income added successfully!");
      setDescription("");
      setAmount("");
      setPropertyId("");
      await loadData();
    }

    setSaving(false);
  }

  return (
    <main className="min-h-screen bg-[#f7f8f4] p-6 text-slate-800">
      <div className="mx-auto max-w-6xl">
        <a href="/" className="text-sm text-emerald-700 hover:underline">
          ← Back to dashboard
        </a>

        <h1 className="mt-5 text-3xl font-bold">Income Management</h1>
        <p className="mt-2 text-slate-500">
          Record and track income received by your company.
        </p>

        <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold">Add New Income</h2>

          <form onSubmit={addIncome} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. January 2027 Rent - Apartment A1"
                className="w-full rounded-lg border p-3"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border p-3"
              >
                <option>Rent</option>
                <option>Hotel Revenue</option>
                <option>Service Charge</option>
                <option>Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Amount</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="25000"
                className="w-full rounded-lg border p-3"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border p-3"
              >
                <option value="KES">KES</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
                <option value="AED">AED</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Property</label>
              <select
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full rounded-lg border p-3"
              >
                <option value="">General / No property</option>
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Income Date</label>
              <input
                type="date"
                value={incomeDate}
                onChange={(e) => setIncomeDate(e.target.value)}
                className="w-full rounded-lg border p-3"
                required
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving || !companyId}
                className="w-full rounded-lg bg-emerald-700 p-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Add Income"}
              </button>
            </div>
          </form>

          {message && (
            <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              {message}
            </p>
          )}
        </section>

        <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold">Income Records</h2>

          {loading ? (
            <p>Loading income records...</p>
          ) : incomes.length === 0 ? (
            <p className="text-slate-500">No income records yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="p-3">Description</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Currency</th>
                  </tr>
                </thead>
                <tbody>
                  {incomes.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="p-3">{item.description}</td>
                      <td className="p-3">{item.category}</td>
                      <td className="p-3">{item.income_date}</td>
                      <td className="p-3">
                        {Number(item.amount).toLocaleString()}
                      </td>
                      <td className="p-3">{item.currency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}