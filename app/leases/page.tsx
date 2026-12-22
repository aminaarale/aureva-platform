"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Option = {
  id: string;
  name: string;
  is_archived: boolean;
};

type Property = {
  id: string;
  name: string;
  is_archived: boolean;
};

type Unit = {
  id: string;
  unit_name: string;
  property_id: string;
  is_archived: boolean;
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
  rent_due_rule: string;
  custom_due_day: number | null;
};

export default function LeasesPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);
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

  const [rentDueRule, setRentDueRule] = useState("first_day");
  const [customDueDay, setCustomDueDay] = useState("1");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const activePropertyIds = properties
    .filter((property) => !property.is_archived)
    .map((property) => property.id);

  const availableUnits = units.filter(
    (unit) =>
      !unit.is_archived &&
      activePropertyIds.includes(unit.property_id)
  );

  const availableLandlords = landlords.filter(
    (landlord) => !landlord.is_archived
  );

  const availableTenants = tenants.filter(
    (tenant) => !tenant.is_archived
  );

  useEffect(() => {
    loadPage();
  }, []);

  async function loadPage() {
    setLoading(true);
    setMessage("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      router.push("/login");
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

    const company = membership.company_id;
    setCompanyId(company);

    const [
      propertyResult,
      unitResult,
      landlordResult,
      tenantResult,
      leaseResult,
    ] = await Promise.all([
      supabase
        .from("properties")
        .select("id, name, is_archived")
        .eq("company_id", company),

      supabase
        .from("units")
        .select("id, unit_name, property_id, is_archived")
        .eq("company_id", company),

      supabase
        .from("landlords")
        .select("id, full_name, is_archived")
        .eq("company_id", company),

      supabase
        .from("tenants")
        .select("id, full_name, is_archived")
        .eq("company_id", company),

      supabase
        .from("leases")
        .select("*")
        .eq("company_id", company)
        .order("created_at", { ascending: false }),
    ]);

    const errors = [
      propertyResult.error,
      unitResult.error,
      landlordResult.error,
      tenantResult.error,
      leaseResult.error,
    ].filter(Boolean);

    if (errors.length > 0) {
      setMessage(errors.map((error) => error!.message).join(" | "));
    }

    setProperties(propertyResult.data || []);
    setUnits(unitResult.data || []);

    setLandlords(
      (landlordResult.data || []).map((item) => ({
        id: item.id,
        name: item.full_name,
        is_archived: item.is_archived,
      }))
    );

    setTenants(
      (tenantResult.data || []).map((item) => ({
        id: item.id,
        name: item.full_name,
        is_archived: item.is_archived,
      }))
    );

    setLeases(leaseResult.data || []);

    setLoading(false);
  }

  async function addLease(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    if (!startDate || !endDate || endDate <= startDate) {
      setMessage("The lease end date must be after the start date.");
      setSaving(false);
      return;
    }

    if (Number(monthlyRent) <= 0 || Number(depositAmount || 0) < 0) {
      setMessage("Enter a valid rent and deposit amount.");
      setSaving(false);
      return;
    }

    if (
      rentDueRule === "custom_day" &&
      (!Number.isInteger(Number(customDueDay)) ||
        Number(customDueDay) < 1 ||
        Number(customDueDay) > 28)
    ) {
      setMessage("Choose a custom rent due day between 1 and 28.");
      setSaving(false);
      return;
    }

    if (!unitId || !landlordId || !tenantId) {
      setMessage("Select a unit, landlord and tenant.");
      setSaving(false);
      return;
    }

    const { data: selectedUnit, error: unitError } = await supabase
      .from("units")
      .select("id, property_id, is_archived")
      .eq("id", unitId)
      .eq("company_id", companyId)
      .single();

    if (unitError || !selectedUnit) {
      setMessage("Could not find the selected unit.");
      setSaving(false);
      return;
    }

    if (selectedUnit.is_archived) {
      setMessage("This unit is archived. Restore it before creating a lease.");
      setSaving(false);
      return;
    }

    const { data: selectedProperty, error: propertyError } = await supabase
      .from("properties")
      .select("id, is_archived")
      .eq("id", selectedUnit.property_id)
      .eq("company_id", companyId)
      .single();

    if (propertyError || !selectedProperty) {
      setMessage("Could not find the property's record.");
      setSaving(false);
      return;
    }

    if (selectedProperty.is_archived) {
      setMessage(
        "This unit belongs to an archived property. Restore the property first."
      );
      setSaving(false);
      return;
    }

    const [landlordCheck, tenantCheck] = await Promise.all([
      supabase
        .from("landlords")
        .select("id, is_archived")
        .eq("id", landlordId)
        .eq("company_id", companyId)
        .single(),

      supabase
        .from("tenants")
        .select("id, is_archived")
        .eq("id", tenantId)
        .eq("company_id", companyId)
        .single(),
    ]);

    if (landlordCheck.error || !landlordCheck.data) {
      setMessage("Could not find the selected landlord.");
      setSaving(false);
      return;
    }

    if (landlordCheck.data.is_archived) {
      setMessage("This landlord is archived. Restore them first.");
      setSaving(false);
      return;
    }

    if (tenantCheck.error || !tenantCheck.data) {
      setMessage("Could not find the selected tenant.");
      setSaving(false);
      return;
    }

    if (tenantCheck.data.is_archived) {
      setMessage("This tenant is archived. Restore them first.");
      setSaving(false);
      return;
    }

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
        rent_due_rule: rentDueRule,
        custom_due_day:
          rentDueRule === "custom_day" ? Number(customDueDay) : null,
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
      setRentDueRule("first_day");
      setCustomDueDay("1");

      setMessage("Lease created successfully!");
    }

    setSaving(false);
  }

  function getUnitName(id: string) {
    return units.find((unit) => unit.id === id)?.unit_name || "Unit";
  }

  function getPropertyName(unitId: string) {
    const unit = units.find((item) => item.id === unitId);

    return (
      properties.find((property) => property.id === unit?.property_id)?.name ||
      "Property"
    );
  }

  function getTenantName(id: string) {
    return tenants.find((tenant) => tenant.id === id)?.name || "Tenant";
  }

  function getLandlordName(id: string) {
    return landlords.find((landlord) => landlord.id === id)?.name || "Landlord";
  }

  function getRentDueDescription(lease: Lease) {
    if (lease.rent_due_rule === "lease_start_day") {
      return "Same day as lease start";
    }

    if (lease.rent_due_rule === "custom_day") {
      return `Day ${lease.custom_due_day || "?"} of every month`;
    }

    return "1st of every month";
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

          <div>
            <label className="mb-2 block text-sm font-medium">Unit</label>

            <select
              required
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full rounded-lg border p-3"
            >
              <option value="">Select unit</option>

              {availableUnits.map((unit) => {
                const property = properties.find(
                  (item) => item.id === unit.property_id
                );

                return (
                  <option key={unit.id} value={unit.id}>
                    {property?.name || "Property"} - {unit.unit_name}
                  </option>
                );
              })}
            </select>

            {availableUnits.length === 0 && (
              <p className="mt-2 text-sm text-gray-500">
                No active units available. Add or restore a unit first.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Landlord</label>

            <select
              required
              value={landlordId}
              onChange={(e) => setLandlordId(e.target.value)}
              className="w-full rounded-lg border p-3"
            >
              <option value="">Select landlord</option>

              {availableLandlords.map((landlord) => (
                <option key={landlord.id} value={landlord.id}>
                  {landlord.name}
                </option>
              ))}
            </select>

            {availableLandlords.length === 0 && (
              <p className="mt-2 text-sm text-gray-500">
                No active landlords available. Add or restore a landlord first.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Tenant</label>

            <select
              required
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              className="w-full rounded-lg border p-3"
            >
              <option value="">Select tenant</option>

              {availableTenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>

            {availableTenants.length === 0 && (
              <p className="mt-2 text-sm text-gray-500">
                No active tenants available. Add or restore a tenant first.
              </p>
            )}
          </div>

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
              min="0.01"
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

          <div className="rounded-xl border border-[#e5e5d9] p-4">
            <label className="mb-2 block text-sm font-semibold">
              Rent due date rule
            </label>

            <p className="mb-3 text-sm text-gray-500">
              Choose when this tenant's monthly rent should be due.
            </p>

            <select
              required
              value={rentDueRule}
              onChange={(e) => setRentDueRule(e.target.value)}
              className="w-full rounded-lg border p-3"
            >
              <option value="first_day">1st of every month</option>
              <option value="lease_start_day">
                Same day as lease start date
              </option>
              <option value="custom_day">Choose a custom day</option>
            </select>

            {rentDueRule === "custom_day" && (
              <div className="mt-4">
                <label className="mb-2 block text-sm font-medium">
                  Custom rent due day
                </label>

                <select
                  required
                  value={customDueDay}
                  onChange={(e) => setCustomDueDay(e.target.value)}
                  className="w-full rounded-lg border p-3"
                >
                  {Array.from({ length: 28 }, (_, index) => index + 1).map(
                    (day) => (
                      <option key={day} value={day}>
                        {day}
                        {day === 1
                          ? "st"
                          : day === 2
                            ? "nd"
                            : day === 3
                              ? "rd"
                              : "th"}{" "}
                        of every month
                      </option>
                    )
                  )}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Lease status
            </label>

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
          </div>

          <button
            type="submit"
            disabled={
              saving ||
              !companyId ||
              availableUnits.length === 0 ||
              availableLandlords.length === 0 ||
              availableTenants.length === 0
            }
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
              {leases.map((lease) => {
                const unit = units.find(
                  (item) => item.id === lease.unit_id
                );

                const tenant = tenants.find(
                  (item) => item.id === lease.tenant_id
                );

                const landlord = landlords.find(
                  (item) => item.id === lease.landlord_id
                );

                return (
                  <div
                    key={lease.id}
                    className="rounded-xl border border-[#e5e5d9] p-4"
                  >
                    <h3 className="font-semibold">
                      {getUnitName(lease.unit_id)}
                    </h3>

                    <p className="text-sm text-gray-600">
                      Property: {getPropertyName(lease.unit_id)}
                    </p>

                    {unit?.is_archived && (
                      <p className="text-sm text-amber-700">
                        This unit is archived.
                      </p>
                    )}

                    <p className="text-sm text-gray-600">
                      Tenant: {getTenantName(lease.tenant_id)}
                      {tenant?.is_archived && " (Archived)"}
                    </p>

                    <p className="text-sm text-gray-600">
                      Landlord: {getLandlordName(lease.landlord_id)}
                      {landlord?.is_archived && " (Archived)"}
                    </p>

                    <p className="text-sm text-gray-600">
                      Monthly rent: {lease.monthly_rent}
                    </p>

                    <p className="text-sm text-gray-600">
                      {lease.start_date} to {lease.end_date}
                    </p>

                    <p className="text-sm text-gray-600">
                      Rent due: {getRentDueDescription(lease)}
                    </p>

                    <p className="mt-2 text-sm font-semibold">
                      Status: {lease.status}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}