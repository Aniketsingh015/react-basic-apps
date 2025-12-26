import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Upload from './pages/Upload';

function Inner() {
  const [status, setStatus] = useState('loading');
  const { token, logout } = useAuth();
  useEffect(() => { axios.get('/api/health').then((res) => setStatus(res.data.status)).catch(() => setStatus('error')); }, []);
  return (
    <div className="p-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Video Platform</h1>
        {token ? <button onClick={logout} className="px-3 py-1 bg-red-500 text-white">Logout</button> : null}
      </div>
      <p className="mt-4">Backend status: {status}</p>
      {!token ? <Login /> : <Upload />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Inner />
    </AuthProvider>
  );
}
