import { ArrowLeft, Mail } from 'lucide-react';
import { POLICIES_DATA, type PolicyPageData } from '../data/policies';

interface PolicyPageProps {
  policy: PolicyPageData;
  onNavigate: (path: string) => void;
}

export function PolicyPage({ policy, onNavigate }: PolicyPageProps) {
  return (
    <main className="mx-auto max-w-[1380px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16 lg:px-12">
      <nav aria-label="Breadcrumb" className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#525252]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="transition-colors hover:text-[#111111]"
        >
          Home
        </a>
        <span className="mx-2 text-[#8a8a8a]">/</span>
        <span className="text-[#111111]">{policy.navLabel}</span>
      </nav>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-28">
            <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#525252]">
              Studio & Policies
            </p>
            <nav aria-label="Policy pages" className="mt-4 flex flex-col border-t border-[rgba(30,30,30,0.12)]">
              {POLICIES_DATA.pages.map((item) => {
                const active = item.slug === policy.slug;
                return (
                  <a
                    key={item.slug}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.path);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`border-b border-[rgba(30,30,30,0.1)] py-3 text-[14px] transition-colors ${
                      active
                        ? 'font-bold text-[#111111]'
                        : 'text-[#525252] hover:text-[#111111]'
                    }`}
                  >
                    {item.navLabel}
                  </a>
                );
              })}
            </nav>

            <div className="mt-8 border-t border-[rgba(30,30,30,0.12)] pt-5 text-[13px] leading-[1.6] text-[#4e4e4e]">
              <p className="font-medium text-[#111111]">Need direct help?</p>
              <a
                href={`mailto:${POLICIES_DATA.email}`}
                className="mt-1.5 inline-flex items-center gap-1.5 break-all text-[#111111] underline underline-offset-4 hover:opacity-70"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{POLICIES_DATA.email}</span>
              </a>
            </div>
          </div>
        </aside>

        <article className="lg:col-span-9">
          <h1 className="max-w-[18ch] text-balance font-display text-[clamp(2.25rem,5vw,3.75rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#111111]">
            {policy.title}
          </h1>

          <p className="mt-5 max-w-[58ch] text-pretty text-[17px] leading-[1.65] text-[#3a3a3a]">
            {policy.lead}
          </p>

          <p className="mt-3 text-[13px] text-[#5c5c5c]">
            Last updated: {POLICIES_DATA.lastUpdated}
          </p>

          {policy.facts.length > 0 && (
            <dl className="mt-10 grid max-w-[680px] grid-cols-1 gap-x-8 gap-y-5 border-y border-[rgba(30,30,30,0.14)] py-7 sm:grid-cols-2">
              {policy.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#5c5c5c]">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 text-[15px] font-medium text-[#111111]">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-12 max-w-[620px] space-y-10">
            {policy.sections.map((section) => (
              <section key={section.heading} className="border-b border-[rgba(30,30,30,0.1)] pb-10 last:border-b-0 last:pb-0">
                <h2 className="text-balance font-display text-[clamp(1.3rem,2.4vw,1.65rem)] font-bold tracking-[-0.02em] text-[#111111]">
                  {section.heading}
                </h2>
                {section.paragraphs?.map((para, idx) => (
                  <p key={idx} className="mt-3.5 text-pretty text-[15px] leading-[1.7] text-[#3a3a3a]">
                    {para}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="mt-4 list-disc space-y-2 pl-5 text-pretty text-[15px] leading-[1.65] text-[#3a3a3a] marker:text-[#666666]">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="mt-14 flex flex-wrap items-center gap-4 border-t border-[rgba(30,30,30,0.14)] pt-8">
            <a
              href="/shop"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/shop');
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#111111] px-6 text-[13px] font-medium uppercase tracking-[0.05em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#f2f2f2]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Browse Shop</span>
            </a>
            <a
              href={`mailto:${POLICIES_DATA.email}`}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#111111] px-6 text-[13px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85"
            >
              <Mail className="h-4 w-4" />
              <span>Email Support</span>
            </a>
          </div>
        </article>
      </div>
    </main>
  );
}
