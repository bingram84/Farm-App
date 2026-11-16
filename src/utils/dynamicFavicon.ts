/**
 * Dynamic Branding, Favicon, Meta & Web Manifest Manager
 * Updates browser tab icons, document titles, OpenGraph metadata,
 * and PWA Web App Manifests in real-time whenever the user updates
 * their Farm Name or Farm Logo in QK Farm Management.
 */

export interface FarmIconConfig {
  type: 'preset' | 'image' | 'text';
  value: string; // preset name (e.g. 'Tractor', 'Wheat', 'Bull'), image URL, or initials string
  bgHex?: string;
  fgHex?: string;
}

const PRESET_EMBLEMS: Record<string, string> = {
  Tractor: '🚜',
  Bull: '🐂',
  Cattle: '🐄',
  Wheat: '🌾',
  Scissors: '✂️',
  Compass: '🧩',
  HeartPulse: '🩺',
  Barn: '🛖',
  Shield: '🛡️',
  Sun: '☀️',
  Tree: '🌲',
  Crown: '👑',
  Mountain: '⛰️'
};

export function updateDynamicFavicon(
  farmName: string,
  iconConfig: FarmIconConfig = { type: 'text', value: 'QK' }
) {
  if (typeof document === 'undefined') return;

  const displayName = farmName.trim() || 'QK Farm';

  // 1. Update Document Title
  document.title = `${displayName} — Farm Operations & Management`;

  // 2. Update Apple Mobile & OpenGraph Meta Tags dynamically
  updateMetaTag('apple-mobile-web-app-title', displayName);
  updateMetaTag('og:title', `${displayName} — Farm Operations & Management`, 'property');
  updateMetaTag('og:description', `${displayName} — Livestock pedigree, rotational grazing, harvest yields, and veterinary records.`, 'property');

  // 3. Render Dynamic High-Res Favicon & PWA Icon Canvas (256x256)
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background Badge Circle / Squircle
  ctx.fillStyle = iconConfig.bgHex || '#0d0f12'; // obsidian dark slate
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  // Accent Ring
  ctx.strokeStyle = iconConfig.fgHex || '#34d399'; // emerald accent
  ctx.lineWidth = 10;
  ctx.stroke();

  const imageSource = (iconConfig.type === 'image' && iconConfig.value)
    ? iconConfig.value
    : (iconConfig.type === 'text' && (iconConfig.value === 'QK' || !iconConfig.value))
    ? '/assets/aistudio/qklabs-logo-precision-hex-1024px__1__5b1b9ea4.png'
    : null;

  if (imageSource) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(128, 128, 110, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, 18, 18, 220, 220);
      ctx.restore();

      const dataUrl = canvas.toDataURL('image/png');
      applyFaviconUrl(dataUrl);
      updateDynamicManifest(displayName, dataUrl);
    };
    img.onerror = () => {
      drawTextFavicon(ctx, displayName);
      const dataUrl = canvas.toDataURL('image/png');
      applyFaviconUrl(dataUrl);
      updateDynamicManifest(displayName, dataUrl);
    };
    img.src = imageSource;
    return;
  }

  if (iconConfig.type === 'preset' && PRESET_EMBLEMS[iconConfig.value]) {
    const emoji = PRESET_EMBLEMS[iconConfig.value];
    ctx.font = '120px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 128, 134);

    const dataUrl = canvas.toDataURL('image/png');
    applyFaviconUrl(dataUrl);
    updateDynamicManifest(displayName, dataUrl);
    return;
  }

  // Draw Initials / Custom Text
  const textValue = (iconConfig.value || displayName).substring(0, 3).toUpperCase();
  drawTextFavicon(ctx, textValue);
  const dataUrl = canvas.toDataURL('image/png');
  applyFaviconUrl(dataUrl);
  updateDynamicManifest(displayName, dataUrl);
}

function drawTextFavicon(ctx: CanvasRenderingContext2D, text: string) {
  ctx.fillStyle = '#34d399'; // emerald accent
  ctx.font = 'bold 96px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 132);
}

function updateMetaTag(name: string, content: string, attributeName: 'name' | 'property' = 'name') {
  let element = document.querySelector(`meta[${attributeName}="${name}"]`) as HTMLMetaElement;
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attributeName, name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function applyFaviconUrl(dataUrl: string) {
  const head = document.head || document.getElementsByTagName('head')[0];

  // Update Standard Favicon
  let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'shortcut icon';
    head.appendChild(link);
  }
  link.type = 'image/png';
  link.href = dataUrl;

  // Update Apple Touch Icon for iOS Safari & Home Screen Shortcuts
  let appleLink: HTMLLinkElement | null = document.querySelector("link[rel='apple-touch-icon']");
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.rel = 'apple-touch-icon';
    head.appendChild(appleLink);
  }
  appleLink.href = dataUrl;
}

/**
 * Dynamically updates or replaces the Web App Manifest blob URL
 * so PWA install prompts & desktop app shortcuts inherit the user's custom Farm Name & Logo!
 */
function updateDynamicManifest(displayName: string, iconDataUrl: string) {
  try {
    const dynamicManifest = {
      id: '/',
      name: `${displayName} Management`,
      short_name: displayName.substring(0, 12),
      description: `${displayName} — Livestock pedigree, rotational grazing, harvest yields, and veterinary records.`,
      theme_color: '#0d0f12',
      background_color: '#090a0d',
      display: 'standalone',
      display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
      orientation: 'any',
      start_url: '/',
      scope: '/',
      categories: ['business', 'productivity', 'utilities'],
      shortcuts: [
        {
          name: `${displayName} Briefing`,
          short_name: 'Briefing',
          description: `Open ${displayName} Daily Briefing`,
          url: '/?tab=dashboard'
        }
      ],
      icons: [
        {
          src: iconDataUrl,
          sizes: '256x256',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: iconDataUrl,
          sizes: '256x256',
          type: 'image/png',
          purpose: 'maskable'
        }
      ]
    };

    const stringified = JSON.stringify(dynamicManifest, null, 2);
    const blob = new Blob([stringified], { type: 'application/manifest+json' });
    const manifestBlobUrl = URL.createObjectURL(blob);

    const manifestLinks = document.querySelectorAll("link[rel='manifest']");
    manifestLinks.forEach(link => {
      (link as HTMLLinkElement).href = manifestBlobUrl;
    });
  } catch (err) {
    console.warn('Could not update dynamic Web App Manifest:', err);
  }
}
