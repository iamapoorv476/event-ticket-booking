import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { apiFieldErrors, errorMessage } from "../api/api.client";
import { Button, TextField } from "../components/FormControls";
import { Notice } from "../components/Notice";
import { useAuth } from "./AuthContext";

type AuthMode = "login" | "register";
type AuthValues = { name: string; email: string; password: string };
type AuthErrors = Partial<Record<keyof AuthValues, string>>;

function validate(mode: AuthMode, values: AuthValues): AuthErrors {
  const errors: AuthErrors = {};
  if (mode === "register" && values.name.trim() === "") {
    errors.name = "Please enter your name.";
  }
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }
  if (mode === "register" && values.password.length < 8) {
    errors.password = "Use at least 8 characters.";
  }
  if (mode === "login" && values.password === "") {
    errors.password = "Please enter your password.";
  }
  return errors;
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { login, register, notice } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState<AuthValues>({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<AuthErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === "register";

  const update = (field: keyof AuthValues) => (event: ChangeEvent<HTMLInputElement>) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(mode, values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(values.name.trim(), values.email.trim(), values.password);
      } else {
        await login(values.email.trim(), values.password);
      }
      navigate("/", { replace: true });
    } catch (error) {
      setErrors(apiFieldErrors(error));
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between gap-10 overflow-hidden bg-ink p-8 text-paper sm:p-12">
        <p className="relative z-10 font-display text-3xl font-black tracking-tight">
          Marquee<span className="text-vermilion">.</span>
        </p>
        <div className="relative z-10 max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-ochre">
            Tickets for live events
          </p>
          <h1 className="mt-4 font-display text-5xl font-bold leading-[1.05] sm:text-6xl">
            Find the night.
            <br />
            Keep the seat.
          </h1>
          <p className="mt-6 max-w-md text-paper/75">
            Browse upcoming events, book in a couple of taps, and keep every ticket in one place.
          </p>
        </div>
        <p className="relative z-10 text-xs uppercase tracking-[0.2em] text-paper/50">
          Event Ticket Booking System
        </p>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-vermilion" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-24 right-56 h-20 w-20 rounded-full bg-ochre" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-10 top-10 h-40 w-40 text-paper/15"
          style={{ backgroundImage: "repeating-linear-gradient(135deg, currentColor 0 2px, transparent 2px 14px)" }}
        />
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <h2 className="font-display text-4xl font-bold">
            {isRegister ? "Create your account" : "Welcome back"}
          </h2>
          <p className="mt-2 text-ink-soft">
            {isRegister ? "It takes less than a minute." : "Log in to see what's on and manage your bookings."}
          </p>

          <div className="mt-6 flex flex-col gap-3">
            {notice !== null && !isRegister && <Notice tone="info">{notice}</Notice>}
            {formError !== null && <Notice tone="error">{formError}</Notice>}
          </div>

          <form noValidate onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
            {isRegister && (
              <TextField label="Name" autoComplete="name" value={values.name} onChange={update("name")} error={errors.name} />
            )}
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={update("email")}
              error={errors.email}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              value={values.password}
              onChange={update("password")}
              error={errors.password}
              hint={isRegister ? "At least 8 characters." : undefined}
            />
            <Button type="submit" disabled={submitting} className="mt-2 w-full py-3">
              {submitting ? "Please wait…" : isRegister ? "Create account" : "Log in"}
            </Button>
          </form>

          <p className="mt-6 text-sm text-ink-soft">
            {isRegister ? "Already have an account? " : "New here? "}
            <Link
              to={isRegister ? "/login" : "/register"}
              className="font-semibold text-ink underline underline-offset-4"
            >
              {isRegister ? "Log in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}