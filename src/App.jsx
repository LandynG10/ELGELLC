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

function BookingFlow({ presetNeed = "" }) {
  const [step, setStep] = useState(presetNeed ? 1 : 0);
  const [state, setState] = useState("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [pick, setPick] = useState({
    need: presetNeed,
    how: "",
    day: "",
    time: "",
    exact: "",
    name: "",
    business: "",
    contact: "",
    email: "",
    gotcha: "",
  });
  const set = (key, value) => setPick((p) => ({ ...p, [key]: value }));
  const choose = (key, value, next) => {
    set(key, value);
    setStep(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendLead(pick.how === "Schedule a call" ? "schedule-a-call" : "have-elge-reach-out", [
        ["Name", pick.name],
        ["Business", pick.business],
        ["Email", pick.email],
        ["Phone or Instagram", pick.contact],
        ["Interested in", pick.need],
        ["Preferred call day", pick.day],
        ["Preferred call time Central", pick.time],
        ["Exact time typed", pick.exact],
        ["_gotcha", pick.gotcha],
      ], turnstileToken);
      setState("sent");
    } catch {
      setState("error");
    }
  };

  if (state === "sent") {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
        <p className="text-2xl font-bold">Got it. We will reach out within one business day.</p>
        <p className="mt-3 text-sm text-white/60">Need us sooner? Email {CONTACT_EMAIL}</p>
      </div>
    );
  }

  const totalSteps = pick.how === "Schedule a call" ? 4 : 3;

  return (
    <form onSubmit={submit} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 md:p-8">
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={pick.gotcha} onChange={(e) => set("gotcha", e.target.value)} aria-hidden="true" />
      <div className="mb-7 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.16em] text-white/50">
        <span>Step {step + 1} of {totalSteps}</span>
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className="rounded-full border border-white/15 px-4 py-1.5 text-white/75 hover:border-white/45">
            Back
          </button>
        )}
      </div>
      <div className="mb-8 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#1d6fff] transition-all" style={{ width: `${((step + 1) / totalSteps) * 100}%` }} />
      </div>

      {step === 0 && (
        <div>
          <h3 className="mb-5 text-2xl font-bold">What do you need?</h3>
          <ChoiceButtons
            options={["Template booking site", "Custom booking site", "Launch Site", "Shopify Store Setup", "AI Receptionist", "Custom Software", "Order Site or Shop", "Not sure"]}
            value={pick.need}
            onPick={(v) => choose("need", v, 1)}
          />
          <p className="mt-5 text-sm text-white/55">Tap one. That is most of the work done.</p>
        </div>
      )}

      {step === 1 && (
        <div>
          <h3 className="mb-5 text-2xl font-bold">How should we start?</h3>
          <ChoiceButtons
            options={["Schedule a call", "Have Elge reach out"]}
            value={pick.how}
            onPick={(v) => choose("how", v, 2)}
          />
          <p className="mt-5 text-sm text-white/55">Fifteen minutes on a call, or we reach out first. No pressure to buy either way.</p>
        </div>
      )}

      {step === 2 && pick.how === "Schedule a call" && (
        <div className="space-y-6">
          <h3 className="text-2xl font-bold">Pick your day and time</h3>
          <CallCalendar day={pick.day} time={pick.time} onDay={(v) => set("day", v)} onTime={(v) => set("time", v)} />
          <button type="button" disabled={!pick.day || !pick.time} onClick={() => setStep(3)} className="w-full rounded-full bg-white px-6 py-3.5 text-sm font-bold text-black transition hover:bg-[#dbe7ff] disabled:opacity-40">
            Continue
          </button>
          <p className="text-center text-xs text-white/45">We confirm your call by email and send a reminder before it.</p>
        </div>
      )}

      {((step === 2 && pick.how !== "Schedule a call") || step === 3) && (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold">Last step. Where do we send it?</h3>
          <p className="text-sm text-white/60">
            {pick.need} · {pick.how}
            {pick.day ? ` · ${pick.day} at ${pick.time} Central` : ""}
          </p>
          <div>
            <label className={labelClass} htmlFor="flow-name">Your name</label>
            <input id="flow-name" required className={inputClass} value={pick.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" />
          </div>
          <div>
            <label className={labelClass} htmlFor="flow-business">Business name</label>
            <input id="flow-business" required className={inputClass} value={pick.business} onChange={(e) => set("business", e.target.value)} placeholder="Your business" />
          </div>
          <div>
            <label className={labelClass} htmlFor="flow-email">Email</label>
            <input id="flow-email" required type="email" className={inputClass} value={pick.email} onChange={(e) => set("email", e.target.value)} placeholder="you@yourbusiness.com" />
          </div>
          <div>
            <label className={labelClass} htmlFor="flow-contact">Phone or Instagram, optional</label>
            <input id="flow-contact" className={inputClass} value={pick.contact} onChange={(e) => set("contact", e.target.value)} placeholder="Optional, if you prefer a text or DM" />
          </div>
          <TurnstileWidget onToken={setTurnstileToken} />
          <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#3a80ff] disabled:opacity-60">
            {state === "sending" ? "Sending" : pick.how === "Schedule a call" ? "Request my call" : "Have Elge reach out"}
          </button>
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
        ["List", "Business offers and booking tips"],
        ["_gotcha", form.gotcha],
      ], turnstileToken);
      setState("sent");
    } catch {
      setState("error");
    }
  };
  if (state === "sent") {
    return <p className="mt-7 text-lg font-semibold text-white">You are on the list. First offers go to business inboxes only.</p>;
  }
  return (
    <form onSubmit={submit} className="mx-auto mt-7 max-w-xl space-y-3">
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={form.gotcha} onChange={(e) => setForm({ ...form, gotcha: e.target.value })} aria-hidden="true" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input required aria-label="Business name" className={inputClass} placeholder="Business name" value={form.business} onChange={(e) => setForm({ ...form, business: e.target.value })} />
        <input required type="email" aria-label="Business email" className={inputClass} placeholder="Business email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <TurnstileWidget onToken={setTurnstileToken} />
      <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#3a80ff] disabled:opacity-60">
        {state === "sending" ? "Joining" : "Get business offers"}
      </button>
      {state === "error" && <p className="text-sm text-red-300">Your email app should open with everything filled in. Tap send there and you are on the list.</p>}
      <p className="text-xs text-white/45">For business owners only. Offers and booking tips, no spam, unsubscribe anytime.</p>
    </form>
  );
}

