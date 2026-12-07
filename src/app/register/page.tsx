"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, User } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!terms) {
      setError("Please accept the terms and privacy policy");
      return;
    }
    setLoading(true);
    setError("");
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await response.json();
    setLoading(false);
    if (!response.ok) {
      setError(data.error ?? "Unable to create account");
      return;
    }
    const requestedNext = new URLSearchParams(window.location.search).get("next");
    const safeNext = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";
    router.push(safeNext);
  }

  return (
    <main className="login-page">
      <section className="login-art">
        <div className="login-art-bg" />
        <Link href="/" className="brand login-brand"><span className="brand-mark"><span /></span><span>Cinema<span>Hub</span></span></Link>
        <div className="login-art-copy">
          <div className="login-now"><span /> JOIN CINEMAHUB</div>
          <h1>Make every night<br /><em>unforgettable.</em></h1>
          <p>Create your account to book seats, keep tickets together, and enjoy a faster checkout every time.</p>
        </div>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <Link href="/" className="login-back">← Back to website</Link>
          <div className="login-heading">
            <span>CREATE ACCOUNT</span>
            <h2>Join CinemaHub</h2>
            <p>Set up your customer account in a few seconds.</p>
          </div>

          <form onSubmit={submit}>
            {error && <div className="login-error">{error}</div>}
            <label>
              Full name
              <div className="login-input"><User size={17} /><input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name" /></div>
            </label>
            <label>
              Email address
              <div className="login-input"><Mail size={17} /><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></div>
            </label>
            <label>
              Password
              <div className="login-input"><LockKeyhole size={17} /><input type={showPassword ? "text" : "password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8+ characters with a number" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </label>
            <label className="terms-option">
              <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} />
              <span>I agree to the <a href="#">Terms</a> and <a href="#">Privacy Policy</a>.</span>
            </label>
            <button className="login-submit" type="submit" disabled={loading}>{loading ? "Creating account..." : "Create account"}</button>
          </form>

          <p className="login-register">Already have an account? <Link href="/login">Sign in</Link></p>
        </div>
      </section>
    </main>
  );
}
