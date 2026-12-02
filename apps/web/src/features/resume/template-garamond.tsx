import { type ResumePayload } from "@repo/contracts";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import type { ComponentType, CSSProperties, ReactNode } from "react";

import {
  AVOID_BREAK,
  Bullets,
  GhostLines,
  Ph,
  SHEET,
  dateRange,
  languageLines,
  showSection,
} from "./template-parts";
import { absoluteUrl } from "./links";
import { labelsFor } from "./ats-template";
import { capitalizeFirst, capitalizeSentences, properName } from "@/lib/display-text";

/**
 * **Garamond** — single column, navy serif, icon contact grid. No photo.
 *
 * Ported from the résumé design in `resume_builder_app`
 * (`apps/web/components/resume/resume-template.tsx` + `resumes/_source/build.py`), which is the
 * authority on its proportions: 24pt name in navy, an italic job title beneath it, a two-column
 * contact grid with icons, then uppercase letter-spaced section headings on a pale rule.
 *
 * ## Listed under **both** conventions, and without a portrait
 *
 * It carries no photo slot at all (`portrait: false` in the registry), so it is correct on a
 * North-American résumé as well as a European CV — which is why it appears in both tabs, as `ats` does.
 * The source design has a circular portrait top-right; it was dropped deliberately on the way in, and
 * nothing else about the layout changed, so the header is simply full-bleed.
 *
 * ## `atsSafe`
 *
 * One column, standard headings, real text, no sidebar. The contact grid is two columns of six short
 * sequential items in DOM order — a visual arrangement of linear content, which a parser reads
 * correctly. Same reasoning as Terracotta's footer.
 *
 * ## Contact links print their address, not their network's name
 *
 * A departure from `PROFILE_LINK_LABEL` ("LinkedIn", "GitHub") and from `contactLines`, which also omits
 * GitHub. The reason that convention exists is a 68mm sidebar where a URL wraps three times; this header
 * is the full width of the page and the source design prints the bare domain, so a printout stays
 * actionable. The scheme is stripped from the visible text and kept in the `href`.
 */
const NAVY = "#2c5070";
const RULE = "#9fb3c8";
const INK = "#232323";
const CONTACT_INK = "#333";

/**
 * EB Garamond, self-hosted by `next/font` in the root layout, falling back to Georgia.
 *
 * The other designed templates take `template-parts`' no-webfont rule, which exists so a sheet is never
 * measured with a fallback face and re-flowed after `window.print()` fires. This one opts out knowingly:
 * the face *is* the design, it is served from our own origin rather than a CDN, and `PrintTrigger`
 * already awaits `document.fonts.ready` before opening the dialog — which is the signal that makes a
 * webfont safe here.
 */
const GARAMOND = "var(--font-eb-garamond), Georgia, 'Times New Roman', serif";

type IconType = ComponentType<{ size?: number; style?: CSSProperties }>;

/** Brand marks: lucide dropped them, so they are inline SVG — and inline SVG prints. */
function GithubMark({ size = 13, style }: { size?: number; style?: CSSProperties }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      style={style}
      aria-hidden
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222 0 1.606-.014 2.898-.014 3.293 0 .322.216.694.825.576C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function LinkedinMark({ size = 13, style }: { size?: number; style?: CSSProperties }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      style={style}
      aria-hidden
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z" />
    </svg>
  );
}

