"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const navigation = [
  { name: "Overview", icon: "◫" },
  { name: "Properties", icon: "⌂" },
  { name: "Units", icon: "▦" },
  { name: "Tenants", icon: "♙" },
  { name: "Landlords", icon: "♧" },
  { name: "Hotels", icon: "⌑" },
  { name: "Reservations", icon: "▤" },
  { name: "Expenses", icon: "↗" },
  { name: "Income", icon: "↙" },
  { name: "Bills & reminders", icon: "◷" },
  { name: "Reports", icon: "▥" },
  { name: "Settings", icon: "⚙" },
];

export default function Home() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState("Loading company...");
  const [userEmail, setUserEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCompany() {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        router.push("/login");
        return;
      }

      setUserEmail(userData.user.email ?? "");

      const { data: membership, error } = await supabase
        .from("company_members")
        .select("company_id, companies(name)")
        .eq("user_id", userData.user.id)
        .limit(1)
        .maybeSingle();

      if (error) {
        setCompanyName("Company could not be loaded");
      } else if (membership) {
        const company = membership.companies as unknown as
          | { name: string }
          | null;
        setCompanyName(company?.name ?? "Your company");
      } else {
        setCompanyName("No company assigned");
      }

      setLoading(false);
    }

    loadCompany();
  }, [router]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="min-h-screen bg-[#f4f6f1] text-[#203b32]">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 flex-col bg-[#173d32] p-6 text-white lg:flex">
          <div className="mb-10">
            <h1 className="text-3xl font-semibold tracking-[0.18em]">
              AURÉVA
            </h1>
            <p className="mt-2 text-xs tracking-[0.2em] text-[#c5b58a]">
              PROPERTY & HOTEL MANAGEMENT
            </p>
          </div>

          <p className="mb-4 text-xs uppercase tracking-widest text-[#a9c2b4]">
            Workspace
          </p>

          <nav className="flex-1 space-y-2">
            {navigation.map((item, index) => (
              <button
                key={item.name}
                onClick={() => {
                  if (index === 0) window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                  index === 0
                    ? "bg-[#c5a46d] font-semibold text-[#173d32]"
                    : "text-[#e0e9e3] hover:bg-white/10"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {item.name}
              </button>
            ))}
          </nav>

          <div className="mt-8 rounded-xl border border-white/15 bg-white/5 p-4">
            <p className="text-xs text-[#c5b58a]">CURRENT COMPANY</p>
            <p className="mt-2 font-medium">{companyName}</p>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e3e8df] bg-white px-6 py-5 md:px-10">
            <div>
              <p className="text-sm text-gray-500">Workspace / Overview</p>
              <h2 className="mt-1 text-xl font-semibold">Dashboard</h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium">{companyName}</p>
                <p className="text-xs text-gray-500">{userEmail}</p>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-[#dce4dc] px-4 py-2 text-sm hover:bg-gray-50"
              >
                Sign out
              </button>
            </div>
          </header>

          <div className="p-6 md:p-10">
            <div className="mb-8 rounded-2xl bg-gradient-to-r from-[#173d32] via-[#23614e] to-[#287b70] p-7 text-white shadow-lg md:p-9">
              <p className="text-sm text-[#d6e5db]">WELCOME TO AURÉVA</p>
              <h2 className="mt-3 text-3xl font-semibold">
                {loading ? "Loading your workspace..." : companyName}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#e0ece5]">
                Your central workspace for managing properties, hotels,
                finances and operations.
              </p>
              <div className="mt-6 inline-block rounded-lg bg-[#c5a46d] px-5 py-3 text-sm font-semibold text-[#173d32]">
                Your workspace is connected
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-lg font-semibold">Business overview</h3>
              <p className="mt-1 text-sm text-gray-500">
                Your company performance at a glance.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { title: "Properties", value: "—", note: "Awaiting property records", color: "#dcece4" },
                { title: "Total units", value: "—", note: "Awaiting unit records", color: "#e5e4f5" },
                { title: "Monthly income", value: "—", note: "Awaiting income records", color: "#f3e8d5" },
                { title: "Total expenses", value: "—", note: "Awaiting expense records", color: "#f4e1df" },
              ].map((stat) => (
                <div
                  key={stat.title}
                  className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm"
                >
                  <div
                    className="mb-5 h-2 w-12 rounded-full"
                    style={{ backgroundColor: stat.color }}
                  />
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <p className="mt-2 text-3xl font-semibold">{stat.value}</p>
                  <p className="mt-2 text-xs text-gray-400">{stat.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 grid gap-6 xl:grid-cols-2">
              <div className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm">
                <h3 className="font-semibold">Financial performance</h3>
                <p className="mt-2 text-sm text-gray-500">
                  Income and expenses will appear here once records are added.
                </p>
                <div className="mt-8 flex h-40 items-end justify-around gap-3">
                  {[35, 55, 42, 75, 48, 88, 62].map((height, index) => (
                    <div
                      key={index}
                      className="w-full rounded-t-lg bg-[#dcece4]"
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
                <p className="mt-3 text-center text-xs text-gray-400">
                  Illustrative layout only — not real financial data
                </p>
              </div>

              <div className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm">
                <h3 className="font-semibold">Quick actions</h3>
                <p className="mt-2 text-sm text-gray-500">
                  Start organising your company.
                </p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {["Add property", "Add hotel", "Record expense", "View reports"].map(
                    (action) => (
                      <div
                        key={action}
                        className="rounded-xl border border-[#e6ebe4] bg-[#f8faf7] p-4 text-sm font-medium"
                      >
                        {action}
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            <p className="mt-10 text-center text-xs text-gray-400">
              AURÉVA · Intelligent property and hotel management
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}