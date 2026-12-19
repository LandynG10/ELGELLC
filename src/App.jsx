import { useState } from "react";

// Booking and lead capture patterns adapted from the MIT repos Landyn forked
// and reviewed: DaySchedule widget for booking, openfunnels for lead capture
// with owner alert, nextjs waitlist page for the business email signup.
// DaySchedule needs Landyn's account page URL before a real calendar can
// open, so until that is set the call flow takes button picks for day and
// time and sends them to the Elge CRM instead of faking a confirmed booking.
const DAYSCHEDULE_URL = "";
const CRM_ENDPOINT = "https://crm.elgestudio.net/api/leads/website";
const CONTACT_EMAIL = "landyngrant@elgestudio.net";
const HERO_PHOTO =
  "https://images.pexels.com/photos/6205519/pexels-photo-6205519.jpeg?auto=compress&w=1600";

async function sendLead(formId, fields) {
  const res = await fetch(CRM_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      formId,
      data: fields.map(([label, value]) => ({ label, value })),
    }),
  });
  if (!res.ok) throw new Error("Send failed");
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

function BookingFlow({ presetNeed = "" }) {
  const [step, setStep] = useState(presetNeed ? 1 : 0);
  const [state, setState] = useState("idle");
  const [pick, setPick] = useState({
    need: presetNeed,
    how: "",
    day: "",
    time: "",
    exact: "",
    name: "",
    business: "",
    contact: "",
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
        ["Phone or Instagram or email", pick.contact],
        ["Interested in", pick.need],
        ["Preferred call day", pick.day],
        ["Preferred call time Central", pick.time],
        ["Exact time typed", pick.exact],
        ["_gotcha", pick.gotcha],
      ]);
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
            options={["Booking Site", "Launch Site", "AI Receptionist", "Custom Software", "Order Site or Shop", "Not sure"]}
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
        <div className="space-y-7">
          <div>
            <h3 className="mb-4 text-2xl font-bold">Pick a day</h3>
            <ChoiceButtons options={["Today", "Tomorrow", "This week", "Next week"]} value={pick.day} onPick={(v) => set("day", v)} />
          </div>
          <div>
            <h3 className="mb-4 text-2xl font-bold">Pick a time, Central</h3>
            <ChoiceButtons options={["Morning", "Afternoon", "Evening"]} value={pick.time} onPick={(v) => set("time", v)} cols="grid-cols-3" />
          </div>
          <div>
            <label className={labelClass} htmlFor="exact-time">Or type an exact time</label>
            <input id="exact-time" className={inputClass} value={pick.exact} onChange={(e) => set("exact", e.target.value)} placeholder="Example: Tuesday at 3:30 PM" />
          </div>
          <button type="button" disabled={!pick.day || !pick.time} onClick={() => setStep(3)} className="w-full rounded-full bg-white px-6 py-3.5 text-sm font-bold text-black transition hover:bg-[#dbe7ff] disabled:opacity-40">
            Continue
          </button>
        </div>
      )}

      {((step === 2 && pick.how !== "Schedule a call") || step === 3) && (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold">Last step. Where do we send it?</h3>
          <p className="text-sm text-white/60">
            {pick.need} · {pick.how}
            {pick.day ? ` · ${pick.day} ${pick.time.toLowerCase()}` : ""}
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
            <label className={labelClass} htmlFor="flow-contact">Phone, Instagram, or email</label>
            <input id="flow-contact" required className={inputClass} value={pick.contact} onChange={(e) => set("contact", e.target.value)} placeholder="Best way to reach you" />
          </div>
          <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#3a80ff] disabled:opacity-60">
            {state === "sending" ? "Sending" : pick.how === "Schedule a call" ? "Request my call" : "Have Elge reach out"}
          </button>
          {state === "error" && <p className="text-sm text-red-300">That did not send. Email us at {CONTACT_EMAIL} and we will pick it up there.</p>}
          <p className="text-center text-xs text-white/45">Your info stays with Elge Studio. No spam.</p>
        </div>
      )}
    </form>
  );
}

function OffersSignup() {
  const [form, setForm] = useState({ business: "", email: "", gotcha: "" });
  const [state, setState] = useState("idle");
  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendLead("business-offers-list", [
        ["Business", form.business],
        ["Business email", form.email],
        ["List", "Business offers and booking tips"],
        ["_gotcha", form.gotcha],
      ]);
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
      <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#1d6fff] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#3a80ff] disabled:opacity-60">
        {state === "sending" ? "Joining" : "Get business offers"}
      </button>
      {state === "error" && <p className="text-sm text-red-300">That did not send. Email {CONTACT_EMAIL} with your business name and we will add you.</p>}
      <p className="text-xs text-white/45">For business owners only. Offers and booking tips, no spam, unsubscribe anytime.</p>
    </form>
  );
}

