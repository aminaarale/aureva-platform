"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Income = {
  id: string;
  description: string;
  amount: number;
  currency: string;
};

type Payment = {
  id: string;
  income_id: string | null;
  amount: number;
  currency: string;
  payment_method: string;
  transaction_reference: string | null;
  payment_date: string;
  status: string;
};

const currencies = ["KES", "USD", "GBP", "EUR", "AED"];

export default function PaymentsPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [incomeId, setIncomeId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [reference, setReference] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    "2026-12-18"
  );
  const [status, setStatus] = useState("Completed");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadPayments();
  }, []);

  async function loadPayments() {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      router.push("/login");
      return;
    }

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

    const company = membership.company_id;
    setCompanyId(company);

    const [incomeResult, paymentResult] = await Promise.all([
      supabase
        .from("income")
        .select("id, description, amount, currency")
        .eq("company_id", company)
        .order("created_at", { ascending: false }),

      supabase
        .from("payments")
        .select("*")
        .eq("company_id", company)
        .order("payment_date", { ascending: false }),
    ]);

    if (incomeResult.error) {
      setMessage(incomeResult.error.message);
    } else {
      setIncomes(incomeResult.data || []);
    }

    if (paymentResult.error) {
      setMessage(paymentResult.error.message);
    } else {
      setPayments(paymentResult.data || []);
    }

    setLoading(false);
  }

  const selectedIncome = incomes.find(
    (income) => income.id === incomeId
  );

  function getPaidAmount(id: string) {
    return payments
      .filter(
        (payment) =>
          payment.income_id === id &&
          payment.status.toLowerCase() === "completed"
      )
      .reduce((total, payment) => total + Number(payment.amount), 0);
  }

  function getBalance(income: Income) {
    return Math.max(
      0,
      Number(income.amount) - getPaidAmount(income.id)
    );
  }

  async function addPayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    if (!selectedIncome) {
      setMessage("Please select an income record.");
      setSaving(false);
      return;
    }

    const paymentAmount = Number(amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setMessage("Enter a valid payment amount.");
      setSaving(false);
      return;
    }

    if (paymentAmount > getBalance(selectedIncome)) {
      setMessage("Payment cannot exceed the outstanding balance.");
      setSaving(false);
      return;
    }

    const { data, error } = await supabase
      .from("payments")
      .insert({
        company_id: companyId,
        income_id: incomeId,
        bill_id: null,
        amount: paymentAmount,
        currency: selectedIncome.currency,
        payment_method: paymentMethod,
        transaction_reference: reference.trim() || null,
        payment_date: paymentDate,
        status,
      })
      .select()
      .single();

    if (error) {
      setMessage(error.message);
    } else {
      setPayments((previous) => [data as Payment, ...previous]);
      setAmount("");
      setReference("");
      setMessage("Payment recorded successfully!");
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

        <h1 className="text-3xl font-bold">Payments</h1>
        <p className="mt-2 text-sm text-gray-600">
          Record payments and track outstanding income.
        </p>

        <form
          onSubmit={addPayment}
          className="mt-8 space-y-4 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">Record a payment</h2>

          <label className="block text-sm font-medium">
            Income record
          </label>

          <select
            required
            value={incomeId}
            onChange={(e) => setIncomeId(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select income record</option>
            {incomes.map((income) => (
              <option key={income.id} value={income.id}>
                {income.description} — {income.currency}{" "}
                {income.amount}
              </option>
            ))}
          </select>

          {selectedIncome && (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div className="rounded-2xl border border-[#dcebe2] bg-[#edf6f1] p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-[#147d68]">
        <span className="text-xl">💰</span>
        <span className="text-sm font-semibold">Total income</span>
      </div>
      <p className="text-2xl font-bold text-[#176b4d]">
        {selectedIncome.currency}{" "}
        {Number(selectedIncome.amount).toLocaleString()}
      </p>
    </div>

    <div className="rounded-2xl border border-[#dce8ed] bg-[#edf5f8] p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-[#23677a]">
        <span className="text-xl">✓</span>
        <span className="text-sm font-semibold">Already paid</span>
      </div>
      <p className="text-2xl font-bold text-[#23677a]">
        {selectedIncome.currency}{" "}
        {getPaidAmount(selectedIncome.id).toLocaleString()}
      </p>
    </div>

    <div className="rounded-2xl border border-[#f0e3c9] bg-[#fff5e5] p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-[#98651c]">
        <span className="text-xl">◷</span>
        <span className="text-sm font-semibold">Outstanding</span>
      </div>
      <p className="text-2xl font-bold text-[#98651c]">
        {selectedIncome.currency}{" "}
        {getBalance(selectedIncome).toLocaleString()}
      </p>
    </div>
  </div>
)}

          <div>
            <label className="mb-2 block text-sm font-medium">
              Payment currency
            </label>
            <select
              disabled
              value={
                selectedIncome?.currency ||
                currencies[0]
              }
              className="w-full rounded-lg border bg-gray-100 p-3"
            >
              {currencies.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
              {selectedIncome &&
                !currencies.includes(selectedIncome.currency) && (
                  <option value={selectedIncome.currency}>
                    {selectedIncome.currency}
                  </option>
                )}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Currency follows the selected income record.
            </p>
          </div>

          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Payment amount"
            className="w-full rounded-lg border p-3"
          />

          <label className="block text-sm font-medium">
            Payment method
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="M-Pesa">M-Pesa</option>
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Card">Card</option>
            <option value="Other">Other</option>
          </select>

          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Transaction reference (optional)"
            className="w-full rounded-lg border p-3"
          />

          <label className="block text-sm font-medium">
            Payment date
          </label>
          <input
            required
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className="w-full rounded-lg border p-3"
          />

          <label className="block text-sm font-medium">
            Payment status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>

          <button
            disabled={saving || !companyId || !selectedIncome}
            className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Record payment"}
          </button>

          {message && <p className="text-sm">{message}</p>}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Payment history</h2>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading payments...</p>
          ) : payments.length === 0 ? (
            <p className="mt-4 text-gray-500">
              No payments recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-xl border border-[#e5e5d9] p-4"
                >
                  <h3 className="font-semibold">
                    {payment.currency}{" "}
                    {Number(payment.amount).toLocaleString()}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {payment.payment_method} · {payment.payment_date}
                  </p>
                  <p className="text-sm text-gray-600">
                    Reference: {payment.transaction_reference || "None"}
                  </p>
                  <p className="mt-2 text-sm font-semibold">
                    Status: {payment.status}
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