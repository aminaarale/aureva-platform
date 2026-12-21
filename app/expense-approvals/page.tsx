"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Expense = {
  id: string;
  company_id: string;
  description: string;
  category: string;
  amount: number;
  currency: string;
  expense_date: string;
  submitted_by: string;
  status: string;
  created_at: string;
};

export default function ExpenseApprovalsPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadExpenses();
  }, []);

  async function loadExpenses() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      window.location.href = "/login";
      return;
    }

    const { data: membership, error: memberError } = await supabase
      .from("company_members")
      .select("company_id, role")
      .eq("user_id", userData.user.id)
      .limit(1)
      .single();

    if (memberError || !membership) {
      setMessage("Could not find your company.");
      setLoading(false);
      return;
    }

    if (!["owner", "admin"].includes(membership.role)) {
      setMessage("Only company owners and admins can review expenses.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("company_id", membership.company_id)
      .eq("status", "Pending")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setExpenses(data || []);
    }

    setLoading(false);
  }
  async function reviewExpense(
    expense: Expense,
    decision: "approved" | "rejected"
  ) {
    setSaving(true);
    setMessage("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setMessage("Please log in again.");
      setSaving(false);
      return;
    }

    const { error: approvalError } = await supabase
      .from("expense_approvals")
      .insert({
        expense_id: expense.id,
        reviewer_id: userData.user.id,
        decision,
        comments: reviewComments[expense.id] || null,
        reviewed_at: new Date().toISOString(),
      });

    if (approvalError) {
      setMessage(approvalError.message);
      setSaving(false);
      return;
    }

    const { error: updateError } = await supabase
      .from("expenses")
.update({
  status: decision === "approved" ? "Approved" : "Rejected",
})      .eq("id", expense.id)
      .eq("company_id", expense.company_id);

    if (updateError) {
      setMessage(
        "Decision saved, but expense status update failed: " +
          updateError.message
      );
      setSaving(false);
      return;
    }

    setMessage(`Expense ${decision.toLowerCase()} successfully.`);
    await loadExpenses();
    setSaving(false);
  }

  return (
    <main className="min-h-screen bg-[#f7f7f0] p-6 text-[#183d35] md:p-10">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm font-semibold text-[#147d68]">
          ← Back to dashboard
        </a>

        <h1 className="mt-5 text-3xl font-bold">
          Expense Approvals
        </h1>

        <p className="mt-2 text-sm text-gray-600">
          Review and manage expenses submitted by your company members.
        </p>

        {message && (
          <p className="mt-5 rounded-lg bg-[#edf6f1] p-3 text-sm">
            {message}
          </p>
        )}

        {loading ? (
          <p className="mt-6">Loading pending expenses...</p>
        ) : expenses.length === 0 ? (
          <p className="mt-6 rounded-xl bg-white p-6 text-gray-500">
            No pending expenses to review.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {expenses.map((expense) => (
              <div
                key={expense.id}
                className="rounded-xl border border-[#e5e5d9] bg-white p-5 shadow-sm"
              >
                <h2 className="text-lg font-semibold">
                  {expense.description}
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  {expense.category} · {expense.expense_date}
                </p>

                <p className="mt-3 text-xl font-bold">
                  {expense.currency}{" "}
                  {Number(expense.amount).toLocaleString()}
                </p>

                <p className="mt-3 text-sm text-amber-700">
                  Status: {expense.status}
                </p>
                <div className="mt-4 space-y-3">
  <textarea
    value={reviewComments[expense.id] || ""}
    onChange={(e) =>
      setReviewComments((prev) => ({
        ...prev,
        [expense.id]: e.target.value,
      }))
    }
    placeholder="Add review comments (optional)"
    className="w-full rounded-lg border p-3 text-sm"
    rows={3}
  />

  <div className="flex flex-wrap gap-3">
    <button
      type="button"
      disabled={saving}
      onClick={() => reviewExpense(expense, "approved")}
      className="rounded-lg bg-[#147d68] px-5 py-2 font-semibold text-white disabled:opacity-50"
    >
      {saving ? "Saving..." : "Approve"}
    </button>

    <button
      type="button"
      disabled={saving}
      onClick={() => reviewExpense(expense, "rejected")}
      className="rounded-lg bg-red-600 px-5 py-2 font-semibold text-white disabled:opacity-50"
    >
      {saving ? "Saving..." : "Reject"}
    </button>
  </div>
</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}