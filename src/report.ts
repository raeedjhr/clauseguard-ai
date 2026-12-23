import {
  score,
  key,
  severity,
  statuses,
  negotiate,
  type Review,
} from "./engine";
import { rules, levels, type Lang } from "./rules";
export function warning(r: Review, l: Lang) {
  const t = (a: string, b: string) => (l ? b : a);
  return [
    r.mode === "fallback" &&
      t(
        "Gemini failed or returned unverifiable data. Using offline results.",
        "Gemini gagal atau data tidak dapat disahkan. Hasil luar talian digunakan.",
      ),
    r.partial &&
      t(
        "Partial results. Some matches were omitted or long clauses split.",
        "Hasil separa. Beberapa padanan ditinggalkan atau klausa panjang dipecah.",
      ),
    r.missing.length > 0 &&
      t(
        "Incomplete PDF. No text on pages ",
        "PDF tidak lengkap. Tiada teks pada halaman ",
      ) +
        r.missing.join(", ") +
        ".",
    r.format === "docx" &&
      t(
        "DOCX body only. Headers, images and notes may be missing.",
        "Isi DOCX sahaja. Pengepala, imej dan nota mungkin tiada.",
      ),
    r.format === "pdf" &&
      t(
        "PDF text only. Verify reading order and images.",
        "Teks PDF sahaja. Semak susunan bacaan dan imej.",
      ),
    t(
      "Estimates only. Check every clause against the original.",
      "Anggaran sahaja. Semak setiap klausa dengan dokumen asal.",
    ),
  ]
    .filter(Boolean)
    .join(" ");
}
export async function download(r: Review, l: Lang, pdf: boolean) {
  const t = (a: string, b: string) => (l ? b : a);
  const rows: [string, number][] = [
    ["ClauseGuard AI", 20],
    [r.name, 15],
    [t("Risk score", "Skor risiko") + " " + score(r.hits) + "/100", 14],
    [
      t(
        "For education only. Not legal advice.",
        "Untuk pendidikan sahaja. Bukan nasihat guaman.",
      ),
      11,
    ],
    [warning(r, l), 10],
  ];
  for (const h of [...r.hits].sort((a, b) => severity(a) - severity(b))) {
    const [title, why, impact, rewrite, , limit] = rules[h.rule].copy[l];
    rows.push(
      [
        levels[severity(h)][l] +
          " / " +
          title +
          (h.page ? t(" / Page ", " / Halaman ") + h.page : "") +
          (h.ai ? " / Gemini" : ""),
        14,
      ],
      ['"' + h.quote + '"', 10],
      [why + " " + impact, 11],
      [t("Suggested wording - ", "Cadangan - ") + rewrite, 11],
      [t("Uncertainty - ", "Ketidakpastian - ") + limit, 10],
    );
    if (severity(h) < 3) rows.push([statuses[r.status[key(h)] ?? 0][l], 10]);
  }
  rows.push(
    [t("Questions", "Soalan"), 14],
    [negotiate(r.hits, r.kind, l).list, 11],
  );
  let blob: Blob;
  if (pdf) {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    let y = 54,
      n = 0;
    function page() {
      if (n) doc.addPage();
      doc
        .setFont("helvetica", "normal")
        .setFontSize(9)
        .setTextColor("#455679")
        .text("ClauseGuard AI    /    " + ++n, 44, 811);
      y = 54;
    }
    page();
    for (const [s, size] of rows) {
      if (size >= 14 && y > (s === t("Questions", "Soalan") ? 550 : 630))
        page();
      doc
        .setFont("helvetica", size >= 14 ? "bold" : "normal")
        .setFontSize(size);
      const lines: string[] = doc.splitTextToSize(
        s.replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, (c) =>
          /[\u2018\u2019]/.test(c)
            ? "'"
            : /[\u201C\u201D]/.test(c)
              ? '"'
              : /[\u2013\u2014]/.test(c)
                ? "-"
                : "?",
        ),
        495,
      );
      for (const line of lines) {
        if (y > 775) {
          page();
          doc
            .setFont("helvetica", size >= 14 ? "bold" : "normal")
            .setFontSize(size);
        }
        doc.setTextColor(size >= 14 ? "#194dba" : "#23344c").text(line, 44, y);
        y += size * 1.48;
      }
      y += 10;
    }
    blob = doc.output("blob");
  } else {
    const md = rows
      .map(
        ([s, n]) =>
          (n >= 14 ? "## " : "") +
          s.replace(/[\\\x60*_[\]<>#~!|&()]/g, "\\$&").replace(/\n/g, "  \n"),
      )
      .join("\n\n");
    blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ClauseGuard-" + r.id.slice(0, 8) + (pdf ? ".pdf" : ".md");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
