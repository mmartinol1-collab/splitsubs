const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const output = path.join(__dirname, '..', 'Entregables', 'Capturas app');
fs.mkdirSync(output, { recursive: true });

const shot = async (page, name) => {
  await page.evaluate(() => {
    document.querySelector('#pwa-help')?.remove();
    const cleanupStyle = document.createElement('style');
    cleanupStyle.textContent = '[style*="position: fixed"], iframe { display: none !important; }';
    document.head.appendChild(cleanupStyle);
    for (const element of document.querySelectorAll('*')) {
      const node = element;
      if (node instanceof HTMLElement && node.innerText.trim() === '⚡') node.remove();
      if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight) node.scrollTop = 0;
    }
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(output, name), fullPage: false });
};

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  });
  const context = await browser.newContext({
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'es-PE',
    colorScheme: 'light',
  });
  const page = await context.newPage();
  await page.goto(process.env.SPLITSUBS_URL || 'http://127.0.0.1:8081', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('text=Compartir es fácil.', { timeout: 120000 });
  await shot(page, '01-bienvenida.png');

  await page.getByText('Crear mi perfil local', { exact: true }).click();
  await page.getByPlaceholder('Tu nombre').fill('Marielsys');
  await shot(page, '02-crear-perfil.png');
  await page.getByText('Guardar mi perfil', { exact: true }).click();
  await page.waitForSelector('text=Hola, Marielsys');

  await page.getByText('Crear grupo', { exact: true }).click();
  await page.getByText('＋', { exact: true }).first().click();
  await page.getByText('Netflix', { exact: true }).last().click();
  await page.getByPlaceholder('Ej. 59.90').fill('59.90');
  await page.getByPlaceholder('Ej. 4').fill('4');
  await shot(page, '03-nueva-suscripcion.png');
  await page.getByText('Crear suscripción', { exact: true }).click();
  await page.waitForSelector('text=Netflix');
  await page.getByText('‹', { exact: true }).click();
  await page.waitForSelector('text=Mis suscripciones');
  await shot(page, '04-inicio-con-suscripcion.png');

  await page.getByText('Netflix', { exact: true }).click();
  await page.waitForSelector('text=Código del grupo');
  await shot(page, '05-detalle-suscripcion.png');
  await page.getByText('‹', { exact: true }).click();

  await page.getByRole('tab', { name: 'Salidas' }).click();
  await page.waitForSelector('text=La cuenta, clara.');
  await shot(page, '06-salidas.png');

  const newOuting = page.getByText(/Dividir una nueva cuenta|Nueva salida|Crear salida/, { exact: false }).first();
  if (await newOuting.count()) {
    await newOuting.click();
    await page.waitForSelector('text=La boleta');
    await page.getByLabel('Nombre de la salida').fill('Cena con amigos');
    await page.getByLabel('Plato o bebida 1').fill('Lomo saltado');
    await page.getByLabel('Cantidad').fill('1');
    await page.getByLabel('Importe de la línea (S/)').fill('32.00');
    await page.getByRole('checkbox').click();
    await shot(page, '07-boleta-y-consumos.png');
  }

  console.log(`Capturas creadas en: ${output}`);
  console.log((await page.locator('body').innerText()).slice(0, 2500));
  await browser.close();
})();
