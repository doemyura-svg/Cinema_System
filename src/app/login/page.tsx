"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitLogin(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, remember }),
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(data.error ?? "Unable to sign in");
      return;
    }

    const requestedNext = new URLSearchParams(window.location.search).get("next");
    const safeNext = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";
    router.push(data.user.role === "Admin" ? "/admin" : safeNext);
  }

  return (
    <main className="login-page">
      <section className="login-art">
        <div className="login-art-bg" />
        <Link href="/" className="brand login-brand"><span className="brand-mark"><span /></span><span>Cinema<span>Hub</span></span></Link>
        <div className="login-art-copy">
          <div className="login-now"><span /> MEMBERS ONLY</div>
          <h1>Your seat.<br /><em>Your story.</em></h1>
          <p>Sign in to manage bookings, access staff tools, and keep every cinema experience in one place.</p>
        </div>
      </section>

      <section className="login-form-side">
        <Link href="/" className="login-back" aria-label="Back to website" title="Back to website">
          <ArrowLeft size={19} aria-hidden="true" />
        </Link>
        <div className="login-card">
          <div className="login-heading">
            <span>WELCOME BACK</span>
            <h2>Sign in to CinemaHub</h2>
            <p>Enter your details to access your account.</p>
          </div>

          <form autoComplete="off" onSubmit={submitLogin}>
            {error && <div className="login-error">{error}</div>}
            <label>
              Email address
              <div className="login-input"><Mail size={17} /><input type="email" name="cinemahub-email" autoComplete="off" readOnly onFocus={(event) => event.currentTarget.removeAttribute("readonly")} required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></div>
            </label>
            <label>
              Password
              <div className="login-input"><LockKeyhole size={17} /><input type={showPassword ? "text" : "password"} name="cinemahub-password" autoComplete="new-password" readOnly onFocus={(event) => event.currentTarget.removeAttribute("readonly")} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </label>
            <div className="login-options">
              <label className="remember-option"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span>Remember me</span></label>
              <button type="button" onClick={() => setError("Password reset is available for registered accounts.")}>Forgot password?</button>
            </div>
            <button className="login-submit" type="submit" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</button>
          </form>

          <p className="login-register">New to CinemaHub? <Link href="/register">Create an account</Link></p>
        </div>
      </section>
    </main>
  );
}