const SERVICES = [
  {
    name: "Launch Site",
    price: "from $750",
    pitch: "A full site for your whole shop. Sell products online without being locked into Shopify, or get found on Google and turn searches into calls.",
    includes: ["Up to 5 pages, written for you", "Product pages and online selling if you want it", "Click to call, map, hours and reviews", "Your domain, hosting and SSL set up", "Google Business Profile tune up", "Or split it: $149 setup + $69 a month for 12 months, $977 total"],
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
    includes: ["Products, shipping and inventory configured", "Theme set up in your brand", "Checkout, taxes and payments connected", "You own the Shopify account", "Payment plan example: $149 setup + $69 a month for 12 months on a $750 quote — Shopify's own fees stay yours"],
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
  const [selected, setSelected] = useState(SERVICES[1]);
  const [preset, setPreset] = useState(null);
  const pickService = (service) => { setSelected(service); setPreset(null); document.getElementById("services")?.scrollIntoView({ behavior: "smooth" }); };
  const chooseService = (service) => { setSelected(service); setPreset(null); };
  return (
    <div className="min-h-screen bg-[#07090c] font-sans text-white">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07090c]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <a href="#top" className="flex items-center gap-2.5"><img src={logoSmall} alt="Elge Studio logo" className="h-9 w-9 rounded-full object-cover" /><span className="text-sm font-extrabold tracking-[0.22em]">ELGE STUDIO</span></a>
          <nav className="flex items-center gap-2 text-sm font-semibold">
            <a href="#services" className="hidden rounded-full px-4 py-2 text-white/75 hover:text-white sm:block">Services</a>
            <a href="#booking-pricing" className="hidden rounded-full px-4 py-2 text-white/75 hover:text-white md:block">Booking pricing</a>
            <a href="https://instagram.com/elgestudios" target="_blank" rel="noreferrer" className="rounded-full border border-white/20 px-4 py-2 hover:border-white/50">DM BUILD</a>
            <a href="#book" className="rounded-full bg-white px-4 py-2 text-black hover:bg-[#dbe7ff]">Schedule a call</a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden">
          <img src={HERO_PHOTO} alt="Small business team working at a counter with a phone and tablet" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/55 to-[#07090c]" />
          <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-36 md:pb-28 md:pt-44">
            <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">WEBSITES · BOOKING · AI · CUSTOM SOFTWARE</p>
            <h1 className="mt-5 max-w-3xl text-5xl font-extrabold leading-[0.98] tracking-tight md:text-7xl">More clients. Less busywork.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">Websites that turn searches into calls, booking systems that fill your calendar, and AI that answers when you cannot. Built for service businesses of every kind.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#book" className="rounded-full bg-[#1d6fff] px-7 py-3.5 text-sm font-bold hover:bg-[#3a80ff]">Schedule a call</a>
              <a href="#services" className="rounded-full border border-white/35 px-7 py-3.5 text-sm font-bold hover:border-white">See services</a>
            </div>
            <p className="mt-8 text-sm font-semibold text-white/80">What does your business need?</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SERVICES.map((service) => (
                <button key={service.name} type="button" onClick={() => pickService(service)} className="rounded-full border border-white/30 bg-black/35 px-5 py-2.5 text-sm font-bold backdrop-blur transition hover:border-[#4c8dff] hover:bg-[#1d6fff]">{service.name}</button>
              ))}
            </div>
            <p className="mt-6 text-sm text-white/65">Founder led in Houston. See a free preview before you pay. Written agreement before work starts.</p>
          </div>
        </section>

        <section id="services" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 md:py-20">
          <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">SERVICES AND PRICING</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">Clear packages. Real prices.</h2>
          <div className="mt-10 grid gap-5 lg:grid-cols-[1fr_1.4fr]">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {SERVICES.map((service) => (
                <button key={service.name} type="button" aria-pressed={selected.name === service.name} onClick={() => chooseService(service)} className={`rounded-3xl border p-5 text-left transition ${selected.name === service.name ? "border-[#4c8dff] bg-[#1d6fff]" : "border-white/10 bg-white/[0.04] hover:border-white/35"}`}>
                  <span className="block text-base font-bold md:text-xl">{service.name}</span>
                  <span className={`mt-1 block text-sm font-semibold ${selected.name === service.name ? "text-white/85" : "text-[#9fc2ff]"}`}>{service.price}</span>
                </button>
              ))}
            </div>
            <article className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-7 md:p-10">
              <p className="text-xs font-extrabold tracking-[0.2em] text-[#9fc2ff]">TAP A SERVICE, SEE THE DEAL</p>
              <h3 className="mt-4 text-3xl font-extrabold tracking-tight md:text-4xl">{selected.name}</h3>
              <p className="mt-2 text-2xl font-extrabold text-[#9fc2ff]">{selected.price}</p>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/75">{selected.pitch}</p>
              <ul className="mt-6 grid gap-3 text-sm leading-relaxed text-white/85 sm:grid-cols-2">
                {selected.includes.map((item) => <li key={item} className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3">{item}</li>)}
              </ul>
              <a href={selected.href || "#book"} className="mt-8 inline-block rounded-full bg-white px-7 py-3.5 text-sm font-bold text-black hover:bg-[#dbe7ff]">{selected.href ? "See booking pricing" : `Start with ${selected.name}`}</a>
            </article>
          </div>
          <p className="mt-6 text-sm text-white/55">Optional care plan for any site: $79 a month for hosting, security updates, small edits each month, and a real person to text when something needs changing. Need to split a project into payments? A payment plan can be discussed on any quote — fixed total first, payments after.</p>
        </section>

        <section id="booking-pricing" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-16 md:pb-20">
          <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">BOOKING SITES FOR SERVICE BUSINESSES</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">Stop taking bookings in the DMs.</h2>
          <p className="mt-4 max-w-xl text-white/70">One clean booking site where customers see your services, pick a time, and book without the back and forth.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <article className="rounded-3xl bg-gradient-to-br from-[#1d6fff] to-[#0b2f73] p-7 md:p-9">
              <p className="text-xs font-extrabold tracking-[0.18em] text-white/80">TEMPLATE BOOKING SITE</p>
              <p className="mt-5 text-5xl font-extrabold tracking-tight">only $99</p>
              <p className="mt-1 text-white/85">setup, then only $20 a month</p>
              <p className="mt-5 text-lg font-bold">only $339 your first year</p>
              <p className="text-white/80">then only $240 a year</p>
              <p className="mt-4 text-sm font-semibold text-white/85">No term — cancel anytime. The site goes offline if you leave.</p>
              <ul className="mt-6 space-y-2.5 text-sm leading-relaxed text-white/90">
                <li>Same proven layout, your photos, prices and policy</li>
                <li>Hosting and small changes included</li>
                <li>Fastest way to start taking bookings</li>
              </ul>
              <a href="#book" onClick={() => setPreset("Template booking site")} className="mt-8 inline-block rounded-full bg-white px-7 py-3.5 text-sm font-bold text-black hover:bg-[#dbe7ff]">Start with Template</a>
            </article>
            <article className="rounded-3xl bg-gradient-to-br from-[#f4f6f8] to-[#9aa6b2] p-7 text-[#0a0f16] md:p-9">
              <p className="text-xs font-extrabold tracking-[0.18em] text-black/60">CUSTOM BOOKING SITE</p>
              <p className="mt-5 text-5xl font-extrabold tracking-tight">only $500</p>
              <p className="mt-1 text-black/75">one time, optional only $30 a month</p>
              <p className="mt-5 text-lg font-bold">only $860 your first year with hosting</p>
              <p className="text-black/70">then only $360 a year</p>
              <p className="mt-4 rounded-2xl bg-black/10 px-4 py-3 text-sm font-bold">Or spread it: $99 setup + $49 a month for 12 months — $687 total. The site is yours after the term.</p>
              <ul className="mt-6 space-y-2.5 text-sm leading-relaxed text-black/85">
                <li>Built for your business, dashboard included</li>
                <li>Deposits and reminders included</li>
                <li>Hosting and up to two small changes a month on the optional plan</li>
                <li>You own the site</li>
              </ul>
              <a href="#book" onClick={() => setPreset("Custom booking site")} className="mt-8 inline-block rounded-full bg-black px-7 py-3.5 text-sm font-bold text-white hover:bg-[#1d6fff]">Build custom</a>
            </article>
          </div>
          <p className="mt-6 text-center text-sm text-white/60">One extra booking a month can cover the monthly cost. Payment plans can be discussed too — break the setup into payments that work for you.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <article className="rounded-3xl border border-white/10 p-7">
              <p className="text-xs font-extrabold tracking-[0.18em] text-white/55">ADD ON</p>
              <h3 className="mt-3 text-xl font-bold">Booking Button Setup</h3>
              <p className="mt-2 text-3xl font-extrabold">only $250 <span className="text-base font-semibold text-white/60">one time</span></p>
              <p className="mt-3 text-sm leading-relaxed text-white/65">A book button added to your current site, set up for you start to finish. Deposit by separate payment link after you approve the booking.</p>
            </article>
            <article className="rounded-3xl border border-white/10 p-7">
              <p className="text-xs font-extrabold tracking-[0.18em] text-white/55">ADD ON</p>
              <h3 className="mt-3 text-xl font-bold">Booking plus Deposit System</h3>
              <p className="mt-2 text-3xl font-extrabold">only $500 <span className="text-base font-semibold text-white/60">one time</span></p>
              <p className="mt-3 text-sm leading-relaxed text-white/65">Deposits inside the booking flow with reminders, set up for you start to finish. A small monthly booking tool fee plus payment fees run in your own account, so your money and data stay yours.</p>
            </article>
          </div>
        </section>

        <section className="border-y border-white/10 bg-white/[0.03]">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight md:text-4xl">You see your new site before you spend a dollar.</h2>
            <div className="mt-9 grid gap-8 md:grid-cols-3">
              {[
                ["See it before you pay", "We build a free preview of your new site first. You only put down a deposit once you have seen it and like it."],
                ["Do not love it? You owe nothing.", "If the preview is not right for you, walk away. No invoice, no hard feelings."],
                ["You own everything", "Your domain, your content, your accounts. If you ever leave, it all goes with you."],
              ].map(([title, copy]) => (
                <div key={title}>
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">{copy}</p>
                </div>
              ))}
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-2">
              <article className="overflow-hidden rounded-3xl border border-white/10 bg-black/30">
                <img src="/images/pitchtrace/cover.jpg" alt="PitchTrace product" className="h-44 w-full object-cover" />
                <div className="p-6">
                  <p className="text-xs font-extrabold tracking-[0.2em] text-[#9fc2ff]">BUILT BY ELGE</p>
                  <h3 className="mt-2 text-xl font-bold"><a className="hover:text-[#9fc2ff] hover:underline underline-offset-4" href="https://pitchtrace.com" target="_blank" rel="noreferrer">PitchTrace</a></h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">Our own product launch. Pitch tracking and analysis for pitchers who do not have pro hardware. Different lane, same point: we build real products, not just pages.</p>
                </div>
              </article>
              <article className="overflow-hidden rounded-3xl border border-white/10 bg-black/30">
                <img src="/images/graceful-floret/cover.jpg" alt="Graceful Floret website" className="h-44 w-full object-cover" />
                <div className="p-6">
                  <p className="text-xs font-extrabold tracking-[0.2em] text-[#9fc2ff]">RECENT CLIENT LAUNCH</p>
                  <h3 className="mt-2 text-xl font-bold"><a className="hover:text-[#9fc2ff] hover:underline underline-offset-4" href="https://gracefulfloret.com" target="_blank" rel="noreferrer">Graceful Floret</a></h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">Houston bouquet and treats business with menu, bouquet builder, and order requests in one place.</p>
                </div>
              </article>
            </div>
            <p className="mt-10 text-sm text-white/60">
              Recent client launch: <a className="font-semibold text-white underline underline-offset-4" href="https://gracefulfloret.com" target="_blank" rel="noreferrer">Graceful Floret</a>
              <span className="mx-3 text-white/25">|</span> Reply within one business day
              <span className="mx-3 text-white/25">|</span> Founder led in Houston
            </p>
          </div>
        </section>

        <section id="book" className="mx-auto max-w-4xl scroll-mt-24 px-5 py-16 md:py-20">
          <h2 className="text-4xl font-extrabold tracking-tight md:text-5xl">Pick a time, or have us reach out.</h2>
          <p className="mt-4 max-w-xl text-white/70">Tap your answers. Type only at the end. Fifteen minutes, a straight price, and no pressure to buy on the call.</p>
          <div className="mt-9">
            {DAYSCHEDULE_URL ? (
              <a href={DAYSCHEDULE_URL} target="_blank" rel="noreferrer" className="inline-block rounded-full bg-[#1d6fff] px-7 py-3.5 text-sm font-bold hover:bg-[#3a80ff]">Pick a time</a>
            ) : (
              <BookingFlow key={preset ?? selected.name} presetNeed={preset ?? selected.name} />
            )}
          </div>
        </section>

        <section className="border-y border-white/10 bg-gradient-to-br from-[#0b2f73] to-[#07090c]">
          <div className="mx-auto max-w-6xl px-5 py-16 text-center md:py-20">
            <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">FOR BUSINESS OWNERS</p>
            <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-extrabold tracking-tight">Get offers before they post.</h2>
            <p className="mx-auto mt-4 max-w-xl text-white/75">Do not miss a discounted investment in your business. Elge offers, open build spots, and simple ways to get more clients go to the business list first — a booking site at launch pricing can pay for itself with one job. Business inboxes only.</p>
            <OffersSignup />
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-5 py-16 md:py-20">
          <h2 className="text-3xl font-extrabold tracking-tight">Questions</h2>
          <div className="mt-8 divide-y divide-white/10">
            {[
              ["How much does a website cost?", "Booking sites start at only $99 setup then only $20 a month for Template, or only $500 one time for Custom. Launch Sites start from $750. You get a fixed quote before anything starts, never an hourly bill."],
              ["How fast can it be live?", "Your free preview is usually ready in 2 business days. Once you approve it, most sites go live within a week."],
              ["What does the AI receptionist actually do?", "It answers your business line when you cannot, in English or Spanish. It answers common questions, collects the caller details, books appointments, and sends you a summary. Every missed call also gets an instant text back."],
              ["Do I have to pay monthly?", "No. Custom builds are one time, and hosting with small changes is optional at only $30 a month. Template booking sites run only $20 a month with hosting included. The AI receptionist has a monthly fee because it runs on phone and AI services every month."],
              ["Can I break the cost into payments?", "Yes. Spreading payments costs a little more overall, and the numbers are fixed in writing before anything starts. A Custom booking site can run $99 setup + $49 a month for 12 months ($687 total) and a Launch Site $149 setup + $69 a month for 12 months ($977 total) — the site is yours after the term. Template booking stays $99 + $20 a month with no term; cancel anytime and the site goes offline."],
              ["I already have a website. Can you redo it?", "Yes. We can rebuild it, add online booking, or fix what is broken, and we will show you a preview before you commit."],
            ].map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="cursor-pointer list-none text-lg font-semibold marker:hidden">{q}</summary>
                <p className="mt-3 leading-relaxed text-white/65">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm text-white/60">
          <p className="flex items-center gap-2.5 font-extrabold tracking-[0.22em] text-white"><img src={logoSmall} alt="Elge Studio logo" className="h-9 w-9 rounded-full object-cover" />ELGE STUDIO</p>
          <p>Houston, Texas</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-white">{CONTACT_EMAIL}</a>
          <a href="https://instagram.com/elgestudios" target="_blank" rel="noreferrer" className="hover:text-white">@elgestudios</a>
          <a href="#book" className="rounded-full bg-white px-5 py-2.5 font-bold text-black hover:bg-[#dbe7ff]">Schedule a call</a>
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-24 text-xs text-white/35 md:pb-8">Hero photo by Tim Douglas on Pexels.</p>
      </footer>
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#07090c]/92 p-3 backdrop-blur md:hidden">
        <div className="grid grid-cols-2 gap-2">
          <a href="#book" className="rounded-full bg-[#1d6fff] px-5 py-3.5 text-center text-sm font-bold">Schedule a call</a>
          <a href="https://instagram.com/elgestudios" target="_blank" rel="noreferrer" className="rounded-full border border-white/25 px-5 py-3.5 text-center text-sm font-bold">DM BUILD</a>
        </div>
      </div>
    </div>
  );
}
