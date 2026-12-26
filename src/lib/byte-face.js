// Byte's face, drawn rather than illustrated so it can blink, bob and talk. agent-duo.css animates the parts.
export const BYTE_FACE = `<svg viewBox="0 0 64 64">
  <g class="byte-waves">
    <path d="M53 26a12 12 0 0 1 0 12" />
    <path d="M57.5 22a17.5 17.5 0 0 1 0 20" />
  </g>
  <path class="byte-band" d="M14 34a18 18 0 0 1 36 0" />
  <rect class="byte-cup" x="7" y="30" width="10" height="16" rx="5" />
  <rect class="byte-cup" x="47" y="30" width="10" height="16" rx="5" />
  <path class="byte-boom" d="M12 45c0 6.5 4.6 10 9.5 10.4" />
  <circle class="byte-mic" cx="23" cy="55" r="3.1" />
  <rect class="byte-face" x="15" y="18" width="34" height="33" rx="14" />
  <g class="byte-eyes"><ellipse cx="26" cy="33" rx="3" ry="3.7" /><ellipse cx="38" cy="33" rx="3" ry="3.7" /></g>
  <g class="byte-blush"><ellipse cx="20.5" cy="39.5" rx="3.2" ry="2" /><ellipse cx="43.5" cy="39.5" rx="3.2" ry="2" /></g>
  <path class="byte-smile" d="M28.4 40.4c1.7 2.3 5.5 2.3 7.2 0" />
  <g class="byte-mouth-open">
    <ellipse cx="32" cy="42" rx="5" ry="4.2" />
    <path d="M28.7 43.6c2.2 1.8 4.4 1.8 6.6 0" />
  </g>
  <circle class="byte-spark" cx="49.5" cy="16.5" r="2.2" />
</svg>`;
