"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Bill = {
  id: string;
  company_id: string;
  property_id: string | null;
  bill_name: string;
  category: string | null;
  amount: number | null;
  currency: string;
  due_date: string;
  is_recurring: boolean;
  recurrence_interval: string | null;
  reminder_days: number[] | null;
  status: string;
};

type Property = {
  id: string;
  property_name?: string;
  name?: string;
  address?: string;
};

function todayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function BillsPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [companyId, setCompanyId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const [editingBillId, setEditingBillId] = useState<string | null>(null);

  const [billName, setBillName] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [category, setCategory] = useState("Water");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("KES");
  const [dueDate, setDueDate] = useState("");
  const [recurring, setRecurring] = useState(false);
  const [interval, setInterval] = useState("Monthly");
  const [reminderDays, setReminderDays] = useState("7");
  const [status, setStatus] = useState("unpaid");

  useEffect(() => {
    setDueDate(todayDate());
    void loadData();
  }, []);

  async function loadData(clearMessage = false) {
    setLoading(true);

    if (clearMessage) {
      setMessage("");
    }

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      setMessage("Please log in to view your bills.");
      setLoading(false);
      return;
    }

    const { data: membership, error: membershipError } =
      await supabase
        .from("company_members")
        .select("company_id")
        .eq("user_id", authData.user.id)
        .limit(1)
        .maybeSingle();

    if (membershipError || !membership) {
      setMessage("No company membership found.");
      setLoading(false);
      return;
    }

    const currentCompanyId = membership.company_id;
    setCompanyId(currentCompanyId);

    const { data: propertyData, error: propertyError } =
      await supabase
        .from("properties")
        .select("*")
        .eq("company_id", currentCompanyId);

    if (propertyError) {
      setMessage(propertyError.message);
      setLoading(false);
      return;
    }

    setProperties((propertyData || []) as Property[]);

    const { data: billData, error: billError } =
      await supabase
        .from("bills")
        .select("*")
        .eq("company_id", currentCompanyId)
        .order("due_date", { ascending: true });

    if (billError) {
      setMessage(billError.message);
    } else {
      setBills((billData || []) as Bill[]);
    }

    setLoading(false);
  }

  function resetForm() {
    setEditingBillId(null);
    setBillName("");
    setPropertyId("");
    setCategory("Water");
    setAmount("");
    setCurrency("KES");
    setDueDate(todayDate());
    setRecurring(false);
    setInterval("Monthly");
    setReminderDays("7");
    setStatus("unpaid");
  }

  function editBill(bill: Bill) {
    setEditingBillId(bill.id);
    setBillName(bill.bill_name);
    setPropertyId(bill.property_id || "");
    setCategory(bill.category || "Other");
    setAmount(String(bill.amount ?? ""));
    setCurrency(bill.currency || "KES");
    setDueDate(bill.due_date);
    setRecurring(bill.is_recurring);
    setInterval(bill.recurrence_interval || "Monthly");
    setReminderDays(String(bill.reminder_days?.[0] ?? 7));
    setStatus(bill.status);

    setMessage("You are editing this bill.");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveBill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!companyId) {
      setMessage("Company information is missing. Please refresh.");
      return;
    }

    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setMessage("Please enter a valid bill amount greater than zero.");
      return;
    }

    setSaving(true);
    setMessage("");

    const billData = {
      property_id: propertyId || null,
      bill_name: billName.trim(),
      category,
      amount: Number(amount),
      currency,
      due_date: dueDate,
      is_recurring: recurring,
      recurrence_interval: recurring ? interval : null,
      reminder_days: [Number(reminderDays)],
      status,
    };

    const result = editingBillId
      ? await supabase
          .from("bills")
          .update(billData)
          .eq("id", editingBillId)
          .eq("company_id", companyId)
      : await supabase
          .from("bills")
          .insert({
            ...billData,
            company_id: companyId,
            hotel_id: null,
          });

    if (result.error) {
      setMessage(result.error.message);
    } else {
      setMessage(
        editingBillId
          ? "Bill updated successfully!"
          : "Bill added successfully!"
      );

      resetForm();
      await loadData();
    }

    setSaving(false);
  }

 async function deleteBill(id: string) {
  const confirmed = window.confirm(
    "Are you sure you want to delete this bill?"
  );

  if (!confirmed) return;

  setDeletingId(id);
  console.log("Delete function started:", id);
  setMessage("");

  const { data, error } = await supabase
    .from("bills")
    .delete()
    .eq("id", id)
    .eq("company_id", companyId)
    .select("id");console.log("Delete result:", { data, error });

  if (error) {
    setMessage("Delete failed: " + error.message);
  } else if (!data || data.length === 0) {
    setMessage(
      "No bill was deleted. Check your Supabase DELETE permissions."
    );
  } else {
    if (editingBillId === id) {
      resetForm();
    }

    await loadData();
    setMessage("Bill deleted successfully!");
  }

  setDeletingId(null);
}
  function isOverdue(bill: Bill) {
    return (
      bill.status === "overdue" ||
      (bill.status === "unpaid" && bill.due_date < todayDate())
    );
  }

  function displayedStatus(bill: Bill) {
    if (bill.status === "paid") return "Paid";
    if (isOverdue(bill)) return "Overdue";
    return "Unpaid";
  }

  const paidBills = bills.filter(
    (bill) => bill.status === "paid"
  );

  const unpaidBills = bills.filter(
    (bill) => bill.status === "unpaid" && !isOverdue(bill)
  );

  const overdueBills = bills.filter(
    (bill) => isOverdue(bill) && bill.status !== "paid"
  );

  function propertyName(id: string | null) {
    if (!id) return "Not assigned";

    const property = properties.find((item) => item.id === id);

    if (!property) return "Property";

    return (
      property.property_name ||
      property.name ||
      property.address ||
      "Property"
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7f5] p-4 text-gray-800 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">
              AURÉVA MANAGEMENT
            </p>

            <h1 className="mt-2 text-3xl font-bold text-gray-900">
              Bills Management
            </h1>

            <p className="mt-2 text-gray-500">
              Manage company bills, payments and recurring expenses.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={loading}
            className="rounded-xl border border-emerald-700 px-5 py-2.5 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Refresh Bills"}
          </button>
        </div>

        {message && (
          <div className="rounded-xl border border-emerald-100 bg-white p-4 text-sm text-gray-700">
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Total Bills</p>
            <p className="mt-2 text-3xl font-bold">
              {bills.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Paid Bills</p>
            <p className="mt-2 text-3xl font-bold text-emerald-700">
              {paidBills.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Unpaid Bills</p>
            <p className="mt-2 text-3xl font-bold text-amber-600">
              {unpaidBills.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Overdue Bills</p>
            <p className="mt-2 text-3xl font-bold text-red-600">
              {overdueBills.length}
            </p>
          </div>

        </div>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-xl font-bold">
            {editingBillId ? "Edit Bill" : "Add New Bill"}
          </h2>

          <form onSubmit={saveBill} className="space-y-5">

            <div className="grid gap-5 md:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Bill Name
                </label>

                <input
                  required
                  value={billName}
                  onChange={(e) => setBillName(e.target.value)}
                  placeholder="e.g. Water Bill"
                  className="w-full rounded-xl border p-3 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Property
                </label>

                <select
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                  className="w-full rounded-xl border bg-white p-3"
                >
                  <option value="">No property assigned</option>

                  {properties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.property_name ||
                        property.name ||
                        property.address ||
                        "Property"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Category
                </label>

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border bg-white p-3"
                >
                  <option>Water</option>
                  <option>Electricity</option>
                  <option>Garbage</option>
                  <option>Internet</option>
                  <option>Maintenance</option>
                  <option>Security</option>
                  <option>Other</option>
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
                  placeholder="Enter amount"
                  className="w-full rounded-xl border p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Currency
                </label>

                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border bg-white p-3"
                >
                  <option value="KES">KES</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="SOS">SOS</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Due Date
                </label>

                <input
                  required
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Payment Status
                </label>

                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-xl border bg-white p-3"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Reminder Before Due Date
                </label>

                <select
                  value={reminderDays}
                  onChange={(e) => setReminderDays(e.target.value)}
                  className="w-full rounded-xl border bg-white p-3"
                >
                  <option value="1">1 day before</option>
                  <option value="3">3 days before</option>
                  <option value="7">7 days before</option>
                  <option value="14">14 days before</option>
                </select>
              </div>

            </div>

            <div className="rounded-xl bg-emerald-50 p-4">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                  className="h-5 w-5 accent-emerald-700"
                />

                <span className="font-medium text-emerald-900">
                  This is a recurring bill
                </span>
              </label>

              {recurring && (
                <div className="mt-4 max-w-md">
                  <label className="mb-2 block text-sm font-medium">
                    Recurrence Interval
                  </label>

                  <select
                    value={interval}
                    onChange={(e) => setInterval(e.target.value)}
                    className="w-full rounded-xl border bg-white p-3"
                  >
                    <option>Weekly</option>
                    <option>Monthly</option>
                    <option>Quarterly</option>
                    <option>Yearly</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-800 px-6 py-3 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingBillId
                    ? "Update Bill"
                    : "Add Bill"}
              </button>

              {editingBillId && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setMessage("");
                  }}
                  className="rounded-xl border px-6 py-3 font-semibold"
                >
                  Cancel Editing
                </button>
              )}
            </div>

          </form>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-bold">
            All Bills
          </h2>

          {loading ? (
            <p className="text-gray-500">Loading bills...</p>
          ) : bills.length === 0 ? (
            <p className="text-gray-500">
              No bills have been added yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">

                <thead className="bg-emerald-50 text-emerald-900">
                  <tr>
                    <th className="p-3">Bill</th>
                    <th className="p-3">Property</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Due Date</th>
                    <th className="p-3">Recurring</th>
                    <th className="p-3">Reminder</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {bills.map((bill) => {
                    const currentStatus = displayedStatus(bill);

                    return (
                      <tr key={bill.id} className="border-b">

                        <td className="p-3 font-medium">
                          {bill.bill_name}
                        </td>

                        <td className="p-3">
                          {propertyName(bill.property_id)}
                        </td>

                        <td className="p-3">
                          {bill.category || "Other"}
                        </td>

                        <td className="p-3">
                          {bill.currency}{" "}
                          {Number(bill.amount || 0).toLocaleString()}
                        </td>

                        <td className="p-3">
                          {bill.due_date}
                        </td>

                        <td className="p-3">
                          {bill.is_recurring
                            ? bill.recurrence_interval
                            : "No"}
                        </td>

                        <td className="p-3">
                          {bill.reminder_days?.length
                            ? `${bill.reminder_days[0]} days before`
                            : "Not set"}
                        </td>

                        <td className="p-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              currentStatus === "Paid"
                                ? "bg-emerald-100 text-emerald-800"
                                : currentStatus === "Overdue"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {currentStatus}
                          </span>
                        </td>

                        <td className="p-3">
                          <div className="flex gap-2">

                            <button
                              type="button"
                              onClick={() => editBill(bill)}
                              className="rounded-lg bg-emerald-100 px-3 py-2 text-emerald-800"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={deletingId === bill.id}
onClick={() => {
  alert("Delete button clicked");
  void deleteBill(bill.id);
}}                              className="rounded-lg bg-red-100 px-3 py-2 text-red-700 disabled:opacity-50"
                            >
                              {deletingId === bill.id
                                ? "Deleting..."
                                : "Delete"}
                            </button>

                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>

              </table>
            </div>
          )}
        </section>

      </div>
    </main>
  );
}