/** The printed form of a link: no scheme, no trailing slash. The `href` keeps both. */
const stripScheme = (v: string): string => v.replace(/^https?:\/\//i, "").replace(/\/$/, "");

export function TemplateGaramond({
  data,
  placeholders: ph = false,
}: {
  data: ResumePayload;
  placeholders?: boolean;
}): ReactNode {
  const t = labelsFor(data);
  const languages = languageLines(data);
  const interests = data.interests.filter((i) => i.trim().length > 0);
  const skills = data.skills.filter(
    (g) => g.heading.trim().length > 0 || g.items.some((i) => i.trim().length > 0),
  );

  return (
    <div
      style={{
        ...SHEET,
        padding: "13mm 15mm 12mm",
        color: INK,
        fontFamily: GARAMOND,
        fontSize: "10.6pt",
        lineHeight: 1.3,
      }}
    >
      <header style={{ marginBottom: "2pt", ...AVOID_BREAK }}>
        <h1 style={{ margin: 0, fontSize: "24pt", fontWeight: 600, color: NAVY, lineHeight: 1.1 }}>
          <Ph value={properName(data.fullName)} label={t.phName} on={ph} />
        </h1>
        {data.title.trim() || ph ? (
          <p style={{ margin: "1pt 0 0", fontSize: "13.5pt", fontStyle: "italic", color: NAVY }}>
            <Ph value={capitalizeFirst(data.title)} label={t.phTitle} on={ph} />
          </p>
        ) : null}
        <ContactGrid data={data} placeholders={ph} />
      </header>

      {showSection(Boolean(data.summary?.trim()), ph) ? (
        <>
          <Heading>{t.summary}</Heading>
          {data.summary?.trim() ? (
            <p style={{ margin: 0, textAlign: "justify" }}>{capitalizeSentences(data.summary)}</p>
          ) : (
            <GhostLines count={4} />
          )}
        </>
      ) : null}

      {showSection(skills.length > 0, ph) ? (
        <>
          <Heading>{t.skills}</Heading>
          {skills.length === 0 ? <GhostLines count={3} /> : null}
          {skills.map((g, i) => {
            const items = g.items.map((s) => s.trim()).filter(Boolean);
            if (items.length === 0) return null;
            return (
              <p key={i} style={{ margin: "1.6pt 0" }}>
                {g.heading.trim() ? (
                  <b style={{ fontWeight: 600 }}>
                    {capitalizeFirst(g.heading)}
                    {data.language === "fr" ? " :" : ":"}{" "}
                  </b>
                ) : null}
                {items.join(", ")}
              </p>
            );
          })}
        </>
      ) : null}

      {showSection(
        data.experiences.some((e) => e.title.trim()),
        ph,
      ) ? (
        <>
          <Heading>{t.experience}</Heading>
          {data.experiences.every((e) => !e.title.trim()) ? <GhostLines count={5} /> : null}
          {data.experiences
            .filter((e) => e.title.trim())
            .map((e, i) => (
              <Entry
                key={i}
                title={capitalizeFirst(e.title)}
                meta={[
                  [e.company, e.companyNote].filter((s) => s?.trim()).join(" "),
                  dateRange(data, e.startDate, e.endDate),
                  e.location ?? "",
                ]}
              >
                <Bullets items={e.bullets} color={INK} size="10.6pt" />
              </Entry>
            ))}
        </>
      ) : null}

      {data.projects.some((p) => p.title.trim()) ? (
        <>
          <Heading>{t.projects}</Heading>
          {data.projects
            .filter((p) => p.title.trim())
            .map((p, i) => (
              <Entry
                key={i}
                title={capitalizeFirst(p.title)}
                meta={[p.technologies ?? ""]}
                links={[p.githubUrl, p.demoUrl]}
              >
                {p.description?.trim() ? (
                  <p style={{ margin: "2pt 0 0" }}>{capitalizeSentences(p.description)}</p>
                ) : null}
                <Bullets items={p.bullets} color={INK} size="10.6pt" />
              </Entry>
            ))}
        </>
      ) : null}

      {showSection(
        data.education.some((e) => e.degree.trim()),
        ph,
      ) ? (
        <>
          <Heading>{t.education}</Heading>
          {data.education.every((e) => !e.degree.trim()) ? <GhostLines count={3} /> : null}
          {data.education
            .filter((e) => e.degree.trim())
            .map((e, i) => (
              <Entry
                key={i}
                title={capitalizeFirst(e.degree)}
                meta={[
                  e.institution ?? "",
                  dateRange(data, e.startDate, e.endDate),
                  e.location ?? "",
                ]}
              >
                {e.detail?.trim() ? (
                  <p style={{ margin: 0 }}>{capitalizeSentences(e.detail)}</p>
                ) : null}
              </Entry>
            ))}
        </>
      ) : null}

      {showSection(languages.length > 0, ph) ? (
        <>
          <Heading>{t.languages}</Heading>
          {languages.length > 0 ? (
            <p style={{ margin: 0 }}>{languages.join(" | ")}</p>
          ) : (
            <GhostLines count={1} />
          )}
        </>
      ) : null}

      {/* European-only field. Shown when it has content — never as a placeholder, since the picker
          files this template under North America and the editor hides the input there. */}
      {interests.length > 0 ? (
        <>
          <Heading>{t.interests}</Heading>
          <p style={{ margin: 0 }}>{interests.map(capitalizeFirst).join(" | ")}</p>
        </>
      ) : null}
    </div>
  );
}

function Heading({ children }: { children: string }): ReactNode {
  return (
    <h2
      style={{
        margin: "9pt 0 3pt",
        paddingBottom: "1pt",
        fontSize: "11.5pt",
        fontWeight: 600,
        letterSpacing: "0.07em",
        textTransform: "uppercase",
        color: NAVY,
        borderBottom: `0.8pt solid ${RULE}`,
        breakAfter: "avoid",
      }}
    >
      {children}
    </h2>
  );
}

/** Bold title, italic grey meta line, then whatever the section puts underneath. */
function Entry({
  title,
  meta,
  links = [],
  children,
}: {
  title: string;
  meta: string[];
  links?: (string | undefined)[];
  children: ReactNode;
}): ReactNode {
  const parts = meta.map((m) => m.trim()).filter(Boolean);
  const hrefs = links.filter((l): l is string => Boolean(l?.trim()));

  return (
    <div style={{ marginTop: "5pt", ...AVOID_BREAK }}>
      <div style={{ breakAfter: "avoid" }}>
        <h3 style={{ margin: 0, fontSize: "11pt", fontWeight: 700 }}>{title}</h3>
        {parts.length > 0 || hrefs.length > 0 ? (
          <p style={{ margin: 0, fontSize: "10pt", fontStyle: "italic", color: "#555" }}>
            {[
              ...parts,
              ...hrefs.map((h) => (
                <a key={h} href={absoluteUrl(h)} style={{ color: NAVY, textDecoration: "none" }}>
                  {stripScheme(h)}
                </a>
              )),
            ].map((node, i) => (
              <span key={i}>
                {i > 0 ? " | " : null}
                {node}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/**
 * Six contact slots in two columns, each with its icon — the one element that distinguishes this design
 * from a plain ruled CV.
 */
function ContactGrid({
  data,
  placeholders: ph,
}: {
  data: ResumePayload;
  placeholders: boolean;
}): ReactNode {
  const t = labelsFor(data);
  const rows: { key: string; icon: IconType; text: string; href?: string }[] = [];

  if (data.email.trim()) {
    rows.push({
      key: "email",
      icon: Mail,
      text: data.email.trim(),
      href: `mailto:${data.email.trim()}`,
    });
  }
  if (data.phone?.trim()) {
    rows.push({
      key: "phone",
      icon: Phone,
      text: data.phone.trim(),
      href: `tel:${data.phone.replace(/[^\d+]/g, "")}`,
    });
  }
  if (data.website?.trim()) {
    rows.push({
      key: "website",
      icon: Globe,
      text: stripScheme(data.website.trim()),
      href: absoluteUrl(data.website.trim()),
    });
  }
  if (data.github?.trim()) {
    rows.push({
      key: "github",
      icon: GithubMark,
      text: stripScheme(data.github.trim()),
      href: absoluteUrl(data.github.trim()),
    });
  }
  if (data.linkedin?.trim()) {
    rows.push({
      key: "linkedin",
      icon: LinkedinMark,
      text: stripScheme(data.linkedin.trim()),
      href: absoluteUrl(data.linkedin.trim()),
    });
  }
  if (data.location?.trim()) {
    rows.push({ key: "location", icon: MapPin, text: capitalizeFirst(data.location.trim()) });
  }

  if (rows.length === 0 && !ph) return null;

  const grid: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    columnGap: "8mm",
    rowGap: "1mm",
    marginTop: "3mm",
    fontSize: "9.8pt",
    color: CONTACT_INK,
  };

  if (rows.length === 0) {
    return (
      <div style={grid} aria-hidden>
        {[t.phEmail, t.phPhone, t.phLocation].map((label) => (
          <span key={label} style={{ opacity: 0.34 }}>
            {label}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div style={grid}>
      {rows.map(({ key, icon: Icon, text, href }) => {
        const inner = (
          <>
            <Icon size={13} style={{ color: NAVY, flexShrink: 0 }} />
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{text}</span>
          </>
        );
        const style: CSSProperties = {
          display: "flex",
          alignItems: "center",
          gap: "2mm",
          color: CONTACT_INK,
          textDecoration: "none",
        };
        return href ? (
          <a key={key} href={href} style={style}>
            {inner}
          </a>
        ) : (
          <span key={key} style={style}>
            {inner}
          </span>
        );
      })}
    </div>
  );
}
