// frontend/src/components/Footer.jsx
// World Tourist footer, laid out like your sample: rounded soft panel, brand card with tagline and
// round social buttons, a topics column, a quick-links column and a "Reach us" column of cards.
// Visual layer only. Keeps: brand button, "(c) Kalpit Evolution", YouTube/Instagram/Facebook/X links,
// and the Privacy Policy modal trigger.
//
// Props (map them to what your App already has)
//   categories: string[]                  from /api/v1/topics/categories
//   onCategoryClick(category)             same handler the header category tabs use
//   onAllStories()                        opens the #stories archive
//   onHome()                              brand click
//   onOpenPrivacy()                       opens PrivacyPolicyModal
//   links: { about, contact }             hrefs, e.g. "#about" / "mailto:..." (set to your real pages)
//   social: { youtube, instagram, facebook, x }   your real profile URLs
//   contact: { address, phone, email }    shown in the Reach us cards
//   onSubscribe(email) => Promise         optional; the email card only shows when you pass it

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { getShortCategoryLabel } from "../utils/categories";
import { api } from "../services/api";

const EASE_OUT = [0.23, 1, 0.32, 1];

const css = `
.wt-footer{
  --f-ink:#10242B; --f-muted:#4F646B; --f-card:#FFFFFF; --f-line:rgba(10,51,64,.10);
  --f-red:#C41F1F; --f-teal:#0E6B74; --f-deep:#0A3340;
  --f-panel:linear-gradient(135deg,#FDF4F1 0%,#F1F7F8 55%,#E6F1F3 100%);
  --f-shadow:0 10px 30px -14px rgba(10,51,64,.35);
}
.wt-flink{display:inline-flex;align-items:center;gap:6px;min-height:36px;color:var(--f-muted);font-size:15px;text-decoration:none;cursor:pointer;transition:color .15s ease-out,transform .15s ease-out}
.wt-flink:hover{color:var(--f-red);transform:translateX(4px)}
.wt-farrow{opacity:0;transform:translateX(-4px);transition:opacity .15s ease-out,transform .15s ease-out}
.wt-flink:hover .wt-farrow{opacity:1;transform:translateX(0)}
.wt-flink:focus-visible,.wt-fbtn:focus-visible{outline:2px solid var(--f-teal);outline-offset:3px;border-radius:8px}
.wt-fsocial{width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:var(--f-card);color:var(--f-teal);box-shadow:var(--f-shadow);transition:transform .18s cubic-bezier(.23,1,.32,1)}
.wt-fsocial:hover{transform:translateY(-3px)}
.wt-fsocial:active{transform:scale(.95)}
@media (prefers-reduced-motion:reduce){.wt-flink,.wt-fsocial{transition:none}.wt-flink:hover,.wt-fsocial:hover{transform:none}}
`;

function XIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function YoutubeIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function InstagramIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function FacebookIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function InfoCard({ icon: Icon, title, children, href }) {
  const body = (
    <div className="flex items-start gap-3.5 rounded-2xl bg-[var(--f-card)] p-4 shadow-[var(--f-shadow)]">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--f-deep)] text-[var(--f-card)]">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold tracking-wide text-[var(--f-red)]">{title}</span>
        <span className="mt-0.5 block break-words text-[15px] leading-snug text-[var(--f-ink)]">{children}</span>
      </span>
    </div>
  );
  return href ? (
    <a href={href} className="block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--f-teal)]">
      {body}
    </a>
  ) : (
    body
  );
}

