import { useEffect, useRef, useState } from "react";
import logoSmall from "./assets/logo-small.png";

// Booking and lead capture patterns adapted from the MIT repos Landyn forked
// and reviewed: DaySchedule widget for booking, openfunnels for lead capture
// with owner alert, nextjs waitlist page for the business email signup.
// DaySchedule needs Landyn's account page URL before a real calendar can
// open, so until that is set the call flow takes button picks for day and
// time and sends them to the Elge CRM instead of faking a confirmed booking.
const DAYSCHEDULE_URL = "";
const LEAD_ENDPOINT = "https://crm.elgestudio.net/api/lead";
// Public Turnstile site key. Safe in client code. Secret stays in Vercel env.
const TURNSTILE_SITE_KEY = "0x4AAAAAAG4JfTJ3p7ByuDJw";
const CONTACT_EMAIL = "landyngrant@elgestudio.net";
const HERO_PHOTO =
  "https://images.pexels.com/photos/6205519/pexels-photo-6205519.jpeg?auto=compress&w=1600";

async function sendLead(formId, fields, turnstileToken = "") {
  const res = await fetch(LEAD_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      formId,
      turnstileToken,
      data: fields.map(([label, value]) => ({ label, value })),
    }),
  });
  if (!res.ok) {
    const subject = encodeURIComponent(`Elge Studio website: ${formId}`);
    const body = encodeURIComponent(fields.map(([label, value]) => `${label}: ${value}`).join("\n"));
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    throw new Error("Mailto fallback");
  }
}

let turnstileScriptPromise = null;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileScriptPromise) {
    turnstileScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return turnstileScriptPromise;
}

