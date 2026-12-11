import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true, executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
await page.goto("https://trends.google.com/trends/explore?date=today%205-y&geo=PE&q=dividir%20gastos,gastos%20compartidos", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(15000);
await page.screenshot({ path: "C:\\Users\\Marielsys Martino\\OneDrive\\Desktop\\CODEX\\.codex-tmp\\splitsubs-entrega-integral\\google-trends-peru.png", fullPage: false });
await browser.close();
