import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

export default function Upload() {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<any>(null);
  const { token } = useAuth();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await axios.post('/api/videos', fd, {
        headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` },
        onUploadProgress: (e) => setProgress(Math.round((e.loaded / (e.total || 1)) * 100))
      });
      setResult(res.data);
      // listen for processing progress
      import('../lib/socket').then(({ initSocket }) => {
        const socket = initSocket();
        socket.emit('join', `video:${res.data._id}`);
        socket.on('video:progress', (p: any) => {
          if (p.id === res.data._id) setProgress(p.progress || 0);
        });
      });
    } catch (err: any) {
      setResult({ error: err?.response?.data?.message || 'Upload failed' });
    }
  };

  return (
    <div className="max-w-xl mx-auto mt-8">
      <h2 className="text-lg font-bold mb-4">Upload Video</h2>
      <form onSubmit={submit} className="space-y-3">
        <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <button className="px-4 py-2 bg-green-600 text-white">Upload</button>
      </form>

      <div className="mt-4">Progress: {progress}%</div>
      {result && <pre className="mt-2 bg-gray-100 p-2">{JSON.stringify(result, null, 2)}</pre>}
      <div className="mt-6">
        <video-library />
      </div>
      {/* Inline include VideoList for simplicity */}
      <div className="mt-6">
        {/* @ts-ignore */}
        <VideoList />
      </div>
    </div>
  );
}

// dynamic import to avoid circular deps
import VideoList from '../components/VideoList';
import HLSPlayer from '../components/HLSPlayer';
