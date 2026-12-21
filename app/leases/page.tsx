"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Option = { id: string; name: string };
type Unit = {
  id: string;
  unit_name: string;
  property_id: string;
};
type Lease = {
  id: string;
  unit_id: string;
  landlord_id: string;
  tenant_id: string;
  start_date: string;
  end_date: string;
  monthly_rent: number;
  deposit_amount: number;
  status: string;
};

export default function LeasesPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [units, setUnits] = useState<Unit[]>([]);
  const [landlords, setLandlords] = useState<Option[]>([]);
  const [tenants, setTenants] = useState<Option[]>([]);
  const [leases, setLeases] = useState<Lease[]>([]);

  const [unitId, setUnitId] = useState("");
  const [landlordId, setLandlordId] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [monthlyRent, setMonthlyRent] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [status, setStatus] = useState("Pending");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadPage();
  }, []);

  async function loadPage() {
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      router.push("/login");
      return;
    }

    const { data: membership, error: membershipError } =
      await supabase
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

    const company = membership.company_id;
    setCompanyId(company);

    const [unitResult, landlordResult, tenantResult, leaseResult] =
      await Promise.all([
        supabase
          .from("units")
          .select("id, unit_name, property_id")
          .eq("company_id", company),
        supabase
          .from("landlords")
          .select("id, full_name")
          .eq("company_id", company),
        supabase
          .from("tenants")
          .select("id, full_name")
          .eq("company_id", company),
        supabase
          .from("leases")
          .select("*")
          .eq("company_id", company)
          .order("created_at", { ascending: false }),
      ]);

    if (unitResult.error) setMessage(unitResult.error.message);
    else setUnits(unitResult.data || []);

    if (landlordResult.error) setMessage(landlordResult.error.message);
    else
      setLandlords(
        (landlordResult.data || []).map((item) => ({
          id: item.id,
          name: item.full_name,
        }))
      );

    if (tenantResult.error) setMessage(tenantResult.error.message);
    else
      setTenants(
        (tenantResult.data || []).map((item) => ({
          id: item.id,
          name: item.full_name,
        }))
      );

    if (leaseResult.error) setMessage(leaseResult.error.message);
    else setLeases(leaseResult.data || []);

    setLoading(false);
  }

  async function addLease(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const { data, error } = await supabase
      .from("leases")
      .insert({
        company_id: companyId,
        unit_id: unitId,
        landlord_id: landlordId,
        tenant_id: tenantId,
        start_date: startDate,
        end_date: endDate,
        monthly_rent: Number(monthlyRent),
        deposit_amount: Number(depositAmount || 0),
        status,
      })
      .select()
      .single();

    if (error) {
      setMessage(error.message);
    } else {
      setLeases((previous) => [data as Lease, ...previous]);
      setUnitId("");
      setLandlordId("");
      setTenantId("");
      setStartDate("");
      setEndDate("");
      setMonthlyRent("");
      setDepositAmount("");
      setStatus("Pending");
      setMessage("Lease created successfully!");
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

        <h1 className="text-3xl font-bold">Leases</h1>
        <p className="mt-2 text-sm text-gray-600">
          Create and manage rental agreements.
        </p>

        <form
          onSubmit={addLease}
          className="mt-8 space-y-4 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">Create a lease</h2>

          <label className="block text-sm font-medium">Unit</label>
          <select
            required
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select unit</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.unit_name}
              </option>
            ))}
          </select>

          <label className="block text-sm font-medium">Landlord</label>
          <select
            required
            value={landlordId}
            onChange={(e) => setLandlordId(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select landlord</option>
            {landlords.map((landlord) => (
              <option key={landlord.id} value={landlord.id}>
                {landlord.name}
              </option>
            ))}
          </select>

          <label className="block text-sm font-medium">Tenant</label>
          <select
            required
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="">Select tenant</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </select>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Lease start date
              </label>
              <input
                required
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border p-3"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Lease end date
              </label>
              <input
                required
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border p-3"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
              placeholder="Monthly rent"
              className="w-full rounded-lg border p-3"
            />

            <input
              type="number"
              min="0"
              step="0.01"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              placeholder="Deposit amount"
              className="w-full rounded-lg border p-3"
            />
          </div>

          <label className="block text-sm font-medium">Lease status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border p-3"
          >
            <option value="Pending">Pending</option>
            <option value="Active">Active</option>
            <option value="Expired">Expired</option>
            <option value="Terminated">Terminated</option>
          </select>

          <button
            disabled={saving || !companyId}
            className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Create lease"}
          </button>

          {message && <p className="text-sm">{message}</p>}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Registered leases</h2>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading leases...</p>
          ) : leases.length === 0 ? (
            <p className="mt-4 text-gray-500">No leases created yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {leases.map((lease) => (
                <div
                  key={lease.id}
                  className="rounded-xl border border-[#e5e5d9] p-4"
                >
                  <h3 className="font-semibold">
                    {units.find((unit) => unit.id === lease.unit_id)
                      ?.unit_name || "Unit"}
                  </h3>
                  <p className="text-sm text-gray-600">
                    Tenant:{" "}
                    {tenants.find((tenant) => tenant.id === lease.tenant_id)
                      ?.name || "Tenant"}
                  </p>
                  <p className="text-sm text-gray-600">
                    Monthly rent: {lease.monthly_rent}
                  </p>
                  <p className="text-sm text-gray-600">
                    {lease.start_date} to {lease.end_date}
                  </p>
                  <p className="mt-2 text-sm font-semibold">
                    Status: {lease.status}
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