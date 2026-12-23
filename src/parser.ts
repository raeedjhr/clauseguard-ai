import type { Pair } from "./rules";
export const errors: Record<string, Pair> = {
  empty: [
    "This file has no readable text. Add text or choose another file.",
    "Fail ini tiada teks yang boleh dibaca. Tambah teks atau pilih fail lain.",
  ],
  large: [
    "Limit exceeded. Use up to 10 MiB, 100 PDF pages, 4 MiB of DOCX body XML and 150,000 characters.",
    "Had dilepasi. Gunakan sehingga 10 MiB, 100 halaman PDF, 4 MiB XML isi DOCX dan 150,000 aksara.",
  ],
  format: [
    "Choose a text PDF, DOCX or UTF-8 TXT file.",
    "Pilih PDF berteks, DOCX atau TXT UTF-8.",
  ],
  scan: [
    "No PDF text layer found. Run OCR locally first or paste the text.",
    "Lapisan teks PDF tidak ditemui. Gunakan OCR secara lokal dahulu atau tampal teks.",
  ],
  invalid: [
    "Cannot read this file. Check for damage, encryption or an incorrect file extension.",
    "Fail tidak dapat dibaca. Semak kerosakan, penyulitan atau sambungan fail.",
  ],
  short: [
    "Enter at least 40 characters including a contract clause.",
    "Masukkan sekurang-kurangnya 40 aksara termasuk klausa kontrak.",
  ],
  other: [
    "No clear contract terms found. Include payment, duties or termination terms.",
    "Terma kontrak tidak jelas. Sertakan bayaran, tugas atau syarat penamatan.",
  ],
  storage: [
    "Browser storage unavailable or full. Changes are temporary.",
    "Storan pelayar penuh atau tidak tersedia. Perubahan hanya sementara.",
  ],
  copy: [
    "Clipboard unavailable. Select and copy the text manually.",
    "Papan klip tidak tersedia. Pilih dan salin teks secara manual.",
  ],
};
export function checkText(text: string) {
  if (text.length > 150000) throw Error("large");
  if (!text.trim()) throw Error("empty");
  if (text.trim().length < 40) throw Error("short");
  if (
    !/agreement|contract|shall|must|payment|invoice|employ|tenant|rent |landlord|deposit|cagaran|security sum|client|freelanc|copyright|liability|indemn|salary|notice|terminat|revisions|perjanjian|kontrak|hendaklah|wajib|mesti|bayaran|invois|pekerja|majikan|sewa|tuan rumah|klien|hak cipta|liabiliti|gaji|notis|penamatan|pindaan/i.test(
      text,
    )
  )
    throw Error("other");
}
export interface Input {
  text: string;
  pages: number[];
  missing: number[];
  format: string;
}
export function plain(text: string, format = "txt"): Input {
  return { text, pages: [], missing: [], format };
}
export function xmlText(xml: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error("invalid");
  const tree = new DOMParser().parseFromString(xml, "application/xml");
  if (
    tree.querySelector("parsererror") ||
    tree.documentElement.localName !== "document"
  )
    throw Error("invalid");
  return Array.from(tree.getElementsByTagNameNS("*", "p"), (p) =>
    Array.from(p.getElementsByTagNameNS("*", "t"), (n) => n.textContent).join(
      "",
    ),
  ).join("\n");
}
export async function parse(
  file: File,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (!file.size) throw Error("empty");
  if (file.size > 10485760) throw Error("large");
  if (!ext || !["txt", "pdf", "docx"].includes(ext)) throw Error("format");
  progress(3);
  const data = await file.arrayBuffer();
  signal.throwIfAborted();
  progress(12);
  if (ext === "txt") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    if (text.includes("\0")) throw Error("invalid");
    return plain(text);
  }
  if (ext === "docx") {
    const { default: Zip } = await import("jszip");
    const body = (await Zip.loadAsync(data)).file("word/document.xml");
    if (!body) throw Error("invalid");
    const xml = await new Promise<string>((resolve, reject) => {
      let size = 0;
      const parts: Uint8Array[] = [];
      const stream = (
        body as typeof body & {
          internalStream(
            type: "uint8array",
          ): import("jszip").JSZipStreamHelper<Uint8Array>;
        }
      ).internalStream("uint8array");
      stream
        .on("data", (part, meta) => {
          size += part.length;
          if (size > 4194304 || signal.aborted) {
            stream.pause();
            reject(Error("large"));
            return;
          }
          parts.push(part);
          progress(12 + Math.floor(meta.percent * 0.75));
        })
        .on("error", reject)
        .on("end", () => {
          try {
            const bytes = new Uint8Array(size);
            let offset = 0;
            for (const part of parts) {
              bytes.set(part, offset);
              offset += part.length;
            }
            resolve(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
          } catch {
            reject(Error("invalid"));
          }
        })
        .resume();
    });
    return plain(xmlText(xml), "docx");
  }
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  signal.throwIfAborted();
  const task = pdf.getDocument({
    data,
    useWorkerFetch: false,
    disableFontFace: true,
    useSystemFonts: true,
  });
  const cancel = () => {
    void task.destroy().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 100) throw Error("large");
    const result = plain("", "pdf");
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : ""))
        .join("")
        .trim();
      if (!text) result.missing.push(i);
      if (i > 1) result.text += "\n\n";
      result.pages.push(result.text.length);
      result.text += text;
      if (result.text.length > 150000) throw Error("large");
      progress(12 + Math.floor((80 * i) / doc.numPages));
      page.cleanup();
    }
    if (!result.text.trim()) throw Error("scan");
    return result;
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!signal.aborted) await task.destroy();
  }
}
