"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function CreateCompanyPage() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      if (!userData.user) {
        router.push("/login");
        return;
      }

      const { data, error } = await supabase.rpc(
        "create_company_for_current_user",
        {
          p_company_name: companyName,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error("Company creation did not return an ID.");
      }

      setMessage("Your company has been created successfully!");

      router.push("/");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not create your company."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f5f2ea] p-6">
      <form
        onSubmit={handleCreateCompany}
        className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 shadow-lg"
      >
        <h1 className="text-3xl font-semibold text-[#203b32]">
          AURÉVA
        </h1>

        <p className="text-gray-600">
          Set up your real estate or hotel management company.
        </p>

        <input
          type="text"
          placeholder="Enter your company name"
          className="w-full rounded-lg border p-3"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          required
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[#203b32] p-3 text-white disabled:opacity-50"
        >
          {loading ? "Creating company..." : "Create company"}
        </button>

        {message && (
          <p className="text-sm text-gray-700">{message}</p>
        )}
      </form>
    </main>
  );
}