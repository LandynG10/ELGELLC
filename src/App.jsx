import { useState } from "react";

// Booking and lead capture patterns adapted from the MIT repos Landyn forked
// and reviewed: DaySchedule widget for booking, openfunnels for lead capture
// with owner alert, nextjs waitlist page for the business email signup.
// DaySchedule needs Landyn's account page URL before a real calendar can
// open, so until that is set the Schedule a call card takes a preferred
// time and sends it to the Elge CRM instead of faking a confirmed booking.
const DAYSCHEDULE_URL = "";
const CRM_ENDPOINT = "https://crm.elgestudio.net/api/leads/website";
const CONTACT_EMAIL = "landyngrant@elgestudio.net";
const HERO_PHOTO =
  "https://images.pexels.com/photos/7697320/pexels-photo-7697320.jpeg?auto=compress&w=1600";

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
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-white/60";

function LeadForm({ kind }) {
  const [form, setForm] = useState({
    name: "",
    business: "",
    contact: "",
    plan: "Not sure",
    time: "",
    gotcha: "",
  });
  const [state, setState] = useState("idle");
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendLead(kind === "call" ? "schedule-a-call" : "have-elge-reach-out", [
        ["Name", form.name],
        ["Business", form.business],
        ["Phone or Instagram or email", form.contact],
        ["Interested in", form.plan],
        ["Preferred call time Central", form.time],
        ["_gotcha", form.gotcha],
      ]);
      setState("sent");
    } catch {
      setState("error");
    }
  };

  if (state === "sent") {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
        <p className="text-lg font-semibold text-white">Got it. We will reach out within one business day.</p>
        <p className="mt-2 text-sm text-white/60">Need us sooner? Email {CONTACT_EMAIL}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" value={form.gotcha} onChange={(e) => update("gotcha", e.target.value)} aria-hidden="true" />
      <div>
        <label className={labelClass} htmlFor={`${kind}-name`}>Your name</label>
        <input id={`${kind}-name`} required className={inputClass} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Your name" />
      </div>
      <div>
        <label className={labelClass} htmlFor={`${kind}-business`}>Business name</label>
        <input id={`${kind}-business`} required className={inputClass} value={form.business} onChange={(e) => update("business", e.target.value)} placeholder="Your business" />
      </div>
      <div>
        <label className={labelClass} htmlFor={`${kind}-contact`}>Phone, Instagram, or email</label>
        <input id={`${kind}-contact`} required className={inputClass} value={form.contact} onChange={(e) => update("contact", e.target.value)} placeholder="Best way to reach you" />
      </div>
      {kind === "call" && (
        <div>
          <label className={labelClass} htmlFor="call-time">Preferred day and time, Central</label>
          <input id="call-time" required className={inputClass} value={form.time} onChange={(e) => update("time", e.target.value)} placeholder="Example: Tuesday after 3 PM" />
        </div>
      )}
      <div>
        <span className={labelClass}>Interested in</span>
        <div className="grid grid-cols-3 gap-2">
          {["Template", "Custom", "Not sure"].map((p) => (
            <button key={p} type="button" aria-pressed={form.plan === p} onClick={() => update("plan", p)}
              className={`rounded-full border px-3 py-2.5 text-sm font-semibold transition ${form.plan === p ? "border-[#4c8dff] bg-[#1d6fff] text-white" : "border-white/15 text-white/70 hover:border-white/40"}`}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-white px-6 py-3.5 text-sm font-bold text-black transition hover:bg-[#dbe7ff] disabled:opacity-60">
        {state === "sending" ? "Sending" : kind === "call" ? "Request my call" : "Have Elge reach out"}
      </button>
      {state === "error" && (
        <p className="text-sm text-red-300">That did not send. Email us at {CONTACT_EMAIL} and we will pick it up there.</p>
      )}
      <p className="text-center text-xs text-white/45">Your info stays with Elge Studio. No spam.</p>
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

export default function App() {
  return (
    <div className="min-h-screen bg-[#07090c] font-sans text-white">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07090c]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <a href="#top" className="text-sm font-extrabold tracking-[0.22em]">ELGE STUDIO</a>
          <nav className="flex items-center gap-2 text-sm font-semibold">
            <a href="#pricing" className="hidden rounded-full px-4 py-2 text-white/75 hover:text-white sm:block">Pricing</a>
            <a href="https://instagram.com/elgestudios" target="_blank" rel="noreferrer" className="rounded-full border border-white/20 px-4 py-2 hover:border-white/50">DM BUILD</a>
            <a href="#book" className="rounded-full bg-white px-4 py-2 text-black hover:bg-[#dbe7ff]">Schedule a call</a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden">
          <img src={HERO_PHOTO} alt="Barber working with a client in a modern barbershop" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/55 to-[#07090c]" />
          <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-36 md:pb-28 md:pt-44">
            <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">BOOKING SITES FOR SERVICE BUSINESSES</p>
            <h1 className="mt-5 max-w-3xl text-5xl font-extrabold leading-[0.98] tracking-tight md:text-7xl">Stop taking bookings in the DMs.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">One clean booking site where customers see your services, pick a time, and book without the back and forth.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#pricing" className="rounded-full bg-[#1d6fff] px-7 py-3.5 text-sm font-bold hover:bg-[#3a80ff]">See pricing</a>
              <a href="#book" className="rounded-full border border-white/35 px-7 py-3.5 text-sm font-bold hover:border-white">Schedule a call</a>
            </div>
            <p className="mt-8 text-sm text-white/65">Founder led in Houston. Written agreement before work starts.</p>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 md:py-20">
          <div className="grid gap-5 md:grid-cols-2">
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
        </section>

        <section className="border-y border-white/10 bg-white/[0.03]">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-3">
            {[
              ["1", "Send your photos, services and prices."],
              ["2", "Approve your booking site."],
              ["3", "Start taking bookings while you work."],
            ].map(([n, text]) => (
              <div key={n}>
                <p className="text-sm font-extrabold text-[#4c8dff]">{n}</p>
                <p className="mt-2 text-xl font-semibold leading-snug">{text}</p>
              </div>
            ))}
          </div>
          <div className="mx-auto max-w-6xl px-5 pb-14 text-sm text-white/60">
            Recent client launch: <a className="font-semibold text-white underline underline-offset-4" href="https://gracefulfloret.com" target="_blank" rel="noreferrer">Graceful Floret</a>
            <span className="mx-3 text-white/25">|</span> Reply within one business day
            <span className="mx-3 text-white/25">|</span> Written agreement before work starts
          </div>
        </section>

        <section id="book" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 md:py-20">
          <h2 className="max-w-2xl text-4xl font-extrabold tracking-tight md:text-5xl">Pick a time, or have us reach out.</h2>
          <p className="mt-4 max-w-xl text-white/70">Fifteen minutes. We look at your business, tell you which plan fits, and give you a straight price. No pressure to buy on the call.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-7">
              <h3 className="text-2xl font-bold">Schedule a call</h3>
              <p className="mb-6 mt-2 text-sm leading-relaxed text-white/65">
                {DAYSCHEDULE_URL
                  ? "Pick a time that works for you. Confirmation and reminder by email."
                  : "Tell us a day and time that works, Central. We confirm by email and send a reminder before the call."}
              </p>
              {DAYSCHEDULE_URL ? (
                <a href={DAYSCHEDULE_URL} target="_blank" rel="noreferrer" className="inline-block rounded-full bg-[#1d6fff] px-7 py-3.5 text-sm font-bold hover:bg-[#3a80ff]">Pick a time</a>
              ) : (
                <LeadForm kind="call" />
              )}
            </article>
            <article className="rounded-3xl border border-white/10 bg-white/[0.04] p-7">
              <h3 className="text-2xl font-bold">Have Elge reach out</h3>
              <p className="mb-6 mt-2 text-sm leading-relaxed text-white/65">Not ready for a call? Leave your info and we reply within one business day.</p>
              <LeadForm kind="reach" />
            </article>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="grid gap-5 md:grid-cols-2">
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

        <section className="border-y border-white/10 bg-gradient-to-br from-[#0b2f73] to-[#07090c]">
          <div className="mx-auto max-w-6xl px-5 py-16 text-center md:py-20">
            <p className="text-xs font-extrabold tracking-[0.24em] text-[#9fc2ff]">FOR BUSINESS OWNERS</p>
            <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-extrabold tracking-tight">Get offers before they post.</h2>
            <p className="mx-auto mt-4 max-w-xl text-white/75">Join the business list for Elge offers, open build spots, and simple ways to get more bookings. Business inboxes only.</p>
            <OffersSignup />
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-5 py-16 md:py-20">
          <h2 className="text-3xl font-extrabold tracking-tight">Questions</h2>
          <div className="mt-8 divide-y divide-white/10">
            {[
              ["How fast can it be live?", "Template moves fastest once your photos, services and prices are in. Custom takes longer because it is built for your business. We give you a straight timeline on the call, before you pay."],
              ["What do I need to send you?", "Your logo if you have one, photos of your work, your services with prices, your hours, and your booking policy. We handle the rest."],
              ["Do I own my site?", "Custom, yes, the site is yours. Template runs on our layout and hosting while your monthly plan is active, and cancelling takes the site down."],
              ["What counts as a small change?", "Prices, photos, hours and policy words. New pages and new features get a straight quote first."],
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
        <p className="mx-auto max-w-6xl px-5 pb-8 text-xs text-white/35">Hero photo by RDNE Stock project on Pexels.</p>
      </footer>
    </div>
  );
}
