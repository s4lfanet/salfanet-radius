"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import {
  GUIDES,
  SETUP_STEPS,
  GLOSSARY,
  APPS,
  APPS_NOTE,
  TROUBLESHOOTING,
} from "@/lib/guides/admin-guides";
import { GuideBody } from "@/components/admin/PageGuide";

/**
 * Pusat Panduan: the first-time setup order, then the guide of every admin
 * page grouped like the sidebar. The same guides open from the Panduan
 * button on each page.
 */
export default function GuideHubPage() {
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const match = (text: string) => text.toLowerCase().includes(q);

  const groups = useMemo(() => {
    const found = q
      ? GUIDES.filter(
          (g) =>
            match(g.title) ||
            match(g.summary) ||
            g.steps.some(match) ||
            (g.notes ?? []).some(match),
        )
      : GUIDES;
    const bySection = new Map<string, typeof GUIDES>();
    for (const g of found)
      bySection.set(g.section, [...(bySection.get(g.section) ?? []), g]);
    return [...bySection.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const troubles = q
    ? TROUBLESHOOTING.filter((t) => match(t.problem) || t.check.some(match))
    : TROUBLESHOOTING;
  const terms = q
    ? GLOSSARY.filter((g) => match(g.term) || match(g.meaning))
    : GLOSSARY;
  const apps = q
    ? APPS.filter((a) => match(a.name) || match(a.detail) || match(a.forWho))
    : APPS;
  const noResult =
    q !== "" &&
    groups.length === 0 &&
    troubles.length === 0 &&
    terms.length === 0 &&
    apps.length === 0;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
          Pusat Panduan
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Urutan menyiapkan Salfanet Radius dari awal, jalan keluar untuk
          masalah umum, arti istilah, dan cara memakai setiap halaman. Panduan
          halaman yang sedang dibuka juga bisa dibuka dari tombol Panduan di
          bilah atas.
        </p>
      </div>

      <label className="relative block w-full sm:max-w-md">
        <span className="sr-only">Cari di semua panduan</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari di semua panduan, mis. isolir, voucher, router"
          className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </label>

      {q === "" && (
        <section
          aria-labelledby="setup-heading"
          className="rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <h2
            id="setup-heading"
            className="text-base font-semibold text-foreground"
          >
            Mulai di sini: urutan setup
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Kerjakan berurutan. Langkah berikutnya bergantung pada langkah
            sebelumnya, misalnya pelanggan baru bisa login setelah router dan
            FreeRADIUS tersambung.
          </p>
          <ol className="mt-4 space-y-4">
            {SETUP_STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-3">
                <span
                  aria-hidden
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground tabular-nums"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {step.detail}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {step.links.map((l) => (
                      <Link
                        key={l.href}
                        href={l.href}
                        className="inline-flex min-h-[36px] items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {l.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {troubles.length > 0 && (
        <section aria-labelledby="trouble-heading" className="space-y-3">
          <div>
            <h2
              id="trouble-heading"
              className="text-base font-semibold text-foreground"
            >
              Masalah umum
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Periksa berurutan dari atas. Klik masalahnya untuk melihat
              langkahnya.
            </p>
          </div>
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {troubles.map((t) => (
              <details key={t.problem} className="group">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0">{t.problem}</span>
                  <span
                    aria-hidden
                    className="mt-0.5 text-muted-foreground transition-transform group-open:rotate-90"
                  >
                    ›
                  </span>
                </summary>
                <div className="space-y-3 px-4 pb-4 pt-1">
                  <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
                    {t.check.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ol>
                  {t.link && (
                    <Link
                      href={t.link.href}
                      className="inline-flex min-h-[36px] items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {t.link.label}
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {apps.length > 0 && (
        <section aria-labelledby="apps-heading" className="space-y-3">
          <div>
            <h2
              id="apps-heading"
              className="text-base font-semibold text-foreground"
            >
              Aplikasi Android
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{APPS_NOTE}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {apps.map((a) => (
              <li
                key={a.name}
                className="rounded-xl border border-border bg-card p-4"
              >
                <p className="text-sm font-semibold text-foreground">
                  {a.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  Untuk: {a.forWho}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {a.detail}
                </p>
              </li>
            ))}
          </ul>
          <Link
            href="/admin/download-apk"
            className="inline-flex min-h-[36px] items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Buka Aplikasi Android
          </Link>
        </section>
      )}

      {terms.length > 0 && (
        <section aria-labelledby="glossary-heading" className="space-y-3">
          <div>
            <h2
              id="glossary-heading"
              className="text-base font-semibold text-foreground"
            >
              Arti istilah
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Istilah teknis yang sering muncul di panel.
            </p>
          </div>
          <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {terms.map((g) => (
              <div
                key={g.term}
                className="px-4 py-3 sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4"
              >
                <dt className="text-sm font-medium text-foreground">
                  {g.term}
                </dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-muted-foreground sm:mt-0">
                  {g.meaning}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-labelledby="pages-heading" className="space-y-4">
        {groups.length > 0 && (
          <div>
            <h2
              id="pages-heading"
              className="text-base font-semibold text-foreground"
            >
              Panduan per halaman
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Klik judul untuk membuka langkah-langkahnya.
            </p>
          </div>
        )}

        {noResult && (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Tidak ada panduan yang cocok dengan &quot;{query}&quot;.
          </p>
        )}

        {groups.map(([section, guides]) => (
          <div key={section}>
            <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
              {section}
            </h3>
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {guides.map((g) => (
                <details
                  key={g.path}
                  className="group"
                  open={query.trim().length > 0 && guides.length <= 3}
                >
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {g.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground group-open:hidden">
                        {g.summary}
                      </p>
                    </div>
                    <span
                      aria-hidden
                      className="mt-0.5 text-muted-foreground transition-transform group-open:rotate-90"
                    >
                      ›
                    </span>
                  </summary>
                  <div className="space-y-4 px-4 pb-4 pt-1">
                    <GuideBody guide={g} />
                    <Link
                      href={g.path}
                      className="inline-flex min-h-[40px] items-center rounded-xl ao-gradient-primary px-4 text-sm font-medium text-white hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      Buka {g.title}
                    </Link>
                  </div>
                </details>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
