"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Property = {
  id: string;
  name: string;
};

type Unit = {
  id: string;
  property_id: string;
  unit_name: string;
  unit_type: string;
  monthly_rent: number;
  status: string;
};

export default function UnitsPage() {
  const router = useRouter();

  const [units, setUnits] = useState<Unit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");

  const [propertyId, setPropertyId] = useState("");
  const [unitName, setUnitName] = useState("");
  const [unitType, setUnitType] = useState("Apartment");
  const [monthlyRent, setMonthlyRent] = useState("");
  const [status, setStatus] = useState("Vacant");

  useEffect(() => {
    async function loadData() {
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
          .maybeSingle();

      if (membershipError || !membership) {
        setMessage("Company membership could not be found.");
        setLoading(false);
        return;
      }

      setCompanyId(membership.company_id);

      const { data: propertyData, error: propertyError } =
        await supabase
          .from("properties")
          .select("id, name")
          .eq("company_id", membership.company_id);

      if (propertyError) {
        setMessage(propertyError.message);
        setLoading(false);
        return;
      }

      setProperties(propertyData ?? []);

      const { data: unitData, error: unitError } = await supabase
        .from("units")
        .select("*")
        .eq("company_id", membership.company_id)
        .order("created_at", { ascending: false });

      if (unitError) {
        setMessage(unitError.message);
      } else {
        setUnits(unitData ?? []);
      }

      setLoading(false);
    }

    loadData();
  }, [router]);

  async function addUnit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      if (!companyId || !propertyId) {
        throw new Error("Please select a property.");
      }

      const { data, error } = await supabase
        .from("units")
        .insert({
          company_id: companyId,
          property_id: propertyId,
          unit_name: unitName,
          unit_type: unitType,
          monthly_rent: Number(monthlyRent),
          status,
        })
        .select()
        .single();

      if (error) throw error;

      setUnits((previous) => [data as Unit, ...previous]);
      setUnitName("");
      setMonthlyRent("");
      setPropertyId("");
      setShowForm(false);
      setMessage("Unit added successfully!");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not add unit."
      );
    } finally {
      setSaving(false);
    }
  }

  const propertyName = (id: string) =>
    properties.find((property) => property.id === id)?.name ?? "Unknown property";

  return (
    <main className="min-h-screen bg-[#f4f6f1] p-6 text-[#203b32] md:p-10">
      <div className="mx-auto max-w-6xl">
        <button
          onClick={() => router.push("/")}
          className="mb-6 text-sm text-[#287b70] hover:underline"
        >
          ← Back to dashboard
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">Units</h1>
            <p className="mt-2 text-sm text-gray-500">
              Manage apartments, offices, shops and other spaces.
            </p>
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-[#173d32] px-5 py-3 text-white"
          >
            + Add unit
          </button>
        </div>

        {message && (
          <p className="mt-5 rounded-xl bg-white p-4 text-sm shadow-sm">
            {message}
          </p>
        )}

        {showForm && (
          <form
            onSubmit={addUnit}
            className="mt-8 grid gap-4 rounded-2xl bg-white p-6 shadow-sm md:grid-cols-2"
          >
            <h2 className="text-xl font-semibold md:col-span-2">
              New unit details
            </h2>

            <select
              required
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="rounded-lg border p-3 md:col-span-2"
            >
              <option value="">Select property</option>
              {properties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.name}
                </option>
              ))}
            </select>

            <input
              required
              placeholder="Unit name (e.g. Apartment A1)"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              className="rounded-lg border p-3"
            />

            <select
              value={unitType}
              onChange={(e) => setUnitType(e.target.value)}
              className="rounded-lg border p-3"
            >
              <option>Apartment</option>
              <option>Studio</option>
              <option>Office</option>
              <option>Shop</option>
              <option>Warehouse</option>
              <option>Other</option>
            </select>

            <input
              required
              type="number"
              min="0"
              step="0.01"
              placeholder="Monthly rent"
              value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
              className="rounded-lg border p-3"
            />

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-lg border p-3"
            >
              <option>Vacant</option>
              <option>Occupied</option>
              <option>Under maintenance</option>
            </select>

            <div className="flex gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={saving || !companyId}
                className="rounded-lg bg-[#173d32] px-6 py-3 text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save unit"}
              </button>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border px-6 py-3"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex justify-between">
            <h2 className="text-lg font-semibold">Your units</h2>
            <span className="text-sm text-gray-500">
              {units.length} units
            </span>
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-gray-500">Loading units...</p>
          ) : units.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-medium">No units registered yet</p>
              <p className="mt-2 text-sm text-gray-500">
                Add a unit to one of your properties.
              </p>
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-gray-500">
                    <th className="p-3">Unit</th>
                    <th className="p-3">Property</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Monthly rent</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {units.map((unit) => (
                    <tr key={unit.id} className="border-b last:border-0">
                      <td className="p-3 font-medium">{unit.unit_name}</td>
                      <td className="p-3">{propertyName(unit.property_id)}</td>
                      <td className="p-3">{unit.unit_type}</td>
                      <td className="p-3">
                        {Number(unit.monthly_rent).toLocaleString()}
                      </td>
                      <td className="p-3">{unit.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}