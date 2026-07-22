import QRCode from 'qrcode';

// ==========================================================================
// DOM SELECTORS
// ==========================================================================
const form = document.getElementById('generator-form');
const ssidInput = document.getElementById('wifi-ssid');
const passwordInput = document.getElementById('wifi-password');
const securityInput = document.getElementById('wifi-security');
const hiddenCheckbox = document.getElementById('wifi-hidden');
const togglePasswordBtn = document.getElementById('toggle-password-btn');

const themeRadios = document.getElementsByName('theme');
const colorPresetRadios = document.getElementsByName('color-preset');
const customColorControls = document.getElementById('custom-color-controls');
const colorBgInput = document.getElementById('color-bg');
const colorAccentInput = document.getElementById('color-accent');
const colorTextInput = document.getElementById('color-text');

const cardTitleInput = document.getElementById('card-title');
const cardSubtitleInput = document.getElementById('card-subtitle');
const cardIconRadios = document.getElementsByName('card-icon');
const printLayoutRadios = document.getElementsByName('print-layout');

const rememberSettingsCheckbox = document.getElementById('remember-settings');
const rememberPasswordCheckbox = document.getElementById('remember-password');
const passwordWarning = document.getElementById('password-security-warning');

const resetBtn = document.getElementById('reset-btn');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const printSheetBtn = document.getElementById('print-sheet-btn');
const downloadPngBtn = document.getElementById('download-qr-png');
const downloadSvgBtn = document.getElementById('download-qr-svg');

const printWorkspace = document.getElementById('print-workspace');
const sheetRenderTarget = document.getElementById('sheet-render-target');
const layoutIndicator = document.getElementById('layout-indicator');

// Storage keys
const STORAGE_PREFIX = 'wifi_qr_';
const KEYS = {
  theme: 'theme',
  preset: 'preset',
  colorBg: 'color_bg',
  colorAccent: 'color_accent',
  colorText: 'color_text',
  title: 'title',
  subtitle: 'subtitle',
  icon: 'icon',
  layout: 'layout',
  rememberSettings: 'remember_settings',
  rememberPassword: 'remember_password',
  ssid: 'ssid',
  password: 'password',
  security: 'security',
  hidden: 'hidden'
};

// Curated Palette Definitions
const PRESET_PALETTES = {
  'forest-sage': { bg: '#f4f6f0', accent: '#2d5a27', text: '#2d5a27' },
  'midnight-cream': { bg: '#faf8f5', accent: '#1a2a3a', text: '#1a2a3a' },
  'terracotta-sand': { bg: '#f7f2ea', accent: '#c9623b', text: '#c9623b' },
  'charcoal-snow': { bg: '#ffffff', accent: '#222222', text: '#222222' },
  'sunset-grad': { bg: 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)', accent: '#333333', text: '#333333' }
};

// Icon Classes mapping
const ICON_MAP = {
  wifi: 'wifi',
  home: 'home',
  coffee: 'coffee',
  heart: 'heart',
  leaf: 'leaf'
};

// Global QR canvas data store for PNG download
let qrCanvasInstance = null;

// ==========================================================================
// INITIALIZATION & EVENT BINDINGS
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  // Load settings from storage
  loadSettings();
  
  // Attach event listeners
  setupListeners();
  
  // Initial render
  renderSheet();
  
  // Initialize Lucide icons on dashboard chrome
  if (window.lucide) {
    window.lucide.createIcons();
  }
});

