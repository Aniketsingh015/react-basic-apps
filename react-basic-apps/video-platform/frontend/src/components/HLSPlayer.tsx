import React, { useEffect, useRef } from 'react';
import Hls from 'hls.js';

interface Props { src: string; token?: string; }

export default function HLSPlayer({ src, token }: Props) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (Hls.isSupported()) {
      const hls = new Hls();
      if (token) {
        (hls as any).config.xhrSetup = function (xhr: any, url: string) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        };
      }
      hls.loadSource(src);
      hls.attachMedia(video);
      return () => { hls.destroy(); };
    } else {
      // native fallback
      video.src = src;
    }
  }, [src, token]);

  return <video ref={ref} controls width={720} />;
}
