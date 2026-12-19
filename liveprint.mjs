import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1240, height: 1754 });
for (const variant of ['student', 'key']) {
  await page.goto(`http://localhost:3007/worksheets-preview?variant=${variant}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.wsp-sheet', { timeout: 15000 });
  await page.waitForFunction(() => document.body.classList.contains('printing-ws'), { timeout: 15000 });
  await new Promise(r => setTimeout(r, 600));
  await page.pdf({ path: `/tmp/live-${variant}.pdf`, format: 'A4', printBackground: true, preferCSSPageSize: true });
  console.log('pdf', variant);
}
await browser.close();
