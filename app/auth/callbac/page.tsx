"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AuthCallbackTypoPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/auth/callback${window.location.search}${window.location.hash}`);
  }, [router]);

  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 px-4 text-slate-950">
      <section className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Loader2 className="mx-auto mb-3 size-8 animate-spin text-teal-600" />
        <p className="text-sm text-slate-600">Dang chuyen ve trang xac thuc...</p>
      </section>
    </main>
  );
}
