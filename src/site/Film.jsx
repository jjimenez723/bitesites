import React, { useEffect, useRef, useState } from 'react';

// Cloudflare in front of bitesites.org ignores range requests, which Safari needs for video (see HOME_PAGE.md).
export const mediaHost = typeof location !== 'undefined' && /(^|\.)bitesites\.org$/.test(location.hostname) ? 'https://bitesites-org.web.app' : '';

/** A client film from home/assets (film-<name>.mp4). Plays muted while it is on screen; the button starts it over with sound. */
export default function Film({ name, label }) {
  const video = useRef(null);
  const [sound, setSound] = useState(false);
  useEffect(() => {
    const element = video.current;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!element.src) element.src = `${mediaHost}/home-assets/film-${name}.mp4`;
        if (!still) element.play().catch(() => {});
      } else { element.pause(); element.muted = true; setSound(false); }
    }, { threshold: 0.2 });
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [name]);
  const toggle = () => {
    const element = video.current;
    element.muted = sound;
    if (!sound) { element.currentTime = 0; element.play().catch(() => {}); }
    setSound(!sound);
  };
  return <div className="film">
    <video ref={video} muted loop playsInline preload="none" poster={`/home-assets/film-${name}-poster.webp`} width="1280" height="800" aria-label={label} />
    <button type="button" className="btn sm" aria-pressed={sound} onClick={toggle}>{sound ? 'Sound off' : 'Play with sound'}</button>
  </div>;
}
