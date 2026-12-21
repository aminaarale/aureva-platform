"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Property = {
  id: string;
  company_id: string;
  name: string;
  property_type: string;
  address: string;
  city: string;
  country: string;
  created_at: string;
};

type PropertyForm = {
  name: string;
  property_type: string;
  address: string;
  city: string;
  country: string;
};

const emptyForm: PropertyForm = {
  name: "",
  property_type: "Residential",
  address: "",
  city: "",
  country: "",
};

function normalizeSearch(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function PropertiesPage() {
  const router = useRouter();

  const [properties, setProperties] = useState<Property[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [userRole, setUserRole] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState<PropertyForm>(emptyForm);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "info">("info");

  const isAdmin = userRole === "owner" || userRole === "admin";

  const showMessage = (
    text: string,
    type: "success" | "error" | "info" = "info"
  ) => {
    setMessage(text);
    setMessageType(type);
  };

  const loadProperties = useCallback(async () => {
    setLoading(true);

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      router.push("/login");
      setLoading(false);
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
      showMessage("We couldn't find your company membership.", "error");
      setLoading(false);
      return;
    }

    setCompanyId(membership.company_id);
    setUserRole(membership.role || "");

    const { data, error } = await supabase
      .from("properties")
      .select("*")
      .eq("company_id", membership.company_id)
      .order("created_at", { ascending: false });

    if (error) {
      showMessage(error.message, "error");
    } else {
      setProperties((data || []) as Property[]);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  function updateField(field: keyof PropertyForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }

  function startEditing(property: Property) {
    if (!isAdmin) {
      showMessage("Only company owners and admins can edit properties.", "error");
      return;
    }

    setEditingId(property.id);

    setForm({
      name: property.name || "",
      property_type: property.property_type || "Residential",
      address: property.address || "",
      city: property.city || "",
      country: property.country || "",
    });

    setShowForm(true);
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function saveProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!companyId) {
      showMessage("Company information is missing. Please refresh.", "error");
      return;
    }

    if (
      !form.name.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.country.trim()
    ) {
      showMessage("Please complete all property fields.", "error");
      return;
    }

    if (editingId && !isAdmin) {
      showMessage("You don't have permission to edit properties.", "error");
      return;
    }

    setSaving(true);
    setMessage("");

    const propertyData = {
      name: form.name.trim(),
      property_type: form.property_type,
      address: form.address.trim(),
      city: form.city.trim(),
      country: form.country.trim(),
    };

    const result = editingId
      ? await supabase
          .from("properties")
          .update(propertyData)
          .eq("id", editingId)
          .eq("company_id", companyId)
          .select()
      : await supabase
          .from("properties")
          .insert({
            ...propertyData,
            company_id: companyId,
          })
          .select();

    if (result.error) {
      showMessage(result.error.message, "error");
      setSaving(false);
      return;
    }

    if (!result.data || result.data.length === 0) {
      showMessage(
        "No property was saved. Please check your permissions.",
        "error"
      );
      setSaving(false);
      return;
    }

    resetForm();
    await loadProperties();

    showMessage(
      editingId
        ? "Property updated successfully!"
        : "Property added successfully!",
      "success"
    );

    setSaving(false);
  }

  async function deleteProperty(id: string) {
    if (!isAdmin) {
      showMessage("Only company owners and admins can delete properties.", "error");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this property? This action cannot be undone."
    );

    if (!confirmed) return;

    setDeletingId(id);
    setMessage("");

    const { data, error } = await supabase
      .from("properties")
      .delete()
      .eq("id", id)
      .eq("company_id", companyId)
      .select("id");

    if (error) {
      showMessage("Could not delete property: " + error.message, "error");
    } else if (!data || data.length === 0) {
      showMessage("No property was deleted. Check your permissions.", "error");
    } else {
      if (editingId === id) {
        resetForm();
      }

      await loadProperties();
      showMessage("Property deleted successfully!", "success");
    }

    setDeletingId(null);
  }

  const searchText = normalizeSearch(search);

  const filteredProperties = properties.filter((property) => {
    const searchableFields = [
      property.name,
      property.property_type,
      property.address,
      property.city,
      property.country,
    ];

    return searchableFields.some((field) =>
      normalizeSearch(field).includes(searchText)
    );
  });

  return (
    <main className="min-h-screen bg-[#f4f6f1] p-4 text-[#203b32] md:p-10">
      <div className="mx-auto max-w-7xl space-y-8">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mb-5 text-sm text-[#287b70] hover:underline"
            >
              ← Back to dashboard
            </button>

            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b08d57]">
              AURÉVA MANAGEMENT
            </p>

            <h1 className="mt-2 text-3xl font-bold text-[#173d32] md:text-4xl">
              Properties
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage your company's property portfolio.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadProperties()}
              disabled={loading}
              className="rounded-xl border border-[#173d32] px-5 py-3 text-sm font-semibold text-[#173d32] hover:bg-[#e8eee8] disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>

            <button
              type="button"
              onClick={() => {
                if (showForm) {
                  resetForm();
                } else {
                  setForm(emptyForm);
                  setEditingId(null);
                  setShowForm(true);
                  setMessage("");
                }
              }}
              className="rounded-xl bg-[#173d32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#23614e]"
            >
              {showForm ? "Close Form" : "+ Add Property"}
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              messageType === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : messageType === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-gray-200 bg-white text-gray-700"
            }`}
          >
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Total Properties</p>
            <p className="mt-3 text-3xl font-bold text-[#173d32]">
              {properties.length}
            </p>
          </div>

          <div className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Property Locations</p>
            <p className="mt-3 text-3xl font-bold text-[#173d32]">
              {new Set(
                properties.map((property) =>
                  normalizeSearch(property.city)
                )
              ).size}
            </p>
          </div>
        </div>

        {showForm && (
          <section className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#173d32]">
                {editingId ? "Edit Property" : "Add New Property"}
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Enter the property's information below.
              </p>
            </div>

            <form onSubmit={saveProperty} className="space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Property Name
                  </label>

                  <input
                    required
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    placeholder="e.g. Green Valley Apartments"
                    className="w-full rounded-xl border p-3 outline-none focus:border-[#287b70]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Property Type
                  </label>

                  <select
                    value={form.property_type}
                    onChange={(e) =>
                      updateField("property_type", e.target.value)
                    }
                    className="w-full rounded-xl border bg-white p-3"
                  >
                    <option>Residential</option>
                    <option>Commercial</option>
                    <option>Mixed-use</option>
                    <option>Industrial</option>
                    <option>Land</option>
                    <option>Hotel</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium">
                    Street Address
                  </label>

                  <input
                    required
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    placeholder="Enter street address"
                    className="w-full rounded-xl border p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    City
                  </label>

                  <input
                    required
                    value={form.city}
                    onChange={(e) => updateField("city", e.target.value)}
                    placeholder="Enter city"
                    className="w-full rounded-xl border p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Country
                  </label>

                  <input
                    required
                    value={form.country}
                    onChange={(e) => updateField("country", e.target.value)}
                    placeholder="Enter country"
                    className="w-full rounded-xl border p-3"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#173d32] px-6 py-3 font-semibold text-white hover:bg-[#23614e] disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Property"
                      : "Save Property"}
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border px-6 py-3 font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="rounded-2xl border border-[#e6ebe4] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#173d32]">
                Your Properties
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                View and manage registered properties.
              </p>
            </div>

            <span className="rounded-full bg-[#e8eee8] px-4 py-2 text-sm font-semibold text-[#173d32]">
              {filteredProperties.length} shown
            </span>
          </div>

          <div className="mt-6">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by property name, type, address, city or country..."
              className="w-full rounded-xl border p-3 outline-none focus:border-[#287b70]"
            />

            {search.trim() !== "" && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-2 text-sm font-medium text-[#287b70] hover:underline"
              >
                Clear search
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-16 text-center text-gray-500">
              Loading properties...
            </div>
          ) : properties.length === 0 ? (
            <div className="py-16 text-center">
              <h3 className="text-lg font-semibold">No properties yet</h3>
              <p className="mt-2 text-sm text-gray-500">
                Add your first property to get started.
              </p>
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-semibold">No matching properties found.</p>
              <p className="mt-2 text-sm text-gray-500">
                Try another search term.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredProperties.map((property) => (
                <article
                  key={property.id}
                  className="rounded-2xl border border-[#e6ebe4] bg-[#fcfdfb] p-5 transition hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#b08d57]">
                        {property.property_type}
                      </span>

                      <h3 className="mt-2 text-lg font-bold text-[#173d32]">
                        {property.name}
                      </h3>
                    </div>

                    <span className="rounded-lg bg-[#e8eee8] p-2 text-xl">
                      {property.property_type === "Hotel" ? "🏨" : "🏢"}
                    </span>
                  </div>

                  <div className="mt-5 space-y-2 text-sm text-gray-600">
                    <p>
                      <span className="font-semibold text-gray-800">
                        Address:
                      </span>{" "}
                      {property.address}
                    </p>

                    <p>
                      <span className="font-semibold text-gray-800">
                        City:
                      </span>{" "}
                      {property.city}
                    </p>

                    <p>
                      <span className="font-semibold text-gray-800">
                        Country:
                      </span>{" "}
                      {property.country}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#e6ebe4] pt-4">
                    <p className="text-xs text-gray-400">
                      Added{" "}
                      {new Date(property.created_at).toLocaleDateString()}
                    </p>

                    {isAdmin && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startEditing(property)}
                          className="rounded-lg bg-[#e8eee8] px-4 py-2 text-sm font-semibold text-[#173d32] hover:bg-[#dce8dc]"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={deletingId === property.id}
                          onClick={() => void deleteProperty(property.id)}
                          className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          {deletingId === property.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}