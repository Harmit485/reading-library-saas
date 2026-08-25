import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { PublicPageData } from '../lib/types';
import Icon from '../components/Icon';

/**
 * Styled with the "Reading Room" design tokens (paper & ink), but — unlike the rest of the app —
 * this visitor-facing page commits to one look regardless of the viewer's app theme. An owner who
 * previously used the dashboard in dark mode has `dark` persisted on <html>; a marketing page
 * shouldn't half-flip dark for them, so the light token values are pinned on the root wrapper
 * below. That keeps the shared semantic class names (bg-card, text-primary, …) while forcing the
 * intended paper palette. No shared dark overrides leak in.
 */
const LIGHT_TOKENS = {
  '--background': '42 40% 97%',
  '--foreground': '40 12% 13%',
  '--card': '40 40% 98%',
  '--card-foreground': '40 12% 13%',
  '--muted': '40 22% 93%',
  '--muted-foreground': '40 8% 38%',
  '--accent': '40 22% 90%',
  '--accent-foreground': '40 12% 13%',
  '--border': '38 22% 86%',
  '--input': '38 22% 84%',
  '--ring': '158 33% 27%',
  '--primary': '158 33% 27%',
  '--primary-foreground': '42 40% 97%',
  '--success': '148 28% 36%',
  '--warning': '35 55% 48%',
  '--destructive': '0 42% 49%',
  '--destructive-foreground': '42 40% 97%',
  '--ochre': '33 52% 50%',
  '--ochre-foreground': '40 20% 10%',
  colorScheme: 'light',
} as React.CSSProperties;

