// Book a consultation — the public replacement for the Google appointment
// schedule the site used to link out to.
//
// Three steps on one page: pick a day, pick a time, say who you are. The month
// grid is the navigation, so a visitor never has to guess which days have
// anything free — a day with no open slot is simply not clickable.
//
// Times come from the server already filtered by working hours, buffers, lead
// time, existing meetings and the owner's other Google calendars. This file
// renders them and sends the selected host and slot IDs back for validation.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookConsultation, bookingErrorMessage, loadBookingSlots, readyToBook } from '../lib/booking';
import logo from '../site/mark.webp';
import '../book.css';

// When Byte is on a call, this page opens in a frame under her panel and she
// works the calendar through `window.byteBooking` (see src/lib/byte-tour.js).
// She shows what the server already decided; she cannot make a time bookable.
const DEFAULT_HOST = 'jensy-jimenez';
const HOME_ZONE = 'America/New_York';
const byteCall = () => { try { return window.parent !== window ? window.parent.__byteBookingEvents || null : null; } catch { return null; } };
const pause = ms => new Promise(resolve => window.setTimeout(resolve, ms));
const dayOf = (ms, timezone) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone || HOME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** `YYYY-MM-DD` for a local calendar cell. Never derived from an instant. */
const dateKey = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const monthLabel = (year, month) =>
  new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

const longDate = key => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};

const timeIn = (ms, timezone) => new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone || undefined
}).format(new Date(ms));

/** The zone abbreviation, so a visitor in another one is not quietly misled. */
const zoneLabel = (ms, timezone) => {
  if (!timezone) return '';
  const part = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'short' })
    .formatToParts(new Date(ms))
    .find(entry => entry.type === 'timeZoneName');
  return part?.value || '';
};

/** Inclusive month window, clamped to now — the server clamps again. */
function monthWindow(year, month) {
  const first = new Date(year, month, 1).getTime();
  const next = new Date(year, month + 1, 1).getTime();
  return { fromMs: Math.max(first, Date.now()), toMs: next };
}

function MonthGrid({ year, month, days, selected, offered, onSelect }) {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = (() => {
    const now = new Date();
    return dateKey(now.getFullYear(), now.getMonth(), now.getDate());
  })();

  const cells = [];
  for (let index = 0; index < firstWeekday; index += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);

  return (
    <div className="book-grid" role="grid" aria-label={`${monthLabel(year, month)} availability`}>
      {WEEKDAY_INITIALS.map((initial, index) => (
        <span key={`${initial}-${index}`} className="book-grid-head" aria-hidden="true">{initial}</span>
      ))}
      {cells.map((day, index) => {
        if (!day) return <span key={`pad-${index}`} className="book-grid-pad" />;
        const key = dateKey(year, month, day);
        const open = Boolean(days[key]?.length);
        const classes = ['book-day'];
        if (open) classes.push('open');
        if (key === selected) classes.push('selected');
        if (key === todayKey) classes.push('today');
        if (offered.has(key)) classes.push('offered');
        return (
          <button
            key={key}
            type="button"
            className={classes.join(' ')}
            disabled={!open}
            aria-pressed={key === selected}
            aria-label={open
              ? `${longDate(key)} — ${days[key].length} time${days[key].length === 1 ? '' : 's'} available`
              : `${longDate(key)} — nothing available`}
            onClick={() => onSelect(key)}
          >
            {day}
          </button>
        );
      })}
    </div>
  );
}