function setupListeners() {
  // Credentials change
  [ssidInput, passwordInput, securityInput, hiddenCheckbox].forEach(el => {
    el.addEventListener('input', renderSheet);
  });
  
  // Password Visibility
  togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
  
  // Theme & Preset change
  form.querySelectorAll('input[name="theme"]').forEach(radio => {
    radio.addEventListener('change', renderSheet);
  });
  
  form.querySelectorAll('input[name="color-preset"]').forEach(radio => {
    radio.addEventListener('change', handlePresetChange);
  });
  
  [colorBgInput, colorAccentInput, colorTextInput].forEach(el => {
    el.addEventListener('input', () => {
      if (getSelectedValue('color-preset') === 'custom') {
        renderSheet();
      }
    });
  });

  // Custom Info changes
  [cardTitleInput, cardSubtitleInput].forEach(el => {
    el.addEventListener('input', renderSheet);
  });
  
  form.querySelectorAll('input[name="card-icon"]').forEach(radio => {
    radio.addEventListener('change', renderSheet);
  });
  
  // Layout changes
  form.querySelectorAll('input[name="print-layout"]').forEach(radio => {
    radio.addEventListener('change', handleLayoutChange);
  });

  // Security warning toggle
  rememberPasswordCheckbox.addEventListener('change', handleRememberPasswordChange);

  // Storage buttons
  resetBtn.addEventListener('click', resetToDefaults);
  saveSettingsBtn.addEventListener('click', saveSettings);
  printSheetBtn.addEventListener('click', () => window.print());
  
  // Download buttons
  downloadPngBtn.addEventListener('click', downloadQrPng);
  downloadSvgBtn.addEventListener('click', downloadQrSvg);
}

// ==========================================================================
// CORE LOGIC - WI-FI ESCAPING & QR CREATION
// ==========================================================================

/**
 * Escapes strings based on ZXing rules for Wi-Fi configurations:
 * Backslashes, semicolons, colons, commas, and double quotes must be escaped.
 */
