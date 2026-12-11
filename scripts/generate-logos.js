import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MASTER_IMAGE = path.resolve(__dirname, '../src/assets/images/RiskRule.png');
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const ASSETS_DIR = path.resolve(__dirname, '../src/assets/images');

// Ensure directories exist
if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR, { recursive: true });
if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });

const sizes = [16, 24, 32, 48, 64, 96, 128, 180, 192, 256, 384, 512];

async function generateOgImage() {
  const logoBadge = await sharp(MASTER_IMAGE)
    .resize(84, 84, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png()
    .toBuffer();

  const svgOverlay = `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#E2E8F0" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="85%" cy="15%" r="55%">
      <stop offset="0%" stop-color="#22C55E" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#F8FAFC" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Background canvas -->
  <rect width="1200" height="630" fill="#F8FAFC"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>

  <!-- Soft shadow + main white card -->
  <rect x="64" y="62" width="1072" height="514" rx="28" fill="#0F172A" fill-opacity="0.06"/>
  <rect x="64" y="54" width="1072" height="514" rx="28" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>

  <!-- Top bar inside card -->
  <line x1="64" y1="158" x2="1136" y2="158" stroke="#E2E8F0" stroke-width="1.2"/>

  <!-- Brand title next to composited logo -->
  <text x="202" y="106" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="34" font-weight="700" letter-spacing="-0.8" fill="#0F172A">Risk<tspan fill="#B91C1C">Rule</tspan></text>
  <text x="202" y="132" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="14" font-weight="600" letter-spacing="1.4" fill="#64748B">TRADING JOURNAL &amp; ANALYTICS</text>

  <!-- Domain pill -->
  <rect x="898" y="84" width="194" height="42" rx="21" fill="#ECFDF5" stroke="#10B981" stroke-opacity="0.35" stroke-width="1.2"/>
  <circle cx="922" cy="105" r="5" fill="#22C55E"/>
  <text x="938" y="111" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="17" font-weight="600" fill="#047857">www.riskrule.in</text>

  <!-- Main hero headline -->
  <text x="108" y="242" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="56" font-weight="700" letter-spacing="-1.6" fill="#0F172A">See what shapes</text>
  <text x="108" y="308" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="56" font-weight="700" letter-spacing="-1.6" fill="#047857">your trading results.</text>

  <!-- Subtitle -->
  <text x="108" y="366" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="23" font-weight="400" fill="#475569">Import broker fills, track net P&amp;L after charges, enforce daily risk limits,</text>
  <text x="108" y="400" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="23" font-weight="400" fill="#475569">and debrief every trading session with Lunar AI.</text>

  <!-- Feature pills row -->
  <rect x="108" y="454" width="232" height="66" rx="14" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.2"/>
  <text x="128" y="482" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="0.8" fill="#64748B">BROKER IMPORTS</text>
  <text x="128" y="505" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="600" fill="#0F172A">Dhan · Angel One · Delta</text>

  <rect x="358" y="454" width="234" height="66" rx="14" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.2"/>
  <text x="378" y="482" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="0.8" fill="#64748B">RISK DISCIPLINE</text>
  <text x="378" y="505" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="600" fill="#0F172A">Daily Limits &amp; Rules</text>

  <rect x="610" y="454" width="236" height="66" rx="14" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.2"/>
  <text x="630" y="482" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="0.8" fill="#64748B">AI COACH</text>
  <text x="630" y="505" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="600" fill="#0F172A">Lunar AI &amp; Market Flow</text>

  <!-- Green primary CTA badge -->
  <rect x="866" y="454" width="226" height="66" rx="14" fill="#22C55E"/>
  <text x="979" y="494" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="18" font-weight="700" fill="#0F172A">Start Free Journal →</text>
</svg>`.trim();

  await sharp(Buffer.from(svgOverlay))
    .composite([{ input: logoBadge, left: 104, top: 64 }])
    .flatten({ background: '#F8FAFC' })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, 'og-image.png'));
  console.log('Generated og-image.png (1200x630)');
}

async function generateAssets() {
  console.log('Starting asset generation...');
  
  try {
    // 1. Generate Favicon SVG (embedding base64 of high-res PNG for perfect vector-container rendering)
    const base64png = (await sharp(MASTER_IMAGE).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()).toString('base64');
    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <image href="data:image/png;base64,${base64png}" width="512" height="512" />
</svg>`;
    fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.svg'), svgContent);
    fs.writeFileSync(path.join(ASSETS_DIR, 'logo.svg'), svgContent);
    console.log('Generated favicon.svg & logo.svg');

    // 2. Generate standard sizes for WebP and PNG
    for (const size of sizes) {
      // Create PNG
      await sharp(MASTER_IMAGE)
        .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(PUBLIC_DIR, `icon-${size}x${size}.png`));
      
      // Create WebP (Highly optimized)
      await sharp(MASTER_IMAGE)
        .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 100, lossless: true })
        .toFile(path.join(PUBLIC_DIR, `icon-${size}x${size}.webp`));
        
      console.log(`Generated ${size}x${size} PNG & WebP`);
    }

    // 3. Apple Touch Icon
    await sharp(MASTER_IMAGE)
      .resize(180, 180, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));
    console.log('Generated apple-touch-icon.png');

    // 4. Open Graph Image (1200x630 branded RiskRule preview card)
    await generateOgImage();

    // 5. Generate Primary Logo for UI
    await sharp(MASTER_IMAGE)
      .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 100, lossless: true })
      .toFile(path.join(ASSETS_DIR, 'logo-primary.webp'));
    console.log('Generated logo-primary.webp');
    
    // 6. Generate Favicon ICO using png-to-ico (16, 32, 48)
    const buf = await pngToIco([
      path.join(PUBLIC_DIR, 'icon-16x16.png'),
      path.join(PUBLIC_DIR, 'icon-32x32.png'),
      path.join(PUBLIC_DIR, 'icon-48x48.png')
    ]);
    fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), buf);
    console.log('Generated favicon.ico');

    console.log('All assets generated successfully!');
  } catch (error) {
    console.error('Error generating assets:', error);
  }
}

if (process.argv.includes('--og-only')) {
  generateOgImage().catch((error) => {
    console.error('Error generating og-image.png:', error);
    process.exit(1);
  });
} else {
  generateAssets();
}
