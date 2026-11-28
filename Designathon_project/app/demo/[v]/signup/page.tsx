"use client";

import { use, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { flagsFor } from "@/data/flags";
import { Cta, ErrorSummary, Field } from "../ui";

export default function SignupPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [errors, setErrors] = useState<{ id: string; message: string }[]>([]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = attempts + 1;
    setAttempts(next);

    const errs: { id: string; message: string }[] = [];
    if (!email.includes("@"))
      errs.push({ id: "email", message: "Enter an email address, like name@example.com" });

    // The password rule is never stated up front, so the first attempt fails
    // on a constraint the user could not have known about.
    if (password.length < 10) {
      errs.push({
        id: "password",
        message: f.crypticError
          ? "Invalid credential."
          : "Your password needs to be at least 10 characters. Add a few more.",
      });
    }

    if (errs.length) {
      setErrors(errs);
      if (!f.noErrorSummary) requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    router.push(`/demo/${v}/welcome`);
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Create an account</h1>
      <p className="mb-6 text-sm text-[#57534e]">
        {f.jargonCopy
          ? "Provision credentials to initialise your account."
          : "Save your details for faster checkout."}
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
          // DEFECT: the rule is only revealed after a failed attempt in v1.
          hint={f.crypticError ? undefined : "At least 10 characters."}
        />

        <Cta type="submit" lowContrast={f.lowContrastCta}>
          {f.jargonCopy ? "Submit" : "Create account"}
        </Cta>
      </form>
    </div>
  );
}
