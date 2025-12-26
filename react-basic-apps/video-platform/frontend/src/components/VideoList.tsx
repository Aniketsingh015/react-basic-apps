import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { initSocket } from '../lib/socket';

export default function VideoList() {
  const [videos, setVideos] = useState<any[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);

  const fetch = async () => {
    const res = await axios.get('/api/videos');
    setVideos(res.data);
  };

  useEffect(() => {
    fetch();
    const socket = initSocket();
    socket.on('video:progress', (p: any) => {
      setVideos((prev) => prev.map((v) => (String(v._id) === String(p.id) ? { ...v, progress: p.progress, status: p.status, safety: p.safety } : v)));
    });
    return () => { socket.off('video:progress'); };
  }, []);

  return (
    <div className="mt-6">
      <h3 className="text-lg font-semibold">Video Library</h3>
      <div className="grid grid-cols-1 gap-3 mt-3">
        {videos.map((v) => (
          <div key={v._id} className="p-3 border flex items-center justify-between">
            <div className="flex items-center gap-3">
              {v.thumbnail ? <img src={v.thumbnail} alt="thumb" className="w-24 h-14 object-cover" /> : <div className="w-24 h-14 bg-gray-200 flex items-center justify-center">No thumb</div>}
              <div>
                <div className="font-medium">{v.title}</div>
                <div className="text-sm text-gray-600">Status: {v.status} | Safety: {v.safety} | Progress: {v.progress}%</div>
              </div>
            </div>
            <div>
              <button onClick={() => setPlaying(v._id)} className="px-3 py-1 bg-blue-600 text-white mr-2">Play</button>
            </div>
          </div>
        ))}
      </div>

      {playing && (
        <div className="mt-4">
          <h4 className="font-semibold">Player</h4>
          {(() => {
            const v = videos.find((x) => String(x._id) === String(playing));
            if (v?.hls?.master) {
              // use HLS player
              return <HLSPlayer src={`/api/videos/${v._id}/hls/master.m3u8`} token={localStorage.getItem('token') || undefined} />;
            }
            return (
              <video controls width="720">
                <source src={`/api/videos/${playing}/stream`} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            );
          })()}
          <div className="mt-2"><button className="px-3 py-1 bg-gray-200" onClick={() => setPlaying(null)}>Close</button></div>
        </div>
      )}
    </div>
  );
}
