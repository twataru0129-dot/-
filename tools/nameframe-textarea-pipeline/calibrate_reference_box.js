// Calibration script (one-off, not part of the committed test suite):
// measures the REAL rendered box (frameEl.clientWidth/clientHeight) for the
// My Profile name-frame container at 390px viewport, to confirm the
// reference box size used throughout prior investigation rounds (~232px)
// is still accurate, rather than assuming it.
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      const full = path.join(ROOT, p);
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function waitForHomeReady(page) {
  for (let i = 0; i < 5; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(150); continue; }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
  await page.waitForSelector("#screen-top.active", { timeout: 5000 });
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const widths = [360, 390, 820, 1280];
  const results = [];
  for (const vw of widths) {
    const context = await browser.newContext({ viewport: { width: vw, height: 844 } });
    const page = await context.newPage();
    await page.addInitScript((data) => {
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
    }, {
      version: 1, nextSeq: 2, activeProfileId: "p1",
      profiles: [{ id: "p1", name: "テスト名前123456", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
        nameFrameId: "frame_049", backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null, trophyEarnedCount: 0, trophyTotalCount: 0 }],
    });
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_49"); });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(200);
    const box = await page.evaluate(() => {
      const el = document.getElementById("myprofile-name-frame");
      const nameEl = document.getElementById("myprofile-name");
      return el ? { clientWidth: el.clientWidth, clientHeight: el.clientHeight, fontSize: nameEl ? nameEl.style.fontSize : null } : null;
    });
    results.push({ viewport: vw, box });
    await context.close();
  }
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
  server.close();
})();
