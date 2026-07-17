import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", password: "", bio: "" });
  const [error, setError] = useState("");

  function set(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      await register(form);
      navigate("/");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h2>Register</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={submit}>
        <input placeholder="Username" value={form.username} onChange={set("username")} required />
        <input placeholder="Email" type="email" value={form.email} onChange={set("email")} required />
        <input
          placeholder="Password (min 8 chars)"
          type="password"
          value={form.password}
          onChange={set("password")}
          required
        />
        <textarea placeholder="Bio (optional)" value={form.bio} onChange={set("bio")} style={{ minHeight: 60 }} />
        <button type="submit">Create account</button>
      </form>
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
