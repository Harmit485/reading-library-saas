import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { PublicPageData } from '../lib/types';
import Icon from '../components/Icon';

/**
 * Deliberately does not use the app's shared glass-panel/btn-primary/chip classes: those carry
 * `:root.dark` overrides (see index.css), so a visitor whose browser previously had the dashboard
 * in dark mode would see this public page half-flip dark too. A marketing page commits to one
 * look regardless of the viewer's app theme preference, so every style here is bespoke and
 * light-only — no `dark:` variants, no shared dashboard-chrome classes.
 */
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
  const heroPhoto = d.galleryPhotos[0];
  const aboutPhoto = d.galleryPhotos[1];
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
    <div className="min-h-screen bg-white pb-16 [color-scheme:light] sm:pb-0">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <button onClick={() => scrollTo('home')} className="flex min-w-0 items-center gap-2.5">
            {lib.hasLogo ? (
              <img src={`/api/public/${slug}/logo`} alt={lib.name} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Icon name="book" size={17} />
              </span>
            )}
            <span className="font-display truncate text-lg font-bold tracking-tight text-slate-900">{lib.name}</span>
          </button>

          <nav className="hidden items-center gap-8 md:flex">
            {navLinks.map((n) => (
              <button
                key={n.id}
                onClick={() => scrollTo(n.id)}
                className="text-sm font-medium text-slate-600 transition hover:text-indigo-600"
              >
                {n.label}
              </button>
            ))}
          </nav>

          <button
            onClick={() => scrollToEnquiry()}
            className="shrink-0 rounded-full bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Enquire now
          </button>
        </div>
      </header>

      {/* Hero */}
      <section id="home" className="relative overflow-hidden">
        {heroPhoto ? (
          <>
            <img
              src={`/api/public/${slug}/gallery/${heroPhoto.id}/photo`}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-slate-950/30" />
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(1100px 500px at 15% -10%, rgba(99,102,241,0.14), transparent), radial-gradient(900px 500px at 100% 0%, rgba(20,184,166,0.12), transparent)',
            }}
          />
        )}

        <div
          className={`relative mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32 ${heroPhoto ? 'min-h-[560px] flex items-center' : ''}`}
        >
          <div>
            {lib.tagline && (
              <p
                className={`mb-5 inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold uppercase tracking-wide ${
                  heroPhoto ? 'bg-white/15 text-white backdrop-blur' : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                {lib.tagline}
              </p>
            )}
            <h1
              className={`font-display max-w-3xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl ${
                heroPhoto ? 'text-white' : 'text-slate-900'
              }`}
            >
              {lib.name}
            </h1>
            {lib.about && (
              <p className={`mt-6 max-w-xl text-lg leading-relaxed sm:text-xl ${heroPhoto ? 'text-white/90' : 'text-slate-600'}`}>
                {lib.about}
              </p>
            )}
            <div className="mt-9 flex flex-wrap items-center gap-5">
              <button
                onClick={() => scrollToEnquiry()}
                className="rounded-full bg-indigo-600 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-xl"
              >
                Enquire / book a seat
              </button>
              {lib.mapsUrl && (
                <a
                  href={lib.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`text-base font-semibold ${heroPhoto ? 'text-white' : 'text-slate-700'} hover:underline`}
                >
                  Get directions ↗
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      {trustStats.length > 0 && (
        <section className="border-y border-slate-100 bg-slate-50">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 sm:px-8 md:grid-cols-4">
            {trustStats.map((s) => (
              <div key={s.label} className="flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm ${
                    s.urgent ? 'bg-amber-100 text-amber-700' : 'bg-white text-indigo-600'
                  }`}
                >
                  {s.live ? (
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </span>
                  ) : (
                    <Icon name={s.icon} size={17} />
                  )}
                </span>
                <p className={`text-sm font-semibold leading-snug ${s.urgent ? 'text-amber-700' : 'text-slate-700'}`}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* About */}
      {lib.about && (
        <section id="about" className="bg-white py-20 sm:py-28">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-5 sm:px-8 lg:grid-cols-2">
            <div>
              <Eyebrow>About us</Eyebrow>
              <h2 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Why {lib.name}</h2>
              <p className="mt-5 text-lg leading-relaxed text-slate-600">{lib.about}</p>
              {lib.timings && (
                <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-slate-500">
                  <Icon name="shifts" size={15} /> {lib.timings}
                </p>
              )}
            </div>
            {aboutPhoto ? (
              <img
                src={`/api/public/${slug}/gallery/${aboutPhoto.id}/photo`}
                alt={aboutPhoto.caption ?? lib.name}
                loading="lazy"
                className="aspect-[4/3] w-full rounded-[28px] object-cover shadow-2xl shadow-slate-900/10"
              />
            ) : (
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] bg-gradient-to-br from-indigo-50 via-white to-teal-50">
                <div className="flex h-full items-center justify-center">
                  <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-indigo-600 text-white shadow-xl shadow-indigo-600/20">
                    <Icon name="book" size={32} />
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Amenities */}
      {(lib.amenities.length > 0 || lib.timings) && (
        <section id="amenities" className="bg-slate-50 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-xl text-center mx-auto">
              <Eyebrow center>What's included</Eyebrow>
              <h2 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Made for focused study</h2>
            </div>
            <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {lib.timings && <FeatureCard icon="shifts" label={lib.timings} />}
              {lib.amenities.map((a) => (
                <FeatureCard key={a} icon="check" label={a} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Gallery */}
      {d.galleryPhotos.length > 0 && (
        <section id="gallery" className="bg-white py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <Eyebrow>Take a look</Eyebrow>
            <h2 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Inside the library</h2>
          </div>
          {/* Full-bleed, continuously auto-scrolling strip — the photo list renders twice back
              to back so the loop point is invisible; hover pauses it for a closer look. */}
          <div className="mt-10 overflow-hidden">
            <div className="flex w-max gap-5 animate-marquee-right">
              {[...d.galleryPhotos, ...d.galleryPhotos].map((g, i) => (
                <img
                  key={`${g.id}-${i}`}
                  src={`/api/public/${slug}/gallery/${g.id}/photo`}
                  alt={g.caption ?? lib.name}
                  loading="lazy"
                  className="h-72 w-[26rem] shrink-0 rounded-2xl object-cover shadow-lg shadow-slate-900/10"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Plans */}
      {d.plans.length > 0 && (
        <section id="plans" className="bg-slate-50 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-xl text-center mx-auto">
              <Eyebrow center>Membership</Eyebrow>
              <h2 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Plans that fit your schedule</h2>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {d.plans.map((p) => {
                const best = p.price === cheapestPrice;
                return (
                  <div
                    key={p.name}
                    className={`relative rounded-2xl bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl ${
                      best ? 'ring-2 ring-indigo-600' : 'ring-1 ring-slate-100'
                    }`}
                  >
                    {best && (
                      <span className="absolute -top-3 left-7 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white shadow-md">
                        Best value
                      </span>
                    )}
                    <p className="text-base font-semibold text-slate-900">{p.name}</p>
                    <p className="mt-4 flex items-baseline gap-1.5">
                      <span className="text-4xl font-bold text-slate-900">₹{p.price}</span>
                      <span className="text-sm text-slate-400">/ {p.durationDays} days</span>
                    </p>
                    <button
                      onClick={() => scrollToEnquiry(`I'm interested in the ${p.name} plan.`)}
                      className={`mt-6 w-full rounded-full py-2.5 text-sm font-semibold transition ${
                        best ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
        <section id="achievers" className="bg-white py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-xl text-center mx-auto">
              <Eyebrow center>Results</Eyebrow>
              <h2 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Our achievers</h2>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {d.stories.map((s) => (
                <div key={s.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
                  <p className="font-display text-3xl leading-none text-indigo-200">&ldquo;</p>
                  <div className="mt-2 flex gap-4">
                    {s.hasPhoto ? (
                      <img
                        src={`/api/public/${slug}/stories/${s.id}/photo`}
                        alt={s.name}
                        className="h-16 w-16 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-600">
                        {initials(s.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-sm font-medium text-indigo-600">
                        {[s.exam, s.rank, s.year].filter(Boolean).join(' · ')}
                      </p>
                      {s.testimonial && (
                        <p className="font-display mt-2 text-sm italic leading-snug text-slate-600">{s.testimonial}</p>
                      )}
                      {s.videoUrl && (
                        <a
                          href={s.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          ▶ Watch story
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact + enquiry */}
      <section id="contact" className="bg-slate-50 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="max-w-xl text-center mx-auto">
            <Eyebrow center>Get in touch</Eyebrow>
            <h2 className="font-display mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Visit or enquire</h2>
          </div>
          <div id="enquire" className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-7 shadow-sm ring-1 ring-slate-100">
              <p className="text-lg font-semibold text-slate-900">Visit us</p>
              <dl className="mt-5 space-y-3.5 text-sm">
                {lib.address && <ContactRow emoji="📍" label={lib.address} />}
                {lib.phone && <ContactRow emoji="📞" label={lib.phone} href={`tel:${lib.phone}`} />}
                {lib.email && <ContactRow emoji="✉️" label={lib.email} href={`mailto:${lib.email}`} />}
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                {lib.phone && (
                  <a
                    href={whatsAppLink(lib.phone, `Hi, I'm interested in ${lib.name}. Could you share more details?`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                  >
                    💬 Chat on WhatsApp
                  </a>
                )}
                {lib.mapsUrl && (
                  <a
                    href={lib.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block rounded-full bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                  >
                    Open in Maps ↗
                  </a>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-7 shadow-sm ring-1 ring-slate-100">
              <p className="text-lg font-semibold text-slate-900">Enquire</p>
              {enquire.isSuccess ? (
                <div className="mt-5 rounded-xl bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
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
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition [color-scheme:light] placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                    placeholder="Your name"
                    required
                    value={enq.name}
                    onChange={(e) => setEnq({ ...enq, name: e.target.value })}
                  />
                  <input
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition [color-scheme:light] placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                    placeholder="Mobile"
                    required
                    value={enq.mobile}
                    onChange={(e) => setEnq({ ...enq, mobile: e.target.value })}
                  />
                  <input
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition [color-scheme:light] placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                    placeholder="Email (optional)"
                    value={enq.email}
                    onChange={(e) => setEnq({ ...enq, email: e.target.value })}
                  />
                  <textarea
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition [color-scheme:light] placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                    rows={2}
                    placeholder="Message"
                    value={enq.message}
                    onChange={(e) => setEnq({ ...enq, message: e.target.value })}
                  />
                  <button
                    type="submit"
                    disabled={enquire.isPending}
                    className="w-full rounded-full bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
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
      <footer className="bg-slate-950">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <div className="flex flex-col items-center gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-2.5">
              {lib.hasLogo ? (
                <img src={`/api/public/${slug}/logo`} alt={lib.name} className="h-9 w-9 rounded-lg object-cover" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-white">
                  <Icon name="book" size={17} />
                </span>
              )}
              <span className="font-display text-lg font-bold text-white">{lib.name}</span>
            </div>
            <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {navLinks.map((n) => (
                <button
                  key={n.id}
                  onClick={() => scrollTo(n.id)}
                  className="text-sm font-medium text-slate-400 transition hover:text-white"
                >
                  {n.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="mt-10 flex flex-col items-center gap-2 border-t border-white/10 pt-6 text-center sm:flex-row sm:justify-between sm:text-left">
            <p className="text-xs text-slate-500">
              © {year} {lib.name}. All rights reserved.
            </p>
            <p className="text-xs text-slate-500">Powered by Reading Library</p>
          </div>
        </div>
      </footer>

      {/* Mobile sticky action bar — most visitors to a local business page are on mobile, and
          once they scroll past the hero there's otherwise no persistent way to act. */}
      <div
        className="fixed inset-x-0 bottom-0 z-50 flex border-t border-slate-200 bg-white/95 backdrop-blur-lg sm:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {lib.phone && (
          <a href={`tel:${lib.phone}`} className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-slate-600">
            <span aria-hidden>📞</span> Call
          </a>
        )}
        {lib.phone && (
          <a
            href={whatsAppLink(lib.phone, `Hi, I'm interested in ${lib.name}. Could you share more details?`)}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-emerald-600"
          >
            <span aria-hidden>💬</span> WhatsApp
          </a>
        )}
        <button
          onClick={() => scrollToEnquiry()}
          className="flex flex-1 flex-col items-center gap-0.5 bg-indigo-600 py-2.5 text-xs font-semibold text-white"
        >
          <span aria-hidden>✉️</span> Enquire
        </button>
      </div>
    </div>
  );
}

function Eyebrow({ children, center }: { children: string; center?: boolean }) {
  return (
    <p className={`text-xs font-bold uppercase tracking-widest text-indigo-600 ${center ? 'text-center' : ''}`}>{children}</p>
  );
}

function FeatureCard({ icon, label }: { icon: Parameters<typeof Icon>[0]['name']; label: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:shadow-md">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon name={icon} size={18} />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-800">{label}</p>
    </div>
  );
}

function ContactRow({ emoji, label, href }: { emoji: string; label: string; href?: string }) {
  const content = (
    <span className="flex items-center gap-2 text-slate-600">
      <span>{emoji}</span> {label}
    </span>
  );
  return href ? (
    <a href={href} className="transition hover:text-indigo-600">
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
  return <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500">{children}</div>;
}