export default function Footer({
  categories = [],
  onCategoryClick = () => {},
  onAllStories = () => {},
  onHome = () => {},
  onOpenPrivacy = () => {},
  links = { about: "#about", contact: "#contact" },
  social = { youtube: "#", instagram: "#", facebook: "#", x: "#" },
  contact = { address: "", phone: "", email: "" },
  onSubscribe,
}) {
  const reduce = useReducedMotion();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [errorMsg, setErrorMsg] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!email.trim() || status === "sending") return;
    try {
      setStatus("sending");
      setErrorMsg("");
      if (onSubscribe) {
        await onSubscribe(email.trim(), message.trim());
      } else {
        await api.sendFooterContactMail(email.trim(), message.trim());
      }
      setStatus("done");
      setEmail("");
      setMessage("");
    } catch (err) {
      setStatus("error");
      setErrorMsg(err.message || "Could not send mail. Please try again.");
    }
  }

  const socials = [
    { label: "YouTube", href: social.youtube, icon: <YoutubeIcon size={20} /> },
    { label: "Instagram", href: social.instagram, icon: <InstagramIcon size={20} /> },
    { label: "Facebook", href: social.facebook, icon: <FacebookIcon size={20} /> },
    { label: "X", href: social.x, icon: <XIcon size={18} /> },
  ];

  const headingCls = "mb-3 text-[24px] font-extrabold leading-none tracking-tight text-[var(--f-deep)]";

  return (
    <footer className="wt-footer mt-16 px-3 pb-3 text-[var(--f-ink)] sm:px-5 sm:pb-5">
      <style>{css}</style>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="mx-auto max-w-7xl rounded-[28px] border border-[var(--f-line)] bg-[image:var(--f-panel)] px-5 py-10 sm:px-8 lg:px-12 lg:py-12"
      >
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.05fr_1.35fr_0.75fr_1fr] lg:gap-8">
          {/* Brand */}
          <div>
            <button
              type="button"
              onClick={onHome}
              aria-label="World Tourist home"
              className="wt-fbtn group flex w-full max-w-[320px] flex-col items-center gap-2 rounded-[28px] bg-[var(--f-card)] px-6 py-8 text-center shadow-[var(--f-shadow)]"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full bg-[var(--f-deep)] text-[var(--f-card)]">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="transition-transform duration-700 ease-out group-hover:rotate-[200deg] motion-reduce:transition-none">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
                </svg>
              </span>
              <span className="text-[30px] font-extrabold leading-none tracking-tight text-[var(--f-deep)]">
                World <span className="text-[var(--f-red)]">Tourist</span>
              </span>
              <span className="text-[14px] text-[var(--f-muted)]">Stories from every corner of the map</span>
            </button>

            <p className="mt-6 max-w-[320px] text-[15px] leading-relaxed text-[var(--f-muted)]">
              Destination guides, food, culture and travel stories, written and shared with readers around the world.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              {socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label} className="wt-fsocial wt-fbtn">
                  {s.icon}
                </a>
              ))}
              {contact.phone && (
                <a href={`tel:${contact.phone}`} aria-label="Call us" title="Call us" className="wt-fsocial wt-fbtn">
                  <Phone size={20} aria-hidden="true" />
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} aria-label="Email us" title="Email us" className="wt-fsocial wt-fbtn">
                  <Mail size={20} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* Topics: 2-column grid with centered heading and arrow hover */}
          <nav aria-label="Story topics">
            <h2 className={`${headingCls} text-center`}>Explore Topics</h2>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-0.5">
              {categories.map((c) => (
                <li key={c}>
                  <button type="button" onClick={() => onCategoryClick(c)} className="wt-flink wt-fbtn text-left">
                    <span>{getShortCategoryLabel(c)}</span>
                    <ArrowRight size={14} className="wt-farrow shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li className="col-span-2 mt-2 flex justify-center">
                <button type="button" onClick={onAllStories} className="wt-flink wt-fbtn font-semibold !text-[var(--f-teal)]">
                  All stories <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </li>
            </ul>
          </nav>

          {/* Quick links */}
          <nav aria-label="Quick links">
            <h2 className={headingCls}>Quick Links</h2>
            <ul className="flex flex-col">
              <li>
                <button type="button" onClick={onHome} className="wt-flink wt-fbtn">
                  <span>Home</span>
                  <ArrowRight size={14} className="wt-farrow shrink-0" aria-hidden="true" />
                </button>
              </li>
              <li>
                <a href={links.about} className="wt-flink">
                  <span>About Us</span>
                  <ArrowRight size={14} className="wt-farrow shrink-0" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href={links.contact} className="wt-flink">
                  <span>Contact Us</span>
                  <ArrowRight size={14} className="wt-farrow shrink-0" aria-hidden="true" />
                </a>
              </li>
              <li>
                <button type="button" onClick={onOpenPrivacy} className="wt-flink wt-fbtn text-left">
                  <span>Privacy Policy</span>
                  <ArrowRight size={14} className="wt-farrow shrink-0" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </nav>

          {/* Reach us */}
          <div className="sm:col-span-2 lg:col-span-1">
            <h2 className={headingCls}>Reach Us</h2>
            <div className="flex flex-col gap-3.5">
              <form
                onSubmit={submit}
                className="rounded-2xl border border-[var(--f-line)] bg-[var(--f-card)] p-4 shadow-[var(--f-shadow)]"
              >
                <label
                  htmlFor="wt-news"
                  className="block text-[12px] font-bold uppercase tracking-wider text-[var(--f-teal)]"
                >
                  Send us a mail
                </label>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your message (optional)"
                  aria-label="Your message"
                  className="mt-2.5 h-9 w-full rounded-xl border border-[var(--f-line)] bg-[var(--f-panel)] px-3.5 text-xs text-[var(--f-ink)] outline-none placeholder:text-[var(--f-muted)] focus:border-[var(--f-teal)]"
                />
                <div className="mt-2 flex items-center gap-2 rounded-full border border-[var(--f-line)] bg-[var(--f-panel)] p-1.5 pl-4">
                  <input
                    id="wt-news"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status !== "idle") setStatus("idle");
                    }}
                    placeholder="Your email"
                    className="min-w-0 flex-1 bg-transparent text-base text-[var(--f-ink)] outline-none placeholder:text-[var(--f-muted)]"
                  />
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    aria-label="Send mail"
                    className="wt-fbtn grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--f-red)] text-white transition-transform duration-150 hover:brightness-110 active:scale-95 disabled:opacity-60"
                  >
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </div>
                {status !== "idle" && (
                  <p role="status" className="mt-2 text-[13px] text-[var(--f-muted)]">
                    {status === "done" && "Sent! Your message has been delivered."}
                    {status === "error" && (errorMsg || "Could not send mail. Please try again.")}
                  </p>
                )}
              </form>

              {contact.address && (
                <InfoCard icon={MapPin} title="Visit us">{contact.address}</InfoCard>
              )}
              {contact.email && (
                <InfoCard icon={Mail} title="Write to us" href={`mailto:${contact.email}`}>{contact.email}</InfoCard>
              )}
              {contact.phone && (
                <InfoCard icon={Phone} title="Call us" href={`tel:${contact.phone}`}>{contact.phone}</InfoCard>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--f-line)] pt-6 text-center text-[14px] text-[var(--f-muted)] sm:flex-row sm:text-left">
          <span>
            &copy; {new Date().getFullYear()}{" "}
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--f-ink)] underline underline-offset-4 hover:text-[var(--f-red)]"
            >
              Kalpit Evolution
            </a>
            . All rights reserved.
          </span>
          <button type="button" onClick={onOpenPrivacy} className="wt-flink wt-fbtn underline underline-offset-4">
            Privacy Policy
          </button>
        </div>
      </motion.div>
    </footer>
  );
}
