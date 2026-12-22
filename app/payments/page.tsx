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

type RentCharge = {
  id: string;
  lease_id: string;
  tenant_id: string;
  unit_id: string;
  billing_period: string;
  due_date: string;
  amount_due: number;
  currency: string;
  status: string;
};

type Payment = {
  id: string;
  income_id: string | null;
  rent_charge_id: string | null;
  amount: number;
  currency: string;
  payment_method: string;
  transaction_reference: string | null;
  payment_date: string;
  status: string;
};

const currencies = ["KES", "USD", "GBP", "EUR", "AED"];

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function PaymentsPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [rentCharges, setRentCharges] = useState<RentCharge[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [paymentType, setPaymentType] = useState("rent");
  const [incomeId, setIncomeId] = useState("");
  const [rentChargeId, setRentChargeId] = useState("");

  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [reference, setReference] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [status, setStatus] = useState("Completed");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadPayments();
  }, []);

  async function loadPayments() {
    setPaymentDate(getToday());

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

    const [incomeResult, chargeResult, paymentResult] =
      await Promise.all([
        supabase
          .from("income")
          .select("id, description, amount, currency")
          .eq("company_id", company)
          .order("created_at", { ascending: false }),

        supabase
          .from("rent_charges")
          .select(
            "id, lease_id, tenant_id, unit_id, billing_period, due_date, amount_due, currency, status"
          )
          .eq("company_id", company)
          .order("due_date", { ascending: false }),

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

    if (chargeResult.error) {
      setMessage(chargeResult.error.message);
    } else {
      setRentCharges(chargeResult.data || []);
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

  const selectedCharge = rentCharges.find(
    (charge) => charge.id === rentChargeId
  );

  function getIncomePaidAmount(id: string) {
    return payments
      .filter(
        (payment) =>
          payment.income_id === id &&
          payment.status.toLowerCase() === "completed"
      )
      .reduce(
        (total, payment) => total + Number(payment.amount),
        0
      );
  }

  function getRentPaidAmount(id: string) {
    return payments
      .filter(
        (payment) =>
          payment.rent_charge_id === id &&
          payment.status.toLowerCase() === "completed"
      )
      .reduce(
        (total, payment) => total + Number(payment.amount),
        0
      );
  }

  function getIncomeBalance(income: Income) {
    return Math.max(
      0,
      Number(income.amount) - getIncomePaidAmount(income.id)
    );
  }

  function getRentBalance(charge: RentCharge) {
    return Math.max(
      0,
      Number(charge.amount_due) - getRentPaidAmount(charge.id)
    );
  }

  async function addPayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const paymentAmount = Number(amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setMessage("Enter a valid payment amount.");
      setSaving(false);
      return;
    }

    let selectedCurrency = "";
    let selectedBalance = 0;

    if (paymentType === "rent") {
      if (!selectedCharge) {
        setMessage("Please select a rent charge.");
        setSaving(false);
        return;
      }

      selectedBalance = getRentBalance(selectedCharge);
      selectedCurrency = selectedCharge.currency;
    } else {
      if (!selectedIncome) {
        setMessage("Please select an income record.");
        setSaving(false);
        return;
      }

      selectedBalance = getIncomeBalance(selectedIncome);
      selectedCurrency = selectedIncome.currency;
    }

    if (selectedBalance <= 0) {
      setMessage("This record has already been fully paid.");
      setSaving(false);
      return;
    }

    if (paymentAmount > selectedBalance) {
      setMessage("Payment cannot exceed the outstanding balance.");
      setSaving(false);
      return;
    }

    const paymentData = {
      company_id: companyId,
      income_id: paymentType === "income" ? incomeId : null,
      rent_charge_id:
        paymentType === "rent" ? rentChargeId : null,
      bill_id: null,
      amount: paymentAmount,
      currency: selectedCurrency,
      payment_method: paymentMethod,
      transaction_reference: reference.trim() || null,
      payment_date: paymentDate,
      status,
    };

    const { data, error } = await supabase
      .from("payments")
      .insert(paymentData)
      .select()
      .single();

    if (error) {
      setMessage(error.message);
      setSaving(false);
      return;
    }

    const newPayment = data as Payment;

    setPayments((previous) => [newPayment, ...previous]);

    if (paymentType === "rent" && selectedCharge) {
      if (status.toLowerCase() === "completed") {
        const newPaidAmount =
          getRentPaidAmount(selectedCharge.id) + paymentAmount;

        const remaining =
          Number(selectedCharge.amount_due) - newPaidAmount;

        let newChargeStatus = "pending";

        if (remaining <= 0.009) {
          newChargeStatus = "paid";
        } else if (selectedCharge.due_date < getToday()) {
          newChargeStatus = "overdue";
        } else if (newPaidAmount > 0) {
          newChargeStatus = "partial";
        }

        const { error: updateError } = await supabase
          .from("rent_charges")
          .update({ status: newChargeStatus })
          .eq("id", selectedCharge.id)
          .eq("company_id", companyId);

        if (updateError) {
          setMessage(
            "Payment was recorded, but the rent charge status could not be updated. Please refresh and check it."
          );
          setSaving(false);
          return;
        }

        setRentCharges((previous) =>
          previous.map((charge) =>
            charge.id === selectedCharge.id
              ? { ...charge, status: newChargeStatus }
              : charge
          )
        );
      }
    }

    setAmount("");
    setReference("");
    setMessage("Payment recorded successfully!");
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
          Record rent and other income payments, including partial
          payments.
        </p>

        <form
          onSubmit={addPayment}
          className="mt-8 space-y-4 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">
            Record a payment
          </h2>

          <label className="block text-sm font-medium">
            Payment for
          </label>

          <select
            value={paymentType}
            onChange={(e) => {
              setPaymentType(e.target.value);
              setIncomeId("");
              setRentChargeId("");
              setAmount("");
              setMessage("");
            }}
            className="w-full rounded-lg border p-3"
          >
            <option value="rent">Monthly rent charge</option>
            <option value="income">Other income record</option>
          </select>

          {paymentType === "rent" ? (
            <>
              <label className="block text-sm font-medium">
                Rent charge
              </label>

              <select
                required
                value={rentChargeId}
                onChange={(e) => setRentChargeId(e.target.value)}
                className="w-full rounded-lg border p-3"
              >
                <option value="">Select rent charge</option>

                {rentCharges
                  .filter((charge) => getRentBalance(charge) > 0)
                  .map((charge) => (
                    <option key={charge.id} value={charge.id}>
                      {charge.billing_period} — {charge.currency}{" "}
                      {Number(charge.amount_due).toLocaleString()} —
                      Due {charge.due_date}
                    </option>
                  ))}
              </select>

              {selectedCharge && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#dcebe2] bg-[#edf6f1] p-5">
                    <p className="text-sm font-semibold text-[#147d68]">
                      Rent due
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {selectedCharge.currency}{" "}
                      {Number(
                        selectedCharge.amount_due
                      ).toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#dce8ed] bg-[#edf5f8] p-5">
                    <p className="text-sm font-semibold text-[#23677a]">
                      Already paid
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {selectedCharge.currency}{" "}
                      {getRentPaidAmount(
                        selectedCharge.id
                      ).toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#f0e3c9] bg-[#fff5e5] p-5">
                    <p className="text-sm font-semibold text-[#98651c]">
                      Outstanding
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {selectedCharge.currency}{" "}
                      {getRentBalance(
                        selectedCharge
                      ).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              {selectedCharge && (
                <p className="text-sm text-gray-600">
                  Due date: {selectedCharge.due_date}
                </p>
              )}
            </>
          ) : (
            <>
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
                  <div className="rounded-2xl border border-[#dcebe2] bg-[#edf6f1] p-5">
                    <p className="text-sm font-semibold text-[#147d68]">
                      Total income
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {selectedIncome.currency}{" "}
                      {Number(
                        selectedIncome.amount
                      ).toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#dce8ed] bg-[#edf5f8] p-5">
                    <p className="text-sm font-semibold text-[#23677a]">
                      Already paid
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {selectedIncome.currency}{" "}
                      {getIncomePaidAmount(
                        selectedIncome.id
                      ).toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#f0e3c9] bg-[#fff5e5] p-5">
                    <p className="text-sm font-semibold text-[#98651c]">
                      Outstanding
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {selectedIncome.currency}{" "}
                      {getIncomeBalance(
                        selectedIncome
                      ).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium">
              Payment currency
            </label>

            <select
              disabled
              value={
                paymentType === "rent"
                  ? selectedCharge?.currency || currencies[0]
                  : selectedIncome?.currency || currencies[0]
              }
              className="w-full rounded-lg border bg-gray-100 p-3"
            >
              {currencies.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}

              {(
                paymentType === "rent"
                  ? selectedCharge?.currency
                  : selectedIncome?.currency
              ) &&
                !currencies.includes(
                  paymentType === "rent"
                    ? selectedCharge!.currency
                    : selectedIncome!.currency
                ) && (
                  <option
                    value={
                      paymentType === "rent"
                        ? selectedCharge!.currency
                        : selectedIncome!.currency
                    }
                  >
                    {paymentType === "rent"
                      ? selectedCharge!.currency
                      : selectedIncome!.currency}
                  </option>
                )}
            </select>

            <p className="mt-1 text-xs text-gray-500">
              Currency follows the selected record.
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
            disabled={
              saving ||
              !companyId ||
              !paymentDate ||
              (paymentType === "rent"
                ? !selectedCharge
                : !selectedIncome)
            }
            className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Record payment"}
          </button>

          {message && (
            <p className="text-sm">{message}</p>
          )}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">
            Payment history
          </h2>

          {loading ? (
            <p className="mt-4 text-gray-500">
              Loading payments...
            </p>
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
                    {payment.rent_charge_id
                      ? "Rent payment"
                      : payment.income_id
                        ? "Income payment"
                        : "Other payment"}
                  </p>

                  <p className="text-sm text-gray-600">
                    {payment.payment_method} ·{" "}
                    {payment.payment_date}
                  </p>

                  <p className="text-sm text-gray-600">
                    Reference:{" "}
                    {payment.transaction_reference || "None"}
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