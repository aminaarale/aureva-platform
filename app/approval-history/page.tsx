"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Approval = {
  id: string;
  expense_id: string;
  reviewer_id: string;
  decision: string;
  comments: string | null;
  reviewed_at: string;
};

type Expense = {
  id: string;
  description: string;
  category: string;
  amount: number;
  currency: string;
  expense_date: string;
};

export default function ApprovalHistoryPage() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [reviewerNames, setReviewerNames] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadHistory();
  }, []);

  async function loadHistory() {
    setLoading(true);
    setMessage("");

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      setMessage("Please log in again.");
      setLoading(false);
      return;
    }

    const { data: membership, error: membershipError } =
      await supabase
        .from("company_members")
        .select("company_id, role")
        .eq("user_id", userData.user.id)
        .limit(1)
        .single();

    if (membershipError || !membership) {
      setMessage("Could not find your company membership.");
      setLoading(false);
      return;
    }

    if (!["owner", "admin"].includes(membership.role)) {
      setMessage(
        "You do not have permission to view approval history."
      );
      setLoading(false);
      return;
    }

    const { data: expenseData, error: expenseError } =
      await supabase
        .from("expenses")
        .select(
          "id, description, category, amount, currency, expense_date"
        )
        .eq("company_id", membership.company_id);

    if (expenseError) {
      setMessage(expenseError.message);
      setLoading(false);
      return;
    }

    const expenseList = expenseData || [];
    setExpenses(expenseList);

    if (expenseList.length === 0) {
      setApprovals([]);
      setReviewerNames({});
      setLoading(false);
      return;
    }

    const expenseIds = expenseList.map(
      (expense) => expense.id
    );

    const { data: approvalData, error: approvalError } =
      await supabase
        .from("expense_approvals")
        .select(
          "id, expense_id, reviewer_id, decision, comments, reviewed_at"
        )
        .in("expense_id", expenseIds)
        .order("reviewed_at", { ascending: false });

    if (approvalError) {
      setMessage(approvalError.message);
      setApprovals([]);
      setLoading(false);
      return;
    }

    const approvalList = approvalData || [];
    setApprovals(approvalList);

    const reviewerIds = [
      ...new Set(
        approvalList.map((approval) => approval.reviewer_id)
      ),
    ];

    if (reviewerIds.length > 0) {
      const { data: profiles, error: profileError } =
        await supabase
          .from("profiles")
          .select("user_id, full_name")
          .in("user_id", reviewerIds);

      if (profileError) {
        setMessage(
          "Approval history loaded, but reviewer names could not be loaded: " +
            profileError.message
        );
      } else {
        const names: Record<string, string> = {};

        (profiles || []).forEach((profile) => {
          names[profile.user_id] =
            profile.full_name || "Unknown reviewer";
        });

        setReviewerNames(names);
      }
    } else {
      setReviewerNames({});
    }

    setLoading(false);
  }

  function getExpense(expenseId: string) {
    return expenses.find(
      (expense) => expense.id === expenseId
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f8f7] p-6">
      <div className="mx-auto max-w-5xl">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#174b40]">
              Approval History
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              View past expense approval decisions and reviewers.
            </p>
          </div>

          <button
            type="button"
            onClick={loadHistory}
            disabled={loading}
            className="rounded-lg bg-[#147d68] px-5 py-2.5 font-semibold text-white hover:bg-[#106653] disabled:opacity-50"
          >
            {loading ? "Loading..." : "Refresh History"}
          </button>
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {message}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
            Loading approval history...
          </div>
        ) : approvals.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center shadow-sm">
            <h2 className="font-semibold text-gray-800">
              No approval records found
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Approved and rejected expenses will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {approvals.map((approval) => {
              const expense = getExpense(
                approval.expense_id
              );

              const isApproved =
                approval.decision === "approved";

              return (
                <div
                  key={approval.id}
                  className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-gray-800">
                        {expense?.description || "Expense"}
                      </h2>

                      <p className="mt-1 text-sm text-gray-500">
                        {expense?.category || "Uncategorized"}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${
                        isApproved
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {isApproved ? "Approved" : "Rejected"}
                    </span>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-gray-400">
                        Expense Amount
                      </p>

                      <p className="mt-1 font-semibold text-gray-800">
                        {expense?.currency || "KES"}{" "}
                        {Number(
                          expense?.amount || 0
                        ).toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Expense Date
                      </p>

                      <p className="mt-1 font-medium text-gray-800">
                        {expense?.expense_date || "Not available"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Reviewed By
                      </p>

                      <p className="mt-1 font-semibold text-gray-800">
                        {reviewerNames[approval.reviewer_id] ||
                          "Reviewer name unavailable"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-400">
                        Reviewed On
                      </p>

                      <p className="mt-1 text-sm text-gray-700">
                        {new Date(
                          approval.reviewed_at
                        ).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-lg bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Review Comments
                    </p>

                    <p className="mt-2 text-sm text-gray-700">
                      {approval.comments ||
                        "No comments provided."}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}