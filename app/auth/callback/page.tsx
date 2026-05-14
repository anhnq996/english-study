"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Dang xac thuc email...");

  useEffect(() => {
    async function exchangeSession() {
      if (!supabase) {
        setMessage("Thieu cau hinh Supabase.");
        return;
      }

      const url = new URL(window.location.href);
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
      const errorDescription =
        url.searchParams.get("error_description") ||
        url.searchParams.get("error") ||
        hashParams.get("error_description") ||
        hashParams.get("error");

      if (errorDescription) {
        setMessage(`Khong xac thuc duoc email: ${decodeURIComponent(errorDescription)}`);
        return;
      }

      const code = url.searchParams.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setMessage(`Khong xac thuc duoc email: ${error.message}`);
          return;
        }

        router.replace("/");
        return;
      }

      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          setMessage(`Khong xac thuc duoc email: ${error.message}`);
          return;
        }

        router.replace("/");
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (data.session) {
        router.replace("/");
        return;
      }

      setMessage("Link xac thuc khong hop le hoac da het han.");
    }

    exchangeSession();
  }, [router]);

  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 px-4 text-slate-950">
      <section className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Loader2 className="mx-auto mb-3 size-8 animate-spin text-teal-600" />
        <p className="text-sm text-slate-600">{message}</p>
      </section>
    </main>
  );
}