const SERVICES = [
  {
    name: "Launch Site",
    price: "from $750",
    pitch: "A fast website that gets your phone ringing from Google.",
    includes: ["Up to 5 pages, written for you", "Click to call, map, hours and reviews", "Your domain, hosting and SSL set up", "Google Business Profile tune up"],
  },
  {
    name: "Booking Site",
    price: "only $99 setup",
    pitch: "Customers book online, so you stop losing jobs to phone tag and DMs.",
    includes: ["Template only $20 a month, only $339 first year", "Custom only $500 one time, only $860 first year with hosting", "Deposits and reminders on Custom", "Full booking pricing below"],
    href: "#booking-pricing",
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
  const pickService = (service) => { setSelected(service); document.getElementById("services")?.scrollIntoView({ behavior: "smooth" }); };
  return (
    <div className="min-h-screen bg-[#07090c] font-sans text-white">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07090c]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <a href="#top" className="text-sm font-extrabold tracking-[0.22em]">ELGE STUDIO</a>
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
                <button key={service.name} type="button" aria-pressed={selected.name === service.name} onClick={() => setSelected(service)} className={`rounded-3xl border p-5 text-left transition ${selected.name === service.name ? "border-[#4c8dff] bg-[#1d6fff]" : "border-white/10 bg-white/[0.04] hover:border-white/35"}`}>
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
          <p className="mt-6 text-sm text-white/55">Optional care plan for any site: $79 a month for hosting, security updates, small edits each month, and a real person to text when something needs changing.</p>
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
              <ul className="mt-6 space-y-2.5 text-sm leading-relaxed text-white/90">
                <li>Same proven layout, your photos, prices and policy</li>
                <li>Hosting and small changes included</li>
                <li>Fastest way to start taking bookings</li>
              </ul>
              <a href="#book" className="mt-8 inline-block rounded-full bg-white px-7 py-3.5 text-sm font-bold text-black hover:bg-[#dbe7ff]">Start with Template</a>
            </article>
            <article className="rounded-3xl bg-gradient-to-br from-[#f4f6f8] to-[#9aa6b2] p-7 text-[#0a0f16] md:p-9">
              <p className="text-xs font-extrabold tracking-[0.18em] text-black/60">CUSTOM BOOKING SITE</p>
              <p className="mt-5 text-5xl font-extrabold tracking-tight">only $500</p>
              <p className="mt-1 text-black/75">one time, optional only $30 a month</p>
              <p className="mt-5 text-lg font-bold">only $860 your first year with hosting</p>
              <p className="text-black/70">then only $360 a year</p>
              <ul className="mt-6 space-y-2.5 text-sm leading-relaxed text-black/85">
                <li>Built for your business, dashboard included</li>
                <li>Deposits and reminders included</li>
                <li>Hosting and up to two small changes a month on the optional plan</li>
                <li>You own the site</li>
              </ul>
              <a href="#book" className="mt-8 inline-block rounded-full bg-black px-7 py-3.5 text-sm font-bold text-white hover:bg-[#1d6fff]">Build custom</a>
            </article>
          </div>
          <p className="mt-6 text-center text-sm text-white/60">One extra booking a month can cover the monthly cost.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <article className="rounded-3xl border border-white/10 p-7">
              <p className="text-xs font-extrabold tracking-[0.18em] text-white/55">ADD ON</p>
              <h3 className="mt-3 text-xl font-bold">Booking Button Setup</h3>
              <p className="mt-2 text-3xl font-extrabold">only $250 <span className="text-base font-semibold text-white/60">one time</span></p>
              <p className="mt-3 text-sm leading-relaxed text-white/65">A book button on your current site, set up on a free DaySchedule account. Deposit by separate Stripe link after you approve the booking.</p>
            </article>
            <article className="rounded-3xl border border-white/10 p-7">
              <p className="text-xs font-extrabold tracking-[0.18em] text-white/55">ADD ON</p>
              <h3 className="mt-3 text-xl font-bold">Booking plus Deposit System</h3>
              <p className="mt-2 text-3xl font-extrabold">only $500 <span className="text-base font-semibold text-white/60">one time</span></p>
              <p className="mt-3 text-sm leading-relaxed text-white/65">Deposits inside the booking flow with reminders. You pay DaySchedule $8 a month plus Stripe fees in your own account, so your money and data stay yours.</p>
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
              <BookingFlow key={selected.name} presetNeed={selected.name} />
            )}
          </div>
        </section>

        <section className="border-y border-white/10 bg-gradient-to-br from-[#0b2f73] to-[#07090c]">
          <div className="mx-auto max-w-6xl px-5 py-16 text-center md:py-20">
            <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">FOR BUSINESS OWNERS</p>
            <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-extrabold tracking-tight">Get offers before they post.</h2>
            <p className="mx-auto mt-4 max-w-xl text-white/75">Join the business list for Elge offers, open build spots, and simple ways to get more clients. Business inboxes only.</p>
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
          <p className="font-extrabold tracking-[0.22em] text-white">ELGE STUDIO</p>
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
