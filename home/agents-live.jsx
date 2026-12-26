// The live Byte and Bit on the static home page. Loaded only when someone reaches for them (home/demo-entry.js), so
// React, Firebase and the voice client cost nothing until then. Same components as every other page.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BitChat } from '../src/components/BitChat';
import { ByteCall } from '../src/components/ByteCall';
import { warmFrontDesk } from '../src/lib/front-desk';

const go = path => { window.location.href = path; };

function show(render) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const from = document.activeElement;
  const close = () => { root.unmount(); host.remove(); from?.focus?.({ preventScroll: true }); };
  root.render(render(close));
}

export const warmByte = warmFrontDesk;
export { chatFrontDesk } from '../src/lib/front-desk';

/** With a desk, Byte plays its receptionist first. Without one she is herself. */
export const openByte = ({ desk, origin }) => show(close => <ByteCall desk={desk} origin={origin}
  onClose={close} onBook={() => go('/book')} onComplete={() => go('/thank-you?source=byte')} />);

export const openBit = ({ origin, text }) => show(close => <BitChat origin={origin}
  initialAnswer={text ? { label: text } : null} onNavigate={go} onClose={close} />);
