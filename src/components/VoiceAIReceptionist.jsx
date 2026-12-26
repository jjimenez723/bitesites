import { useEffect, useRef, useState } from 'react';
import {
  closeTour, endVoiceCall, isLiveState, observeTour, observeVoiceState,
  observeVoiceTranscript, sayToByte, startVoiceCall, tourExit, voiceRatingRequested
} from '../lib/byte-voice';
import { inByteTour, tourFrameLoaded, setTourFrame } from '../lib/byte-tour';
import { finishCall, logCallState, logCallTranscript, startCall } from '../lib/conversations';
import { trackEvent } from '../lib/analytics';
import { BYTE_FACE } from '../lib/byte-face';
import ConversationRating from './ConversationRating';
import { OwnerNote } from './ByteCall';

function MicIcon({ muted = false }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 15.25a3.75 3.75 0 0 0 3.75-3.75V6.75a3.75 3.75 0 0 0-7.5 0v4.75A3.75 3.75 0 0 0 12 15.25Z" />
    <path d="M5.75 11.25a6.25 6.25 0 0 0 12.5 0M12 17.5v3M9.25 20.5h5.5" />
    {muted && <path d="m4 4 16 16" />}
  </svg>;
}

function ExpandIcon({ collapse = false }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    {collapse
      ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
      : <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />}
  </svg>;
}

function RestartIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9A8 8 0 1 1 4 14" /><path d="M4.5 4.5V9H9" /></svg>;
}

export function CloseIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

// Byte's face is drawn rather than illustrated so it can blink, bob, and pulse
// its little headset waves next to Bit without shipping another asset.
export function ByteAvatar({
  className = '',
  decorative = true,
  label = 'Byte, the BiteSites voice receptionist',
  state = 'idle'
}) {
  return <span
    className={`byte-avatar is-${state} ${className}`.trim()}
    role={decorative ? undefined : 'img'}
    aria-hidden={decorative ? 'true' : undefined}
    aria-label={decorative ? undefined : label}
    dangerouslySetInnerHTML={{ __html: BYTE_FACE }}
  />;
}

export function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

