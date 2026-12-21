"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadNotifications();
  }, []);

  async function loadNotifications() {
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setMessage("Please log in first.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setNotifications(data || []);
    }

    setLoading(false);
  }

  async function markAsRead(id: string) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setNotifications((current) =>
      current.map((item) =>
        item.id === id ? { ...item, is_read: true } : item
      )
    );
  }

  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  return (
    <main className="min-h-screen bg-[#f5f7f2] p-6 text-[#173b32]">
      <div className="mx-auto max-w-5xl space-y-8">

        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">
            AURÉVA
          </p>
          <h1 className="mt-2 text-3xl font-bold">Notifications</h1>
          <p className="mt-2 text-gray-600">
            Stay updated with bills, reminders and important activities.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total notifications</p>
            <h2 className="mt-2 text-2xl font-bold">
              {notifications.length}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Unread notifications</p>
            <h2 className="mt-2 text-2xl font-bold text-amber-700">
              {unreadCount}
            </h2>
          </div>
        </div>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold">Your notifications</h2>

            <button
              onClick={loadNotifications}
              className="rounded-xl border px-4 py-2 text-sm hover:bg-gray-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="text-gray-500">Loading notifications...</p>
          ) : notifications.length === 0 ? (
            <div className="rounded-xl bg-gray-50 p-8 text-center">
              <p className="font-semibold">You're all caught up!</p>
              <p className="mt-2 text-sm text-gray-500">
                New reminders and updates will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 ${
                    item.is_read
                      ? "border-gray-200 bg-white"
                      : "border-emerald-200 bg-emerald-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">{item.title}</h3>
                      <p className="mt-1 text-sm text-gray-600">
                        {item.message}
                      </p>
                      <p className="mt-2 text-xs text-gray-400">
                        {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>

                    {!item.is_read && (
                      <button
                        onClick={() => markAsRead(item.id)}
                        className="shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {message && (
            <p className="mt-4 text-sm text-red-600">{message}</p>
          )}
        </section>
      </div>
    </main>
  );
}