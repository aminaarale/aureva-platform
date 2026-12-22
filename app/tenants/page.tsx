"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Tenant = {
  id: string;
  company_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  identification_number: string | null;
  created_at: string;
  is_archived: boolean;
};

export default function TenantsPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [tenants, setTenants] = useState<Tenant[]>([]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [idNo, setIdNo] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const activeTenants = tenants.filter(
    (tenant) => !tenant.is_archived
  );

  const archivedTenants = tenants.filter(
    (tenant) => tenant.is_archived
  );

  const displayedTenants =
    activeTab === "active" ? activeTenants : archivedTenants;

  useEffect(() => {
    loadTenants();
  }, []);

  async function loadTenants() {
    setLoading(true);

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

    setCompanyId(membership.company_id);

    const { data, error } = await supabase
      .from("tenants")
      .select("*")
      .eq("company_id", membership.company_id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setTenants(data || []);
    }

    setLoading(false);
  }

  function resetForm() {
    setFullName("");
    setEmail("");
    setPhone("");
    setIdNo("");
    setEditingId(null);
  }

  function startEditing(tenant: Tenant) {
    setEditingId(tenant.id);
    setFullName(tenant.full_name);
    setEmail(tenant.email || "");
    setPhone(tenant.phone || "");
    setIdNo(tenant.identification_number || "");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveTenant(e: React.FormEvent) {
    e.preventDefault();

    if (!fullName.trim()) {
      setMessage("Please enter the tenant's full name.");
      return;
    }

    setSaving(true);
    setMessage("");

    const tenantDetails = {
      full_name: fullName.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      identification_number: idNo.trim() || null,
    };

    if (editingId) {
      const { data, error } = await supabase
        .from("tenants")
        .update(tenantDetails)
        .eq("id", editingId)
        .eq("company_id", companyId)
        .eq("is_archived", false)
        .select()
        .single();

      if (error) {
        setMessage(error.message);
      } else {
        setTenants((previous) =>
          previous.map((item) =>
            item.id === editingId ? (data as Tenant) : item
          )
        );

        resetForm();
        setMessage("Tenant updated successfully!");
      }
    } else {
      const { data, error } = await supabase
        .from("tenants")
        .insert({
          company_id: companyId,
          ...tenantDetails,
        })
        .select()
        .single();

      if (error) {
        setMessage(error.message);
      } else {
        setTenants((previous) => [data as Tenant, ...previous]);
        resetForm();
        setMessage("Tenant added successfully!");
      }
    }

    setSaving(false);
  }

  async function archiveTenant(tenant: Tenant) {
    const confirmed = window.confirm(
      `Archive ${tenant.full_name}? Their lease history will be preserved.`
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("tenants")
      .update({ is_archived: true })
      .eq("id", tenant.id)
      .eq("company_id", companyId)
      .eq("is_archived", false);

    if (error) {
      setMessage(error.message);
    } else {
      setTenants((previous) =>
        previous.map((item) =>
          item.id === tenant.id
            ? { ...item, is_archived: true }
            : item
        )
      );

      if (editingId === tenant.id) resetForm();

      setMessage("Tenant archived successfully!");
    }
  }

  async function restoreTenant(tenant: Tenant) {
    const confirmed = window.confirm(
      `Restore ${tenant.full_name}?`
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("tenants")
      .update({ is_archived: false })
      .eq("id", tenant.id)
      .eq("company_id", companyId)
      .eq("is_archived", true);

    if (error) {
      setMessage(error.message);
    } else {
      setTenants((previous) =>
        previous.map((item) =>
          item.id === tenant.id
            ? { ...item, is_archived: false }
            : item
        )
      );

      setMessage("Tenant restored successfully!");
    }
  }

  async function deleteTenant(tenant: Tenant) {
    const confirmed = window.confirm(
      `Permanently delete ${tenant.full_name}? This cannot be undone. Tenants with lease history cannot be deleted.`
    );

    if (!confirmed) return;

    setMessage("");

    // Check whether this tenant has any lease history.
    const { data: linkedLeases, error: leaseError } = await supabase
      .from("leases")
      .select("id")
      .eq("tenant_id", tenant.id)
      .eq("company_id", companyId)
      .limit(1);

    if (leaseError) {
      setMessage(leaseError.message);
      return;
    }

    if (linkedLeases && linkedLeases.length > 0) {
      setMessage(
        "This tenant has lease history and cannot be permanently deleted. Archive the tenant instead."
      );
      return;
    }

    // Only delete when no linked leases exist.
    const { error } = await supabase
      .from("tenants")
      .delete()
      .eq("id", tenant.id)
      .eq("company_id", companyId);

    if (error) {
      setMessage(error.message);
    } else {
      setTenants((previous) =>
        previous.filter((item) => item.id !== tenant.id)
      );

      if (editingId === tenant.id) resetForm();

      setMessage("Tenant permanently deleted.");
    }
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

        <h1 className="text-3xl font-bold">Tenants</h1>

        <p className="mt-2 text-sm text-gray-600">
          Manage people renting properties under your company.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#e5e5d9] bg-white p-5">
            <p className="text-sm text-gray-500">Active tenants</p>
            <p className="mt-1 text-2xl font-bold">
              {activeTenants.length}
            </p>
          </div>

          <div className="rounded-xl border border-[#e5e5d9] bg-white p-5">
            <p className="text-sm text-gray-500">Archived tenants</p>
            <p className="mt-1 text-2xl font-bold">
              {archivedTenants.length}
            </p>
          </div>
        </div>

        <form
          onSubmit={saveTenant}
          className="mt-8 space-y-4 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm"
        >
          <h2 className="text-xl font-semibold">
            {editingId ? "Edit tenant" : "Add a tenant"}
          </h2>

          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className="w-full rounded-lg border p-3"
          />

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-lg border p-3"
          />

          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            className="w-full rounded-lg border p-3"
          />

          <input
            value={idNo}
            onChange={(e) => setIdNo(e.target.value)}
            placeholder="Identification number"
            className="w-full rounded-lg border p-3"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || !companyId}
              className="rounded-lg bg-[#147d68] px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update tenant"
                  : "Save tenant"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border px-6 py-3 font-semibold"
              >
                Cancel editing
              </button>
            )}
          </div>

          {message && <p className="text-sm">{message}</p>}
        </form>

        <section className="mt-8 rounded-2xl border border-[#e5e5d9] bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Registered tenants</h2>

          <div className="mt-5 flex gap-3 border-b pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === "active"
                  ? "bg-[#147d68] text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              Active ({activeTenants.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("archived")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === "archived"
                  ? "bg-[#147d68] text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              Archived ({archivedTenants.length})
            </button>
          </div>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading tenants...</p>
          ) : displayedTenants.length === 0 ? (
            <p className="mt-4 text-gray-500">
              {activeTab === "active"
                ? "No active tenants yet."
                : "No archived tenants."}
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {displayedTenants.map((tenant) => (
                <div
                  key={tenant.id}
                  className="rounded-xl border border-[#e5e5d9] p-4"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div>
                      <h3 className="font-semibold">
                        {tenant.full_name}
                      </h3>

                      <p className="text-sm text-gray-600">
                        {tenant.email || "No email"} ·{" "}
                        {tenant.phone || "No phone"}
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        ID: {tenant.identification_number || "Not provided"}
                      </p>

                      {tenant.is_archived && (
                        <p className="mt-2 text-sm font-medium text-amber-700">
                          Archived
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-start gap-2">
                      {tenant.is_archived ? (
                        <button
                          type="button"
                          onClick={() => restoreTenant(tenant)}
                          className="rounded-lg bg-[#147d68] px-4 py-2 text-sm font-semibold text-white"
                        >
                          Restore
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditing(tenant)}
                            className="rounded-lg border px-4 py-2 text-sm font-semibold"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => archiveTenant(tenant)}
                            className="rounded-lg bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800"
                          >
                            Archive
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => deleteTenant(tenant)}
                        className="rounded-lg bg-red-100 px-4 py-2 text-sm font-semibold text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}