// The realtime engine holds the microphone for the duration of a call, so the
// waveform is driven by the reported call state rather than a second capture.
export function VoiceWaveform({ intensity = 0 }) {
  const canvasRef = useRef(null);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const context = canvas.getContext('2d');
    let frame = 0;
    let phase = 0;
    let level = 0;
    let visible = false;

    const draw = () => {
      frame = 0;
      if (!visible) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        canvas.width = Math.floor(width * ratio);
        canvas.height = Math.floor(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      level += (intensityRef.current - level) * .07;
      context.strokeStyle = `rgba(255,210,31,${(.38 + level * .62).toFixed(3)})`;
      context.lineWidth = 5;
      context.lineCap = 'round';

      const bars = 38;
      const gap = width / bars;
      phase += .035;
      for (let index = 0; index < bars; index += 1) {
        const mirrored = Math.abs(index - (bars - 1) / 2) / (bars / 2);
        const idle = (Math.sin(index * .74 + phase) + 1) * .05 + .035;
        const voice = (Math.sin(index * 2.31 - phase * 1.7) + Math.sin(index * .53 + phase * 2.4)) * .18 + .42;
        const energy = idle + level * Math.max(0, voice);
        const barHeight = Math.max(2, energy * height * (1 - mirrored * .28));
        const x = gap * index + gap / 2;
        context.beginPath();
        context.moveTo(x, height / 2 - barHeight / 2);
        context.lineTo(x, height / 2 + barHeight / 2);
        context.stroke();
      }

      frame = window.requestAnimationFrame(draw);
    };

    // Canvas work has no CSS pause, so the loop stops itself off screen.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) draw();
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas className="voice-waveform" ref={canvasRef} aria-hidden="true" />;
}

const STATUS_TEXT = {
  loading: 'Waking Byte…',
  idle: 'Tap to call',
  connecting: 'Say yes to the mic, and Byte says hi',
  listening: 'Your turn, just talk',
  thinking: 'Byte is checking that…',
  speaking: 'Byte is talking',
  ended: 'Call ended',
  unavailable: 'Voice agent unavailable',
};

// Tapped instead of spoken, for anyone who freezes when a mic goes live. Byte still answers out loud.
const PROMPTS = ['Show me around', 'Can you book me a call?', '¿Hablas español?'];

/**
 * `autoStart` calls Byte as soon as the panel opens, because the visitor has already pressed "Talk to Byte".
 * `handoff` comes from a role-play they just finished (ByteCall.jsx): her first line, what happened, and the owner's note.
 * `origin` is where the panel opens from.
 * `onBook` is the after-call button; `onComplete` runs when the rating is finished or skipped.
 */
export function VoiceAIReceptionist({ open, onClose, onComplete, onBook, autoStart = false, handoff = null, origin = null }) {
  const [callState, setCallState] = useState('loading');
  const [starting, setStarting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lines, setLines] = useState([]);
  const [asked, setAsked] = useState([]);
  const [error, setError] = useState('');
  const [completedCallId, setCompletedCallId] = useState('');
  const [touring, setTouring] = useState(false);
  const shellRef = useRef(null);
  const sawConnectingRef = useRef(false);
  // The close gate needs the completed-call id synchronously, before React has
  // flushed the state update the same click produced.
  const completedCallRef = useRef('');
  const feedbackDoneRef = useRef(false);
  // Call logging state. Refs rather than state: nothing here renders, and the
  // cleanup paths (unmount, page close) need the current value, not a snapshot.
  const callIdRef = useRef('');
  const callStartRef = useRef(0);
  const callConnectedRef = useRef(false);

  const live = isLiveState(callState);
  const connected = ['listening', 'thinking', 'speaking'].includes(callState);

  // Closes the open call record exactly once, whichever path got us here.
  const closeCallRecord = (outcome, message = '') => {
    const callId = callIdRef.current;
    if (!callId) return;
    callIdRef.current = '';
    const durationSec = callStartRef.current ? (Date.now() - callStartRef.current) / 1000 : 0;
    const resolvedOutcome = outcome === 'auto' ? (callConnectedRef.current ? 'completed' : 'abandoned') : outcome;
    finishCall(callId, {
      outcome: resolvedOutcome,
      durationSec,
      error: message
    });
    trackEvent('call_state', {
      step: 'ended', outcome: resolvedOutcome,
      reason: message ? String(message).slice(0, 200) : undefined,
      value: Math.max(0, Math.round(durationSec))
    });
    // The thank-you redirect used to fire here, which yanked the visitor away
    // before the rating screen could ever render. Now the call end reveals the
    // rating; onComplete waits until that flow finishes in finishFeedback.
    //
    // Ten seconds is a guess at "was there a conversation here". When Byte
    // called request_rating she has already said one is coming, and a guess
    // must never overrule the promise the visitor actually heard.
    if (resolvedOutcome === 'completed' && (voiceRatingRequested() || durationSec >= 10)) {
      completedCallRef.current = callId;
      feedbackDoneRef.current = false;
      setCompletedCallId(callId);
    }
    callStartRef.current = 0;
    callConnectedRef.current = false;
  };

  const clearFeedbackScreen = () => {
    completedCallRef.current = '';
    setCompletedCallId('');
  };

  const stopSession = () => {
    setStarting(false);
    setElapsed(0);
    setError('');
    clearFeedbackScreen();
    closeCallRecord('auto');
    endVoiceCall();
  };

  // After a tour the visitor stays on the page Byte took them to, now for real.
  const leaveToTourPage = () => {
    const path = tourExit();
    if (!path || path === window.location.pathname + window.location.search + window.location.hash) return false;
    window.location.assign(path);
    return true;
  };

  // The post-call flow is done — rated or explicitly skipped. Hand the visitor
  // to the thank-you page and close the panel.
  const finishFeedback = () => {
    feedbackDoneRef.current = true;
    if (leaveToTourPage()) return;
    clearFeedbackScreen();
    if (!touring || tourExit() === '') onComplete?.();
    closeTour();
    onClose();
  };

  // Close button and Escape route through here: ending a completed call opens
  // the rating screen instead of discarding it, and only a second close (or
  // the skip link) actually dismisses the panel.
  const requestClose = () => {
    if (live) {
      setStarting(false);
      setElapsed(0);
      setError('');
      closeCallRecord('auto');
      endVoiceCall();
      if (completedCallRef.current && !feedbackDoneRef.current) return;
    } else if (completedCallRef.current && !feedbackDoneRef.current) {
      finishFeedback();
      return;
    }
    if (leaveToTourPage()) return;
    clearFeedbackScreen();
    closeTour();
    onClose();
  };

  const startSession = async () => {
    if (starting || callState === 'connecting') return;
    if (live) {
      stopSession();
      return;
    }

    setError('');
    setStarting(true);
    setElapsed(0);
    setLines([]);
    setAsked([]);
    sawConnectingRef.current = false;
    try {
      trackEvent('call_state', { step: 'start_requested' });
      // The call record opens first so the engine can hand its id to the
      // server, which links the session's lead back to this transcript.
      callStartRef.current = Date.now();
      callConnectedRef.current = false;
      // Logging must not hold up the call: an ad blocker can leave this write waiting forever.
      callIdRef.current = await Promise.race([startCall(), new Promise(resolve => { window.setTimeout(resolve, 2500, ''); })]);
      await startVoiceCall({
        callId: callIdRef.current,
        opening: handoff?.opening,
        context: handoff?.context || ''
      });
    } catch (startError) {
      trackEvent('call_state', { step: 'start_failed', outcome: 'failed', reason: 'voice_agent_did_not_start' });
      setStarting(false);
      setError(startError?.message || 'We could not reach the voice agent. Please refresh and try again.');
      closeCallRecord('failed', 'voice agent did not start');
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shellRef.current?.requestFullscreen();
    } catch { /* fullscreen can be unavailable inside embedded browsers */ }
  };

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = event => { if (event.key === 'Escape' && !document.fullscreenElement) requestCloseRef.current(); };
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.body.classList.add('voice-agent-open');
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.requestAnimationFrame(() => shellRef.current?.focus({ preventScroll: true }));
    return () => {
      document.body.classList.remove('voice-agent-open');
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [onClose, open]);

  useEffect(() => {
    if (!open) return undefined;
    trackEvent('call_open', { label: 'Byte voice agent' });
    return observeVoiceState(setCallState);
  }, [open]);

  useEffect(() => (open ? observeTour(setTouring) : undefined), [open]);

  // Two logging subscriptions, both no-ops until a call record exists: the state
  // timeline and the live transcript the realtime engine emits from the
  // session's speech events.
  useEffect(() => {
    if (!callIdRef.current) return;
    if (connected) callConnectedRef.current = true;
    logCallState(callIdRef.current, callState);
    trackEvent('call_state', { step: callState, outcome: connected ? 'connected' : undefined });
  }, [callState, connected]);

  useEffect(() => {
    if (!open) return undefined;
    return observeVoiceTranscript(line => {
      logCallTranscript(callIdRef.current, line);
      setLines(current => [...current, line].slice(-2));
    });
  }, [open]);

  const startRef = useRef(startSession);
  startRef.current = startSession;
  useEffect(() => {
    if (!open || !autoStart) return undefined;
    // On a timer so a remount in development cannot place two calls.
    const timer = window.setTimeout(() => startRef.current(), 320);
    return () => window.clearTimeout(timer);
  }, [open, autoStart]);

  const ask = text => {
    if (sayToByte(text)) setAsked(current => [...current, text]);
  };

  // The engine drops back to idle when it cannot connect — a denied microphone
  // being by far the most common reason — so report that back in our own UI.
  useEffect(() => {
    if (callState === 'connecting') sawConnectingRef.current = true;
    if (connected) {
      setStarting(false);
      return;
    }
    if (callState === 'unavailable') {
      setStarting(false);
      setError('The voice agent is unavailable right now. Please try again in a moment.');
      closeCallRecord('failed', 'voice agent unavailable');
      return;
    }
    if (starting && callState === 'idle' && sawConnectingRef.current) {
      setStarting(false);
      sawConnectingRef.current = false;
      setError('The call could not start. Check that your browser allows microphone access, then try again.');
      // Overwhelmingly a denied microphone prompt — worth its own outcome so the
      // dashboard can separate "wouldn't talk to us" from "couldn't".
      closeCallRecord('blocked', 'call did not connect — microphone likely denied');
    }
  }, [callState, connected, starting]);

  // A remote hang-up reaches the widget as `ended` without pressing our local
  // button, so close the record and continue into the same thank-you flow.
  useEffect(() => {
    if (callState === 'ended') closeCallRecord('auto');
  }, [callState]);

  useEffect(() => {
    if (!connected) return undefined;
    const timer = window.setInterval(() => setElapsed(seconds => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  // Never leave a call running — or a call record open — behind a closed panel.
  // The feedback screen state is cleared too, so a later reopen starts fresh
  // instead of resurrecting the previous call's rating card.
  useEffect(() => {
    if (!open) return undefined;
    return () => {
      closeCallRecord('auto');
      endVoiceCall();
      closeTour();
      clearFeedbackScreen();
    };
  }, [open]);

  // A "Talk to Byte" button on a page she is already showing must not start a second call.
  if (!open || inByteTour()) return null;
  const statusText = error ? 'Call not connected' : STATUS_TEXT[starting && callState === 'idle' ? 'connecting' : callState] ?? STATUS_TEXT.idle;
  const intensity = callState === 'speaking' ? 1 : callState === 'thinking' ? .3 : callState === 'listening' ? .45 : callState === 'connecting' || starting ? .2 : 0;
  const actionText = live && callState !== 'connecting' ? 'End call' : starting || live ? 'Calling Byte…' : callState === 'ended' ? 'Call again' : 'Call Byte';
  const prompts = (handoff ? ['Can I get one for my business?', 'What does it cost?', 'Can you book me a call?'] : ['How would you help my business?', ...PROMPTS]).filter(text => !asked.includes(text));
  const showFeedback = Boolean(completedCallId) && !live && !starting;

  return <aside
    className={`voice-agent-shell is-${callState}${touring ? ' is-touring' : ''}${handoff ? ' after-desk' : ''}`}
    ref={shellRef}
    style={origin ? { '--from-x': `${origin.x}px`, '--from-y': `${origin.y}px` } : undefined}
    role="dialog" aria-modal="true" aria-labelledby="voice-agent-title" tabIndex="-1"
  >
    <iframe className="voice-agent-page" ref={setTourFrame} onLoad={tourFrameLoaded} title="The page Byte is showing you" tabIndex={touring ? undefined : -1} aria-hidden={touring ? undefined : 'true'} />
    <h2 id="voice-agent-title" className="sr-only">Talk with Byte, BiteSites’ AI voice receptionist</h2>
    <div className="voice-agent-tools">
      <button type="button" onClick={toggleFullscreen} aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'} title={isFullscreen ? 'Exit full screen' : 'Full screen'}><ExpandIcon collapse={isFullscreen} /></button>
      <button type="button" onClick={() => { stopSession(); setLines([]); }} aria-label="Restart conversation" title="Restart conversation"><RestartIcon /></button>
    </div>
    <button className="voice-agent-close" type="button" onClick={requestClose} aria-label="Close voice agent"><CloseIcon /></button>

    {showFeedback ? <div className="voice-agent-center voice-agent-feedback is-ended">
      <span className="voice-agent-portrait"><ByteAvatar state="idle" decorative={false} /></span>
      <h3 className="voice-agent-feedback-title">Now picture <em>your</em> customers getting that.</h3>
      <p className="voice-agent-feedback-sub">On your number, with your hours, your services and your rules.</p>
      {onBook && <button className="voice-agent-book" type="button" onClick={() => { feedbackDoneRef.current = true; clearFeedbackScreen(); onBook(); }}>Get Byte for my business <span aria-hidden="true">→</span></button>}
      <ConversationRating agent="byte" sourceType="call" sourceId={completedCallId} variant="panel" onDone={finishFeedback} />
      <button className="voice-agent-feedback-skip" type="button" onClick={finishFeedback}>Skip</button>
    </div> : <div className={`voice-agent-center is-${callState}`}>
      {touring && <div className="voice-agent-dock-tools">
        {live && <button type="button" onClick={closeTour} aria-label="Back to the full call screen" title="Back to the full call screen"><ExpandIcon /></button>}
        {!live && <button type="button" onClick={requestClose} aria-label="Close voice agent"><CloseIcon /></button>}
      </div>}
      {handoff?.note && <OwnerNote note={handoff.note} />}
      <span className="voice-agent-portrait">
        <span className="voice-agent-halo" /><span className="voice-agent-halo" /><span className="voice-agent-halo" />
        <ByteAvatar state={callState === 'speaking' ? 'speaking' : connected ? 'listening' : 'idle'} decorative={false} />
      </span>
      <VoiceWaveform intensity={intensity} />
      <p className="voice-agent-status" aria-live="polite">{statusText}{connected && <time dateTime={`PT${elapsed}S`}>{formatTime(elapsed)}</time>}</p>
      <div className="voice-agent-captions" aria-live="polite">
        {lines.map((line, index) => <p key={`${line.role}-${line.text}`} className={`${line.role}${index === lines.length - 1 ? ' latest' : ''}`}>{line.text}</p>)}
        {!lines.length && !error && <p className="latest">{connected ? 'Say hi, or tap a question.' : 'One moment.'}</p>}
        {error && <p className="voice-agent-error">{error}</p>}
      </div>
      <div className="voice-agent-prompts" aria-label="Ask without talking">
        {connected && prompts.slice(0, 3).map(text => <button type="button" key={text} onClick={() => ask(text)}>{text}</button>)}
      </div>
      <button className="voice-agent-call" type="button" onClick={startSession} aria-label={live ? 'End the call with Byte' : 'Call Byte'} aria-pressed={live} disabled={starting}>
        <span className="voice-agent-mic"><MicIcon muted={Boolean(error)} /></span>
        <strong>{actionText}</strong>
      </button>
      {callState === 'ended' && onBook && <button className="voice-agent-book quiet" type="button" onClick={onBook}>Get Byte for my business <span aria-hidden="true">→</span></button>}
    </div>}
  </aside>;
}
