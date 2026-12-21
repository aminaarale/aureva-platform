"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Property = {
  id: string;
  name: string;
};

type Expense = {
  id: string;
  description: string;
  category: string;
  amount: number;
  currency: string;
  expense_date: string;
  status: string;
};
type Receipt = {
  id: string;
  expense_id: string;
  file_path: string;
  file_name: string;
};

export default function ExpensesPage() {
  const [companyId, setCompanyId] = useState("");
  const [userId, setUserId] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);


  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Maintenance");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("KES");
  const [propertyId, setPropertyId] = useState("");
  const [expenseDate, setExpenseDate] = useState("2026-12-18");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      window.location.href = "/login";
      return;
    }

    setUserId(userData.user.id);

    const { data: membership, error: memberError } = await supabase
      .from("company_members")
      .select("company_id")
      .eq("user_id", userData.user.id)
      .limit(1)
      .single();

    if (memberError || !membership) {
      setMessage("Could not find your company.");
      setLoading(false);
      return;
    }

    setCompanyId(membership.company_id);

const [propertyResult, expenseResult, receiptResult] = await Promise.all([
  supabase
    .from("properties")
    .select("id, name")
    .eq("company_id", membership.company_id),

  supabase
    .from("expenses")
    .select("id, description, category, amount, currency, expense_date, status")
    .eq("company_id", membership.company_id)
    .order("created_at", { ascending: false }),

  supabase
    .from("expense_files")
    .select("id, expense_id, file_path, file_name")
    .eq("company_id", membership.company_id),
]);

    if (propertyResult.error) {
      setMessage(propertyResult.error.message);
    } else {
      setProperties(propertyResult.data || []);
    }

    if (expenseResult.error) {
      setMessage(expenseResult.error.message);
    } else {
      setExpenses(expenseResult.data || []);
    }
    if (receiptResult.error) {
      setMessage(receiptResult.error.message);
    } else {
      setReceipts(receiptResult.data || []);
    }

    setLoading(false);
  }

  async function addExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    if (!description.trim() || Number(amount) <= 0) {
      setMessage("Enter a description and a valid amount.");
      setSaving(false);
      return;
    }

    const { data: newExpense, error } = await supabase
      .from("expenses")
      .insert({
        company_id: companyId,
        property_id: propertyId || null,
        description: description.trim(),
        category,
        amount: Number(amount),
        currency,
        expense_date: expenseDate,
        submitted_by: userId,
        status: "Pending",
        hotel_id: null,
      })
      .select()
      .single();

    if (error) {
      setMessage(error.message);
      setSaving(false);
      return;
    }

    if (receiptFile) {
      const extension = receiptFile.name.split(".").pop() || "jpg";
      const filePath = `${companyId}/${newExpense.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("expense-receipts")
        .upload(filePath, receiptFile, {
          contentType: receiptFile.type,
          upsert: false,
        });

      if (uploadError) {
        setMessage(
          "Expense saved, but receipt upload failed: " + uploadError.message
        );
        await loadData();
        setSaving(false);
        return;
      }

      const { error: receiptError } = await supabase
        .from("expense_files")
        .insert({
          company_id: companyId,
          expense_id: newExpense.id,
          file_path: filePath,
          file_name: receiptFile.name,
          uploaded_by: userId,
        });

      if (receiptError) {
        setMessage(
          "Expense saved and file uploaded, but receipt record failed: " +
            receiptError.message
        );
        await loadData();
        setSaving(false);
        return;
      }
    }

    setMessage("Expense recorded successfully!");
    setDescription("");
    setAmount("");
    setPropertyId("");
    setReceiptFile(null);

    await loadData();
    setSaving(false);
  }

  return (
    <main className="min-h-screen bg-[#f7f7f0] p-6 text-[#183d35] md:p-10">
      <div className="mx-auto max-w-5xl">

        <a
          href="/"
          className="text-sm font-semibold text-[#147d68]"
        >
          ← Back to dashboard
        </a>

        <h1 className="mt-5 text-3xl font-bold">Expenses</h1>

        <p className="mt-2 text-sm text-gray-600">
          Record business expenses and keep digital copies of receipts.
        </p>

        <form
          onSubmit={addExpense}
          className="mt-8 space-y-5 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">Record an expense</h2>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Description
            </label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Window replacement"
              className="w-full rounded-lg border p-3"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border p-3"
              >
                <option>Maintenance</option>
                <option>Repairs</option>
                <option>Utilities</option>
                <option>Cleaning</option>
                <option>Security</option>
                <option>Supplies</option>
                <option>Staff</option>
                <option>Other</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Property
              </label>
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
              <label className="mb-2 block text-sm font-medium">
                Amount
              </label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="10000"
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Currency
              </label>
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
              <label className="mb-2 block text-sm font-medium">
                Expense date
              </label>
              <input
                required
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-lg border p-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Receipt photo
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                setReceiptFile(e.target.files?.[0] || null)
              }
              className="w-full rounded-lg border p-3"
            />
            <p className="mt-1 text-xs text-gray-500">
              Upload a photo of the receipt.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving || !companyId}
            className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Submit Expense"}
          </button>

          {message && (
            <p className="rounded-lg bg-[#edf6f1] p-3 text-sm">
              {message}
            </p>
          )}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Expense history</h2>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading expenses...</p>
          ) : expenses.length === 0 ? (
            <p className="mt-4 text-gray-500">
              No expenses recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {expenses.map((expense) => (
                <div
                  key={expense.id}
                  className="rounded-xl border border-[#e5e5d9] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">
                        {expense.description}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {expense.category} · {expense.expense_date}
                      </p>
                    </div>

                    <p className="font-bold">
                      {expense.currency}{" "}
                      {Number(expense.amount).toLocaleString()}
                    </p>
                  </div>

                 <p className="mt-3 text-sm font-semibold text-amber-700">
  Status: {expense.status}
</p>

{receipts
  .filter((receipt) => receipt.expense_id === expense.id)
  .map((receipt) => (
    <button
      key={receipt.id}
      type="button"
      onClick={async () => {
        const { data, error } = await supabase.storage
          .from("expense-receipts")
          .createSignedUrl(receipt.file_path, 60);

        if (error) {
          setMessage("Could not open receipt: " + error.message);
          return;
        }

        window.open(data.signedUrl, "_blank");
      }}
      className="mt-3 block text-sm font-semibold text-[#147d68] underline"
    >
      View Receipt: {receipt.file_name}
    </button>
  ))}
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}