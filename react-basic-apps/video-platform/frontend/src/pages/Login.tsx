import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-12">
      <h2 className="text-xl font-bold mb-4">Login</h2>
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full p-2 border" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" />
        <input className="w-full p-2 border" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" />
        <button className="px-4 py-2 bg-blue-600 text-white">Login</button>
        {error && <div className="text-red-500">{error}</div>}
      </form>
    </div>
  );
}
