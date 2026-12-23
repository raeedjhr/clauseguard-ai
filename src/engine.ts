import { rules, type Lang, type Pair } from "./rules";
import type { Input } from "./parser";
export type Span = { quote: string; start: number; page: number };
export type Hit = Span & { rule: number; ai?: boolean };
export type Review = Input & {
  id: string;
  name: string;
  time: number;
  hits: Hit[];
  status: Record<string, number>;
  partial: boolean;
  mode: "instant" | "ai" | "fallback";
  kind: number;
};
export const statuses: Pair[] = [
  ["Unchecked", "Belum Semak"],
  ["Negotiate", "Perlu Runding"],
  ["Ask a lawyer", "Tanya Peguam"],
  ["Accepted", "Diterima"],
];
export const key = (h: Hit) => h.start + "-" + h.rule;
export const severity = (h: Hit) => rules[h.rule].level;
export function score(hits: Hit[]) {
  const total = hits.reduce((n, h) => n + [26, 14, 6, 0][severity(h)], 0);
  return Math.round(100 * (1 - Math.exp(-total / 71)));
}
export function kind(text: string) {
  if (
    /freelanc|pekerja bebas|service agreement|perkhidmatan|klien|client|revisions|pindaan tanpa had/i.test(
      text,
    )
  )
    return 2;
  if (/tenan|landlord|rent\b|sewa|tuan rumah/i.test(text)) return 1;
  if (/employ|salary|pekerja|majikan|gaji|probation|percubaan/i.test(text))
    return 0;
  return 3;
}
export function clauses(input: Input) {
  const spans: Span[] = [];
  // Keep offsets in the extracted string, including CRLF and page boundaries.
  const re =
    /(?:[.!?;](?=\s+|$)(?<!\b\d\.)|(?:\r?\n){2,}|\r?\n(?=\s*(?:\d+[.)]|[-•]|[A-Z]{4,}\b)))/g;
  let pos = 0,
    page = 0;
  function add(end: number) {
    while (pos < end) {
      const raw = input.text.slice(pos, Math.min(end, pos + 900));
      const quote = raw.trim(),
        start = pos + raw.indexOf(quote);
      while (page < input.pages.length && input.pages[page] <= start) page++;
      if (quote) spans.push({ quote, start, page });
      pos += raw.length;
    }
  }
  for (const match of input.text.matchAll(re))
    add(match.index + match[0].length);
  add(input.text.length);
  return spans;
}
export function analyze(input: Input) {
  const hits: Hit[] = [];
  let partial = false;
  for (const span of clauses(input)) {
    const s = span.quote.replace(/\s+/g, " ");
    if (s.length >= 895) partial = true;
    for (const [rule, r] of rules.entries()) {
      if (typeof r.test === "function" ? r.test(s) : r.test.test(s)) {
        if (hits.length >= 120) return { hits, partial: true };
        hits.push({ ...span, rule });
      }
    }
  }
  return { hits, partial };
}
export const termNames: Pair[] = [
  ["Term & dates", "Tempoh & tarikh"],
  ["Notice", "Notis"],
  ["Pay & deposits", "Bayaran & deposit"],
  ["Penalties", "Penalti"],
  ["IP ownership", "Pemilikan IP"],
  ["Law & jurisdiction", "Undang-undang & bidang kuasa"],
];
const patterns = [
  /\b(years?|months?|weeks?|days?|tahun|bulan|minggu|hari|sebulan|20\d\d|19\d\d)\b|duration|tempoh|\d+\/\d+\/\d+/,
  /notice|notis/,
  /rm\s?\d|myr|\$|pay|deposit|gaji|bayar|rent\b|sewa|invoice|invois/,
  /penalt|denda|forfeit|hangus|potong|deduct|liquidated damages|dilucut|pampasan/,
  /copyright|intellectual property|\bip\b|hak cipta|harta intelek/,
  /\blaw|jurisdiction|courts?|undang.undang|bidang kuasa|mahkamah/,
];
export function summary(input: Input) {
  const spans = clauses(input);
  const terms = patterns.map((p) =>
    spans.filter((x) => p.test(x.quote.toLowerCase())).map((x) => x.quote),
  );
  const facts = Array.from(
    new Set(
      input.text.match(
        /\b(?:RM|MYR|USD)\s?\d[\d,]*(?:\.\d+)?|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{1,2}\s+[a-zA-Z]{3,10}\s+(?:19|20)\d\d\b|\b(?:\d+|one|two|three|six|twelve|satu|dua|tiga|enam|dua belas)[ -](?:days?|weeks?|months?|years?|hari|minggu|bulan|tahun)\b|\b\d+(?:\.\d+)?%/gi,
      ) ?? [],
    ),
  );
  const roles: string[][] = [[], [], []];
  for (const { quote: q } of spans) {
    const other =
      /\b(employer|company|landlord|client|majikan|syarikat|tuan rumah|klien)\b/i;
    const self = /\b(employee|tenant|freelancer|you|pekerja|penyewa|anda)\b/i;
    const subject =
      q.search(other) < 0
        ? 0
        : q.search(self) < 0 || q.search(other) < q.search(self)
          ? 1
          : 0;
    if (
      /shall|must|required|agrees to|wajib|hendaklah|perlu|mesti/i.test(q) &&
      (other.test(q) || self.test(q))
    ) {
      roles[subject + 1].push(q);
      if (subject) roles[0].push(q);
    } else if (
      /entitled|berhak|may |boleh /i.test(q) &&
      self.test(q) &&
      !subject
    )
      roles[0].push(q);
  }
  return { terms, roles, facts };
}
export function negotiate(hits: Hit[], k: number, l: Lang) {
  const party = [
    ["HR", "Tuan/Puan HR"],
    ["Landlord", "Tuan/Puan Pemilik Rumah"],
    ["Client", "Tuan/Puan Klien"],
    ["there", "Tuan/Puan"],
  ][k][l];
  const questions = Array.from(
    new Set(
      hits.filter((h) => severity(h) < 3).map((h) => rules[h.rule].copy[l][4]),
    ),
  );
  if (!questions.length)
    questions.push(
      l
        ? "Bolehkah kita sahkan bayaran dan syarat penamatan?"
        : "Can we confirm payment and termination terms?",
    );
  const list = questions.map((q, i) => i + 1 + ". " + q).join("\n");
  const email = l
    ? "Subjek — Penjelasan sebelum menandatangani\n\nSalam " +
      party +
      ",\n\nTerima kasih atas draf perjanjian. Sebelum saya tandatangan, mohon penjelasan tentang perkara berikut.\n\n" +
      list +
      "\n\nMohon nyatakan persetujuan kita dalam draf terkini. Terima kasih."
    : "Subject — Clarification before signing\n\nDear " +
      party +
      ",\n\nThank you for sharing the draft. Before I sign, could we clarify the following points?\n\n" +
      list +
      "\n\nPlease reflect our agreement in the revised draft. Thank you.";
  return {
    list,
    email,
    wa:
      (l
        ? "Salam " +
          party +
          ", boleh kita bincangkan perkara ini sebelum saya tandatangan?\n"
        : "Hi " + party + ", could we discuss these points before I sign?\n") +
      list +
      (l ? "\nTerima kasih!" : "\nThank you!"),
  };
}
