"use client";

import { use, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { flagsFor } from "@/data/flags";
import { Cta, ErrorSummary, Field } from "../ui";

export default function LoginPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ id: string; message: string }[]>([]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: { id: string; message: string }[] = [];
    if (!email.includes("@")) errs.push({ id: "email", message: "Enter an email address, like name@example.com" });
    if (!password.trim()) errs.push({ id: "password", message: "Enter your password" });

    if (errs.length) {
      setErrors(errs);
      if (!f.noErrorSummary) requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    router.push(`/demo/${v}/account`);
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Log in</h1>
      <p className="mb-6 text-sm text-[#78716c]">
        New here? <Link href={`/demo/${v}/signup`} className="font-medium text-[#1c1917] underline">Create an account</Link>
      </p>

      {!f.noErrorSummary && (
        <div ref={summaryRef} tabIndex={-1} className="outline-none">
          <ErrorSummary errors={errors} />
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <Field
          id="email"
          label="Email address"
          type="email"
          required
          markRequired={!f.unmarkedRequired}
          placeholderOnly={f.placeholderAsLabel}
          value={email}
          onChange={setEmail}
          error={errors.find((e) => e.id === "email")?.message ?? null}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          required
          markRequired={!f.unmarkedRequired}
          placeholderOnly={f.placeholderAsLabel}
          value={password}
          onChange={setPassword}
          error={errors.find((e) => e.id === "password")?.message ?? null}
        />

        <div className="mb-4 flex justify-end">
          {/* DEFECT: tiny-target forgot-password link when tinyTargets is on */}
          <Link
            href={`/demo/${v}/login`}
            className={`text-[#78716c] underline hover:text-[#1c1917] ${
              f.tinyTargets ? "text-[10px]" : "text-xs"
            }`}
          >
            Forgot password?
          </Link>
        </div>

        <Cta type="submit" lowContrast={f.lowContrastCta} looksDisabled={f.disabledLookingSubmit} className="w-full">
          Log in
        </Cta>
      </form>
    </div>
  );
}
