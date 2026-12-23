import axe from "axe-core";
import { chromium } from "playwright";
import { preview } from "vite";
import { jsPDF } from "jspdf";
import Zip from "jszip";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
await mkdir(".qa", { recursive: true });
const server = await preview({
  base: "/clauseguard-ai/",
  preview: { host: "127.0.0.1", port: 4187, strictPort: true },
});
const url = "http://127.0.0.1:4187/clauseguard-ai/";
let browser, p;
const issues = [],
  requests = [],
  calls = [];
try {
  browser = await chromium.launch({
    channel: "chrome", args: ["--auto-open-devtools-for-tabs","--no-proxy-server"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  await context.addInitScript(() => {
    let clip = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (s) => {
          clip = s;
        },
        readText: async () => clip,
      },
    });
  });
  let reply = "invalid";
  await context.route("**/*", async (route) => {
    const req = route.request();
    if (req.url().startsWith(url)) return route.continue();
    if (req.url().startsWith("https://generativelanguage.googleapis.com/")) {
      calls.push(req.method());
      if (reply === "success")
        return route.fulfill({
          json: {
            candidates: [
              {
                finishReason: "STOP",
                content: {
                  parts: [
                    {
                      text: JSON.stringify([
                        {
                          category: "scope",
                          quote:
                            "The client may add tasks outside the scope at no extra charge.",
                        },
                        {
                          category: "termination",
                          quote: "made up text that is missing",
                        },
                      ]),
                    },
                  ],
                },
              },
            ],
          },
        });
      return route.fulfill({
        status: req.method() === "GET" ? 400 : 429,
        json: { error: "fixture" },
      });
    }
    issues.push(req.url());
    return route.abort();
  });
  p = await context.newPage();
  p.setDefaultTimeout(5500);
  let intentional = false;
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !(intentional && /400|429/.test(m.text())))
      issues.push(m.text());
  });
  p.on("response", (r) => {
    requests.push(r.url());
    if (!r.ok() && !intentional) issues.push(r.status() + " " + r.url());
  });
  p.on("requestfailed", (r) => issues.push(r.url()));
  const el = (s) => p.locator(s),
    btn = (name) => p.getByRole("button", { name, exact: true }),
    click = (s) => btn(s).click(),
    txt = () => el("body").innerText();
  const shot = async (name) => {
    if (name.startsWith("390")) {
      if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(axe.source);
      const violations = await p.evaluate(async () =>
        (
          await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
            },
          })
        ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      );
      if (violations.length) issues.push([name, JSON.stringify(violations)]);
    }
    return p.screenshot({ path: ".qa/" + name + ".png" });
  };
  async function layout() {
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow",
    );
    assert(!/undefined|�|Ã¢/.test(await txt()));
    assert(
      await p.evaluate(() =>
        Array.from(document.querySelectorAll("button")).every((b) => {
          const r = b.getBoundingClientRect();
          return !r.width || (r.left >= -1 && r.right <= innerWidth + 1);
        }),
      ),
    );
  }
  assert.equal((await p.goto(url)).status(), 200);
  await el(".home").waitFor();
  await layout();
  await shot("home");
  assert((await p.request.get(url + "shield.svg")).ok());
  for (const lang of ["EN", "BM"]) {
    await click(lang);
    for (let i = 0; i < 3; i++) {
      await el(".sample").nth(i).click();
      await el(".stats").waitFor();
      const counts = await el(".counts b").allTextContents();
      console.log(lang, i, counts, await el(".stats strong").innerText());
      assert.deepEqual(
        counts,
        [
          ["2", "3", "1", "1"],
          ["1", "3", "1", "1"],
          ["2", "3", "1", "1"],
        ][i],
      );
      assert.equal(await el("article").count(), i === 1 ? 6 : 7);
      await layout();
      await el(".card").first().click();
      assert(
        await el(".chosen").evaluate((b) => {
          const box = b.getBoundingClientRect(),
            view = b.closest(".scroll").getBoundingClientRect();
          return box.top >= view.top - 1 && box.bottom <= view.bottom + 1;
        }),
      );
      assert.equal(
        await el(".chosen").innerText(),
        await el(".opened q").innerText(),
      );
      assert(await el(".chosen").evaluate((b) => document.activeElement === b));
      await el(".mark").last().click();
      assert.equal(
        await el(".mark").last().innerText(),
        await el(".opened q").innerText(),
      );
      for (const status of ["1", "3", "0", "2"]) {
        await el("article select").first().selectOption(status);
        assert.equal(await el("article select").first().inputValue(), status);
      }
      for (const j of [1, 2]) {
        await el(".tabbar button").nth(j).click();
        if (j === 1) assert.equal(await el("tr").count(), 6);
        else {
          for (const b of await el(".results .outline").all()) {
            await b.click();
            assert(
              (await p.evaluate(() => navigator.clipboard.readText())).length >
                50,
            );
          }
        }
        await layout();
      }
      await el(".tabbar button").first().click();
      if (i === 0 && lang === "EN") {
        await shot("review");
        for (const format of ["PDF", "Markdown"]) {
          const [file] = await Promise.all([
            p.waitForEvent("download"),
            click(format),
          ]);
          const path = ".qa/" + (format === "PDF" ? "report.pdf" : "report.md");
          await file.saveAs(path);
          const content = await readFile(path);
          assert(content.length > 1000);
          assert(
            content
              .toString()
              .startsWith(format === "PDF" ? "%PDF" : "## ClauseGuard"),
          );
        }
      }
      await el(".reviewHead .link").click();
    }
  }
  assert.equal(calls.length, 0);
  await click("EN");
  await p.reload();
  await click("History");
  assert.equal(await el(".history").count(), 6);
  p.once("dialog", (d) => d.accept("Custom name"));
  await btn("Rename").first().click();
  await el(".history strong").first().click();
  assert.equal(await el("h1").innerText(), "Custom name");
  assert.equal(await el("article select").first().inputValue(), "2");
  await click("History");
  p.once("dialog", (d) => d.accept());
  await btn("Delete").first().click();
  await el(".home").waitFor();
  console.log("persistence, export, navigation OK");
  const clause =
    "The freelancer shall provide unlimited revisions until approval.";
  const pdf = new jsPDF();
  pdf.text("Service agreement for freelance work", 16, 16);
  pdf.addPage();
  pdf.text(clause, 15, 15);
  pdf.addPage();
  const docx = new Zip();
  docx.file(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  docx.file(
    "_rels/.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  docx.file(
    "word/document.xml",
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' +
      clause +
      "</w:t></w:r></w:p></w:body></w:document>",
  );
  async function upload(name, buffer, err) {
    await el("input[type=file]").setInputFiles({
      name,
      mimeType: "application/octet-stream",
      buffer,
    });
    await click("Review contract");
    if (err) {
      await el("[role=alert]").waitFor();
      assert((await txt()).includes(err), await txt());
      return;
    }
    await el(".card").first().waitFor();
    assert.equal(await el(".card q").first().innerText(), clause);
    if (name.endsWith(".pdf")) {
      assert((await txt()).includes("Page 2"));
      assert((await txt()).includes("Incomplete PDF"));
    }
    await click("New review");
  }
  await upload("real.pdf", Buffer.from(pdf.output("arraybuffer")));
  assert(requests.some((u) => /pdf.worker.*mjs/.test(u)));
  await upload("real.docx", await docx.generateAsync({ type: "nodebuffer" }));
  await upload("real.txt", Buffer.from(clause));
  await upload("empty.txt", Buffer.alloc(0), "no readable");
  await upload("huge.txt", Buffer.alloc(10485761), "Limit exceeded");
  await upload("bad.jpg", Buffer.from("x"), "UTF-8");
  await upload(
    "scan.pdf",
    Buffer.from(new jsPDF().output("arraybuffer")),
    "OCR",
  );
  await upload("bad.docx", Buffer.from("broken"), "Cannot read");
  await click("Remove file");
  assert(await el(".primary").first().isDisabled());
  await click("Paste text");
  await el("textarea").fill("   ");
  assert(await el(".primary").first().isDisabled());
  for (const [s, msg] of [
    ["hi", "at least"],
    ["The quick brown fox jumps over the lazy dog twice.", "No clear"],
    ["x".repeat(150001), "Limit exceeded"],
  ]) {
    await el("textarea").fill(s);
    await click("Review contract");
    await el("[role=alert]").waitFor();
    assert((await txt()).includes(msg));
  }
  await el("textarea").fill(clause.repeat(2100));
  await p.clock.install();
  await p.clock.pauseAt(new Date(Date.now() + 1500));
  await click("Review contract");
  await click("Cancel");
  await p.clock.resume();
  await el(".home").waitFor();
  await click("Review contract");
  await el(".stats").waitFor();
  assert((await txt()).includes("Partial results"));
  await click("New review");
  console.log("input cases OK", issues);
  await click("Settings");
  await el("[type=password]").fill("invalid-session-fixture");
  intentional = true;
  await click("Test Key");
  await p.getByText(/Key or model unavailable/).waitFor();
  await click("Done");
  await el(".sample").first().click();
  assert.deepEqual(calls, ["GET"]);
  await click("Review offline");
  await el(".stats").waitFor();
  assert.equal(calls.length, 1);
  await click("New review");
  await el(".sample").first().click();
  await click("Send this document to Gemini");
  await p
    .getByText(/Gemini failed/)
    .first()
    .waitFor();
  assert.deepEqual(calls, ["GET", "POST"]);
  intentional = false;
  reply = "success";
  await click("New review");
  await el(".sample").nth(2).click();
  await click("Send this document to Gemini");
  await el(".stats").waitFor();
  assert((await txt()).includes("Partial results"));
  assert(!(await txt()).includes("made up text"));
  assert(
    !(await p.evaluate(() =>
      JSON.stringify(localStorage).includes("invalid-session-fixture"),
    )),
  );
  await p.reload();
  await click("Settings");
  assert.equal(await el("[type=password]").inputValue(), "");
  await el("[type=password]").fill("temporary");
  await click("Clear Key");
  assert.equal(await el("[type=password]").inputValue(), "");
  await click("Done");
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const mode of ["light", "dark"]) {
      if (mode === "dark") await click("Dark mode");
      await click("BM");
      await layout();
      await click("EN");
      await layout();
      await shot(width + mode);
      await el(".sample").nth(1).focus();
      await p.keyboard.press("Enter");
      await el(".stats").waitFor();
      await el(".card").first().focus();
      await p.keyboard.press("Enter");
      await el(".chosen").waitFor();
      await layout();
      await shot(width + mode + "review");
      for (const b of await el(".tabbar button").all()) {
        await b.click();
        await layout();
      }
      await click("New review");
      if (mode === "dark") await click("Light mode");
    }
  }
  await click("Settings");
  await click("Clear All Data");
  await click("Confirm deletion");
  assert.equal(await p.evaluate(() => localStorage.length), 0);
  assert.deepEqual(issues, []);
  console.log(
    "PASS",
    requests.length,
    "responses, 0 unexpected errors. Mock calls",
    calls,
  );
} catch (e) {
  if (p) {
    console.log(issues, (await p.locator("body").innerText()).slice(0, 550));
    await p.screenshot({ path: ".qa/failure.png" });
  }
  throw e;
} finally {
  await browser?.close();
  await server.close();
}