function escapeWifiString(val) {
  if (!val) return '';
  return val.replace(/\\/g, '\\\\')
            .replace(/;/g, '\\;')
            .replace(/:/g, '\\:')
            .replace(/,/g, '\\,')
            .replace(/"/g, '\\"');
}

/**
 * Generates the standardized WIFI connection string
 */
function buildWifiString() {
  const ssid = ssidInput.value || 'Home Wi-Fi';
  const password = passwordInput.value || '';
  const security = securityInput.value;
  const isHidden = hiddenCheckbox.checked;

  let wifiStr = `WIFI:S:${escapeWifiString(ssid)};T:${security};`;
  if (security !== 'nopass') {
    wifiStr += `P:${escapeWifiString(password)};`;
  }
  if (isHidden) {
    wifiStr += `H:true;`;
  }
  wifiStr += ';';
  return wifiStr;
}

// ==========================================================================
// RENDER SYSTEM
// ==========================================================================

function handlePresetChange() {
  const preset = getSelectedValue('color-preset');
  if (preset === 'custom') {
    customColorControls.classList.remove('hidden');
  } else {
    customColorControls.classList.add('hidden');
  }
  renderSheet();
}

function handleLayoutChange() {
  const layout = getSelectedValue('print-layout');
  
  // Reset format classes on workspace
  printWorkspace.className = 'print-workspace-page';
  
  if (layout === 'poster') {
    printWorkspace.classList.add('format-poster');
    layoutIndicator.textContent = 'Full-Page Poster (A4/Letter)';
  } else if (layout === 'tent') {
    printWorkspace.classList.add('format-tent');
    layoutIndicator.textContent = 'Foldable Standing Tent Card';
  } else if (layout === 'grid') {
    printWorkspace.classList.add('format-grid');
    layoutIndicator.textContent = 'Multi-Card Grid (4 per page)';
  }
  
  renderSheet();
}

function getSelectedValue(name) {
  const element = form.querySelector(`input[name="${name}"]:checked`);
  return element ? element.value : null;
}

/**
 * Main render function called whenever any input changes
 */
function renderSheet() {
  const layout = getSelectedValue('print-layout');
  const theme = getSelectedValue('theme');
  const preset = getSelectedValue('color-preset');
  
  // Resolve colors
  let bg, accent, text;
  if (preset === 'custom') {
    bg = colorBgInput.value;
    accent = colorAccentInput.value;
    text = colorTextInput.value;
  } else {
    const palette = PRESET_PALETTES[preset] || PRESET_PALETTES['forest-sage'];
    bg = palette.bg;
    accent = palette.accent;
    text = palette.text;
  }

  // Construct Wifi details to show
  const ssid = ssidInput.value || 'Home Wi-Fi';
  const password = passwordInput.value || '(No Password)';
  const security = securityInput.value;
  
  const title = cardTitleInput.value || 'Welcome';
  const subtitle = cardSubtitleInput.value || 'Scan to connect to our home network';
  const icon = getSelectedValue('card-icon');
  
  // Clear target
  sheetRenderTarget.innerHTML = '';
  
  // Build template structure
  if (layout === 'poster') {
    const cardEl = createCardElement(theme, title, subtitle, icon, ssid, password, security, bg, accent, text);
    sheetRenderTarget.appendChild(cardEl);
    generateCardQr(cardEl.querySelector('.qr-canvas'), accent);
    
  } else if (layout === 'tent') {
    // Top upside down greeting panel
    const backPanel = document.createElement('div');
    backPanel.className = 'tent-back-panel';
    backPanel.style.fontFamily = theme === 'classic-cozy' || theme === 'forest-retreat' ? "'Playfair Display', Georgia, serif" : "'Outfit', sans-serif";
    backPanel.style.transform = 'rotate(180deg)';
    
    // Add text rotation decoration
    backPanel.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; gap: 0.5rem;">
        <i data-lucide="home" style="width: 36px; height: 36px; stroke: ${accent}; opacity: 0.8;"></i>
        <span style="font-size: 1.6rem; font-weight: 700; color: ${accent};">Make Yourself at Home</span>
        <span style="font-size: 0.85rem; opacity: 0.6; font-style: italic;">We're glad you're here!</span>
      </div>
    `;
    
    const cardEl = createCardElement(theme, title, subtitle, icon, ssid, password, security, bg, accent, text);
    
    sheetRenderTarget.appendChild(backPanel);
    sheetRenderTarget.appendChild(cardEl);
    
    generateCardQr(cardEl.querySelector('.qr-canvas'), accent);
    
  } else if (layout === 'grid') {
    // Generate 4 cards
    for (let i = 0; i < 4; i++) {
      const cardEl = createCardElement(theme, title, subtitle, icon, ssid, password, security, bg, accent, text);
      sheetRenderTarget.appendChild(cardEl);
      generateCardQr(cardEl.querySelector('.qr-canvas'), accent);
    }
  }
  
  // Initialize Lucide icons on the newly rendered components
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/**
 * Creates a card element based on active configurations
 */
function createCardElement(theme, title, subtitle, iconName, ssid, password, security, bg, accent, text) {
  const card = document.createElement('div');
  card.className = `wifi-card theme-${theme}`;
  
  // Set custom properties for local styling overrides
  card.style.setProperty('--card-bg', bg);
  card.style.setProperty('--card-accent', accent);
  card.style.setProperty('--card-text', text);
  
  // Card header icon section
  let iconHtml = '';
  if (iconName !== 'none' && ICON_MAP[iconName]) {
    iconHtml = `
      <div class="card-header-icon">
        <i data-lucide="${ICON_MAP[iconName]}"></i>
      </div>
    `;
  }
  
  // Format SSID and Password for display (obscure if needed, hide password if empty)
  const displayPwd = security === 'nopass' ? 'Open Network' : password;
  
  card.innerHTML = `
    ${iconHtml}
    <h3 class="card-title">${escapeHTML(title)}</h3>
    <p class="card-subtitle">${escapeHTML(subtitle)}</p>
    
    <div class="card-qr-container">
      <canvas class="qr-canvas"></canvas>
    </div>
    
    <div class="card-credentials">
      <div class="cred-row">
        <span class="cred-label">Network Name (SSID):</span>
        <span class="cred-val">${escapeHTML(ssid)}</span>
      </div>
      <div class="cred-row">
        <span class="cred-label">Password:</span>
        <span class="cred-val">${escapeHTML(displayPwd)}</span>
      </div>
    </div>
  `;
  
  return card;
}

/**
 * Renders QR code on the target canvas inside the card
 */
function generateCardQr(canvasElement, accentColor) {
  if (!canvasElement) return;
  
  const wifiString = buildWifiString();
  
  QRCode.toCanvas(canvasElement, wifiString, {
    width: 170,
    margin: 1,
    color: {
      dark: accentColor || '#000000',
      light: '#ffffff'
    },
    errorCorrectionLevel: 'H'
  }, (error) => {
    if (error) console.error('QR code generation error:', error);
    
    // Store first rendering canvas instance globally for simple export reference
    if (canvasElement === document.querySelector('.qr-canvas')) {
      qrCanvasInstance = canvasElement;
    }
  });
}

// ==========================================================================
// EXPORTING AND UTILITIES
// ==========================================================================

function togglePasswordVisibility() {
  const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
  passwordInput.setAttribute('type', type);
  
  const eyeIcon = togglePasswordBtn.querySelector('i');
  if (type === 'text') {
    eyeIcon.setAttribute('data-lucide', 'eye-off');
  } else {
    eyeIcon.setAttribute('data-lucide', 'eye');
  }
  
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function handleRememberPasswordChange() {
  if (rememberPasswordCheckbox.checked) {
    passwordWarning.classList.remove('hidden');
  } else {
    passwordWarning.classList.add('hidden');
  }
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

/**
 * Download stylized QR code as PNG image
 */
function downloadQrPng() {
  if (!qrCanvasInstance) {
    alert('QR code not generated yet.');
    return;
  }
  
  const ssid = ssidInput.value || 'Home_Wi-Fi';
  const cleanName = ssid.replace(/[^a-zA-Z0-9]/g, '_');
  
  const link = document.createElement('a');
  link.download = `wifi_qr_${cleanName}.png`;
  link.href = qrCanvasInstance.toDataURL('image/png');
  link.click();
}

/**
 * Generate and download QR code as clean SVG file
 */
function downloadQrSvg() {
  const wifiString = buildWifiString();
  const preset = getSelectedValue('color-preset');
  
  let accentColor = '#000000';
  if (preset === 'custom') {
    accentColor = colorAccentInput.value;
  } else {
    const palette = PRESET_PALETTES[preset] || PRESET_PALETTES['forest-sage'];
    accentColor = palette.accent;
  }
  
  QRCode.toString(wifiString, {
    type: 'svg',
    width: 256,
    margin: 1,
    color: {
      dark: accentColor,
      light: '#ffffff'
    },
    errorCorrectionLevel: 'H'
  }, (err, svgString) => {
    if (err) {
      console.error(err);
      return;
    }
    
    const ssid = ssidInput.value || 'Home_Wi-Fi';
    const cleanName = ssid.replace(/[^a-zA-Z0-9]/g, '_');
    
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `wifi_qr_${cleanName}.svg`;
    link.click();
    
    // Cleanup URL object
    setTimeout(() => URL.revokeObjectURL(url), 100);
  });
}

// ==========================================================================
// STORAGE MANAGEMENT (PERSISTENCE)
// ==========================================================================

function saveSettings() {
  const rememberConfig = rememberSettingsCheckbox.checked;
  const rememberPass = rememberPasswordCheckbox.checked;
  
  // Store remembering settings choices
  localStorage.setItem(STORAGE_PREFIX + KEYS.rememberSettings, rememberConfig);
  localStorage.setItem(STORAGE_PREFIX + KEYS.rememberPassword, rememberPass);

  if (rememberConfig) {
    localStorage.setItem(STORAGE_PREFIX + KEYS.theme, getSelectedValue('theme'));
    localStorage.setItem(STORAGE_PREFIX + KEYS.preset, getSelectedValue('color-preset'));
    localStorage.setItem(STORAGE_PREFIX + KEYS.colorBg, colorBgInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.colorAccent, colorAccentInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.colorText, colorTextInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.title, cardTitleInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.subtitle, cardSubtitleInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.icon, getSelectedValue('card-icon'));
    localStorage.setItem(STORAGE_PREFIX + KEYS.layout, getSelectedValue('print-layout'));
  } else {
    // Clear styles settings
    Object.values(KEYS).forEach(k => {
      if (k !== KEYS.rememberSettings && k !== KEYS.rememberPassword && k !== KEYS.ssid && k !== KEYS.password && k !== KEYS.security && k !== KEYS.hidden) {
        localStorage.removeItem(STORAGE_PREFIX + k);
      }
    });
  }

  if (rememberPass) {
    localStorage.setItem(STORAGE_PREFIX + KEYS.ssid, ssidInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.password, passwordInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.security, securityInput.value);
    localStorage.setItem(STORAGE_PREFIX + KEYS.hidden, hiddenCheckbox.checked);
  } else {
    // Clear credentials settings
    localStorage.removeItem(STORAGE_PREFIX + KEYS.ssid);
    localStorage.removeItem(STORAGE_PREFIX + KEYS.password);
    localStorage.removeItem(STORAGE_PREFIX + KEYS.security);
    localStorage.removeItem(STORAGE_PREFIX + KEYS.hidden);
  }
  
  alert('Configuration settings saved successfully!');
}

function loadSettings() {
  const rememberConfig = localStorage.getItem(STORAGE_PREFIX + KEYS.rememberSettings) === 'true';
  const rememberPass = localStorage.getItem(STORAGE_PREFIX + KEYS.rememberPassword) === 'true';

  rememberSettingsCheckbox.checked = rememberConfig;
  rememberPasswordCheckbox.checked = rememberPass;

  if (rememberConfig) {
    const savedTheme = localStorage.getItem(STORAGE_PREFIX + KEYS.theme);
    if (savedTheme) setRadioValue('theme', savedTheme);

    const savedPreset = localStorage.getItem(STORAGE_PREFIX + KEYS.preset);
    if (savedPreset) {
      setRadioValue('color-preset', savedPreset);
      if (savedPreset === 'custom') {
        customColorControls.classList.remove('hidden');
      }
    }

    const savedBg = localStorage.getItem(STORAGE_PREFIX + KEYS.colorBg);
    if (savedBg) colorBgInput.value = savedBg;

    const savedAccent = localStorage.getItem(STORAGE_PREFIX + KEYS.colorAccent);
    if (savedAccent) colorAccentInput.value = savedAccent;

    const savedText = localStorage.getItem(STORAGE_PREFIX + KEYS.colorText);
    if (savedText) colorTextInput.value = savedText;

    const savedTitle = localStorage.getItem(STORAGE_PREFIX + KEYS.title);
    if (savedTitle !== null) cardTitleInput.value = savedTitle;

    const savedSubtitle = localStorage.getItem(STORAGE_PREFIX + KEYS.subtitle);
    if (savedSubtitle !== null) cardSubtitleInput.value = savedSubtitle;

    const savedIcon = localStorage.getItem(STORAGE_PREFIX + KEYS.icon);
    if (savedIcon) setRadioValue('card-icon', savedIcon);

    const savedLayout = localStorage.getItem(STORAGE_PREFIX + KEYS.layout);
    if (savedLayout) {
      setRadioValue('print-layout', savedLayout);
      // Synchronize workspace visual size boundaries
      printWorkspace.className = 'print-workspace-page';
      if (savedLayout === 'poster') {
        printWorkspace.classList.add('format-poster');
        layoutIndicator.textContent = 'Full-Page Poster (A4/Letter)';
      } else if (savedLayout === 'tent') {
        printWorkspace.classList.add('format-tent');
        layoutIndicator.textContent = 'Foldable Standing Tent Card';
      } else if (savedLayout === 'grid') {
        printWorkspace.classList.add('format-grid');
        layoutIndicator.textContent = 'Multi-Card Grid (4 per page)';
      }
    }
  }

  if (rememberPass) {
    const savedSsid = localStorage.getItem(STORAGE_PREFIX + KEYS.ssid);
    if (savedSsid) ssidInput.value = savedSsid;

    const savedPassword = localStorage.getItem(STORAGE_PREFIX + KEYS.password);
    if (savedPassword) passwordInput.value = savedPassword;

    const savedSecurity = localStorage.getItem(STORAGE_PREFIX + KEYS.security);
    if (savedSecurity) securityInput.value = savedSecurity;

    const savedHidden = localStorage.getItem(STORAGE_PREFIX + KEYS.hidden) === 'true';
    hiddenCheckbox.checked = savedHidden;
    
    passwordWarning.classList.remove('hidden');
  }
}

function setRadioValue(name, value) {
  const radio = form.querySelector(`input[name="${name}"][value="${value}"]`);
  if (radio) {
    radio.checked = true;
  }
}

function resetToDefaults() {
  if (confirm('Are you sure you want to restore default design configurations?')) {
    // Reset form elements
    form.reset();
    customColorControls.classList.add('hidden');
    passwordWarning.classList.add('hidden');
    
    // Clear storage keys
    Object.values(KEYS).forEach(k => {
      localStorage.removeItem(STORAGE_PREFIX + k);
    });

    // Synchronize workspace class to defaults
    printWorkspace.className = 'print-workspace-page format-poster';
    layoutIndicator.textContent = 'Full-Page Poster (A4/Letter)';
    
    renderSheet();
  }
}