export default function Book() {
  const now = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [meta, setMeta] = useState({
    timezone: '', durationMinutes: 0, meetingTitle: '', hostName: '', horizonEndMs: 0
  });
  const [loadedDays, setDays] = useState({});
  const [hosts, setHosts] = useState([]);
  const [hostId, setHostId] = useState(DEFAULT_HOST);
  const requestVersion = useRef(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedDate, setSelectedDate] = useState('');
  const [slot, setSlot] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', notes: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  const detailsRef = useRef(null);
  const timesRef = useRef(null);
  const formRef = useRef(form);
  const editTimer = useRef(0);
  const [offered, setOffered] = useState([]);
  const [offeredZone, setOfferedZone] = useState('');
  const [typingField, setTypingField] = useState('');
  // The slot and days Byte put up, which a calendar reload must not clear.
  const byteSlot = useRef('');
  const byteDays = useRef(new Set());
  const zone = meta.timezone || offeredZone;

  // Her times are open by definition, even while the month is still loading or
  // when one of them is the slot she is already holding for this visitor.
  const days = useMemo(() => {
    if (!offered.length) return loadedDays;
    const merged = { ...loadedDays };
    for (const entry of offered) {
      const key = dayOf(entry.startMs, zone);
      const times = merged[key] || [];
      if (!times.some(time => time.startMs === entry.startMs)) merged[key] = [...times, entry].sort((a, b) => a.startMs - b.startMs);
    }
    return merged;
  }, [loadedDays, offered, zone]);
  const offeredDays = useMemo(() => new Set(offered.map(entry => dayOf(entry.startMs, zone))), [offered, zone]);

  const fetchMonth = useCallback((year, month, fresh = false) => {
    const version = ++requestVersion.current;
    setLoading(true);
    setLoadError('');
    setDays({});
    setSlot(current => current && current.slotId === byteSlot.current ? current : null);
    const { fromMs, toMs } = monthWindow(year, month);
    return loadBookingSlots({ fromMs, toMs, hostId, fresh })
      .then(data => {
        if (version !== requestVersion.current) return null;
        const next = {};
        for (const entry of data?.days || []) next[entry.date] = entry.slots;
        setDays(next);
        setSelectedDate(current => next[current]?.length || byteDays.current.has(current) ? current : Object.keys(next).sort()[0] || '');
        setHosts(data?.hosts || []);
        setLoadError(data?.availabilityError || '');
        setMeta({
          timezone: data?.timezone || '',
          durationMinutes: data?.durationMinutes || 0,
          meetingTitle: data?.meetingTitle || 'Consultation',
          hostName: data?.hostName || '',
          horizonEndMs: data?.horizonEndMs || 0
        });
        return next;
      })
      .catch(error => {
        if (version !== requestVersion.current) return null;
        setLoadError(bookingErrorMessage(error, 'We could not load available times. Please try again.'));
        setDays({});
        return {};
      })
      .finally(() => { if (version === requestVersion.current) setLoading(false); });
  }, [hostId]);

  // Land on the first day that actually has something, which is usually not
  // today — a visitor should not have to hunt across a grid for it.
  useEffect(() => {
    fetchMonth(cursor.year, cursor.month);
    return () => { requestVersion.current += 1; };
  }, [cursor, fetchMonth]);

  const drawn = Object.keys(loadedDays).length > 0;
  useEffect(() => {
    if (!drawn) return undefined;
    const timer = window.setTimeout(() => readyToBook().catch(() => {}), 400);
    return () => window.clearTimeout(timer);
  }, [drawn]);

  const times = selectedDate ? days[selectedDate] || [] : [];

  const pickHost = id => {
    requestVersion.current += 1;
    setHostId(id);
    setSlot(null);
    setSelectedDate('');
    setDays({});
    setLoading(true);
    setFormError('');
  };

  const shiftMonth = delta => {
    if (busy) return;
    setSlot(null);
    setSelectedDate('');
    setCursor(current => {
      const date = new Date(current.year, current.month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  };

  const pickDate = key => {
    if (busy) return;
    setSelectedDate(key);
    setSlot(null);
    byteSlot.current = '';
    setFormError('');
  };

  const pickTime = entry => {
    if (busy) return;
    setSlot(entry);
    byteSlot.current = '';
    setFormError('');
    byteCall()?.picked({ slotId: hostId === DEFAULT_HOST ? entry.slotId : '', host: meta.hostName, label: `${longDate(selectedDate)} at ${timeIn(entry.startMs, zone)}` });
    // The form is below the fold on a phone; move to it rather than leave the
    // visitor wondering whether the tap registered.
    window.requestAnimationFrame(() => {
      detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const write = (field, value) => { formRef.current = { ...formRef.current, [field]: value }; setForm(formRef.current); };
  const readForm = () => { const { website: _trap, ...details } = formRef.current; return Object.fromEntries(Object.entries(details).filter(([, value]) => value)); };
  const set = (field, value) => {
    write(field, value);
    const call = byteCall();
    if (!call) return;
    window.clearTimeout(editTimer.current);
    editTimer.current = window.setTimeout(() => call.edited(readForm()), 1200);
  };

  useEffect(() => {
    if (!byteCall()) return undefined;
    const goTo = startMs => {
      const [year, month] = dayOf(startMs, zone).split('-').map(Number);
      setCursor(current => current.year === year && current.month === month - 1 ? current : { year, month: month - 1 });
    };
    // Above the middle, because on a phone her panel covers the bottom third.
    const showTimes = () => window.setTimeout(() => {
      const box = timesRef.current?.getBoundingClientRect();
      if (box) window.scrollTo({ top: Math.max(0, box.top + window.scrollY - window.innerHeight * 0.4), behavior: 'smooth' });
    }, 250);
    window.byteBooking = {
      offer(slots, timezone) {
        if (!slots.length) return;
        setHostId(DEFAULT_HOST);
        setOfferedZone(timezone || '');
        setOffered(slots);
        byteDays.current = new Set(slots.map(entry => dayOf(entry.startMs, timezone)));
        byteSlot.current = '';
        setSlot(null);
        setConfirmed(null);
        goTo(slots[0].startMs);
        setSelectedDate(dayOf(slots[0].startMs, timezone));
        showTimes();
      },
      async choose(entry) {
        byteSlot.current = entry.slotId;
        byteDays.current.add(dayOf(entry.startMs, zone));
        setOffered(current => current.some(item => item.slotId === entry.slotId) ? current : [...current, entry]);
        goTo(entry.startMs);
        setSelectedDate(dayOf(entry.startMs, zone));
        await pause(380);
        setSlot(entry);
        await pause(260);
        detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
      async fill(details) {
        detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        for (const field of ['name', 'email', 'phone', 'company', 'notes']) {
          const value = String(details?.[field] || '').trim();
          if (!value || value === formRef.current[field]) continue;
          setTypingField(field);
          const step = Math.min(48, 1000 / value.length);
          for (let end = 1; end <= value.length; end += 1) { write(field, value.slice(0, end)); await pause(step); }
          await pause(140);
        }
        setTypingField('');
        return readForm();
      },
      read: readForm,
      confirm(result) {
        if (result.email) write('email', result.email);
        setConfirmed({ ...result, startMs: Date.parse(result.startIso || '') || result.startMs || offered.find(entry => entry.slotId === byteSlot.current)?.startMs || Date.now() });
        window.scrollTo(0, 0);
      },
      failed: message => setFormError(message)
    };
    return () => { delete window.byteBooking; };
  }, [zone, offered]);

  const submit = async event => {
    event.preventDefault();
    if (!slot || busy || loading) return;
    setBusy(true);
    setFormError('');
    try {
      const call = byteCall();
      // Byte is holding this very time for them, so it has to be confirmed through her.
      if (call?.holds(slot.slotId)) {
        const result = await call.submit(readForm());
        if (!result.ok) throw new Error('That did not go through. Please try again.');
        setConfirmed({ ...result, startMs: slot.startMs });
        return;
      }
      const result = await bookConsultation({ slotId: slot.slotId, hostId, ...form });
      setConfirmed({ ...result, startMs: slot.startMs });
      call?.booked({ label: `${longDate(selectedDate)} at ${timeIn(slot.startMs, zone)}` });
    } catch (error) {
      setFormError(bookingErrorMessage(error, 'We could not complete that booking. Please try again.'));
      // A slot lost to someone else must disappear from the list, not sit there
      // inviting a second failed attempt.
      if (/just took|no longer bookable/i.test(String(error?.message || ''))) {
        setSlot(null);
        fetchMonth(cursor.year, cursor.month, true);
      }
    } finally {
      setBusy(false);
    }
  };

  const canGoBack = cursor.year > now.getFullYear()
    || (cursor.year === now.getFullYear() && cursor.month > now.getMonth());

  // Bookings only open a couple of weeks out, so most of next month is not a
  // month with nothing free — it is a month we are not taking yet. Saying so
  // beats letting someone page forward through empty grids.
  const nextMonthStart = new Date(cursor.year, cursor.month + 1, 1).getTime();
  const beyondHorizon = Boolean(meta.horizonEndMs) && nextMonthStart > meta.horizonEndMs;
  const horizonText = meta.horizonEndMs
    ? new Date(meta.horizonEndMs).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    : '';

  if (confirmed) {
    return (
      <main className="book-page">
        <section className="book-card book-card-narrow">
          <Link to="/" className="book-logo" aria-label="BiteSites home"><img src={logo} alt="BiteSites" /></Link>
          <p className="book-kicker">Confirmed</p>
          <h1>You’re booked</h1>
          <p className="book-lede">
            A confirmation is on its way to <strong>{form.email}</strong>, with the video link and a
            calendar invite. There is nothing to prepare.
          </p>
          <dl className="book-receipt">
            <div><dt>With</dt><dd>{confirmed.hostName || meta.hostName || 'The BiteSites team'}</dd></div>
            <div><dt>When</dt><dd>
              {longDate(new Intl.DateTimeFormat('en-CA', {
                timeZone: zone || undefined, year: 'numeric', month: '2-digit', day: '2-digit'
              }).format(new Date(confirmed.startMs)))}
              {' at '}
              {timeIn(confirmed.startMs, zone)} {zoneLabel(confirmed.startMs, zone)}
            </dd></div>
            <div><dt>Length</dt><dd>{confirmed.durationMinutes || meta.durationMinutes} minutes</dd></div>
            <div><dt>Reference</dt><dd className="book-ref">{confirmed.confirmationRef}</dd></div>
            {confirmed.meetUrl ? (
              <div><dt>Join</dt><dd>
                <a href={confirmed.meetUrl} target="_blank" rel="noreferrer" className="book-meet">
                  {confirmed.meetUrl.replace(/^https?:\/\//, '')}
                </a>
              </dd></div>
            ) : null}
          </dl>
          <p className="book-fineprint">
            Need to move it? Reply to the confirmation email and we will find another time.
          </p>
          <Link to="/" className="book-back">Back to BiteSites</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="book-page">
      <section className="book-card">
        <aside className="book-summary">
          <Link to="/" className="book-logo" aria-label="BiteSites home"><img src={logo} alt="BiteSites" /></Link>
          <p className="book-kicker">Free consultation</p>
          <h1>{meta.meetingTitle || 'Book a consultation'}</h1>
          <ul className="book-facts">
            {meta.durationMinutes ? <li><span aria-hidden="true">◷</span>{meta.durationMinutes} minutes</li> : null}
            <li><span aria-hidden="true">▷</span>Google Meet video call</li>
            {meta.timezone ? <li><span aria-hidden="true">◎</span>{meta.timezone.replace(/_/g, ' ')}</li> : null}
          </ul>
          <p className="book-lede">
            Tell us what you are trying to solve and we will bring a recommendation, not a pitch deck.
            No prep needed — {hosts.find(host => host.id === hostId)?.name || meta.hostName || 'a specialist'} meets you on Google Meet
            at the time you pick. The link is in your confirmation email and on the calendar invite.
          </p>
        </aside>

        <div className="book-picker">
          {hosts.length > 1 ? (
            <fieldset className="book-hosts" disabled={busy}>
              <legend>Who would you like to meet?</legend>
              <p>Choose Jensy or Jonathan to see their available times.</p>
              <div className="book-host-options">
                {hosts.map(host => (
                  <label key={host.id} className={`book-host${hostId === host.id ? ' selected' : ''}${!host.available ? ' unavailable' : ''}`}>
                    <input type="radio" name="host" value={host.id} checked={hostId === host.id}
                      disabled={!host.available} onChange={() => pickHost(host.id)} />
                    <span>{host.name}{!host.available ? <small>Calendar being connected</small> : null}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="book-month">
            <button type="button" onClick={() => shiftMonth(-1)} disabled={!canGoBack || loading || busy}
              aria-label="Previous month">‹</button>
            <strong>{monthLabel(cursor.year, cursor.month)}</strong>
            <button type="button" onClick={() => shiftMonth(1)} disabled={loading || beyondHorizon || busy}
              aria-label="Next month">›</button>
          </div>

          {loadError && !offered.length ? <p className="book-error" role="status">{loadError}{' '}
            <button type="button" className="book-back" disabled={loading}
              onClick={() => fetchMonth(cursor.year, cursor.month)}>Try again</button>
          </p> : null}

          <MonthGrid
            year={cursor.year}
            month={cursor.month}
            days={days}
            selected={selectedDate}
            offered={offeredDays}
            onSelect={pickDate}
          />

          {loading ? <p className="book-hint">Checking the calendar…</p>
            : !Object.keys(days).length && !loadError
              ? (
                <p className="book-hint">
                  {horizonText
                    ? `No times with ${hosts.find(host => host.id === hostId)?.name || meta.hostName || 'this host'} in this month. Try another host or month. We are booking through ${horizonText}.`
                    : 'Nothing open this month.'}
                </p>
              )
              : null}
          {!loading && horizonText && Object.keys(days).length
            ? <p className="book-hint">Booking through {horizonText}.</p>
            : null}

          {selectedDate ? (
            <div className="book-times" ref={timesRef}>
              <h2>{longDate(selectedDate)}</h2>
              <div className="book-time-list">
                {times.map(entry => (
                  <button
                    key={entry.slotId}
                    type="button"
                    className={`book-time${slot?.startMs === entry.startMs ? ' selected' : ''}${offered.some(item => item.startMs === entry.startMs) ? ' offered' : ''}`}
                    aria-pressed={slot?.startMs === entry.startMs}
                    onClick={() => pickTime(entry)}
                  >
                    {timeIn(entry.startMs, zone)}
                  </button>
                ))}
              </div>
              {times.length && zone
                ? <p className="book-hint">Times in {zoneLabel(times[0].startMs, zone)}.</p>
                : null}
            </div>
          ) : null}

          {slot ? (
            <form className="book-form" onSubmit={submit} ref={detailsRef}>
              <h2>
                {longDate(selectedDate)} at {timeIn(slot.startMs, zone)}
              </h2>
              <div className="book-form-grid">
                <label className={`full${typingField === 'name' ? ' typing' : ''}`}><span>Name</span>
                  <input required maxLength={160} autoComplete="name"
                    value={form.name} onChange={event => set('name', event.target.value)} /></label>
                <label className={`full${typingField === 'email' ? ' typing' : ''}`}><span>Email</span>
                  <input required type="email" maxLength={200} autoComplete="email"
                    value={form.email} onChange={event => set('email', event.target.value)} /></label>
                <label className={typingField === 'phone' ? 'typing' : undefined}><span>Phone <small>(optional)</small></span>
                  <input type="tel" maxLength={40} autoComplete="tel"
                    value={form.phone} onChange={event => set('phone', event.target.value)} /></label>
                <label className={typingField === 'company' ? 'typing' : undefined}><span>Company <small>(optional)</small></span>
                  <input maxLength={200} autoComplete="organization"
                    value={form.company} onChange={event => set('company', event.target.value)} /></label>
                <label className="full"><span>What would you like to cover? <small>(optional)</small></span>
                  <textarea rows="3" maxLength={1000}
                    value={form.notes} onChange={event => set('notes', event.target.value)} /></label>
              </div>

              {/* Not a real field. Hidden from people and from screen readers;
                  a bot that fills every input identifies itself by filling it. */}
              <div className="book-honeypot" aria-hidden="true">
                <label>Website
                  <input tabIndex={-1} autoComplete="off"
                    value={form.website} onChange={event => set('website', event.target.value)} /></label>
              </div>

              <button className="book-submit" type="submit" disabled={busy}>
                {busy ? 'Booking…' : 'Confirm booking'}
              </button>
              {formError ? <p className="book-error" role="status">{formError}</p> : null}
              <p className="book-fineprint">
                We use your details to run this call and follow up about it. Nothing else.
              </p>
            </form>
          ) : null}
        </div>
      </section>
    </main>
  );
}
