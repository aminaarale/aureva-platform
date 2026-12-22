"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Property = {
  id: string;
  name: string;
  is_archived: boolean;
};

type Unit = {
  id: string;
  company_id: string;
  property_id: string;
  unit_name: string;
  unit_type: string;
  monthly_rent: number;
  status: string;
  is_archived: boolean;
  created_at: string;
};

type Lease = {
  id: string;
  unit_id: string;
  status: string;
};

type UnitStatus = "vacant" | "occupied" | "maintenance";
type UnitTab = "active" | "archived";

const emptyForm = {
  propertyId: "",
  unitName: "",
  unitType: "Apartment",
  monthlyRent: "",
  status: "vacant" as UnitStatus,
};

export default function UnitsPage() {
  const router = useRouter();

  const [units, setUnits] = useState<Unit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [leases, setLeases] = useState<Lease[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState("");

  const [leaseCheckError, setLeaseCheckError] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(emptyForm);

  const [activeTab, setActiveTab] = useState<UnitTab>("active");
  const [search, setSearch] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    setLeaseCheckError(false);

    try {
      const { data: userData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !userData.user) {
        router.push("/login");
        return;
      }

      const { data: membership, error: membershipError } =
        await supabase
          .from("company_members")
          .select("company_id, role")
          .eq("user_id", userData.user.id)
          .limit(1)
          .maybeSingle();

      if (membershipError || !membership) {
        throw new Error("Company membership could not be found.");
      }

      const currentCompanyId = membership.company_id;
      setCompanyId(currentCompanyId);

      setIsAdmin(
        membership.role === "owner" || membership.role === "admin"
      );

      const [
        { data: propertyData, error: propertyError },
        { data: unitData, error: unitError },
        { data: leaseData, error: leaseError },
      ] = await Promise.all([
        supabase
          .from("properties")
          .select("id, name, is_archived")
          .eq("company_id", currentCompanyId),

        supabase
          .from("units")
          .select("*")
          .eq("company_id", currentCompanyId)
          .order("created_at", { ascending: false }),

        supabase
          .from("leases")
          .select("id, unit_id, status")
          .eq("company_id", currentCompanyId),
      ]);

      if (propertyError) throw propertyError;
      if (unitError) throw unitError;

      setProperties((propertyData ?? []) as Property[]);
      setUnits((unitData ?? []) as Unit[]);

      if (leaseError) {
        setLeases([]);
        setLeaseCheckError(true);
        setErrorMessage(
          "Units loaded, but lease records could not be checked. Archiving is disabled until this is resolved."
        );
      } else {
        setLeases((leaseData ?? []) as Lease[]);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load Units."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeProperties = properties.filter(
    (property) => !property.is_archived
  );

  const propertyName = (id: string) =>
    properties.find((property) => property.id === id)?.name ??
    "Unknown property";

  const isPropertyActive = (id: string) =>
    properties.some(
      (property) => property.id === id && !property.is_archived
    );

  const leasesForUnit = (unitId: string) =>
    leases.filter((lease) => lease.unit_id === unitId);

  const hasActiveLease = (unitId: string) =>
    leasesForUnit(unitId).some(
      (lease) => lease.status?.toLowerCase() === "active"
    );

  const effectiveStatus = (unit: Unit): UnitStatus => {
    if (hasActiveLease(unit.id)) return "occupied";

    const storedStatus = unit.status?.toLowerCase();

    if (
      storedStatus === "occupied" ||
      storedStatus === "maintenance"
    ) {
      return storedStatus;
    }

    return "vacant";
  };

  const activeUnits = units.filter((unit) => !unit.is_archived);
  const archivedUnits = units.filter((unit) => unit.is_archived);

  const occupiedUnits = activeUnits.filter(
    (unit) => effectiveStatus(unit) === "occupied"
  ).length;

  const vacantUnits = activeUnits.filter(
    (unit) => effectiveStatus(unit) === "vacant"
  ).length;

  const maintenanceUnits = activeUnits.filter(
    (unit) => effectiveStatus(unit) === "maintenance"
  ).length;

  const monthlyRent = activeUnits
    .filter((unit) => effectiveStatus(unit) === "occupied")
    .reduce(
      (total, unit) => total + Number(unit.monthly_rent || 0),
      0
    );

  const filteredUnits = useMemo(() => {
    const query = search.trim().toLowerCase();

    return units.filter((unit) => {
      const matchesTab =
        activeTab === "active"
          ? !unit.is_archived
          : unit.is_archived;

      const property = properties.find(
        (item) => item.id === unit.property_id
      );

      const matchesSearch =
        !query ||
        unit.unit_name.toLowerCase().includes(query) ||
        unit.unit_type.toLowerCase().includes(query) ||
        (property?.name ?? "").toLowerCase().includes(query);

      const matchesProperty =
        propertyFilter === "all" ||
        unit.property_id === propertyFilter;

      const matchesStatus =
        activeTab === "archived" ||
        statusFilter === "all" ||
        effectiveStatus(unit) === statusFilter;

      return (
        matchesTab &&
        matchesSearch &&
        matchesProperty &&
        matchesStatus
      );
    });
  }, [
    units,
    properties,
    search,
    propertyFilter,
    statusFilter,
    activeTab,
    leases,
  ]);

  function openAddForm() {
    setEditingId("");
    setForm(emptyForm);
    setMessage("");
    setErrorMessage("");
    setShowForm(true);
  }

  function openEditForm(unit: Unit) {
    if (unit.is_archived) return;

    setEditingId(unit.id);
    setForm({
      propertyId: unit.property_id,
      unitName: unit.unit_name,
      unitType: unit.unit_type,
      monthlyRent: String(unit.monthly_rent),
      status: effectiveStatus(unit),
    });

    setMessage("");
    setErrorMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId("");
    setForm(emptyForm);
  }

  async function saveUnit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      if (!companyId || !form.propertyId) {
        throw new Error("Please select a property.");
      }

      if (!isPropertyActive(form.propertyId)) {
        throw new Error(
          "This property is archived. Restore it before adding or editing units."
        );
      }

      if (!form.unitName.trim()) {
        throw new Error("Please enter a unit name.");
      }

      const rent = Number(form.monthlyRent);

      if (!Number.isFinite(rent) || rent < 0) {
        throw new Error("Please enter a valid monthly rent.");
      }

      // Prevent duplicate unit names within the same property.
      const normalizedName = form.unitName.trim().toLowerCase();

      const duplicate = units.some(
        (unit) =>
          unit.property_id === form.propertyId &&
          unit.unit_name.trim().toLowerCase() === normalizedName &&
          !unit.is_archived &&
          unit.id !== editingId
      );

      if (duplicate) {
        throw new Error(
          "A unit with this name already exists in this property."
        );
      }

      if (editingId) {
        if (hasActiveLease(editingId) && form.status === "vacant") {
          throw new Error(
            "This unit has an active lease and cannot be marked vacant."
          );
        }

        const { data, error } = await supabase
          .from("units")
          .update({
            property_id: form.propertyId,
            unit_name: form.unitName.trim(),
            unit_type: form.unitType,
            monthly_rent: rent,
            status: form.status,
          })
          .eq("id", editingId)
          .eq("company_id", companyId)
          .eq("is_archived", false)
          .select()
          .single();

        if (error) throw error;

        setUnits((previous) =>
          previous.map((unit) =>
            unit.id === editingId ? (data as Unit) : unit
          )
        );

        setMessage("Unit updated successfully!");
      } else {
        const { data, error } = await supabase
          .from("units")
          .insert({
            company_id: companyId,
            property_id: form.propertyId,
            unit_name: form.unitName.trim(),
            unit_type: form.unitType,
            monthly_rent: rent,
            status: form.status,
            is_archived: false,
          })
          .select()
          .single();

        if (error) throw error;

        setUnits((previous) => [data as Unit, ...previous]);
        setMessage("Unit added successfully!");
      }

      closeForm();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not save unit."
      );
    } finally {
      setSaving(false);
    }
  }

  async function archiveUnit(unit: Unit) {
    if (!isAdmin) {
      setErrorMessage("Only company admins can archive units.");
      return;
    }

    if (leaseCheckError) {
      setErrorMessage(
        "Cannot archive this unit because lease records could not be checked."
      );
      return;
    }

    if (hasActiveLease(unit.id)) {
      setErrorMessage(
        "This unit has an active lease. End or update the lease before archiving the unit."
      );
      return;
    }

    const confirmed = window.confirm(
      `Archive ${unit.unit_name}? Its lease history and records will be preserved.`
    );

    if (!confirmed) return;

    setActionId(unit.id);
    setMessage("");
    setErrorMessage("");

    try {
      // Check lease records again immediately before archiving.
      const { data: linkedLeases, error: leaseError } =
        await supabase
          .from("leases")
          .select("id, status")
          .eq("unit_id", unit.id);

      if (leaseError) throw leaseError;

      const activeLeaseExists = (linkedLeases ?? []).some(
        (lease) => lease.status?.toLowerCase() === "active"
      );

      if (activeLeaseExists) {
        throw new Error(
          "This unit has an active lease and cannot be archived."
        );
      }

      const { data, error } = await supabase
        .from("units")
        .update({ is_archived: true })
        .eq("id", unit.id)
        .eq("company_id", companyId)
        .eq("is_archived", false)
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error("Unit was not archived. Check your permissions.");
      }

      setUnits((previous) =>
        previous.map((item) =>
          item.id === unit.id
            ? { ...item, is_archived: true }
            : item
        )
      );

      setMessage("Unit archived successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not archive unit."
      );
    } finally {
      setActionId("");
    }
  }

  async function restoreUnit(unit: Unit) {
    if (!isAdmin) {
      setErrorMessage("Only company admins can restore units.");
      return;
    }

    if (!isPropertyActive(unit.property_id)) {
      setErrorMessage(
        "This unit belongs to an archived property. Restore the property first."
      );
      return;
    }

    const confirmed = window.confirm(
      `Restore ${unit.unit_name}? It will appear in your active units again.`
    );

    if (!confirmed) return;

    setActionId(unit.id);
    setMessage("");
    setErrorMessage("");

    try {
      // Prevent restoring a duplicate active unit name.
      const duplicate = units.some(
        (item) =>
          item.id !== unit.id &&
          item.property_id === unit.property_id &&
          item.unit_name.trim().toLowerCase() ===
            unit.unit_name.trim().toLowerCase() &&
          !item.is_archived
      );

      if (duplicate) {
        throw new Error(
          "Another active unit already uses this name in the same property. Rename that unit before restoring this one."
        );
      }

      const { data, error } = await supabase
        .from("units")
        .update({ is_archived: false })
        .eq("id", unit.id)
        .eq("company_id", companyId)
        .eq("is_archived", true)
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error("Unit was not restored. Check your permissions.");
      }

      setUnits((previous) =>
        previous.map((item) =>
          item.id === unit.id
            ? { ...item, is_archived: false }
            : item
        )
      );

      setMessage("Unit restored successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not restore unit."
      );
    } finally {
      setActionId("");
    }
  }

  function statusLabel(status: UnitStatus) {
    if (status === "occupied") return "Occupied";
    if (status === "maintenance") return "Maintenance";
    return "Vacant";
  }

  function statusStyle(status: UnitStatus) {
    if (status === "occupied") {
      return "bg-emerald-100 text-emerald-800";
    }

    if (status === "maintenance") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-gray-100 text-gray-700";
  }

  return (
    <main className="min-h-screen bg-[#f4f6f1] p-5 text-[#203b32] md:p-10">
      <div className="mx-auto max-w-7xl">

        <button
          onClick={() => router.push("/")}
          className="mb-6 text-sm text-[#287b70] hover:underline"
        >
          ← Back to dashboard
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9a8153]">
              AURÉVA PROPERTY MANAGEMENT
            </p>

            <h1 className="mt-2 text-3xl font-semibold">Units</h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage apartments, offices, shops and other spaces.
            </p>
          </div>

          <button
            onClick={openAddForm}
            disabled={activeProperties.length === 0}
            className="rounded-xl bg-[#173d32] px-5 py-3 font-medium text-white shadow-sm hover:bg-[#245748] disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Add unit
          </button>
        </div>

        {message && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {message}
          </div>
        )}

        {errorMessage && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {activeProperties.length === 0 && !loading && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            You need an active property before adding units.
          </div>
        )}

        {/* Summary cards */}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Active units</p>
            <p className="mt-3 text-3xl font-semibold">
              {activeUnits.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Occupied units</p>
            <p className="mt-3 text-3xl font-semibold text-emerald-700">
              {occupiedUnits}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Vacant units</p>
            <p className="mt-3 text-3xl font-semibold">
              {vacantUnits}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Maintenance</p>
            <p className="mt-3 text-3xl font-semibold text-amber-700">
              {maintenanceUnits}
            </p>
          </div>
        </div>

        {/* Rental summary */}

        <div className="mt-4 rounded-2xl bg-[#173d32] p-6 text-white shadow-sm">
          <p className="text-sm text-white/70">
            Monthly rent from occupied units
          </p>

          <p className="mt-2 text-3xl font-semibold">
            KSh {monthlyRent.toLocaleString("en-KE")}
          </p>

          <p className="mt-2 text-xs text-white/60">
            Calculated using active units with active leases or occupied status.
          </p>
        </div>

        {/* Add and edit form */}

        {showForm && (
          <form
            onSubmit={saveUnit}
            className="mt-8 rounded-2xl bg-white p-6 shadow-sm"
          >
            <h2 className="mb-6 text-xl font-semibold">
              {editingId ? "Edit unit" : "New unit details"}
            </h2>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Property
                </label>

                <select
                  required
                  value={form.propertyId}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      propertyId: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70]"
                >
                  <option value="">Select property</option>

                  {activeProperties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Unit name
                </label>

                <input
                  required
                  placeholder="e.g. Apartment A1"
                  value={form.unitName}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      unitName: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Unit type
                </label>

                <select
                  value={form.unitType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      unitType: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70]"
                >
                  <option>Apartment</option>
                  <option>Studio</option>
                  <option>Office</option>
                  <option>Shop</option>
                  <option>Warehouse</option>
                  <option>Parking</option>
                  <option>Other</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Monthly rent (KES)
                </label>

                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Enter monthly rent"
                  value={form.monthlyRent}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      monthlyRent: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Unit status
                </label>

                <select
                  value={form.status}
                  disabled={
                    Boolean(editingId) &&
                    hasActiveLease(editingId)
                  }
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as UnitStatus,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70] disabled:bg-gray-100"
                >
                  <option value="vacant">Vacant</option>
                  <option value="occupied">Occupied</option>
                  <option value="maintenance">Maintenance</option>
                </select>

                {editingId && hasActiveLease(editingId) && (
                  <p className="mt-2 text-xs text-amber-700">
                    This unit has an active lease, so its status is automatically treated as occupied.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#173d32] px-6 py-3 text-white hover:bg-[#245748] disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update unit"
                    : "Save unit"}
              </button>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-xl border border-gray-200 px-6 py-3 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Units list */}

        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Your units</h2>

              <p className="mt-1 text-sm text-gray-500">
                Search and manage your registered units.
              </p>
            </div>

            <span className="rounded-full bg-[#edf3ef] px-4 py-2 text-sm font-medium text-[#287b70]">
              {filteredUnits.length} units
            </span>
          </div>

          {/* Active and archived tabs */}

          <div className="mt-6 flex flex-wrap gap-3 border-b border-gray-100">
            <button
              onClick={() => {
                setActiveTab("active");
                setPropertyFilter("all");
                setStatusFilter("all");
              }}
              className={`border-b-2 px-4 py-3 text-sm font-medium ${
                activeTab === "active"
                  ? "border-[#287b70] text-[#287b70]"
                  : "border-transparent text-gray-500"
              }`}
            >
              Active ({activeUnits.length})
            </button>

            <button
              onClick={() => {
                setActiveTab("archived");
                setPropertyFilter("all");
                setStatusFilter("all");
              }}
              className={`border-b-2 px-4 py-3 text-sm font-medium ${
                activeTab === "archived"
                  ? "border-[#287b70] text-[#287b70]"
                  : "border-transparent text-gray-500"
              }`}
            >
              Archived ({archivedUnits.length})
            </button>
          </div>

          {/* Search and filters */}

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <input
              type="search"
              placeholder="Search units or properties..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70]"
            />

            <select
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              className="rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70]"
            >
              <option value="all">All properties</option>

              {properties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.name}
                  {property.is_archived ? " (Archived)" : ""}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              disabled={activeTab === "archived"}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-gray-200 p-3 outline-none focus:border-[#287b70] disabled:bg-gray-100"
            >
              <option value="all">All statuses</option>
              <option value="vacant">Vacant</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-gray-500">
              Loading units...
            </p>
          ) : filteredUnits.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-medium">
                {activeTab === "active"
                  ? "No active units found"
                  : "No archived units found"}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                {activeTab === "active"
                  ? "Add a unit to one of your active properties."
                  : "Archived units will appear here."}
              </p>
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b text-gray-500">
                    <th className="p-3">Unit</th>
                    <th className="p-3">Property</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Monthly rent</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Lease history</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUnits.map((unit) => {
                    const unitStatus = effectiveStatus(unit);
                    const leaseCount = leasesForUnit(unit.id).length;
                    const propertyArchived = !isPropertyActive(
                      unit.property_id
                    );

                    return (
                      <tr
                        key={unit.id}
                        className="border-b last:border-0 hover:bg-[#fafbf9]"
                      >
                        <td className="p-3 font-medium">
                          {unit.unit_name}
                        </td>

                        <td className="p-3">
                          {propertyName(unit.property_id)}

                          {propertyArchived && (
                            <span className="ml-2 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">
                              Property archived
                            </span>
                          )}
                        </td>

                        <td className="p-3">{unit.unit_type}</td>

                        <td className="p-3">
                          KSh{" "}
                          {Number(unit.monthly_rent).toLocaleString(
                            "en-KE"
                          )}
                        </td>

                        <td className="p-3">
                          {unit.is_archived ? (
                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                              Archived
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle(unitStatus)}`}
                            >
                              {statusLabel(unitStatus)}
                            </span>
                          )}
                        </td>

                        <td className="p-3">
                          {leaseCount}{" "}
                          {leaseCount === 1 ? "lease" : "leases"}
                        </td>

                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            {!unit.is_archived ? (
                              <>
                                <button
                                  onClick={() => openEditForm(unit)}
                                  disabled={propertyArchived}
                                  title={
                                    propertyArchived
                                      ? "Restore the property before editing this unit"
                                      : "Edit unit"
                                  }
                                  className="font-medium text-[#287b70] hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  Edit
                                </button>

                                {isAdmin && (
                                  <button
                                    onClick={() => archiveUnit(unit)}
                                    disabled={
                                      leaseCheckError ||
                                      hasActiveLease(unit.id) ||
                                      actionId === unit.id
                                    }
                                    title={
                                      hasActiveLease(unit.id)
                                        ? "End the active lease before archiving"
                                        : "Archive unit"
                                    }
                                    className="font-medium text-amber-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    {actionId === unit.id
                                      ? "Working..."
                                      : "Archive"}
                                  </button>
                                )}
                              </>
                            ) : (
                              isAdmin && (
                                <button
                                  onClick={() => restoreUnit(unit)}
                                  disabled={
                                    propertyArchived ||
                                    actionId === unit.id
                                  }
                                  title={
                                    propertyArchived
                                      ? "Restore the property first"
                                      : "Restore unit"
                                  }
                                  className="font-medium text-emerald-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {actionId === unit.id
                                    ? "Working..."
                                    : "Restore"}
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button
              onClick={loadData}
              disabled={loading}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              Refresh units
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}