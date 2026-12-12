import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { getShortCategoryLabel } from "../utils/categories";

const EASE_OUT = [0.23, 1, 0.32, 1];

const css = `
.wt-footer{
  --f-ink:#13232F; --f-muted:rgba(19,35,47,.68); --f-card:#FFFFFF; --f-input:#FFF6E9; --f-line:rgba(14,124,123,.18);
  --f-teal:#0E7C7B; --f-sunset:#F26B3A;
  --f-panel:linear-gradient(135deg,#FFF6E9 0%,#F4FAF9 55%,#CDEDEC 100%);
  --f-shadow:0 10px 28px -14px rgba(19,35,47,.22);
}
[data-theme="dark"] .wt-footer{
  --f-ink:#FFF6E9; --f-muted:rgba(255,246,233,.65); --f-card:#13232F; --f-input:#0C171F; --f-line:rgba(205,237,236,.15);
  --f-teal:#3CC4BF; --f-sunset:#F26B3A;
  --f-panel:linear-gradient(135deg,#0C171F 0%,#13232F 60%,#163038 100%);
  --f-shadow:0 12px 30px -14px rgba(0,0,0,.65);
}
.wt-flink{display:inline-flex;align-items:center;gap:6px;min-height:36px;color:var(--f-teal);font-size:15px;font-weight:600;text-decoration:none;cursor:pointer;transition:color .15s ease-out,transform .15s ease-out}
.wt-flink:hover{color:var(--f-ink);transform:translateX(4px)}
.wt-farrow{opacity:0;transform:translateX(-4px);transition:opacity .15s ease-out,transform .15s ease-out}
.wt-flink:hover .wt-farrow{opacity:1;transform:translateX(0)}
.wt-flink:focus-visible,.wt-fbtn:focus-visible{outline:2px solid var(--f-teal);outline-offset:3px;border-radius:8px}
.wt-fsocial{width:44px;height:44px;display:grid;place-items:center;border-radius:9999px;background:var(--f-card);color:var(--f-teal);box-shadow:var(--f-shadow);transition:transform .18s cubic-bezier(.23,1,.32,1)}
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
    <div className="flex items-start gap-3.5 rounded-[14px] bg-[var(--f-card)] p-4 shadow-[var(--f-shadow)]">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--f-ink)] text-white">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold tracking-wide text-[var(--f-teal)]">{title}</span>
        <span className="mt-0.5 block break-words text-[15px] leading-snug text-[var(--f-ink)]">{children}</span>
      </span>
    </div>
  );
  return href ? (
    <a href={href} className="block rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--f-teal)]">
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
  onNavigatePage = () => {},
  onOpenCookieSettings = () => {},
  links = { about: "#about", contact: "#contact" },
  social = { youtube: "#", instagram: "#", facebook: "#", x: "#" },
  contact = { address: "", phone: "", email: "" },
  onSendMail,
}) {
  const reduce = useReducedMotion();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [errorText, setErrorText] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      setStatus("sending");
      setErrorText("");
      if (onSendMail) {
        await onSendMail(email.trim(), message.trim());
      }
      setStatus("done");
      setEmail("");
      setMessage("");
    } catch (err) {
      setStatus("error");
      setErrorText(err?.message || "Could not send your message. Please try again.");
    }
  }

  const [liveSocial, setLiveSocial] = useState(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin-ops/public/site-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.social) setLiveSocial(d.social);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const resolvedSocial = liveSocial || social;
  const socials = [
    { label: "YouTube", href: resolvedSocial.youtube, icon: <YoutubeIcon size={20} /> },
    { label: "Instagram", href: resolvedSocial.instagram, icon: <InstagramIcon size={20} /> },
    { label: "Facebook", href: resolvedSocial.facebook, icon: <FacebookIcon size={20} /> },
    { label: "X", href: resolvedSocial.x, icon: <XIcon size={18} /> },
  ].filter((s) => Boolean(s.href && s.href.trim()));

  const headingCls = "mb-3 font-heading text-[22px] font-bold leading-none tracking-tight text-[var(--f-ink)]";

  return (
    <footer className="wt-footer mt-16 px-3 pb-4 text-[var(--f-ink)] sm:px-5 sm:pb-6">
      <style>{css}</style>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="mx-auto max-w-7xl overflow-hidden rounded-[28px] border border-[var(--f-line)] bg-[image:var(--f-panel)] px-5 py-10 sm:px-8 lg:px-12 lg:py-12"
      >
        <div className="grid grid-cols-1 min-w-0 gap-10 sm:grid-cols-2 lg:grid-cols-[1.05fr_1.35fr_0.75fr_1fr] lg:gap-8">
          {/* Brand Column (dark Ink card with logo-dark-transparent.svg) */}
          <div className="min-w-0 text-center lg:text-left">
            <button
              type="button"
              onClick={onHome}
              aria-label="World Tourism home"
              className="wt-fbtn mx-auto lg:mx-0 flex w-full max-w-[320px] cursor-pointer flex-col items-center gap-3 rounded-[28px] bg-[#13232F] px-6 py-8 text-center shadow-[var(--f-shadow)] transition-transform duration-150 hover:scale-[1.01]"
            >
              <img
                src="/brand/logo-dark-transparent.svg"
                alt="World Tourism"
                className="h-9 w-auto"
              />
            </button>

            <p className="mx-auto lg:mx-0 mt-6 max-w-[320px] text-[15px] leading-relaxed text-[var(--f-muted)]">
              Practical travel guides, Indian states, Gujarat dispatches, food, festivals, and destinations worldwide.
            </p>

            <div className="mt-6 flex flex-wrap justify-center lg:justify-start gap-3">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="wt-fsocial wt-fbtn"
                >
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

          {/* Explore Topics (2-column grid with centered heading) */}
          <nav aria-label="Explore topics">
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
                <button type="button" onClick={onAllStories} className="wt-flink wt-fbtn">
                  All stories <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </li>
            </ul>
          </nav>

          {/* Quick Links */}
          <nav aria-label="Quick links" className="min-w-0 text-center lg:text-left">
            <h2 className={headingCls}>Quick Links</h2>
            <ul className="flex flex-col items-center lg:items-start">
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

          {/* Reach Us (SEND US A MAIL -> POST /api/v1/auth/contact) */}
          <div className="min-w-0 sm:col-span-2 lg:col-span-1 flex flex-col items-center lg:items-stretch text-center lg:text-left">
            <h2 className={headingCls}>Reach Us</h2>
            <div className="flex w-full max-w-[360px] lg:max-w-none flex-col gap-3.5">
              <form
                onSubmit={submit}
                className="rounded-[14px] border border-[var(--f-line)] bg-[var(--f-card)] p-4 shadow-[var(--f-shadow)]"
              >
                <label
                  htmlFor="wt-contact-email"
                  className="block text-[12px] font-bold uppercase tracking-wider text-[var(--f-teal)]"
                >
                  Send us a mail
                </label>
                <div className="mt-2.5 flex items-center gap-2 rounded-full border border-[var(--f-line)] bg-[var(--f-input)] p-1.5 pl-4">
                  <input
                    id="wt-contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status !== "idle") setStatus("idle");
                    }}
                    placeholder="Your email"
                    className="min-w-0 flex-1 bg-transparent text-base text-[var(--f-ink)] outline-none focus:outline-none focus-visible:outline-none placeholder:text-[var(--f-muted)]"
                  />
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    aria-label="Send mail"
                    className="wt-fbtn grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--f-sunset)] text-white transition-transform duration-150 hover:brightness-105 active:scale-95 disabled:opacity-60"
                  >
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </div>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Short note (optional)"
                  aria-label="Optional message"
                  className="mt-2 h-9 w-full rounded-full border border-[var(--f-line)] bg-[var(--f-input)]/70 px-3.5 text-sm text-[var(--f-ink)] outline-none focus:outline-none focus-visible:outline-none placeholder:text-[var(--f-muted)] focus:border-[var(--f-teal)]"
                />
                {status !== "idle" && (
                  <p role="status" className="mt-2 text-[13px] font-medium text-[var(--f-ink)]">
                    {status === "done" && "Message sent! Our World Tourism desk will reply shortly."}
                    {status === "error" && errorText}
                  </p>
                )}
              </form>

              {contact.address && <InfoCard icon={MapPin} title="Visit us">{contact.address}</InfoCard>}
              {contact.email && (
                <InfoCard icon={Mail} title="Write to us" href={`mailto:${contact.email}`}>
                  {contact.email}
                </InfoCard>
              )}
              {contact.phone && (
                <InfoCard icon={Phone} title="Call us" href={`tel:${contact.phone}`}>
                  {contact.phone}
                </InfoCard>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 border-t border-[var(--f-line)] pt-6 text-center text-[14px] text-[var(--f-muted)]">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs">
            {[
              { label: 'Editorial Policy', path: '/editorial-policy' },
              { label: 'Corrections', path: '/corrections' },
              { label: 'Terms', path: '/terms' },
              { label: 'Disclaimer', path: '/disclaimer' },
              { label: 'Request a Source', path: '/request-source' },
              { label: 'Grievance Officer', path: '/grievance' },
              { label: 'Image Credits', path: '/credits' },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigatePage(item.path)}
                className="hover:text-[var(--f-teal)] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onOpenCookieSettings}
              className="hover:text-[var(--f-teal)] transition-colors cursor-pointer"
            >
              Cookie Settings
            </button>
          </div>
          <span>
            &copy; {new Date().getFullYear()} World Tourism. All rights reserved.<span className="hidden md:inline"> |</span>{" "}
            Developed by{" "}
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--f-teal)] no-underline hover:text-[var(--f-ink)]"
            >
              Kalpit Evolution
            </a>
          </span>
        </div>
      </motion.div>
    </footer>
  );
}
