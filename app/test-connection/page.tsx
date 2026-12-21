"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function TestConnection() {
  const [status, setStatus] = useState("Testing connection...");

  useEffect(() => {
    async function test() {
      const { error } = await supabase.auth.getSession();

      if (error) {
        setStatus("Connection error: " + error.message);
      } else {
        setStatus("Supabase connection successful!");
      }
    }

    test();
  }, []);

  return (
    <main className="p-10">
      <h1 className="text-2xl font-bold">AURÉVA Connection Test</h1>
      <p className="mt-4">{status}</p>
    </main>
  );
}