function TurnstileWidget({ onToken }) {
  const ref = useRef(null);
  const rendered = useRef(false);
  useEffect(() => {
    let widgetId = null;
    loadTurnstile()
      .then((turnstile) => {
        if (!ref.current || rendered.current) return;
        rendered.current = true;
        widgetId = turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "dark",
          callback: (token) => onToken(token),
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
      })
      .catch(() => onToken(""));
    return () => {
      if (widgetId !== null && window.turnstile) window.turnstile.remove(widgetId);
      rendered.current = false;
    };
    // onToken is a state setter wrapper, stable enough for one render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={ref} className="flex justify-center" aria-label="Bot check" />;
}

const inputClass =
  "w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#4c8dff] focus:outline-none";
const labelClass = "mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-white/60";

function ChoiceButtons({ options, value, onPick, cols = "grid-cols-2" }) {
  return (
    <div className={`grid gap-2 ${cols}`}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onPick(option)}
          className={`rounded-full border px-4 py-3 text-sm font-semibold transition ${
            value === option
              ? "border-[#4c8dff] bg-[#1d6fff] text-white"
              : "border-white/15 text-white/75 hover:border-white/45 hover:text-white"
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}


function CallCalendar({ day, time, onDay, onTime }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [monthOffset, setMonthOffset] = useState(0);
  const view = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const firstWeekday = view.getDay();
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const monthName = view.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const slots = ["9:00 AM", "10:00 AM", "11:00 AM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM"];
  const pickDate = (dateNumber) => {
    const date = new Date(view.getFullYear(), view.getMonth(), dateNumber);
    onDay(date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }));
  };
  return (
    <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h4 className="text-lg font-bold">{monthName}</h4>
          <div className="flex gap-2">
            <button type="button" disabled={monthOffset === 0} onClick={() => setMonthOffset(monthOffset - 1)} className="rounded-full border border-white/15 px-4 py-1.5 text-sm font-bold disabled:opacity-35">Prev</button>
            <button type="button" disabled={monthOffset === 1} onClick={() => setMonthOffset(monthOffset + 1)} className="rounded-full border border-white/15 px-4 py-1.5 text-sm font-bold disabled:opacity-35">Next</button>
          </div>
        </div>
        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-bold uppercase tracking-wider text-white/45">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d} className="py-1">{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((dateNumber, i) => {
            if (!dateNumber) return <span key={`blank-${i}`} />;
            const date = new Date(view.getFullYear(), view.getMonth(), dateNumber);
            const label = date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
            const disabled = date < today || date.getDay() === 0;
            return (
              <button key={dateNumber} type="button" disabled={disabled} aria-pressed={day === label} onClick={() => pickDate(dateNumber)}
                className={`rounded-xl py-2.5 text-sm font-bold transition ${day === label ? "bg-[#1d6fff] text-white" : "bg-white/5 text-white/80 hover:bg-white/15"} disabled:cursor-not-allowed disabled:opacity-25`}>
                {dateNumber}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-white/45">Closed Sundays. Times are Central.</p>
      </div>
      <div>
        <h4 className="mb-4 text-lg font-bold">{day ? day : "Pick a day first"}</h4>
        <div className="grid grid-cols-2 gap-2">
          {slots.map((slot) => (
            <button key={slot} type="button" disabled={!day} aria-pressed={time === slot} onClick={() => onTime(slot)}
              className={`rounded-full border px-4 py-3 text-sm font-bold transition ${time === slot ? "border-[#4c8dff] bg-[#1d6fff] text-white" : "border-white/15 text-white/80 hover:border-white/45"} disabled:opacity-35`}>
              {slot}
            </button>
          ))}
        </div>
        {day && time && <p className="mt-4 rounded-2xl border border-[#4c8dff]/40 bg-[#1d6fff]/15 px-4 py-3 text-sm font-semibold">{day} at {time} Central</p>}
      </div>
    </div>
  );
}

function BookingFlow() {
  const [step, setStep] = useState(0);
  const [state, setState] = useState("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [pick, setPick] = useState({ need: "", method: "", day: "", time: "", name: "", business: "", contact: "", email: "", gotcha: "" });
  const set = (key, value) => setPick((p) => ({ ...p, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendLead(pick.method === "Call" ? "schedule-a-call" : "have-elge-reach-out", [
        ["Name", pick.name],
        ["Business", pick.business],
        ["Email", pick.email],
        ["Phone", pick.contact],
        ["Interested in", pick.need],
        ["Best contact method", pick.method],
        ["Preferred call day", pick.day],
        ["Preferred call time Central", pick.time],
        ["_gotcha", pick.gotcha],
      ], turnstileToken);
      setState("sent");
    } catch { setState("error"); }
  };
  if (state === "sent") {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
        <p className="text-2xl font-bold">Got it. We will reach out within one business day.</p>
        <p className="mt-3 text-sm text-white/60">Need us sooner? Email {CONTACT_EMAIL}</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 md:p-8">
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={pick.gotcha} onChange={(e) => set("gotcha", e.target.value)} aria-hidden="true" />
      <div className="mb-7 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
        <span>Step {step + 1} of 2</span>
        {step > 0 && <button type="button" onClick={() => setStep(0)} className="rounded-full border border-white/15 px-4 py-1.5 text-white/75 hover:border-white/45">Back</button>}
      </div>
      <div className="mb-8 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#1d6fff] transition-all" style={{ width: `${((step + 1) / 2) * 100}%` }} />
      </div>
      {step === 0 && (
        <div className="space-y-5">
          <h3 className="text-2xl font-bold">What do you need?</h3>
          <ChoiceButtons options={["Booking Site", "Website or Shop", "AI Receptionist", "Not sure"]} value={pick.need} onPick={(v) => set("need", v)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="flow-name">Your name</label><input id="flow-name" className={inputClass} value={pick.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" /></div>
            <div><label className={labelClass} htmlFor="flow-business">Business name</label><input id="flow-business" className={inputClass} value={pick.business} onChange={(e) => set("business", e.target.value)} placeholder="Your business" /></div>
          </div>
          <button type="button" disabled={!pick.need || !pick.name || !pick.business} onClick={() => setStep(1)} className="w-full rounded-full bg-white px-6 py-3.5 text-sm font-bold text-black hover:bg-[#dbe7ff] disabled:opacity-40">Continue</button>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-5">
          <h3 className="text-2xl font-bold">Best contact method?</h3>
          <ChoiceButtons options={["Call", "Text", "Email"]} value={pick.method} onPick={(v) => set("method", v)} cols="grid-cols-3" />
          {pick.method === "Call" && (
            <div className="space-y-4">
              <CallCalendar day={pick.day} time={pick.time} onDay={(v) => set("day", v)} onTime={(v) => set("time", v)} />
              <div><label className={labelClass} htmlFor="flow-phone">Phone number</label><input id="flow-phone" required className={inputClass} value={pick.contact} onChange={(e) => set("contact", e.target.value)} placeholder="Best number to call" /></div>
            </div>
          )}
          {pick.method === "Text" && (
            <div><label className={labelClass} htmlFor="flow-phone">Phone number</label><input id="flow-phone" required className={inputClass} value={pick.contact} onChange={(e) => set("contact", e.target.value)} placeholder="Best number to text" /></div>
          )}
          {pick.method && (
            <div><label className={labelClass} htmlFor="flow-email">Email</label><input id="flow-email" required type="email" className={inputClass} value={pick.email} onChange={(e) => set("email", e.target.value)} placeholder="you@yourbusiness.com" /></div>
          )}
          <TurnstileWidget onToken={setTurnstileToken} />
          <button type="submit" disabled={state === "sending" || !pick.method || (pick.method === "Call" && (!pick.day || !pick.time))} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#4c8dff] disabled:opacity-40">{state === "sending" ? "Sending" : "Let's plan!"}</button>
          {state === "error" && <p className="text-sm text-red-300">Your email app should open with everything filled in. Tap send there and it comes straight to us.</p>}
          <p className="text-center text-xs text-white/45">Your info stays with Elge Studio. No spam.</p>
        </div>
      )}
    </form>
  );
}

function OffersSignup() {
  const [form, setForm] = useState({ business: "", email: "", gotcha: "" });
  const [state, setState] = useState("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendLead("business-offers-list", [
        ["Business", form.business],
        ["Email", form.email],
        ["List", "Free booking site giveaway and business offers"],
        ["_gotcha", form.gotcha],
      ], turnstileToken);
      setState("sent");
    } catch {
      setState("error");
    }
  };
  if (state === "sent") {
    return <p className="mt-7 text-lg font-semibold text-white">You are entered. Winner gets picked from business inboxes only.</p>;
  }
  return (
    <form onSubmit={submit} className="mx-auto mt-7 max-w-xl space-y-3">
      <h3 className="text-2xl font-extrabold tracking-tight">Win a free booking site</h3>
      <p className="text-white/65">One business wins a free booking site every month. Enter with your business email, plus get offers before they post.</p>
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={form.gotcha} onChange={(e) => setForm({ ...form, gotcha: e.target.value })} aria-hidden="true" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input required aria-label="Business name" className={inputClass} placeholder="Business name" value={form.business} onChange={(e) => setForm({ ...form, business: e.target.value })} />
        <input required type="email" aria-label="Business email" className={inputClass} placeholder="Business email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <TurnstileWidget onToken={setTurnstileToken} />
      <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#3a80ff] disabled:opacity-60">
        {state === "sending" ? "Joining" : "Enter me to win"}
      </button>
      {state === "error" && <p className="text-sm text-red-300">Your email app should open with everything filled in. Tap send there and you are on the list.</p>}
      <p className="text-xs text-white/45">Business owners only. One winner a month, no spam, unsubscribe anytime.</p>
    </form>
  );
}



function FreeSiteApply() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ need: "", name: "", email: "", phone: "", hosting: "", gotcha: "" });
  const [state, setState] = useState("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async () => {
    setState("sending");
    try {
      await sendLead("business-offers-list", [
        ["Name", form.name],
        ["Business", form.need],
        ["Email", form.email],
        ["Phone", form.phone],
        ["Has hosting", form.hosting],
        ["List", "Free booking site application"],
        ["_gotcha", form.gotcha],
      ], turnstileToken);
      setState("sent");
    } catch { setState("error"); }
  };
  if (state === "sent") return <p className="mt-7 text-lg font-semibold">Application in. We review every one and reach out within two business days if you are picked.</p>;
  const screens = [
    { q: "What kind of site do you need?", body: <textarea required rows={3} className={inputClass} placeholder="A booking site for my barbershop, clients book and pay deposits" value={form.need} onChange={(e) => set("need", e.target.value)} />, ok: form.need.trim().length > 3 },
    { q: "What is your first name?", body: <input required className={inputClass} placeholder="Your name" value={form.name} onChange={(e) => set("name", e.target.value)} />, ok: !!form.name.trim() },
    { q: "What is your email?", body: <input required type="email" className={inputClass} placeholder="you@yourbusiness.com" value={form.email} onChange={(e) => set("email", e.target.value)} />, ok: form.email.includes("@") },
    { q: "Phone number, optional", note: "Adding your phone greatly improves your chances of getting picked. We text, never spam.", body: <input className={inputClass} placeholder="Best number to text" value={form.phone} onChange={(e) => set("phone", e.target.value)} />, ok: true },
    { q: "Do you already have hosting?", body: <ChoiceButtons options={["Yes, I have hosting", "No, I do not"]} value={form.hosting} onPick={(v) => set("hosting", v)} />, ok: !!form.hosting },
  ];
  const screen = screens[step];
  return (
    <div className="mt-7">
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={form.gotcha} onChange={(e) => set("gotcha", e.target.value)} aria-hidden="true" />
      <div className="mb-6 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#4c8dff] transition-all" style={{ width: `${((step + 1) / screens.length) * 100}%` }} /></div>
      <h3 className="text-2xl font-bold">{step + 1}. {screen.q}</h3>
      {screen.note && <p className="mt-2 text-sm text-white/60">{screen.note}</p>}
      <div className="mt-5">{screen.body}</div>
      {step === screens.length - 1 && <div className="mt-4"><TurnstileWidget onToken={setTurnstileToken} /></div>}
      <div className="mt-6 flex gap-3">
        {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="rounded-full border border-white/20 px-6 py-3.5 text-sm font-bold">Back</button>}
        {step < screens.length - 1 ? (
          <button type="button" disabled={!screen.ok} onClick={() => setStep(step + 1)} className="flex-1 rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#4c8dff] disabled:opacity-40">OK</button>
        ) : (
          <button type="button" disabled={!screen.ok || state === "sending"} onClick={submit} className="flex-1 rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#4c8dff] disabled:opacity-40">{state === "sending" ? "Applying" : "Apply for my free booking site"}</button>
        )}
      </div>
      {state === "error" && <p className="mt-3 text-sm text-red-300">That did not send. Email us and we will get you in.</p>}
    </div>
  );
}

function GiveawayPopup() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ business: "", email: "", gotcha: "" });
  const [state, setState] = useState("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  useEffect(() => {
    if (sessionStorage.getItem("elge-giveaway-seen")) return;
    const timer = setTimeout(() => setOpen(true), 10000);
    return () => clearTimeout(timer);
  }, []);
  const close = () => { sessionStorage.setItem("elge-giveaway-seen", "1"); setOpen(false); };
  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendLead("business-offers-list", [
        ["Business", ""],
        ["Email", form.email],
        ["List", "Free booking site giveaway popup"],
        ["_gotcha", form.gotcha],
      ], turnstileToken);
      setState("sent");
      sessionStorage.setItem("elge-giveaway-seen", "1");
    } catch { setState("error"); }
  };
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Win a free booking site">
      <div className="relative grid w-full max-w-2xl overflow-hidden rounded-3xl bg-[#0b0e13] shadow-2xl md:grid-cols-2">
        <img src={HERO_PHOTO} alt="" className="hidden h-full w-full object-cover md:block" />
        <div className="p-7">
          <button type="button" onClick={close} aria-label="Close" className="absolute right-4 top-4 rounded-full bg-white/10 px-3 py-1 text-sm font-bold hover:bg-white/20">×</button>
          {state === "sent" ? (
            <div>
              <h3 className="text-3xl font-extrabold tracking-tight">You are entered.</h3>
              <p className="mt-3 text-white/65">Winner gets picked from business inboxes only. Good luck.</p>
              <button type="button" onClick={close} className="mt-6 rounded-full bg-white px-6 py-3 text-sm font-bold text-black">Done</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <h3 className="text-4xl font-extrabold leading-tight tracking-tight">WIN A FREE BOOKING SITE!</h3>
              <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={form.gotcha} onChange={(e) => setForm({ ...form, gotcha: e.target.value })} aria-hidden="true" />
              <input required type="email" aria-label="Email" className={inputClass} placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <TurnstileWidget onToken={setTurnstileToken} />
              <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#4c8dff] disabled:opacity-60">{state === "sending" ? "Entering" : "Enter me to win"}</button>
              {state === "error" && <p className="text-sm text-red-300">That did not send. Try the form at the bottom of the page.</p>}
              <p className="text-xs text-white/45">No spam. Unsubscribe anytime.</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

const SERVICES = [
  {
    name: "Launch Site",
    price: "from $750",
    pitch: "A full site for your whole shop. Sell products online without being locked into Shopify, or get found on Google and turn searches into calls.",
    includes: ["Up to 5 pages, written for you", "Product pages and online selling if you want it", "Click to call, map, hours and reviews", "Your domain, hosting and SSL set up", "Google Business Profile tune up", "Or split it: $149 setup + $89 a month for 12 months, $1,217 total"],
  },
  {
    name: "Booking Site",
    price: "from only $99 setup",
    pitch: "Customers book online, so you stop losing jobs to phone tag and DMs.",
    includes: ["Template only $20 a month, only $339 first year", "Custom only $500 one time, only $860 first year with hosting", "Deposits and reminders on Custom", "Custom local order sites quoted here too", "Full booking pricing below"],
    href: "#booking-pricing",
  },
  {
    name: "Shopify Store Setup",
    price: "Quoted per project",
    pitch: "A product store with shipping, inventory and checkout, built inside Shopify so you can run it yourself after handoff.",
    includes: ["Products, shipping and inventory configured", "Theme set up in your brand", "Checkout, taxes and payments connected", "You own the Shopify account", "Payment plan example: $149 setup + $89 a month for 12 months on a $750 quote — Shopify's own fees stay yours"],
  },
  {
    name: "AI Receptionist",
    price: "from $500 setup + $149 a month",
    pitch: "An AI phone agent that answers every call in English or Spanish, day or night, and books the job.",
    includes: ["Answers calls 24/7 in a natural voice", "English and Spanish, more on request", "Answers questions, takes details, books appointments", "Texts back every missed call within seconds"],
  },
  {
    name: "Custom Software",
    price: "Quoted per project",
    pitch: "CRMs, internal tools, apps and AI agents built around how you work.",
    includes: ["Custom CRMs and client portals", "Web and mobile apps", "Workflow automation and AI agents", "Built and supported by the same studio"],
  },
];

export default function App() {
  return (
    <div className="min-h-screen bg-[#07090c] font-sans text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-5xl items-center px-5 py-4">
          <a href="#top" className="flex items-center gap-2.5">
            <img src={logoSmall} alt="Elge Studio logo" className="h-9 w-9 rounded-full object-cover" />
            <span className="text-sm font-extrabold tracking-[0.22em]">ELGE STUDIO</span>
          </a>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden">
          <img src={HERO_PHOTO} alt="Small business team working at a counter" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/55 to-[#07090c]" />
          <div className="relative mx-auto max-w-5xl px-5 pb-20 pt-16 md:pb-28 md:pt-24">
            <h1 className="max-w-3xl text-5xl font-extrabold leading-[1.02] tracking-tight md:text-7xl">More clients. Less busywork.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">Websites, booking, and AI for service businesses. Founder led in Houston.</p>
            <a href="#book" className="mt-8 inline-block rounded-full bg-[#1d6fff] px-8 py-4 text-sm font-bold text-white hover:bg-[#4c8dff]">Let's plan!</a>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 py-14">
          <h2 className="text-3xl font-extrabold tracking-tight">What we build</h2>
          <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
            {SERVICES.map((service) => (
              <div key={service.name} className="grid gap-2 py-6 md:grid-cols-[1fr_auto] md:gap-8">
                <div>
                  <h3 className="text-xl font-bold">{service.name}</h3>
                  <p className="mt-1 max-w-2xl leading-relaxed text-white/65">{service.pitch}</p>
                </div>
                <p className="font-bold text-[#9fc2ff]">{service.price}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-white/55">See it before you pay. Free preview first, and if you do not love it, you owe nothing.</p>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-14">
          <h2 className="text-3xl font-extrabold tracking-tight">Booking sites</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-7">
              <h3 className="text-lg font-bold">Template Booking Site</h3>
              <p className="mt-4 text-4xl font-extrabold">only $99 <span className="text-base font-semibold text-white/60">setup</span></p>
              <p className="mt-2 text-white/70">then only $20 a month. Hosting and small changes included.</p>
              <p className="mt-4 text-sm font-semibold text-[#9fc2ff]">only $339 your first year</p>
            </article>
            <article className="rounded-3xl border border-[#4c8dff]/50 bg-[#1d6fff]/10 p-7">
              <h3 className="text-lg font-bold">Custom Booking Site</h3>
              <p className="mt-4 text-4xl font-extrabold">only $500 <span className="text-base font-semibold text-white/60">one time</span></p>
              <p className="mt-2 text-white/70">Built for you, with dashboard, deposits, and reminders. You own it.</p>
              <p className="mt-4 text-sm font-semibold text-[#9fc2ff]">only $860 your first year with hosting</p>
            </article>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-14">
          <h2 className="text-3xl font-extrabold tracking-tight">Recent work</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <a href="https://gracefulfloret.com" target="_blank" rel="noreferrer" className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] hover:border-white/30">
              <img src="https://gracefulfloret.com/og-logo.jpg?v=1" alt="Graceful Floret site preview" className="h-44 w-full object-cover" loading="lazy" />
              <div className="p-7">
                <h3 className="text-lg font-bold underline decoration-[#4c8dff] decoration-2 underline-offset-4">Graceful Floret ↗</h3>
                <p className="mt-2 text-white/65">Houston bouquet business. Menu, bouquet builder, and order requests.</p>
              </div>
            </a>
            <a href="#book" className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] hover:border-white/30">
              <img src="/images/pitchtrace/cover.jpg" alt="PitchTrace preview" className="h-44 w-full object-cover" loading="lazy" />
              <div className="p-7">
                <h3 className="text-lg font-bold underline decoration-[#4c8dff] decoration-2 underline-offset-4">PitchTrace</h3>
                <p className="mt-2 text-white/65">Our own product. Pitch tracking and analysis for pitchers.</p>
              </div>
            </a>
          </div>
        </section>


        <section className="mx-auto max-w-5xl px-5 pb-14">
          <div className="rounded-3xl border border-[#4c8dff]/30 bg-[#1d6fff]/10 p-7 md:p-10">
            <h2 className="text-4xl font-extrabold tracking-tight">WIN A FREE BOOKING SITE!</h2>
            <p className="mt-3 max-w-2xl text-white/70">A few Houston businesses get picked every month. Winner gets a booking site built free, hosting only $20 a month after. Why free? Good work brings referrals, and growing businesses hire us for bigger builds.</p>
            <FreeSiteApply />
            <p className="mt-4 text-xs text-white/45">Template booking site. Hosting and small changes only $20 a month, cancel anytime and the site comes down. Not picked? Template is only $99 setup.</p>
          </div>
        </section>

        <section id="book" className="mx-auto max-w-3xl scroll-mt-10 px-5 pb-16">
          <h2 className="text-3xl font-extrabold tracking-tight">Let's plan it</h2>
          <p className="mt-2 text-white/65">Book a fifteen minute call, or have us reach out first. Straight price, no pressure.</p>
          <div className="mt-8"><BookingFlow /></div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-white/55">
          <p className="font-extrabold tracking-[0.22em] text-white">ELGE STUDIO</p>
          <p>Houston, Texas · <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        </div>
      </footer>
      <GiveawayPopup />
    </div>
  );
}
