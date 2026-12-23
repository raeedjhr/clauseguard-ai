import { useRef, useState, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Settings,
  Sun,
  Moon,
  History,
  FileSearch,
  UploadCloud,
  Text,
  BriefcaseBusiness,
  House,
  PenTool,
  ArrowRight,
  ChevronRight,
  LockKeyhole,
  Scale,
  ShieldCheck,
  X,
  Trash2,
  Pencil,
  FileText,
  Check,
  Layers3,
  KeyRound,
} from "lucide-react";
import { samples, titles } from "./samples";
import { parse, plain, checkText, errors } from "./parser";
import { analyze, kind, type Review, key } from "./engine";
import { gemini, models } from "./gemini";
import { Workspace } from "./workspace";
import type { Lang } from "./rules";
import "./style.css";

const prefix = "clauseguard.v1.";
function read<T>(k: string, f: T): T {
  try {
    return JSON.parse(localStorage.getItem(prefix + k) ?? "null") ?? f;
  } catch {
    return f;
  }
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog aria-labelledby="dialogTitle" onCancel={close} ref={ref}>
      <div className="row mb-5">
        <h2 id="dialogTitle">{title}</h2>
        <button
          className="icon"
          aria-label={
            document.documentElement.lang === "en" ? "Close" : "Tutup"
          }
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function App() {
  const [l, lang] = useState<Lang>(() => read("language", 0));
  const t = (en: string, bm: string) => (l ? bm : en);
  const [dark, theme] = useState(() => read("dark", false));
  const [reviews, history] = useState<Review[]>(() => read("reviews", []));
  const [current, open] = useState<Review>();
  const [modal, show] = useState("");
  const [paste, toggle] = useState(false),
    [draft, write] = useState(""),
    [file, choose] = useState<File>();
  const [err, error] = useState(""),
    [drag, dragging] = useState(false);
  const [secret, setSecret] = useState(""),
    [model, select] = useState(models[0]),
    [tested, test] = useState("");
  const [progress, setProgress] = useState(-1);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [pending, queue] = useState<number>();
  useEffect(() => {
    document.documentElement.lang = l ? "ms" : "en";
    document.documentElement.classList.toggle("dark", dark);
  }, [l, dark]);
  function save(k: string, v: unknown) {
    try {
      localStorage.setItem(prefix + k, JSON.stringify(v));
    } catch {
      error("storage");
    }
  }
  function update(items: Review[]) {
    history(items);
    save("reviews", items);
  }
  function reset() {
    choose(undefined);
    write("");
    error("");
    open(undefined);
    show("");
    toggle(false);
    window.scrollTo(0, 0);
  }
  function pick(f?: File) {
    choose(f);
    error("");
  }
  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setProgress(-1);
    test("");
    show("");
  }
  function request(i?: number) {
    queue(i);
    if (secret.trim()) show("consent");
    else void run(i, false);
  }
  async function run(i: number | undefined, live: boolean) {
    show("");
    error("");
    const c = new AbortController();
    controller.current = c;
    setProgress(1);
    try {
      await new Promise((r) => setTimeout(r, 40));
      const doc =
        i !== undefined
          ? plain(samples[i][l], "sample")
          : paste
            ? plain(draft)
            : file
              ? await parse(file, c.signal, (n) => {
                  if (!c.signal.aborted) setProgress(n);
                })
              : plain("");
      c.signal.throwIfAborted();
      checkText(doc.text);
      setProgress(94);
      await new Promise((r) => setTimeout(r, 35));
      c.signal.throwIfAborted();
      const local = analyze(doc);
      let mode: Review["mode"] = "instant";
      if (live) {
        try {
          const ai = await gemini(secret, model, c.signal, doc);
          mode = "ai";
          local.partial ||= ai.partial;
          for (const h of ai.hits) {
            const same = local.hits.find((a) => key(a) === key(h));
            if (same) same.ai = true;
            else if (local.hits.length < 120) local.hits.push(h);
            else local.partial = true;
          }
        } catch {
          mode = "fallback";
        }
      }
      c.signal.throwIfAborted();
      const review: Review = {
        ...doc,
        ...local,
        mode,
        id: crypto.randomUUID(),
        time: Date.now(),
        status: {},
        kind: i ?? kind(doc.text),
        name:
          i !== undefined
            ? titles[i][l]
            : paste
              ? t("Pasted contract", "Kontrak ditampal")
              : file!.name,
      };
      open(review);
      update([review, ...reviews]);
      choose(undefined);
      write("");
      window.scrollTo(0, 0);
      requestAnimationFrame(() =>
        document.getElementById("reviewTitle")?.focus(),
      );
    } catch (e) {
      if (!c.signal.aborted)
        error(
          e instanceof Error && Object.hasOwn(errors, e.message)
            ? e.message
            : "invalid",
        );
    } finally {
      if (controller.current === c) {
        setProgress(-1);
        controller.current = null;
      }
    }
  }
  function clear() {
    cancel();
    reset();
    setSecret("");
    history([]);
    queue(undefined);
    select(models[0]);
    lang(0);
    theme(false);
    try {
      for (const k of ["language", "dark", "reviews"])
        localStorage.removeItem(prefix + k);
    } catch {
      error("storage");
    }
  }
  const disclaimer = t(
    "For reference and education only. This is not formal legal advice.",
    "Untuk tujuan rujukan & pendidikan sahaja, bukan nasihat guaman rasmi.",
  );
  const settings = t("Settings", "Tetapan"),
    past = t("History", "Sejarah");
  const close = () => {
    if (tested === "busy") cancel();
    show("");
  };
  return (
    <>
      <header>
        <div className="wrap flex items-center gap-2">
          <button className="brand" onClick={reset}>
            <img src={import.meta.env.BASE_URL + "shield.svg"} alt="" />
            ClauseGuard<span>AI</span>
          </button>
          <nav className="flex gap-1">
            <button className="active" onClick={reset}>
              <FileSearch />
              {t("Review", "Semak")}
            </button>
            <button onClick={() => show("history")}>
              <History />
              {past}
            </button>
          </nav>
          <div className="flex gap-1 items-center ml-auto">
            <div className="switch">
              {(["EN", "BM"] as const).map((x, i) => (
                <button
                  key={x}
                  aria-pressed={l === i}
                  onClick={() => {
                    lang(i as Lang);
                    save("language", i);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            <button
              className="icon"
              aria-label={
                dark
                  ? t("Light mode", "Mod cerah")
                  : t("Dark mode", "Mod gelap")
              }
              onClick={() => {
                theme(!dark);
                save("dark", !dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="icon"
              aria-label={settings}
              onClick={() => show("settings")}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {err && (
          <div role="alert" className="alert row">
            {errors[err]?.[l]}
            <button
              onClick={() => error("")}
              aria-label={t("Dismiss", "Tutup")}
            >
              <X />
            </button>
          </div>
        )}
        {current ? (
          <Workspace
            key={current.id}
            r={current}
            l={l}
            reset={reset}
            change={(r) => {
              open(r);
              update(reviews.map((a) => (a.id === r.id ? r : a)));
            }}
            error={error}
          />
        ) : (
          <>
            <div className="row intro">
              <div>
                <h1>{t("Review a contract", "Semak kontrak")}</h1>
                <p>
                  {t(
                    "Check flagged wording against the original text.",
                    "Semak klausa yang ditanda dalam teks asal.",
                  )}
                </p>
              </div>
              <button className="pill" onClick={() => show("settings")}>
                <i />
                {secret.trim()
                  ? t("Gemini · Ask first", "Gemini · Minta izin")
                  : t("Offline mode", "Mod luar talian")}
              </button>
            </div>
            <div className="home">
              <section className="panel intake">
                <h2>
                  <FileText />
                  {t("Your document", "Dokumen anda")}
                </h2>
                <div className="switch tabs">
                  {[
                    t("Upload file", "Muat naik fail"),
                    t("Paste text", "Tampal teks"),
                  ].map((s, i) => (
                    <button
                      key={s}
                      aria-pressed={paste === !!i}
                      onClick={() => {
                        toggle(!!i);
                        error("");
                      }}
                    >
                      {i ? <Text /> : <UploadCloud />}
                      {s}
                    </button>
                  ))}
                </div>
                {paste ? (
                  <label className="block">
                    <textarea
                      aria-label={t("Contract text", "Teks kontrak")}
                      value={draft}
                      placeholder={t(
                        "Paste your contract here…",
                        "Tampal kontrak anda di sini…",
                      )}
                      onChange={(e) => {
                        write(e.target.value);
                        error("");
                      }}
                    />
                    <small>
                      {draft.length.toLocaleString()} / 150,000{" "}
                      {t("characters", "aksara")}
                    </small>
                  </label>
                ) : (
                  <>
                    <input
                      type="file"
                      hidden
                      accept=".pdf,.docx,.txt"
                      ref={input}
                      onChange={(e) => {
                        pick(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      className={"drop " + (drag ? "drag" : "")}
                      onDragOver={(e) => {
                        e.preventDefault();
                        dragging(true);
                      }}
                      onDragLeave={() => dragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        dragging(false);
                        pick(e.dataTransfer.files[0]);
                      }}
                      onClick={() => input.current?.click()}
                    >
                      <span className="cloud">
                        {file ? <Check /> : <UploadCloud />}
                      </span>
                      <strong>
                        {file
                          ? file.name
                          : t(
                              "Choose a contract",
                              "Pilih kontrak",
                            )}
                      </strong>
                      <span className="browse">
                        {file
                          ? t("Choose another file", "Pilih fail lain")
                          : t("or drop it here", "atau lepaskan fail di sini")}
                      </span>
                      <small>
                        PDF, DOCX, TXT · {t("Up to", "Sehingga")} 10 MiB
                      </small>
                    </button>
                  </>
                )}
                {!paste && file && (
                  <button className="remove-file" onClick={() => pick()}>
                    {t("Remove file", "Buang fail")}
                  </button>
                )}
                <button
                  className="primary w-full"
                  disabled={paste ? !draft.trim() : !file}
                  onClick={() => request()}
                >
                  {t("Review contract", "Semak kontrak")}
                  <ArrowRight />
                </button>
                <small className="privacy">
                  <LockKeyhole />
                  {t(
                    "Saved in this browser. Nothing sent without your consent.",
                    "Disimpan dalam pelayar ini. Tiada penghantaran tanpa izin.",
                  )}
                </small>
              </section>
              <section className="panel demos">
                <h2>
                  <Layers3 />
                  {t("Try a sample", "Cuba sampel")}
                </h2>
                <p>
                  {t(
                    "Select a contract to see its clauses.",
                    "Pilih kontrak untuk melihat klausanya.",
                  )}
                </p>
                {[BriefcaseBusiness, House, PenTool].map((Icon, i) => (
                  <button
                    className="sample"
                    key={i}
                    onClick={() => request(i)}
                  >
                    <span className="tile">
                      <Icon />
                    </span>
                    <span>
                      <strong>{titles[i][l]}</strong>
                      <small>
                        {
                          [
                            [
                              "Probation, notice & salary",
                              "Percubaan, notis & gaji",
                            ],
                            [
                              "Deposits, repairs & rent",
                              "Deposit, pembaikan & sewa",
                            ],
                            [
                              "Scope, payments & IP",
                              "Skop, bayaran & hak cipta",
                            ],
                          ][i][l]
                        }
                      </small>
                    </span>
                    <ChevronRight className="ml-auto" />
                  </button>
                ))}
                <small className="privacy">
                  <ShieldCheck />
                  {t(
                    "Fictional examples · No API key required",
                    "Contoh rekaan · Tanpa kunci API",
                  )}
                </small>
              </section>
            </div>
            <details className="limits">
              <summary>
                {t("File limits & privacy", "Had fail & privasi")}
              </summary>
              {t(
                "Text PDFs only, up to 100 pages. No OCR. DOCX body XML up to 4 MiB. UTF-8 TXT. Maximum 150,000 characters. Reviews include original text and are stored unencrypted on this browser origin. Other sites on the same origin may read them. Delete reviews in History.",
                "PDF berteks sehingga 100 halaman. Tiada OCR. XML isi DOCX sehingga 4 MiB. TXT UTF-8. Maksimum 150,000 aksara. Semakan termasuk teks asal disimpan tanpa penyulitan pada asal pelayar ini. Laman pada asal sama boleh membacanya. Padam semakan dalam Sejarah.",
              )}
            </details>
          </>
        )}
        <footer>
          <Scale />
          {disclaimer}
        </footer>
      </main>
      {progress >= 0 && (
        <Modal
          title={
            progress === 94 && secret
              ? t("Reviewing contract", "Menyemak kontrak")
              : t("Processing document", "Memproses dokumen")
          }
          close={cancel}
        >
          <progress
            aria-label={t("Progress", "Kemajuan")}
            value={progress}
            max="100"
          />
          <p role="status">{progress}%</p>
          <button className="outline" onClick={cancel}>
            {t("Cancel", "Batal")}
          </button>
        </Modal>
      )}
      {modal === "settings" && (
        <Modal title={settings} close={close}>
          <h3>
            <KeyRound />
            Google Gemini
          </h3>
          <p>
            {t(
              "Optional. The key lives in memory until you clear it or reload. Test Key sends the key and model to Google, without your document. Each review asks before sending text.",
              "Pilihan. Kunci hanya dalam memori sehingga dipadam atau halaman dimuat semula. Uji Kunci menghantar kunci dan model ke Google tanpa dokumen. Setiap semakan meminta izin sebelum menghantar teks.",
            )}
          </p>
          <label>
            {t("API key", "Kunci API")}
            <input
              type="password"
              autoComplete="off"
              value={secret}
              onChange={(e) => {
                setSecret(e.target.value);
                test("");
              }}
              disabled={tested === "busy"}
            />
          </label>
          <label>
            Model
            <select
              value={model}
              disabled={tested === "busy"}
              onChange={(e) => {
                select(e.target.value);
                test("");
              }}
            >
              {models.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <div className="flex gap-2 flex-wrap">
            <button
              className="outline"
              disabled={!secret.trim() || tested === "busy"}
              onClick={async () => {
                const c = new AbortController();
                controller.current = c;
                test("busy");
                try {
                  await gemini(secret, model, c.signal);
                  if (!c.signal.aborted) test("ok");
                } catch {
                  if (!c.signal.aborted) test("fail");
                }
              }}
            >
              {t("Test Key", "Uji Kunci")}
            </button>
            <button
              className="outline"
              onClick={() => {
                controller.current?.abort();
                setSecret("");
                test("");
              }}
            >
              {t("Clear Key", "Padam Kunci")}
            </button>
          </div>
          <p role="status">
            {tested === "ok"
              ? t("Model accessible", "Model boleh diakses")
              : tested === "busy"
                ? t("Testing…", "Menguji…")
                : tested === "fail"
                  ? t(
                      "Key or model unavailable. Check access and connection.",
                      "Kunci atau model tidak tersedia. Semak akses dan sambungan.",
                    )
                  : ""}
          </p>
          <button className="primary w-full" onClick={close}>
            {t("Done", "Selesai")}
          </button>
          <button
            className="danger mt-4"
            onClick={() => {
              close();
              show("clear");
            }}
          >
            {t("Clear All Data", "Padam Semua Data")}
          </button>
        </Modal>
      )}
      {modal === "consent" && (
        <Modal
          title={t("Send text to Google?", "Hantar teks ke Google?")}
          close={close}
        >
          <p>
            {t(
              "Google Gemini will receive the entire extracted text, including names and confidential terms, your API key, selected model and classification instructions. The file and history stay here. Google’s processing and retention terms apply. Only proceed with permission.",
              "Google Gemini akan menerima keseluruhan teks termasuk nama dan terma sulit, kunci API, model dan arahan pengelasan. Fail dan sejarah kekal di sini. Syarat pemprosesan dan penyimpanan Google terpakai. Teruskan hanya dengan izin.",
            )}
          </p>
          <button
            className="primary w-full"
            onClick={() => run(pending, false)}
          >
            {t("Review offline", "Semak luar talian")}
          </button>
          <button
            className="outline mt-3 w-full"
            onClick={() => run(pending, true)}
          >
            {t("Send this document to Gemini", "Hantar dokumen ini ke Gemini")}
          </button>
        </Modal>
      )}
      {modal === "history" && (
        <Modal title={past} close={close}>
          {!reviews.length && (
            <p>{t("No reviews yet.", "Belum ada semakan.")}</p>
          )}
          {reviews.map((r) => (
            <div key={r.id} className="history">
              <button
                className="text-left grow"
                onClick={() => {
                  reset();
                  open(r);
                }}
              >
                <strong>{r.name}</strong>
                <small>
                  {new Date(r.time).toLocaleString(l ? "ms-MY" : "en-MY")}
                </small>
              </button>
              <button
                aria-label={t("Rename", "Namakan semula")}
                onClick={() => {
                  const name = prompt(t("New name", "Nama baharu"), r.name)
                    ?.trim()
                    .slice(0, 120);
                  if (name) {
                    const item = { ...r, name };
                    update(reviews.map((a) => (a.id === r.id ? item : a)));
                    if (current?.id === r.id) open(item);
                  }
                }}
              >
                <Pencil />
              </button>
              <button
                aria-label={t("Delete", "Padam")}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Delete this local review and text?",
                        "Padam semakan dan teks lokal ini?",
                      ),
                    )
                  ) {
                    update(reviews.filter((a) => a.id !== r.id));
                    if (current?.id === r.id) reset();
                  }
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button className="danger mt-4" onClick={() => show("clear")}>
            {t("Clear All Data", "Padam Semua Data")}
          </button>
        </Modal>
      )}
      {modal === "clear" && (
        <Modal title={t("Clear All Data", "Padam Semua Data")} close={close}>
          <p>
            {t(
              "Remove reviews, extracted text, drafts, settings and key here? Downloads, clipboard, other tabs and copies already sent to Google are outside this control.",
              "Padam semakan, teks, draf, tetapan dan kunci di sini? Muat turun, papan klip, tab lain serta salinan di Google di luar kawalan ini.",
            )}
          </p>
          <button className="danger" onClick={clear}>
            {t("Confirm deletion", "Sahkan pemadaman")}
          </button>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