export default function PublicPage() {
  const { slug = '' } = useParams();
  const [enq, setEnq] = useState({ name: '', mobile: '', email: '', message: '' });

  const page = useQuery({
    queryKey: ['public', slug],
    queryFn: async () => (await api.get<PublicPageData>(`/api/public/${slug}`)).data,
    retry: false,
  });

  const enquire = useMutation({
    mutationFn: async () => api.post(`/api/public/${slug}/enquiry`, enq),
  });

  useEffect(() => {
    document.documentElement.classList.add('scroll-smooth');
    return () => document.documentElement.classList.remove('scroll-smooth');
  }, []);

  // Real tab title + basic local-business structured data for Google — both are client-side only,
  // so they help browsers/search engines but not link-preview crawlers (WhatsApp, Facebook, ...),
  // which don't execute JS. A correct social-share preview needs server-rendered meta tags, which
  // this static SPA build can't provide without a hosting change.
  useEffect(() => {
    if (!page.data) return;
    const lib = page.data.library;
    const previousTitle = document.title;
    document.title = `${lib.name} — Library`;

    const ld = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: lib.name,
      description: lib.about ?? undefined,
      address: lib.address ?? undefined,
      telephone: lib.phone ?? undefined,
      email: lib.email ?? undefined,
      openingHours: lib.timings ?? undefined,
      url: window.location.href,
    };
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify(ld);
    document.head.appendChild(script);

    return () => {
      document.title = previousTitle;
      document.head.removeChild(script);
    };
  }, [page.data]);

  if (page.isLoading) return <Centered>Loading…</Centered>;
  if (page.isError || !page.data) return <Centered>This library page was not found.</Centered>;

  const d = page.data;
  const { library: lib, availability: av } = d;
  const cheapestPrice = d.plans.length > 0 ? Math.min(...d.plans.map((p) => p.price)) : null;
  const aboutPhoto = d.galleryPhotos[1] ?? d.galleryPhotos[0];
  const year = new Date().getFullYear();
  const scarce = av.totalSeats > 0 && av.available > 0 && av.available <= Math.max(2, Math.round(av.totalSeats * 0.15));
  const seatsLabel =
    av.totalSeats === 0
      ? null
      : av.available === 0
        ? 'Currently full — join the waitlist'
        : scarce
          ? `Only ${av.available} seat${av.available === 1 ? '' : 's'} left!`
          : `${av.available} of ${av.totalSeats} seats free`;

  const scrollToEnquiry = (message?: string) => {
    if (message) setEnq((e) => ({ ...e, message }));
    document.getElementById('enquire')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const navLinks = [
    { id: 'about', label: 'About', show: !!lib.about },
    { id: 'amenities', label: 'Amenities', show: lib.amenities.length > 0 || !!lib.timings },
    { id: 'gallery', label: 'Gallery', show: d.galleryPhotos.length > 0 },
    { id: 'plans', label: 'Plans', show: d.plans.length > 0 },
    { id: 'achievers', label: 'Stories', show: d.stories.length > 0 },
    { id: 'contact', label: 'Contact', show: true },
  ].filter((n) => n.show);

  const trustStats = [
    seatsLabel ? { label: seatsLabel, icon: 'members' as const, urgent: scarce || av.available === 0 } : null,
    av.occupied > 0 ? { label: `${av.occupied} studying here right now`, icon: 'dashboard' as const, live: true } : null,
    lib.timings ? { label: lib.timings, icon: 'shifts' as const } : null,
    lib.amenities[0] ? { label: lib.amenities.slice(0, 2).join(' · '), icon: 'check' as const } : null,
    d.stories.length > 0 ? { label: `${d.stories.length}+ success stories`, icon: 'gallery' as const } : null,
  ].filter(Boolean) as { label: string; icon: Parameters<typeof Icon>[0]['name']; urgent?: boolean; live?: boolean }[];

  return (
    <div style={LIGHT_TOKENS} className="paper-grain min-h-screen bg-background pb-16 text-foreground sm:pb-0">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <button onClick={() => scrollTo('home')} className="flex min-w-0 items-center gap-2.5">
            {lib.hasLogo ? (
              <img src={`/api/public/${slug}/logo`} alt={lib.name} className="h-9 w-9 shrink-0 rounded-[10px] object-cover" />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-foreground">
                <Icon name="book" size={18} />
              </span>
            )}
            <span className="min-w-0 leading-tight">
              <span className="font-display block truncate text-lg font-semibold tracking-tight text-foreground">
                {lib.name}
              </span>
              {lib.tagline && (
                <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {lib.tagline}
                </span>
              )}
            </span>
          </button>

          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((n) => (
              <button
                key={n.id}
                onClick={() => scrollTo(n.id)}
                className="ink-link text-sm font-medium text-foreground transition hover:text-primary"
              >
                {n.label}
              </button>
            ))}
          </nav>

          <button
            onClick={() => scrollToEnquiry()}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            Book a seat
            <Icon name="arrowUpRight" size={15} />
          </button>
        </div>
      </header>

      {/* Hero */}
      <section id="home" className="mx-auto max-w-6xl px-5 pt-16 pb-10 sm:px-8 sm:pt-24">
        <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-ochre">
          {[lib.address, lib.tagline].filter(Boolean)[0] ?? 'Reading Library'}
        </p>
        <h1 className="font-display animate-rise mt-5 max-w-4xl text-5xl font-semibold leading-[1.03] tracking-tight sm:text-7xl">
          {lib.name}
        </h1>
        {lib.about && (
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{lib.about}</p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            onClick={() => scrollToEnquiry()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-base font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            Enquire · Book a seat
            <Icon name="arrowUpRight" size={17} />
          </button>
          {d.galleryPhotos.length > 0 && (
            <button
              onClick={() => scrollTo('gallery')}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-6 py-3.5 text-base font-semibold text-foreground transition hover:bg-accent"
            >
              See the space
            </button>
          )}
          {lib.mapsUrl && (
            <a
              href={lib.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="ink-link inline-flex items-center gap-1 px-1 text-base font-semibold text-foreground"
            >
              Get directions <Icon name="arrowUpRight" size={16} />
            </a>
          )}
        </div>

        {/* Info tiles */}
        {trustStats.length > 0 && (
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trustStats.map((s) => (
              <div
                key={s.label}
                className="paper-grain relative flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-sm"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] ${
                    s.urgent ? 'bg-warning/15 text-warning' : 'bg-accent text-primary'
                  }`}
                >
                  {s.live ? (
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
                    </span>
                  ) : (
                    <Icon name={s.icon} size={20} />
                  )}
                </span>
                <p
                  className={`text-sm font-semibold leading-snug ${s.urgent ? 'text-warning' : 'text-foreground'}`}
                >
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* About */}
      {lib.about && (
        <section id="about" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
            <div>
              <Eyebrow>About us</Eyebrow>
              <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Why {lib.name}
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{lib.about}</p>
              {lib.timings && (
                <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                  <Icon name="shifts" size={15} /> {lib.timings}
                </p>
              )}
            </div>
            {aboutPhoto ? (
              <img
                src={`/api/public/${slug}/gallery/${aboutPhoto.id}/photo`}
                alt={aboutPhoto.caption ?? lib.name}
                loading="lazy"
                className="aspect-[4/3] w-full rounded-2xl border border-border object-cover shadow-[var(--shadow-paper-lg)]"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-border bg-muted">
                <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Icon name="book" size={32} />
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Amenities */}
      {(lib.amenities.length > 0 || lib.timings) && (
        <section id="amenities" className="border-y border-border bg-muted/40">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <Eyebrow>Amenities</Eyebrow>
                <h2 className="font-display mt-3 text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
                  Everything you need to sit still and study.
                </h2>
                <p className="mt-4 text-base text-muted-foreground">Small comforts, quietly maintained.</p>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {lib.timings && <FeatureCard icon="shifts" label={lib.timings} />}
                {lib.amenities.map((a) => (
                  <FeatureCard key={a} icon="check" label={a} />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Gallery */}
      {d.galleryPhotos.length > 0 && (
        <section id="gallery" className="py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <Eyebrow>The space</Eyebrow>
            <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              A walk through {lib.name}.
            </h2>
          </div>
          {/* Full-bleed, continuously auto-scrolling strip — the photo list renders twice back
              to back so the loop point is invisible; hover pauses it for a closer look. */}
          <div className="mt-10 overflow-hidden">
            <div className="flex w-max gap-4 animate-marquee-right">
              {[...d.galleryPhotos, ...d.galleryPhotos].map((g, i) => (
                <img
                  key={`${g.id}-${i}`}
                  src={`/api/public/${slug}/gallery/${g.id}/photo`}
                  alt={g.caption ?? lib.name}
                  loading="lazy"
                  className="h-64 w-[24rem] shrink-0 rounded-2xl border border-border object-cover shadow-[var(--shadow-paper)]"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Plans */}
      {d.plans.length > 0 && (
        <section id="plans" className="border-y border-border bg-muted/40">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
            <div className="mx-auto max-w-xl text-center">
              <Eyebrow center>Pricing</Eyebrow>
              <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Simple, honest plans.
              </h2>
              <p className="mt-3 text-base text-muted-foreground">No hidden fees. Choose the shift that fits you.</p>
            </div>
            <div className="mt-12 grid grid-cols-1 items-start gap-5 sm:grid-cols-3">
              {d.plans.map((p) => {
                const best = p.price === cheapestPrice;
                return (
                  <div
                    key={p.name}
                    className={`paper-grain relative flex flex-col rounded-2xl bg-card p-7 shadow-[var(--shadow-paper)] ${
                      best ? 'border-[1.5px] border-primary sm:-mt-2' : 'border border-border'
                    }`}
                  >
                    {best && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-foreground">
                        Best value
                      </span>
                    )}
                    <p className="font-display text-xl font-semibold text-foreground">{p.name}</p>
                    <p className="mt-4 flex items-baseline gap-1.5">
                      <span className="font-display text-4xl font-semibold tabular-nums text-foreground">₹{p.price}</span>
                      <span className="text-sm text-muted-foreground">/ {p.durationDays} days</span>
                    </p>
                    <button
                      onClick={() => scrollToEnquiry(`I'm interested in the ${p.name} plan.`)}
                      className={`mt-6 w-full rounded-xl py-3 text-sm font-semibold transition ${
                        best
                          ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                          : 'border border-border bg-card text-foreground hover:bg-accent'
                      }`}
                    >
                      Choose {p.name}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Stories */}
      {d.stories.length > 0 && (
        <section id="achievers" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-xl text-center">
            <Eyebrow center>Results</Eyebrow>
            <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Our achievers
            </h2>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {d.stories.map((s) => (
              <div
                key={s.id}
                className="paper-grain relative rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-paper)]"
              >
                <p className="font-display text-4xl leading-none text-accent-foreground/20">&ldquo;</p>
                <div className="mt-2 flex gap-4">
                  {s.hasPhoto ? (
                    <img
                      src={`/api/public/${slug}/stories/${s.id}/photo`}
                      alt={s.name}
                      className="h-16 w-16 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-primary">
                      {initials(s.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{s.name}</p>
                    <p className="text-sm font-medium text-primary">
                      {[s.exam, s.rank, s.year].filter(Boolean).join(' · ')}
                    </p>
                    {s.testimonial && (
                      <p className="font-display mt-2 text-sm italic leading-snug text-muted-foreground">{s.testimonial}</p>
                    )}
                    {s.videoUrl && (
                      <a
                        href={s.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="ink-link mt-2 inline-block text-xs font-semibold text-primary"
                      >
                        ▶ Watch story
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contact + enquiry */}
      <section id="contact" className="border-t border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div id="enquire" className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
            <div>
              <Eyebrow>Enquire</Eyebrow>
              <h2 className="font-display mt-3 text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
                Come by for a quiet tour.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
                Tell us how you study and we'll show you the space, the seats currently free, and a plan that fits.
              </p>
              <dl className="mt-7 space-y-3.5 text-sm">
                {lib.address && <ContactRow icon="tenant" label={lib.address} />}
                {lib.phone && <ContactRow icon="leads" label={lib.phone} href={`tel:${lib.phone}`} />}
                {lib.email && <ContactRow icon="notify" label={lib.email} href={`mailto:${lib.email}`} />}
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                {lib.phone && (
                  <a
                    href={whatsAppLink(lib.phone, `Hi, I'm interested in ${lib.name}. Could you share more details?`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-success px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                  >
                    💬 Chat on WhatsApp
                  </a>
                )}
                {lib.mapsUrl && (
                  <a
                    href={lib.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-accent"
                  >
                    Open in Maps <Icon name="arrowUpRight" size={15} />
                  </a>
                )}
              </div>
            </div>

            <div className="paper-grain relative rounded-2xl border border-border bg-card p-7 shadow-[var(--shadow-paper-lg)]">
              <h3 className="font-display text-xl font-semibold text-foreground">Send an enquiry</h3>
              <p className="mt-1 text-sm text-muted-foreground">We reply within a few hours on working days.</p>
              {enquire.isSuccess ? (
                <div className="mt-5 rounded-xl bg-success/15 px-4 py-4 text-sm font-medium text-success">
                  Thanks! We'll get back to you shortly.
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    enquire.mutate();
                  }}
                  className="mt-5 space-y-3"
                >
                  <input
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25"
                    placeholder="Your name"
                    required
                    value={enq.name}
                    onChange={(e) => setEnq({ ...enq, name: e.target.value })}
                  />
                  <input
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25"
                    placeholder="Mobile"
                    required
                    value={enq.mobile}
                    onChange={(e) => setEnq({ ...enq, mobile: e.target.value })}
                  />
                  <input
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25"
                    placeholder="Email (optional)"
                    value={enq.email}
                    onChange={(e) => setEnq({ ...enq, email: e.target.value })}
                  />
                  <textarea
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25"
                    rows={3}
                    placeholder="Tell us a little about what you're preparing for."
                    value={enq.message}
                    onChange={(e) => setEnq({ ...enq, message: e.target.value })}
                  />
                  <button
                    type="submit"
                    disabled={enquire.isPending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                  >
                    {enquire.isPending ? 'Sending…' : 'Send enquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              {lib.hasLogo ? (
                <img src={`/api/public/${slug}/logo`} alt={lib.name} className="h-8 w-8 rounded-[9px] object-cover" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-primary text-primary-foreground">
                  <Icon name="book" size={16} />
                </span>
              )}
              <span className="font-display text-base font-semibold text-foreground">{lib.name}</span>
            </div>
            <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {navLinks.map((n) => (
                <button
                  key={n.id}
                  onClick={() => scrollTo(n.id)}
                  className="ink-link text-sm font-medium text-muted-foreground transition hover:text-foreground"
                >
                  {n.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="mt-8 flex flex-col items-center gap-2 border-t border-border pt-6 text-center sm:flex-row sm:justify-between sm:text-left">
            <p className="text-xs text-muted-foreground">
              © {year} {lib.name}. All rights reserved.
            </p>
            <p className="text-xs text-muted-foreground">Powered by Reading Library</p>
          </div>
        </div>
      </footer>

      {/* Mobile sticky action bar — most visitors to a local business page are on mobile, and
          once they scroll past the hero there's otherwise no persistent way to act. */}
      <div
        className="fixed inset-x-0 bottom-0 z-50 flex border-t border-border bg-background/95 backdrop-blur-lg sm:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {lib.phone && (
          <a
            href={`tel:${lib.phone}`}
            className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-muted-foreground"
          >
            <span aria-hidden>📞</span> Call
          </a>
        )}
        {lib.phone && (
          <a
            href={whatsAppLink(lib.phone, `Hi, I'm interested in ${lib.name}. Could you share more details?`)}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-success"
          >
            <span aria-hidden>💬</span> WhatsApp
          </a>
        )}
        <button
          onClick={() => scrollToEnquiry()}
          className="flex flex-1 flex-col items-center gap-0.5 bg-primary py-2.5 text-xs font-semibold text-primary-foreground"
        >
          <span aria-hidden>✉️</span> Enquire
        </button>
      </div>
    </div>
  );
}

function Eyebrow({ children, center }: { children: string; center?: boolean }) {
  return (
    <p className={`text-[12px] font-semibold uppercase tracking-[0.16em] text-ochre ${center ? 'text-center' : ''}`}>
      {children}
    </p>
  );
}

function FeatureCard({ icon, label }: { icon: Parameters<typeof Icon>[0]['name']; label: string }) {
  return (
    <div className="paper-grain relative rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-paper)] transition hover:-translate-y-0.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-accent text-primary">
        <Icon name={icon} size={19} />
      </span>
      <p className="mt-3 text-sm font-semibold text-foreground">{label}</p>
    </div>
  );
}

function ContactRow({ icon, label, href }: { icon: Parameters<typeof Icon>[0]['name']; label: string; href?: string }) {
  const content = (
    <span className="flex items-center gap-3 text-foreground">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent text-primary">
        <Icon name={icon} size={16} />
      </span>
      {label}
    </span>
  );
  return href ? (
    <a href={href} className="transition hover:text-primary">
      {content}
    </a>
  ) : (
    content
  );
}

/** Meta's wa.me click-to-chat deep link — free, no API/account needed. */
function whatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const withCountryCode = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountryCode}?text=${encodeURIComponent(message)}`;
}

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={LIGHT_TOKENS}
      className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground"
    >
      {children}
    </div>
  );
}
