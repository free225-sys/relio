/* eslint-env node */
/**
 * Dessin du logo RELIO (R dont la jambe est un arc) et de toutes ses images.
 * Usage, avec Playwright installé : node scripts/logo.js
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const NIGHT = '#20263C', INK = '#131B2B', MIST = '#8490AC', SLATE = '#4D5B7A', WHITE = '#FFFFFF';
const root = path.join(__dirname, '..', 'assets');
const font = (w, name) =>
  `@font-face{font-family:J;font-weight:${w};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(__dirname, `../node_modules/@expo-google-fonts/plus-jakarta-sans/${name}`)).toString('base64')})}`;

/** Le tracé occupe 224 × 294 sur une grille de 512, centré en (261, 256). */
const mark = (r, leg) =>
  `<g fill="none" stroke-width="58" stroke-linecap="round" stroke-linejoin="round"><path d="M252 282a92 92 0 0 1 92 92" stroke="${leg}"/><path d="M178 374V138h84a72 72 0 0 1 0 144h-84" stroke="${r}"/></g>`;
/** `height` : hauteur du R, en part de l'image. */
const svg = (size, height, r, leg, bg = '', radius = 0) => {
  const k = (height * 512) / 294;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512" style="display:block">${bg ? `<rect width="512" height="512" rx="${radius * 512}" fill="${bg}"/>` : ''}<g transform="translate(256 256) scale(${k}) translate(-261 -256)">${mark(r, leg)}</g></svg>`;
};

const graphic = `<div style="width:1024px;height:500px;position:relative;overflow:hidden;background:linear-gradient(${NIGHT},${INK});font-family:J">
<div style="position:absolute;left:760px;top:-140px;width:400px;height:400px;border-radius:50%;background:#2C344D"></div>
<div style="position:absolute;left:88px;top:150px">${svg(200, 0.57, WHITE, '#B9C1D4', SLATE, 0.25)}</div>
<div style="position:absolute;left:344px;top:156px;color:#fff;font-weight:800;font-size:88px;line-height:104px;letter-spacing:-2px">RELIO</div>
<div style="position:absolute;left:344px;top:262px;color:#E6E7E4;font-weight:500;font-size:35px;line-height:46px">Budget, dépenses et épargne</div>
<div style="position:absolute;left:344px;top:312px;color:${MIST};font-weight:500;font-size:28px;line-height:40px">Hors ligne · Budgets · Objectifs · Analyse</div></div>`;

const files = {
  'icon.png': svg(1024, 0.57, WHITE, MIST, NIGHT),
  'store/icon-512.png': svg(512, 0.57, WHITE, MIST, NIGHT),
  'android-icon-foreground.png': svg(1024, 0.39, WHITE, MIST),
  'android-icon-monochrome.png': svg(1024, 0.39, WHITE, WHITE),
  'splash-icon.png': svg(512, 0.57, NIGHT, MIST, WHITE, 0.32),
  'favicon.png': svg(48, 0.62, WHITE, MIST, NIGHT, 0.25),
  'logo-light.png': svg(384, 0.57, WHITE, MIST),
  'logo-dark.png': svg(384, 0.57, NIGHT, MIST),
  'store/feature-graphic.png': graphic,
};

(async () => {
  fs.writeFileSync(path.join(root, 'logo.svg'), svg(512, 0.57, WHITE, MIST, NIGHT));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 1100 } });
  const fonts = font(800, '800ExtraBold/PlusJakartaSans_800ExtraBold.ttf') + font(500, '500Medium/PlusJakartaSans_500Medium.ttf');
  for (const [file, html] of Object.entries(files)) {
    await page.setContent(`<style>${fonts}body{margin:0}</style><div id="x" style="display:inline-block;vertical-align:top">${html}</div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#x').screenshot({ path: path.join(root, file), omitBackground: true });
  }
  await browser.close();
})();
