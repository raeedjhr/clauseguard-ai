import { flushSync } from "react-dom";
import { useState, useMemo } from "react";
import {
  ArrowLeft,
  Download,
  Copy,
  FileText,
  Flag,
  ListChecks,
  MessagesSquare,
  ChevronDown,
  Info,
} from "lucide-react";
import { rules, levels, type Lang } from "./rules";
import {
  score,
  summary,
  negotiate,
  severity,
  key,
  termNames,
  statuses,
  type Hit,
  type Review,
} from "./engine";
import { warning, download as exportReport } from "./report";
export function Workspace({
  r,
  l,
  reset,
  change,
  error,
}: {
  r: Review;
  l: Lang;
  reset: () => void;
  change: (r: Review) => void;
  error: (s: string) => void;
}) {
  const t = (en: string, bm: string) => (l ? bm : en);
  const [tab, set] = useState(0),
    [active, focus] = useState(""),
    [copied, notify] = useState("");
  const hits = useMemo(
    () =>
      [...r.hits].sort(
        (a, b) => severity(a) - severity(b) || a.start - b.start,
      ),
    [r.hits],
  );
  const groups = useMemo(
    () =>
      [...new Map([...hits].reverse().map((h) => [h.start, h])).values()].sort(
        (a, b) => a.start - b.start,
      ),
    [hits],
  );
  const data = useMemo(() => summary(r), [r.text]);
  const scripts = negotiate(hits, r.kind, l);
  const risk = score(hits);
  function go(h: Hit, toCard: boolean) {
    flushSync(() => {
      focus(key(h));
      set(0);
    });
    const target = document.getElementById(toCard ? "c" + key(h) : "q" + h.start);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify(t("Copied", "Disalin"));
      setTimeout(() => notify(""), 1800);
    } catch {
      error("copy");
    }
  }
  async function download(pdf: boolean) {
    try {
      await exportReport(r, l, pdf);
    } catch {
      error("invalid");
    }
  }
  const none = t("Not identified", "Tidak dikenal pasti");
  return (
    <>
      <div className="row reviewHead">
        <div>
          <button className="link" onClick={reset}>
            <ArrowLeft />
            {t("New review", "Semakan baharu")}
          </button>
          <h1 id="reviewTitle" tabIndex={-1}>
            {r.name}
          </h1>
        </div>
        <div className="flex gap-2">
          <button className="outline" onClick={() => download(true)}>
            <Download />
            PDF
          </button>
          <button className="outline" onClick={() => download(false)}>
            <Download />
            Markdown
          </button>
        </div>
      </div>
      <section className="panel stats">
        <svg className="gauge" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="42" stroke="var(--line)" />
          <circle
            cx="50"
            cy="50"
            r="42"
            pathLength="100"
            stroke={risk > 69 ? "#eb525a" : risk > 35 ? "#e29927" : "#199874"}
            strokeDasharray={risk + " 100"}
            transform="rotate(-90 50 50)"
          />
        </svg>
        <div>
          <strong className="text-2xl">{risk}/100</strong>
          <div>{t("Risk score", "Skor risiko")}</div>
          <small>
            {r.mode === "ai"
              ? "Gemini + " + t("local rules", "peraturan lokal")
              : t("Offline review", "Semakan luar talian")}
          </small>
        </div>
        <div className="counts">
          {levels.map((level, i) => (
            <div className={"lv" + i} key={i}>
              <b>{hits.filter((h) => severity(h) === i).length}</b>
              {level[l]}
            </div>
          ))}
        </div>
      </section>
      <div role="status" className="note">
        <Info />
        <div>
          {warning(r, l)}{" "}
          <details>
            <summary>
              {t("How to read this review", "Cara membaca semakan")}
            </summary>
            {t(
              "Screening only. A zero score does not imply safety. Critical, high and medium matches add 26, 14 and 6 points before exponential scaling. Fair matches add zero. Rules may miss exceptions or context. AI may invent interpretations even with exact quotes. Statutory references are prompts for independent verification.",
              "Saringan sahaja. Skor sifar tidak menjamin keselamatan. Padanan kritikal, tinggi dan sederhana menambah 26, 14 dan 6 mata sebelum penskalaan eksponen. Padanan wajar tidak menambah mata. Peraturan mungkin terlepas pengecualian atau konteks. AI boleh tersilap tafsir walaupun petikan tepat. Sahkan rujukan undang-undang secara bebas.",
            )}
          </details>
        </div>
      </div>
      <div className="split">
        <section className="panel doc">
          <h2>
            <FileText />
            {t("Source document", "Dokumen asal")}
          </h2>
          <div
            className="scroll original"
            tabIndex={0}
            aria-label={t("Extracted text", "Teks diekstrak")}
          >
            {groups.map((h, i) => {
              const prev = groups[i - 1];
              const matches = hits.filter((a) => a.start === h.start);
              const index = matches.findIndex((a) => key(a) === active);
              return (
                <span key={h.start}>
                  {r.text.slice(
                    prev ? prev.start + prev.quote.length : 0,
                    h.start,
                  )}
                  <button
                    id={"q" + h.start}
                    aria-label={
                      matches
                        .map(
                          (a) =>
                            levels[severity(a)][l] +
                            " " +
                            rules[a.rule].copy[l][0],
                        )
                        .join(", ") +
                      ". " +
                      h.quote
                    }
                    className={
                      "mark lv" + severity(h) + (index >= 0 ? " chosen" : "")
                    }
                    onClick={() =>
                      go(matches[(index + 1) % matches.length], true)
                    }
                  >
                    {h.quote}
                  </button>
                </span>
              );
            })}
            {r.text.slice(
              groups.length
                ? groups.at(-1)!.start + groups.at(-1)!.quote.length
                : 0,
            )}
          </div>
        </section>
        <section className="panel results">
          <div className="tabbar">
            {[Flag, ListChecks, MessagesSquare].map((Icon, i) => (
              <button key={i} aria-pressed={i === tab} onClick={() => set(i)}>
                <Icon />
                {
                  [
                    t("Red flags", "Risiko"),
                    t("Rights & terms", "Hak & terma"),
                    t("Negotiate", "Runding"),
                  ][i]
                }
              </button>
            ))}
          </div>
          <div
            className="scroll"
            tabIndex={0}
            aria-label={t("Review details", "Butiran semakan")}
            key={tab}
          >
            {tab === 0 ? (
              <>
                {!hits.some((h) => severity(h) < 3) && (
                  <p>
                    {t(
                      "No risk patterns matched. Review the source manually.",
                      "Tiada corak risiko dikesan. Semak dokumen secara manual.",
                    )}
                  </p>
                )}
                {hits.map((h) => {
                  const id = key(h),
                    [title, why, impact, rewrite, , limit] =
                      rules[h.rule].copy[l],
                    opened = active === id;
                  return (
                    <article key={id} className={opened ? "opened" : ""}>
                      <button
                        id={"c" + id}
                        className="card"
                        aria-expanded={opened}
                        onClick={() => (opened ? focus("") : go(h, false))}
                      >
                        <span className={"badge lv" + severity(h)}>
                          {levels[severity(h)][l]}
                        </span>
                        {h.page > 0 && (
                          <small>
                            {t("Page", "Halaman")} {h.page}
                          </small>
                        )}
                        {h.ai && <small>Gemini</small>}
                        <ChevronDown className="ml-auto" />
                        <strong>{title}</strong>
                        <q>{h.quote}</q>
                      </button>
                      {opened && (
                        <div className="explain">
                          {[why, impact, rewrite, limit].map((s, i) => (
                            <div key={i}>
                              <strong>
                                {
                                  [
                                    t("Why it matters", "Sebab"),
                                    t("Impact", "Kesan"),
                                    t("Safer rewrite", "Cadangan lebih adil"),
                                    t("Uncertainty", "Ketidakpastian"),
                                  ][i]
                                }
                              </strong>
                              <p>{s}</p>
                            </div>
                          ))}
                          <button className="link" onClick={() => go(h, false)}>
                            {t("Locate clause", "Cari klausa")}
                          </button>
                        </div>
                      )}
                      {severity(h) < 3 && (
                        <select
                          aria-label={t("Status for ", "Status bagi ") + title}
                          value={r.status[id] ?? 0}
                          onChange={(e) =>
                            change({
                              ...r,
                              status: {
                                ...r.status,
                                [id]: Number(e.target.value),
                              },
                            })
                          }
                        >
                          {statuses.map((s, i) => (
                            <option key={i} value={i}>
                              {s[l]}
                            </option>
                          ))}
                        </select>
                      )}
                    </article>
                  );
                })}
              </>
            ) : tab === 1 ? (
              <>
                <p>
                  {t(
                    "Assumes you are the employee, tenant or freelancer. Check the parties and conditions in each excerpt.",
                    "Anda diandaikan pekerja, penyewa atau pekerja bebas. Semak pihak dan syarat setiap petikan.",
                  )}
                </p>
                {data.roles.map((items, i) => (
                  <div key={i}>
                    <h3>
                      {
                        [
                          t("Your rights", "Hak anda"),
                          t("Your obligations", "Tanggungjawab anda"),
                          t(
                            "Other party’s obligations",
                            "Tanggungjawab pihak satu lagi",
                          ),
                        ][i]
                      }
                    </h3>
                    {items.length ? (
                      items.map((s, j) => <p key={j}>{s}</p>)
                    ) : (
                      <p>{none}</p>
                    )}
                  </div>
                ))}
                <h3>{t("Key terms", "Terma utama")}</h3>
                <p>{data.facts.join(" · ")}</p>
                <table>
                  <tbody>
                    {data.terms.map((items, i) => (
                      <tr key={i}>
                        <th>{termNames[i][l]}</th>
                        <td>
                          {items.length
                            ? items.map((s, j) => <p key={j}>{s}</p>)
                            : none}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <>
                <div role="status" className="link">
                  {copied}
                </div>
                {[scripts.list, scripts.wa, scripts.email].map((s, i) => (
                  <div key={i}>
                    <h3>
                      {
                        [
                          t(
                            "Questions before signing",
                            "Soalan sebelum tandatangan",
                          ),
                          "WhatsApp",
                          t("Email", "E-mel"),
                        ][i]
                      }
                    </h3>
                    <p className="whitespace-pre-wrap">{s}</p>
                    <button className="outline mb-5" onClick={() => copy(s)}>
                      <Copy />
                      {
                        [
                          t("Copy questions", "Salin soalan"),
                          t("Copy WhatsApp questions", "Salin soalan WhatsApp"),
                          t("Copy email", "Salin e-mel"),
                        ][i]
                      }
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
