import React, { useState, useEffect, useRef, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  updateEmail,
  verifyBeforeUpdateEmail,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  increment
} from 'firebase/firestore';
import {
  Play,
  Pause,
  Upload,
  Download,
  Plus,
  Edit3,
  Trash2,
  Shield,
  CheckCircle2,
  AlertTriangle,
  FolderOpen,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Save,
  LogIn,
  LogOut,
  ArrowRight,
  ArrowLeft,
  Sliders,
  X,
  Loader2,
  Camera,
  HelpCircle,
  FileCode2,
  RefreshCw,
  Clock,
  XCircle,
  FileArchive,
  Inbox,
  Building2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Info
} from 'lucide-react';

// ============================================================================
// FIREBASE INITIALIZATION
// ============================================================================
let db = null;
let auth = null;
let appId = 'nc-code-optimizer';
const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || 'admin@optimizer.com').toLowerCase();

function isOptimizerDomainEmail(email = '') {
  return /^[^\s@]+@optimizer\.com$/i.test(email.trim());
}

function isGmailAddress(email = '') {
  return /^[^\s@]+@(gmail\.com|googlemail\.com)$/i.test(email.trim());
}

const SOCIAL_PLATFORM_OPTIONS = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'google_scholar', label: 'Google Scholar' },
  { value: 'other', label: 'Other (Custom)' }
];

function normalizeSocialLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];
  return rawLinks
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const rawPlatform = String(item.platform || item.type || 'instagram').trim();
      const lower = rawPlatform.toLowerCase();
      let platform = 'instagram';
      let customPlatform = String(item.customPlatform || item.customLabel || '').trim();

      if (lower === 'instagram' || lower === 'ig') {
        platform = 'instagram';
      } else if (lower === 'linkedin' || lower === 'in') {
        platform = 'linkedin';
      } else if (lower === 'youtube' || lower === 'yt') {
        platform = 'youtube';
      } else if (lower === 'google_scholar' || lower === 'google scholar' || lower === 'scholar') {
        platform = 'google_scholar';
      } else {
        platform = 'other';
        if (!customPlatform && rawPlatform && lower !== 'other' && lower !== 'lainnya') {
          customPlatform = rawPlatform;
        }
      }

      return {
        id: item.id || `soc-${idx}-${Date.now()}`,
        platform,
        customPlatform,
        url: String(item.url || item.link || '').trim()
      };
    })
    .filter(Boolean);
}

function getCleanSocialLinks(rawLinks) {
  return normalizeSocialLinks(rawLinks).filter((item) => {
    if (!item.url) return false;
    if (item.platform === 'other' && !item.customPlatform) return false;
    return true;
  });
}

function formatSocialLabel(item) {
  if (item.platform === 'instagram') return 'Instagram';
  if (item.platform === 'linkedin') return 'LinkedIn';
  if (item.platform === 'youtube') return 'YouTube';
  if (item.platform === 'google_scholar') return 'Google Scholar';
  return (item.customPlatform || '').trim() || 'Social Media';
}

const WEBDEV_SOCIALS_STORAGE_KEY = 'nc_code_optimizer_webdev_socials_v1';

function loadSavedWebDevSocials() {
  try {
    const raw = localStorage.getItem(WEBDEV_SOCIALS_STORAGE_KEY);
    if (raw) {
      return normalizeSocialLinks(JSON.parse(raw));
    }
  } catch (e) {}
  return [];
}

function sanitizeHref(rawUrl = '') {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getFirebaseConfig() {
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
  const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (apiKey && projectId) {
    return {
      apiKey,
      authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
      projectId,
      storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
      messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
      appId: (import.meta.env.VITE_FIREBASE_APP_ID || '').trim()
    };
  }
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    return JSON.parse(__firebase_config);
  }
  return null;
}

function withTimeout(promise, ms = 6000, label = 'Request') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function saveLocalUserProfile(profile) {
  try {
    localStorage.setItem(`nc_user_profile_${profile.uid}`, JSON.stringify(profile));
  } catch (e) {}
}

function loadLocalUserProfile(uid) {
  try {
    const raw = localStorage.getItem(`nc_user_profile_${uid}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

try {
  const firebaseConfig = getFirebaseConfig();
  if (firebaseConfig) {
    const fbApp = initializeApp(firebaseConfig);
    auth = getAuth(fbApp);
    setPersistence(auth, browserLocalPersistence).catch(() => {});
    db = getFirestore(fbApp);
    appId =
      import.meta.env.VITE_FIREBASE_APP_ID ||
      (typeof __app_id !== 'undefined' ? __app_id : 'nc-code-optimizer');
  }
} catch (err) {
  console.warn('Firebase initialization skipped:', err);
}

function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user') return 'Google sign-in popup was closed before completing.';
  if (code === 'auth/popup-blocked') {
    return 'Google sign-in popup was blocked by your browser. Please allow popups or use Redirect Sign-In.';
  }
  if (code === 'auth/cancelled-popup-request') return 'Previous Google sign-in request was cancelled.';
  if (code === 'auth/operation-not-allowed') {
    return 'Google / Email sign-in is not enabled in Firebase Authentication -> Sign-in method.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Auth. Add ncoptimizer.vercel.app under Firebase Console -> Authentication -> Settings -> Authorized domains.';
  }
  if (code === 'auth/email-already-in-use') return 'An account with this email already exists. Please sign in instead.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Please enter your current password or sign in again before updating email or password.';
  }
  if (code === 'auth/weak-password') return 'Password must be at least 6 characters.';
  if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
  if (code === 'auth/network-request-failed') return 'Network error. Please check your internet connection.';
  return err?.message || 'Authentication failed. Please try again.';
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function compressProfileImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('Failed to load selected image.'));
      img.src = String(ev.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// CURATED CNC MACHINE PRESETS
// ============================================================================
const MACHINE_PRESETS = [
  {
    id: 'haas-vf2',
    name: 'Haas VF-2 (3-Axis VMC)',
    description:
      'Industrial 3-axis vertical machining center with 40-taper inline direct-drive spindle and 20-pocket tool changer. Published work envelope 762 × 406 × 508 mm, Haas NGC / Classic Haas Control (G17/G90/G21).',
    xTravel: 762,
    yTravel: 406,
    zTravel: 508,
    maxCutFeed: 16500,
    maxPlungeFeed: 5000,
    rapidRate: 25400,
    spindleMax: 8100,
    spindleMin: 100,
    safeHeight: 15,
    maxShank: 20,
    toolChangePolicy: 'Automatic tool changer (M6)',
    isCustom: false
  },
  {
    id: 'haas-mini-mill',
    name: 'Haas Mini Mill (3-Axis VMC)',
    description:
      'Compact 40-taper vertical machining center designed for small precision components and prototyping. Published work envelope 406 × 305 × 254 mm, Haas NGC / CHC control.',
    xTravel: 406,
    yTravel: 305,
    zTravel: 254,
    maxCutFeed: 12700,
    maxPlungeFeed: 4000,
    rapidRate: 15240,
    spindleMax: 6000,
    spindleMin: 100,
    safeHeight: 15,
    maxShank: 16,
    toolChangePolicy: 'Automatic tool changer (M6)',
    isCustom: false
  },
  {
    id: 'mazak-vcn530c',
    name: 'Mazak VCN-530C (SmoothG / Fanuc)',
    description:
      'High-speed 40-taper vertical machining center with MAZATROL SmoothG / EIA-ISO G-code compatibility. Published work envelope 1050 × 530 × 510 mm, 12,000 rpm spindle.',
    xTravel: 1050,
    yTravel: 530,
    zTravel: 510,
    maxCutFeed: 18000,
    maxPlungeFeed: 6000,
    rapidRate: 36000,
    spindleMax: 12000,
    spindleMin: 60,
    safeHeight: 15,
    maxShank: 20,
    toolChangePolicy: 'Automatic tool changer (M6)',
    isCustom: false
  },
  {
    id: 'dmg-cmx600v',
    name: 'DMG MORI CMX 600 V (3-Axis VMC)',
    description:
      'Rigid C-frame 3-axis vertical milling center with inlineMaster spindle and 30-tool magazine. Published work envelope 600 × 560 × 510 mm, Siemens / Fanuc ISO mode.',
    xTravel: 600,
    yTravel: 560,
    zTravel: 510,
    maxCutFeed: 15000,
    maxPlungeFeed: 5000,
    rapidRate: 30000,
    spindleMax: 12000,
    spindleMin: 50,
    safeHeight: 15,
    maxShank: 20,
    toolChangePolicy: 'Automatic tool changer (M6)',
    isCustom: false
  },
  {
    id: 'tormach-1100mx',
    name: 'Tormach 1100MX (PathPilot)',
    description:
      'BT30 rigid-tapping benchtop/stand CNC mill running PathPilot LinuxCNC dialect. Published work envelope 457 × 279 × 412 mm, 10,000 rpm servo spindle.',
    xTravel: 457,
    yTravel: 279,
    zTravel: 412,
    maxCutFeed: 3400,
    maxPlungeFeed: 1500,
    rapidRate: 3400,
    spindleMax: 10000,
    spindleMin: 100,
    safeHeight: 10,
    maxShank: 12.7,
    toolChangePolicy: 'Pause for manual tool change (M0)',
    isCustom: false
  },
  {
    id: 'shapeoko-pro-xxl',
    name: 'Shapeoko 4 / Pro XXL (GRBL)',
    description:
      'Heavy-duty gantry CNC router with linear rails and 65 mm router mount (ER11 / 1/4 in collet). Published work area 838 × 838 × 102 mm, GRBL 1.1f.',
    xTravel: 838,
    yTravel: 838,
    zTravel: 102,
    maxCutFeed: 5000,
    maxPlungeFeed: 1500,
    rapidRate: 10000,
    spindleMax: 24000,
    spindleMin: 10000,
    safeHeight: 6,
    maxShank: 6.35,
    toolChangePolicy: 'One file per bit (recommended)',
    isCustom: false
  },
  {
    id: 'lunyee-3018-pro-max',
    name: 'LUNYEE 3018 Pro Max (GRBL)',
    description:
      'All-metal 3018 with a 500 W spindle and an ER11 collet. Published work area 300 × 180 × 80 mm, GRBL 1.1. The spindle speed is not published — 10,000 rpm is assumed; check GRBL $30.',
    xTravel: 300,
    yTravel: 180,
    zTravel: 80,
    maxCutFeed: 1500,
    maxPlungeFeed: 500,
    rapidRate: 2000,
    spindleMax: 10000,
    spindleMin: 3000,
    safeHeight: 5,
    maxShank: 3.175,
    toolChangePolicy: 'One file per bit (recommended)',
    isCustom: false
  },
  {
    id: 'generic-3018',
    name: 'Generic 3018 (GRBL, 775 spindle)',
    description:
      'Entry-level aluminum/bakelite 3018 desktop CNC router equipped with 775 DC motor and ER11 collet. Published work area 300 × 180 × 45 mm, GRBL 1.1.',
    xTravel: 300,
    yTravel: 180,
    zTravel: 45,
    maxCutFeed: 1000,
    maxPlungeFeed: 400,
    rapidRate: 1500,
    spindleMax: 10000,
    spindleMin: 1000,
    safeHeight: 5,
    maxShank: 3.175,
    toolChangePolicy: 'One file per bit (recommended)',
    isCustom: false
  },
  {
    id: 'custom-machine',
    name: 'Custom machine',
    description:
      'User-defined CNC machine envelope and kinematic limits. Edit the machine name, work travel axes, feedrate caps, spindle RPM bounds, safe Z height, and collet shank capacity below.',
    xTravel: 500,
    yTravel: 400,
    zTravel: 250,
    maxCutFeed: 5000,
    maxPlungeFeed: 1500,
    rapidRate: 10000,
    spindleMax: 12000,
    spindleMin: 1000,
    safeHeight: 10,
    maxShank: 12.7,
    toolChangePolicy: 'One file per bit (recommended)',
    isCustom: true
  }
];

const MACHINE_STORAGE_KEY = 'nc_code_optimizer_machine_v1';

function loadSavedMachine() {
  try {
    const raw = localStorage.getItem(MACHINE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.name && parsed.xTravel) {
        return { ...MACHINE_PRESETS[0], ...parsed };
      }
    }
  } catch (e) {}
  return { ...MACHINE_PRESETS[0] };
}

function detectMachineFromNC(ncText) {
  if (!ncText || !ncText.trim()) return null;
  const upper = ncText.toUpperCase();
  const headerSlice = upper.slice(0, 1500);

  if (headerSlice.includes('MINI MILL')) {
    return { presetId: 'haas-mini-mill', label: 'Haas Mini Mill (Haas NGC/CHC)' };
  }
  if (
    headerSlice.includes('HAAS') ||
    headerSlice.includes('VF-2') ||
    (upper.includes('G53') && upper.includes('G43') && upper.includes('M6'))
  ) {
    return { presetId: 'haas-vf2', label: 'Haas VF-2 (Haas NGC / CHC)' };
  }
  if (headerSlice.includes('MAZAK') || headerSlice.includes('SMOOTH')) {
    return { presetId: 'mazak-vcn530c', label: 'Mazak VCN-530C (SmoothG / Fanuc)' };
  }
  if (headerSlice.includes('DMG') || headerSlice.includes('MORI') || headerSlice.includes('SIEMENS')) {
    return { presetId: 'dmg-cmx600v', label: 'DMG MORI CMX 600 V' };
  }
  if (headerSlice.includes('TORMACH') || headerSlice.includes('PATHPILOT')) {
    return { presetId: 'tormach-1100mx', label: 'Tormach 1100MX (PathPilot)' };
  }
  if (headerSlice.includes('SHAPEOKO') || headerSlice.includes('CARBIDE')) {
    return { presetId: 'shapeoko-pro-xxl', label: 'Shapeoko 4 / Pro XXL (GRBL)' };
  }
  if (headerSlice.includes('GRBL') || (!upper.includes('G43') && !upper.includes('M6'))) {
    return { presetId: 'lunyee-3018-pro-max', label: 'LUNYEE 3018 Pro Max (GRBL)' };
  }
  return { presetId: 'haas-vf2', label: 'Haas VF-2 (3-Axis VMC)' };
}

// ============================================================================
// FALLBACK SAMPLE .NC G-CODE GENERATOR (WHEN NO CUSTOM SAMPLE IS UPLOADED)
// ============================================================================
function generateFallbackSampleNC() {
  const lines = [
    '%',
    'O01001 (DEFAULT_SAMPLE_GEOMETRY_HAAS_VF2)',
    '(T7 D=3.0 CR=0.0 - ZMIN=-0.25 - FLAT END MILL)',
    'N10 G90 G17 G21',
    'N20 G53 G0 Z0.',
    'N25 T7 M6',
    'N30 S4000 M3',
    'N35 G54'
  ];

  const pockets = [
    { cx: -60, cy: 24, w: 22, h: 16, skew: 2, hasLocalRetract: true },
    { cx: 64, cy: -24, w: 24, h: 14, skew: -3, hasLocalRetract: true },
    { cx: -42, cy: -28, w: 24, h: 16, skew: 2, hasLocalRetract: false },
    { cx: 40, cy: 26, w: 22, h: 16, skew: -2, hasLocalRetract: true }
  ];

  let n = 45;
  const f = (v) => v.toFixed(3);

  pockets.forEach((p, idx) => {
    const x0 = p.cx - p.w * 0.22;
    const y0 = p.cy - p.h * 0.22;
    lines.push(`N${n} G1 X${f(x0)} Y${f(y0)} F1200.`); n += 5;
    if (idx === 0) {
      lines.push(`N${n} G0 G43 Z15. H7`); n += 5;
    } else {
      lines.push(`N${n} G0 Z15.`); n += 5;
    }
    lines.push(`N${n} G0 Z4.`); n += 5;
    lines.push(`N${n} G1 Z-0.25 F30.`); n += 5;

    const iw = p.w * 0.25;
    const ih = p.h * 0.25;
    lines.push(`N${n} G1 X${f(p.cx + iw)} Y${f(p.cy - ih)} F150.`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx + iw + p.skew * 0.4)} Y${f(p.cy + ih)}`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx - iw + p.skew * 0.4)} Y${f(p.cy + ih)}`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx - iw)} Y${f(p.cy - ih)}`); n += 5;

    const ow = p.w * 0.48;
    const oh = p.h * 0.48;
    lines.push(`N${n} G1 X${f(p.cx - ow)} Y${f(p.cy - oh)} F150.`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx + ow)} Y${f(p.cy - oh)}`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx + ow + p.skew)} Y${f(p.cy + oh)}`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx - ow + p.skew)} Y${f(p.cy + oh)}`); n += 5;
    lines.push(`N${n} G1 X${f(p.cx - ow)} Y${f(p.cy - oh)}`); n += 5;
    lines.push(`N${n} G0 Z15.`); n += 5;
  });

  lines.push(`N${n} M5`);
  lines.push(`N${n + 5} G53 G0 Z0.`);
  lines.push(`N${n + 10} M30`);
  lines.push('%');
  return lines.join('\n');
}

// ============================================================================
// G-CODE PARSER, ARC DISCRETIZATION & OPTIMIZER ENGINE
// ============================================================================
function extractToolDiameterFromNC(ncText) {
  const match = ncText.match(/\(.*?\bD\s*=\s*(\d+(?:\.\d+)?)/i);
  if (match && match[1]) {
    const val = parseFloat(match[1]);
    if (!Number.isNaN(val) && val > 0 && val <= 100) return val;
  }
  return null;
}

function discretizeArcPoints(mode, x1, y1, z1, x2, y2, z2, iVal, jVal, rVal) {
  let cx, cy, r;
  if (rVal !== null && rVal !== 0) {
    r = Math.abs(rVal);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return [{ x: x2, y: y2, z: z2 }];
    const h = Math.sqrt(Math.max(0, r * r - (d / 2) * (d / 2)));
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const ux = -dy / d;
    const uy = dx / d;
    const sign = (mode === 'G3' ? 1 : -1) * (rVal > 0 ? 1 : -1);
    cx = mx + sign * h * ux;
    cy = my + sign * h * uy;
  } else {
    cx = x1 + iVal;
    cy = y1 + jVal;
    r = Math.hypot(x1 - cx, y1 - cy);
  }

  if (r < 1e-6) return [{ x: x2, y: y2, z: z2 }];

  const startAng = Math.atan2(y1 - cy, x1 - cx);
  const endAng = Math.atan2(y2 - cy, x2 - cx);
  let sweep = endAng - startAng;

  if (mode === 'G2') {
    while (sweep >= 0) sweep -= 2 * Math.PI;
  } else {
    while (sweep <= 0) sweep += 2 * Math.PI;
  }
  if (Math.abs(sweep) < 1e-4 && Math.hypot(x2 - x1, y2 - y1) < 1e-4) {
    sweep = mode === 'G2' ? -2 * Math.PI : 2 * Math.PI;
  }

  const steps = Math.max(6, Math.min(48, Math.ceil(Math.abs(sweep) / (Math.PI / 18))));
  const pts = [];
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const ang = startAng + sweep * t;
    pts.push({
      x: cx + r * Math.cos(ang),
      y: cy + r * Math.sin(ang),
      z: z1 + (z2 - z1) * t
    });
  }
  return pts;
}

// ============================================================================
// OPTIMIZERS CARD TOOLPATH PREVIEW (RENDERS BEFORE / AFTER SAMPLE .NC FILES)
// ============================================================================
function OptimizerSampleToolpathPreview({ ncText, variant = 'after' }) {
  const preview = useMemo(() => {
    if (!ncText || !ncText.trim()) return null;
    const rawLines = ncText.split(/\r?\n/);
    const moves = [];
    let curX = 0;
    let curY = 0;
    let curZ = 15;
    let motionMode = 'G0';
    let isIncremental = false;
    let unitScale = 1.0;
    let hasXYInit = false;
    const tokenRegex = /([XYZIJKRG])([+-]?\d*\.?\d+)/gi;

    rawLines.forEach((rawLine) => {
      const clean = rawLine.replace(/\(.*?\)/g, '').trim();
      if (!clean || clean === '%' || clean.startsWith('O') || clean.includes('G53')) return;

      let targetX = curX;
      let targetY = curY;
      let targetZ = curZ;
      let dX = 0;
      let dY = 0;
      let dZ = 0;
      let hasX = false;
      let hasY = false;
      let hasZ = false;
      let iVal = 0;
      let jVal = 0;
      let rVal = null;

      let match;
      tokenRegex.lastIndex = 0;
      while ((match = tokenRegex.exec(clean)) !== null) {
        const letter = match[1].toUpperCase();
        const val = parseFloat(match[2]);
        if (letter === 'G') {
          if (val === 0) motionMode = 'G0';
          else if (val === 1) motionMode = 'G1';
          else if (val === 2) motionMode = 'G2';
          else if (val === 3) motionMode = 'G3';
          else if (val === 90) isIncremental = false;
          else if (val === 91) isIncremental = true;
          else if (val === 20) unitScale = 25.4;
          else if (val === 21) unitScale = 1.0;
        } else if (letter === 'X') {
          hasX = true;
          dX = val * unitScale;
        } else if (letter === 'Y') {
          hasY = true;
          dY = val * unitScale;
        } else if (letter === 'Z') {
          hasZ = true;
          dZ = val * unitScale;
        } else if (letter === 'I') {
          iVal = val * unitScale;
        } else if (letter === 'J') {
          jVal = val * unitScale;
        } else if (letter === 'R') {
          rVal = val * unitScale;
        }
      }

      if (!hasX && !hasY && !hasZ) return;

      if (isIncremental) {
        targetX = curX + dX;
        targetY = curY + dY;
        targetZ = curZ + dZ;
      } else {
        if (hasX) targetX = dX;
        if (hasY) targetY = dY;
        if (hasZ) targetZ = dZ;
      }

      if (!hasXYInit && (hasX || hasY)) {
        curX = targetX;
        curY = targetY;
        hasXYInit = true;
        return;
      }

      const pts =
        motionMode === 'G2' || motionMode === 'G3'
          ? [
              { x: curX, y: curY },
              ...discretizeArcPoints(
                motionMode,
                curX,
                curY,
                curZ,
                targetX,
                targetY,
                targetZ,
                iVal,
                jVal,
                rVal
              )
            ]
          : [
              { x: curX, y: curY },
              { x: targetX, y: targetY }
            ];

      if (Math.hypot(targetX - curX, targetY - curY) > 1e-4 || motionMode === 'G2' || motionMode === 'G3') {
        moves.push({
          mode: motionMode,
          z1: curZ,
          z2: targetZ,
          pts
        });
      }

      curX = targetX;
      curY = targetY;
      curZ = targetZ;
    });

    if (moves.length === 0) return null;

    const allX = [];
    const allY = [];
    const allZ = [];
    moves.forEach((m) => {
      allZ.push(m.z1, m.z2);
      m.pts.forEach((p) => {
        allX.push(p.x);
        allY.push(p.y);
      });
    });

    const minX = Math.min(...allX);
    const maxX = Math.max(...allX);
    const minY = Math.min(...allY);
    const maxY = Math.max(...allY);
    const minZ = Math.min(...allZ);
    const maxZ = Math.max(...allZ);
    const cutZThreshold = minZ < 0 ? minZ * 0.25 : minZ + (maxZ - minZ) * 0.25;

    const W = 360;
    const H = 148;
    const pad = 18;
    const spanX = Math.max(5, maxX - minX);
    const spanY = Math.max(5, maxY - minY);
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    const mapPt = (x, y) => ({
      sx: W / 2 + (x - midX) * scale,
      sy: H / 2 - (y - midY) * scale
    });

    const cuttingPaths = [];
    const rapidPaths = [];
    moves.forEach((m) => {
      const isCutting = m.mode !== 'G0' && m.z1 <= cutZThreshold + 0.02 && m.z2 <= cutZThreshold + 0.02;
      const d = m.pts
        .map((pt, idx) => {
          const { sx, sy } = mapPt(pt.x, pt.y);
          return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        })
        .join(' ');
      if (isCutting) cuttingPaths.push(d);
      else rapidPaths.push(d);
    });

    const startPt = mapPt(moves[0].pts[0].x, moves[0].pts[0].y);
    const lastMove = moves[moves.length - 1];
    const endPt = mapPt(
      lastMove.pts[lastMove.pts.length - 1].x,
      lastMove.pts[lastMove.pts.length - 1].y
    );

    return { cuttingPaths, rapidPaths, startPt, endPt };
  }, [ncText]);

  if (!preview) {
    return (
      <div className="w-full h-full bg-[#F8FAFC] flex items-center justify-center px-3 text-center text-[10.5px] font-mono text-[#64748B]">
        No valid XY toolpath coordinates in .nc
      </div>
    );
  }

  const gridId = variant === 'before' ? 'sample-cad-grid-before' : 'sample-cad-grid-after';
  const rapidStroke = variant === 'before' ? '#DC2626' : '#1D4ED8';

  return (
    <svg viewBox="0 0 360 148" className="w-full h-full bg-[#F8FAFC] block">
      <defs>
        <pattern id={gridId} width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#E2E8F0" strokeWidth="0.65" />
        </pattern>
      </defs>
      <rect width="360" height="148" fill={`url(#${gridId})`} />
      {preview.rapidPaths.map((d, idx) => (
        <path
          key={`r-${idx}`}
          d={d}
          fill="none"
          stroke={rapidStroke}
          strokeWidth="1.25"
          strokeDasharray="4 2.5"
          opacity="0.88"
        />
      ))}
      {preview.cuttingPaths.map((d, idx) => (
        <path
          key={`c-${idx}`}
          d={d}
          fill="none"
          stroke="#1E293B"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={preview.startPt.sx} cy={preview.startPt.sy} r="3" fill="#15803D" />
      <circle cx={preview.endPt.sx} cy={preview.endPt.sy} r="3" fill="#DC2626" />
    </svg>
  );
}

function BeforeAfterSamplePreview({ beforeNcText, afterNcText, heightClass = 'h-40' }) {
  return (
    <div className={`grid grid-cols-2 divide-x divide-[#D8DEE6] ${heightClass} bg-[#F8FAFC]`}>
      <div className="relative h-full overflow-hidden">
        {beforeNcText && beforeNcText.trim() ? (
          <OptimizerSampleToolpathPreview ncText={beforeNcText} variant="before" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#F8FAFC]">
            <FileCode2 className="w-5 h-5 text-[#94A3B8] mb-1" />
            <span className="text-[10.5px] font-mono text-[#64748B] leading-snug">
              Before .nc sample not uploaded yet
            </span>
          </div>
        )}
        <span className="absolute top-2 left-2 bg-[#FEF2F2]/95 border border-[#FECACA] text-[#B91C1C] text-[10px] font-mono font-semibold px-2 py-0.5 rounded-[4px]">
          BEFORE
        </span>
      </div>

      <div className="relative h-full overflow-hidden">
        {afterNcText && afterNcText.trim() ? (
          <OptimizerSampleToolpathPreview ncText={afterNcText} variant="after" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#F8FAFC]">
            <FileCode2 className="w-5 h-5 text-[#94A3B8] mb-1" />
            <span className="text-[10.5px] font-mono text-[#64748B] leading-snug">
              After .nc sample not uploaded yet
            </span>
          </div>
        )}
        <span className="absolute top-2 left-2 bg-[#EFF6FF]/95 border border-[#BFDBFE] text-[#1D4ED8] text-[10px] font-mono font-semibold px-2 py-0.5 rounded-[4px]">
          AFTER
        </span>
      </div>
    </div>
  );
}

function parseAndOptimizeNC(ncText, config = {}) {
  const toolDiameter = Number(config.toolDiameter || 3.0);
  const machine = config.machine || MACHINE_PRESETS[0];
  const rawLines = ncText.split(/\r?\n/);

  const segments = [];
  let curX = 0;
  let curY = 0;
  let curZ = Number(machine.safeHeight || 15.0);
  let motionMode = 'G0';
  let isIncremental = false;
  let unitScale = 1.0;
  let feedRate = 150.0;
  let hasXYInit = false;

  let maxProgrammedFeed = 0;
  let maxProgrammedPlunge = 0;
  const spindleValues = [];

  const tokenRegex = /([XYZIJKRGFS])([+-]?\d*\.?\d+)/gi;

  rawLines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const clean = rawLine.replace(/\(.*?\)/g, '').trim();
    if (!clean || clean === '%' || clean.startsWith('O')) return;
    if (clean.includes('G53')) return;

    let targetX = curX;
    let targetY = curY;
    let targetZ = curZ;
    let dX = 0;
    let dY = 0;
    let dZ = 0;
    let hasX = false;
    let hasY = false;
    let hasZ = false;
    let iVal = 0;
    let jVal = 0;
    let rVal = null;

    let match;
    tokenRegex.lastIndex = 0;
    while ((match = tokenRegex.exec(clean)) !== null) {
      const letter = match[1].toUpperCase();
      const val = parseFloat(match[2]);
      if (letter === 'G') {
        if (val === 0) motionMode = 'G0';
        else if (val === 1) motionMode = 'G1';
        else if (val === 2) motionMode = 'G2';
        else if (val === 3) motionMode = 'G3';
        else if (val === 90) isIncremental = false;
        else if (val === 91) isIncremental = true;
        else if (val === 20) unitScale = 25.4;
        else if (val === 21) unitScale = 1.0;
      } else if (letter === 'X') {
        hasX = true;
        dX = val * unitScale;
      } else if (letter === 'Y') {
        hasY = true;
        dY = val * unitScale;
      } else if (letter === 'Z') {
        hasZ = true;
        dZ = val * unitScale;
      } else if (letter === 'I') {
        iVal = val * unitScale;
      } else if (letter === 'J') {
        jVal = val * unitScale;
      } else if (letter === 'R') {
        rVal = val * unitScale;
      } else if (letter === 'F') {
        feedRate = val * unitScale;
      } else if (letter === 'S') {
        if (val > 0) spindleValues.push(val);
      }
    }

    if (!hasX && !hasY && !hasZ) return;

    if (isIncremental) {
      targetX = curX + dX;
      targetY = curY + dY;
      targetZ = curZ + dZ;
    } else {
      if (hasX) targetX = dX;
      if (hasY) targetY = dY;
      if (hasZ) targetZ = dZ;
    }

    if (!hasXYInit && (hasX || hasY)) {
      curX = targetX;
      curY = targetY;
      hasXYInit = true;
      return;
    }

    if (motionMode !== 'G0') {
      if (feedRate > maxProgrammedFeed) maxProgrammedFeed = feedRate;
      if (targetZ < curZ - 1e-4 && feedRate > maxProgrammedPlunge) {
        maxProgrammedPlunge = feedRate;
      }
    }

    const polyPoints =
      motionMode === 'G2' || motionMode === 'G3'
        ? discretizeArcPoints(
            motionMode,
            curX,
            curY,
            curZ,
            targetX,
            targetY,
            targetZ,
            iVal,
            jVal,
            rVal
          )
        : [{ x: targetX, y: targetY, z: targetZ }];

    let segLength = 0;
    let prevPt = { x: curX, y: curY, z: curZ };
    polyPoints.forEach((pt) => {
      segLength += Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y, pt.z - prevPt.z);
      prevPt = pt;
    });

    if (segLength > 1e-6) {
      segments.push({
        lineNo,
        mode: motionMode,
        x1: curX,
        y1: curY,
        z1: curZ,
        x2: targetX,
        y2: targetY,
        z2: targetZ,
        i: iVal,
        j: jVal,
        r: rVal,
        feed: feedRate,
        length: segLength,
        polyPoints
      });
    }

    curX = targetX;
    curY = targetY;
    curZ = targetZ;
  });

  if (segments.length === 0) {
    throw new Error('No valid G0/G1/G2/G3 coordinate blocks were found in the uploaded NC file.');
  }

  const zVals = segments.map((s) => Math.min(s.z1, s.z2));
  const minZ = Math.min(...zVals);
  const maxZ = Math.max(...zVals);
  const cutZThreshold = minZ < 0 ? minZ * 0.25 : minZ + (maxZ - minZ) * 0.25;

  segments.forEach((s) => {
    const atCutDepth = s.z1 <= cutZThreshold + 0.02 && s.z2 <= cutZThreshold + 0.02;
    const isPlungeCut = s.z2 < s.z1 && s.z2 <= cutZThreshold + 0.02 && s.mode !== 'G0';
    s.isCutting = (atCutDepth && s.mode !== 'G0') || isPlungeCut;
  });

  const globalClearanceZ = Math.max(Number(machine.safeHeight || 5.0), maxZ * 0.65);
  const regions = [];
  let currentRegion = null;

  segments.forEach((s) => {
    const isGlobalRetract = !s.isCutting && (s.z1 >= globalClearanceZ || s.z2 >= globalClearanceZ);
    if (s.isCutting) {
      if (!currentRegion) {
        currentRegion = {
          id: regions.length + 1,
          segments: [],
          localLinks: [],
          depthZ: Number(s.z2.toFixed(3))
        };
        regions.push(currentRegion);
      }
      currentRegion.segments.push(s);
    } else if (isGlobalRetract) {
      if (currentRegion && currentRegion.segments.length > 0) {
        currentRegion = null;
      }
    } else if (currentRegion) {
      currentRegion.segments.push(s);
    }
  });

  if (regions.length === 0) {
    regions.push({
      id: 1,
      segments: segments.filter((s) => s.isCutting),
      localLinks: [],
      depthZ: minZ
    });
  }

  let totalProgrammedCuttingDist = 0;
  let baselineBetweenRegionsDist = 0;
  let baselineLinkingDist = 0;
  let totalLinkingEvents = 0;

  regions.forEach((reg) => {
    const cutSegs = reg.segments.filter((s) => s.isCutting);
    reg.entryPoint = { x: cutSegs[0].x1, y: cutSegs[0].y1, z: cutSegs[0].z1 };
    reg.exitPoint = {
      x: cutSegs[cutSegs.length - 1].x2,
      y: cutSegs[cutSegs.length - 1].y2,
      z: cutSegs[cutSegs.length - 1].z2
    };
    reg.depthZ = Number(cutSegs[cutSegs.length - 1].z2.toFixed(3));

    cutSegs.forEach((cs) => {
      totalProgrammedCuttingDist += cs.length;
    });

    let linkGroup = [];
    reg.segments.forEach((s) => {
      if (!s.isCutting) {
        linkGroup.push(s);
      } else if (linkGroup.length > 0) {
        const linkDist = linkGroup.reduce((acc, item) => acc + item.length, 0);
        if (linkDist > 0.05) {
          reg.localLinks.push({
            id: `${reg.id}-${reg.localLinks.length + 1}`,
            source: { x: linkGroup[0].x1, y: linkGroup[0].y1, z: linkGroup[0].z1 },
            target: {
              x: linkGroup[linkGroup.length - 1].x2,
              y: linkGroup[linkGroup.length - 1].y2,
              z: linkGroup[linkGroup.length - 1].z2
            },
            baselineDist: linkDist,
            segments: linkGroup
          });
          baselineLinkingDist += linkDist;
          totalLinkingEvents++;
        }
        linkGroup = [];
      }
    });
  });

  const betweenRegionMovesBaseline = [];
  for (let i = 0; i < regions.length - 1; i++) {
    const rA = regions[i];
    const rB = regions[i + 1];
    const xy = Math.hypot(rB.entryPoint.x - rA.exitPoint.x, rB.entryPoint.y - rA.exitPoint.y);
    const zTravel =
      Math.abs(globalClearanceZ - rA.exitPoint.z) + Math.abs(globalClearanceZ - rB.entryPoint.z);
    const totalMove = xy + zTravel;
    baselineBetweenRegionsDist += totalMove;
    betweenRegionMovesBaseline.push({
      from: rA.id,
      to: rB.id,
      x1: rA.exitPoint.x,
      y1: rA.exitPoint.y,
      x2: rB.entryPoint.x,
      y2: rB.entryPoint.y,
      dist: totalMove
    });
  }

  let optimizedOrder = regions.map((_, idx) => idx);
  if (regions.length > 2) {
    const nReg = regions.length;
    const cost = Array.from({ length: nReg }, () => Array(nReg).fill(0));
    for (let i = 0; i < nReg; i++) {
      for (let j = 0; j < nReg; j++) {
        if (i === j) continue;
        cost[i][j] = Math.hypot(
          regions[j].entryPoint.x - regions[i].exitPoint.x,
          regions[j].entryPoint.y - regions[i].exitPoint.y
        );
      }
    }

    const visited = new Set([0]);
    const tour = [0];
    while (tour.length < nReg) {
      const last = tour[tour.length - 1];
      let bestNext = -1;
      let bestCost = Infinity;
      for (let cand = 0; cand < nReg; cand++) {
        if (!visited.has(cand) && cost[last][cand] < bestCost) {
          bestCost = cost[last][cand];
          bestNext = cand;
        }
      }
      if (bestNext === -1) break;
      visited.add(bestNext);
      tour.push(bestNext);
    }

    const tourCost = (arr) => {
      let sum = 0;
      for (let k = 0; k < arr.length - 1; k++) sum += cost[arr[k]][arr[k + 1]];
      return sum;
    };

    let improved = true;
    let guard = 0;
    while (improved && guard < 120) {
      improved = false;
      guard++;
      for (let i = 1; i < tour.length - 1; i++) {
        for (let j = i + 1; j < tour.length; j++) {
          const cand = [
            ...tour.slice(0, i),
            ...tour.slice(i, j + 1).reverse(),
            ...tour.slice(j + 1)
          ];
          if (tourCost(cand) + 1e-4 < tourCost(tour)) {
            for (let m = 0; m < tour.length; m++) tour[m] = cand[m];
            improved = true;
          }
        }
      }
    }
    optimizedOrder = tour;
  }

  let optimizedBetweenRegionsDist = 0;
  const betweenRegionMovesOptimized = [];
  for (let i = 0; i < optimizedOrder.length - 1; i++) {
    const rA = regions[optimizedOrder[i]];
    const rB = regions[optimizedOrder[i + 1]];
    const xy = Math.hypot(rB.entryPoint.x - rA.exitPoint.x, rB.entryPoint.y - rA.exitPoint.y);
    const zTravel =
      Math.abs(globalClearanceZ - rA.exitPoint.z) + Math.abs(globalClearanceZ - rB.entryPoint.z);
    const totalMove = xy + zTravel;
    optimizedBetweenRegionsDist += totalMove;
    betweenRegionMovesOptimized.push({
      from: rA.id,
      to: rB.id,
      x1: rA.exitPoint.x,
      y1: rA.exitPoint.y,
      x2: rB.entryPoint.x,
      y2: rB.entryPoint.y,
      dist: totalMove
    });
  }

  let optimizedLinkingDist = 0;
  let directLinkCount = 0;
  let dijkstraLinkCount = 0;
  let retainedLinkCount = 0;
  const localLinkResults = [];

  optimizedOrder.forEach((regIdx) => {
    const reg = regions[regIdx];
    const cutSegs = reg.segments.filter((s) => s.isCutting);

    reg.localLinks.forEach((lnk) => {
      const directXY = Math.hypot(lnk.target.x - lnk.source.x, lnk.target.y - lnk.source.y);
      const zDiff = Math.abs(lnk.target.z - lnk.source.z);

      let isDirectFeasible = zDiff <= 0.05 && directXY > 0.2;
      if (isDirectFeasible) {
        for (let step = 1; step <= 8; step++) {
          const t = step / 9;
          const sx = lnk.source.x + (lnk.target.x - lnk.source.x) * t;
          const sy = lnk.source.y + (lnk.target.y - lnk.source.y) * t;
          let minDist = Infinity;
          for (let c = 0; c < cutSegs.length; c++) {
            const cs = cutSegs[c];
            const vx = cs.x2 - cs.x1;
            const vy = cs.y2 - cs.y1;
            const lenSq = vx * vx + vy * vy || 1e-9;
            const proj = Math.max(0, Math.min(1, ((sx - cs.x1) * vx + (sy - cs.y1) * vy) / lenSq));
            const px = cs.x1 + proj * vx;
            const py = cs.y1 + proj * vy;
            const d = Math.hypot(sx - px, sy - py);
            if (d < minDist) minDist = d;
          }
          if (minDist > toolDiameter * 1.15) {
            isDirectFeasible = false;
            break;
          }
        }
      }

      if (isDirectFeasible && directXY + 0.05 < lnk.baselineDist) {
        directLinkCount++;
        optimizedLinkingDist += directXY;
        localLinkResults.push({
          ...lnk,
          method: 'Direct Linking',
          optimizedDist: directXY,
          saving: lnk.baselineDist - directXY,
          waypoints: [
            { x: lnk.source.x, y: lnk.source.y },
            { x: lnk.target.x, y: lnk.target.y }
          ]
        });
      } else {
        const nodes = [{ x: lnk.source.x, y: lnk.source.y }];
        cutSegs.forEach((cs) => {
          nodes.push({ x: cs.x1, y: cs.y1 });
          nodes.push({ x: (cs.x1 + cs.x2) / 2, y: (cs.y1 + cs.y2) / 2 });
          nodes.push({ x: cs.x2, y: cs.y2 });
        });
        const targetIdx = nodes.length;
        nodes.push({ x: lnk.target.x, y: lnk.target.y });

        const nNodes = nodes.length;
        const dist = Array(nNodes).fill(Infinity);
        const prev = Array(nNodes).fill(-1);
        const used = Array(nNodes).fill(false);
        dist[0] = 0;

        for (let iter = 0; iter < nNodes; iter++) {
          let u = -1;
          let best = Infinity;
          for (let i = 0; i < nNodes; i++) {
            if (!used[i] && dist[i] < best) {
              best = dist[i];
              u = i;
            }
          }
          if (u === -1 || u === targetIdx) break;
          used[u] = true;

          for (let v = 0; v < nNodes; v++) {
            if (used[v] || u === v) continue;
            const d = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
            const maxStep = u === 0 || v === targetIdx ? toolDiameter * 4.5 : toolDiameter * 3.2;
            if (d <= maxStep && dist[u] + d < dist[v]) {
              dist[v] = dist[u] + d;
              prev[v] = u;
            }
          }
        }

        const dijkstraPathDist = dist[targetIdx];
        if (Number.isFinite(dijkstraPathDist) && dijkstraPathDist + 0.05 < lnk.baselineDist) {
          const waypoints = [];
          let curr = targetIdx;
          while (curr !== -1) {
            waypoints.unshift(nodes[curr]);
            curr = prev[curr];
          }
          dijkstraLinkCount++;
          optimizedLinkingDist += dijkstraPathDist;
          localLinkResults.push({
            ...lnk,
            method: 'Constraint-Based Dijkstra',
            optimizedDist: dijkstraPathDist,
            saving: lnk.baselineDist - dijkstraPathDist,
            waypoints
          });
        } else {
          retainedLinkCount++;
          optimizedLinkingDist += lnk.baselineDist;
          localLinkResults.push({
            ...lnk,
            method: 'Retained (Original Retract)',
            optimizedDist: lnk.baselineDist,
            saving: 0,
            waypoints: [
              { x: lnk.source.x, y: lnk.source.y },
              { x: lnk.target.x, y: lnk.target.y }
            ]
          });
        }
      }
    });
  });

  const baselineTotalNonCutting = baselineBetweenRegionsDist + baselineLinkingDist;
  const combinedTotalNonCutting = optimizedBetweenRegionsDist + optimizedLinkingDist;
  const totalSaving = Math.max(0, baselineTotalNonCutting - combinedTotalNonCutting);
  const totalReductionPct =
    baselineTotalNonCutting > 0 ? (totalSaving / baselineTotalNonCutting) * 100 : 0;

  const optimizedTimeline = [];
  optimizedOrder.forEach((regIdx, stepIdx) => {
    const reg = regions[regIdx];
    if (stepIdx > 0) {
      const prevReg = regions[optimizedOrder[stepIdx - 1]];
      optimizedTimeline.push({
        type: 'between',
        pts: [prevReg.exitPoint, reg.entryPoint]
      });
    }

    let localLinkCursor = 0;
    let inNonCutting = false;
    reg.segments.forEach((s) => {
      if (s.isCutting) {
        inNonCutting = false;
        optimizedTimeline.push({
          type: 'cutting',
          pts: [{ x: s.x1, y: s.y1 }, ...s.polyPoints]
        });
      } else if (!inNonCutting) {
        inNonCutting = true;
        const linkRes = localLinkResults.find(
          (lr) => lr.id === `${reg.id}-${localLinkCursor + 1}`
        );
        localLinkCursor++;
        if (linkRes) {
          optimizedTimeline.push({
            type: 'linking',
            pts: linkRes.waypoints
          });
        }
      }
    });
  });

  const f = (v) => v.toFixed(3);
  const cappedS =
    spindleValues.length > 0
      ? Math.min(Number(machine.spindleMax), Math.max(Number(machine.spindleMin), spindleValues[0]))
      : Math.min(Number(machine.spindleMax), 4000);

  const capFeed = (val) => Math.min(Number(machine.maxCutFeed), val);
  const capPlunge = (val) => Math.min(Number(machine.maxPlungeFeed), val);

  const outNC = [
    '%',
    'O05228 (NC_CODE_OPTIMIZER_OUTPUT)',
    `(MACHINE: ${machine.name} | TOOL D=${toolDiameter.toFixed(2)} MM)`,
    'N10 G90 G17 G21',
    'N20 G53 G0 Z0.',
    'N25 T7 M6',
    `N30 S${cappedS} M3`,
    'N35 G54',
    'N40 G17 G90'
  ];

  let ln = 45;
  optimizedOrder.forEach((regIdx) => {
    const reg = regions[regIdx];
    outNC.push(`(--- CUTTING REGION ${reg.id} | DEPTH Z=${f(reg.depthZ)} ---)`);
    outNC.push(`N${ln} G1 X${f(reg.entryPoint.x)} Y${f(reg.entryPoint.y)} F${capFeed(1200).toFixed(0)}.`);
    ln += 5;
    outNC.push(`N${ln} G0 Z${f(globalClearanceZ)}`);
    ln += 5;
    outNC.push(`N${ln} G1 Z${f(reg.depthZ)} F${capPlunge(30).toFixed(0)}.`);
    ln += 5;

    let localLinkCursor = 0;
    let inNonCuttingBlock = false;

    reg.segments.forEach((s) => {
      if (s.isCutting) {
        inNonCuttingBlock = false;
        const safeF = capFeed(s.feed).toFixed(0);
        if (s.mode === 'G2' || s.mode === 'G3') {
          if (s.r !== null) {
            outNC.push(`N${ln} ${s.mode} X${f(s.x2)} Y${f(s.y2)} R${f(s.r)} F${safeF}.`);
          } else {
            outNC.push(`N${ln} ${s.mode} X${f(s.x2)} Y${f(s.y2)} I${f(s.i)} J${f(s.j)} F${safeF}.`);
          }
        } else {
          outNC.push(`N${ln} G1 X${f(s.x2)} Y${f(s.y2)} Z${f(s.z2)} F${safeF}.`);
        }
        ln += 5;
      } else if (!inNonCuttingBlock) {
        inNonCuttingBlock = true;
        const linkRes = localLinkResults.find(
          (lr) => lr.id === `${reg.id}-${localLinkCursor + 1}`
        );
        localLinkCursor++;

        if (
          linkRes &&
          (linkRes.method === 'Direct Linking' || linkRes.method === 'Constraint-Based Dijkstra')
        ) {
          outNC.push(`(${linkRes.method.toUpperCase()} - SAVED ${f(linkRes.saving)} MM)`);
          for (let w = 1; w < linkRes.waypoints.length; w++) {
            const wp = linkRes.waypoints[w];
            outNC.push(`N${ln} G1 X${f(wp.x)} Y${f(wp.y)} F${capFeed(200).toFixed(0)}.`);
            ln += 5;
          }
        } else if (linkRes) {
          linkRes.segments.forEach((origSeg) => {
            outNC.push(
              `N${ln} ${origSeg.mode} X${f(origSeg.x2)} Y${f(origSeg.y2)} Z${f(origSeg.z2)} F${capFeed(origSeg.feed).toFixed(0)}.`
            );
            ln += 5;
          });
        }
      }
    });

    outNC.push(`N${ln} G0 Z${f(globalClearanceZ)}`);
    ln += 5;
  });

  outNC.push(`N${ln} M5`);
  outNC.push(`N${ln + 5} G53 G0 Z0.`);
  outNC.push(`N${ln + 10} M30`);
  outNC.push('%');

  const allX = [];
  const allY = [];
  segments.forEach((s) => {
    allX.push(s.x1);
    allY.push(s.y1);
    s.polyPoints.forEach((pt) => {
      allX.push(pt.x);
      allY.push(pt.y);
    });
  });

  const bounds = {
    minX: Math.min(...allX),
    maxX: Math.max(...allX),
    minY: Math.min(...allY),
    maxY: Math.max(...allY),
    minZ,
    maxZ
  };

  const warnings = [];
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const spanZ = Math.abs(bounds.maxZ - bounds.minZ);

  if (spanX > Number(machine.xTravel)) {
    warnings.push(
      `Part X span (${spanX.toFixed(1)} mm) exceeds ${machine.name} X travel (${machine.xTravel} mm).`
    );
  }
  if (spanY > Number(machine.yTravel)) {
    warnings.push(
      `Part Y span (${spanY.toFixed(1)} mm) exceeds ${machine.name} Y travel (${machine.yTravel} mm).`
    );
  }
  if (spanZ > Number(machine.zTravel)) {
    warnings.push(
      `Part Z travel (${spanZ.toFixed(1)} mm) exceeds ${machine.name} Z travel (${machine.zTravel} mm).`
    );
  }
  if (toolDiameter > Number(machine.maxShank)) {
    warnings.push(
      `Tool diameter (${toolDiameter} mm) exceeds collet max shank (${machine.maxShank} mm).`
    );
  }
  if (maxProgrammedFeed > Number(machine.maxCutFeed)) {
    warnings.push(
      `Programmed feedrate (${maxProgrammedFeed.toFixed(0)} mm/min) exceeds machine cap (${machine.maxCutFeed} mm/min) and was capped in output.`
    );
  }
  if (maxProgrammedPlunge > Number(machine.maxPlungeFeed)) {
    warnings.push(
      `Programmed plunge feed (${maxProgrammedPlunge.toFixed(0)} mm/min) exceeds plunge limit (${machine.maxPlungeFeed} mm/min).`
    );
  }
  if (spindleValues.some((s) => s > Number(machine.spindleMax))) {
    warnings.push(
      `Programmed spindle speed exceeds ${machine.spindleMax} rpm and was capped in output.`
    );
  }
  if (spindleValues.some((s) => s > 0 && s < Number(machine.spindleMin))) {
    warnings.push(
      `Programmed spindle speed is below ${machine.spindleMin} rpm minimum.`
    );
  }

  return {
    counts: {
      cuttingSegments: segments.filter((s) => s.isCutting).length,
      cuttingRegions: regions.length,
      betweenRegionsEvents: Math.max(0, regions.length - 1),
      linkingEvents: totalLinkingEvents,
      directLinksAccepted: directLinkCount,
      dijkstraLinksAccepted: dijkstraLinkCount,
      originalRetractsRetained: retainedLinkCount
    },
    metrics: {
      programmedCuttingDist: totalProgrammedCuttingDist,
      baselineTotalNonCutting,
      combinedTotalNonCutting,
      totalSaving,
      totalReductionPct,
      baselineBetweenRegionsDist,
      optimizedBetweenRegionsDist,
      baselineLinkingDist,
      optimizedLinkingDist
    },
    warnings,
    regions,
    optimizedOrder,
    betweenRegionMovesBaseline,
    betweenRegionMovesOptimized,
    localLinkResults,
    optimizedTimeline,
    bounds,
    optimizedNCContent: outNC.join('\r\n')
  };
}

function buildDynamicMetricRows(metricLabels, result) {
  if (!result) return [];
  const labels =
    Array.isArray(metricLabels) && metricLabels.length > 0
      ? metricLabels
      : [
          'Total Non-Cutting Travel (mm)',
          'Tool Travel Between Cutting Regions (mm)',
          'Toolpath Linking Movements (mm)'
        ];

  return labels.map((label) => {
    const lower = label.toLowerCase();

    if (lower.includes('between') && (lower.includes('region') || lower.includes('travel'))) {
      const base = result.metrics.baselineBetweenRegionsDist;
      const opt = result.metrics.optimizedBetweenRegionsDist;
      const diff = base - opt;
      const pct = base > 0 ? (diff / base) * 100 : 0;
      return {
        label,
        baseline: `${base.toFixed(3)} mm`,
        optimized: `${opt.toFixed(3)} mm`,
        delta: `${diff >= 0 ? '-' : '+'}${Math.abs(diff).toFixed(3)} mm (${pct.toFixed(2)}%)`,
        isImproved: diff > 0.001
      };
    }

    if (lower.includes('linking')) {
      const base = result.metrics.baselineLinkingDist;
      const opt = result.metrics.optimizedLinkingDist;
      const diff = base - opt;
      const pct = base > 0 ? (diff / base) * 100 : 0;
      return {
        label,
        baseline: `${base.toFixed(3)} mm`,
        optimized: `${opt.toFixed(3)} mm`,
        delta: `${diff >= 0 ? '-' : '+'}${Math.abs(diff).toFixed(3)} mm (${pct.toFixed(2)}%)`,
        isImproved: diff > 0.001
      };
    }

    if (lower.includes('reduction') && lower.includes('%')) {
      return {
        label,
        baseline: '0.00%',
        optimized: `${result.metrics.totalReductionPct.toFixed(2)}%`,
        delta: `-${result.metrics.totalSaving.toFixed(3)} mm saved`,
        isImproved: result.metrics.totalReductionPct > 0
      };
    }

    if (lower.includes('segment')) {
      return {
        label,
        baseline: `${result.counts.cuttingSegments}`,
        optimized: `${result.counts.cuttingSegments}`,
        delta: '100% Preserved',
        isImproved: false
      };
    }

    if (lower.includes('region') && !lower.includes('travel') && !lower.includes('between')) {
      return {
        label,
        baseline: `${result.counts.cuttingRegions}`,
        optimized: `${result.counts.cuttingRegions}`,
        delta: 'All Visited (Open-Path)',
        isImproved: false
      };
    }

    if (lower.includes('cutting') && !lower.includes('non-cutting') && lower.includes('mm')) {
      return {
        label,
        baseline: `${result.metrics.programmedCuttingDist.toFixed(3)} mm`,
        optimized: `${result.metrics.programmedCuttingDist.toFixed(3)} mm`,
        delta: '0.000 mm (Preserved)',
        isImproved: false
      };
    }

    const base = result.metrics.baselineTotalNonCutting;
    const opt = result.metrics.combinedTotalNonCutting;
    const diff = base - opt;
    const pct = base > 0 ? (diff / base) * 100 : 0;
    return {
      label,
      baseline: `${base.toFixed(3)} mm`,
      optimized: `${opt.toFixed(3)} mm`,
      delta: `${diff >= 0 ? '-' : '+'}${Math.abs(diff).toFixed(3)} mm (${pct.toFixed(2)}%)`,
      isImproved: diff > 0.001
    };
  });
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

// ============================================================================
// "YOUR MACHINE" MODAL DIALOG
// ============================================================================
function YourMachineModal({ isOpen, onClose, activeMachine, onSaveMachine }) {
  const [draft, setDraft] = useState(activeMachine);

  useEffect(() => {
    if (isOpen) setDraft(activeMachine);
  }, [isOpen, activeMachine]);

  if (!isOpen) return null;

  const handlePresetChange = (presetId) => {
    const found = MACHINE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    if (found.id === 'custom-machine') {
      setDraft({
        ...draft,
        id: 'custom-machine',
        name: draft.isCustom ? draft.name : 'Custom CNC Machine',
        description: found.description,
        isCustom: true
      });
    } else {
      setDraft({ ...found });
    }
  };

  const updateField = (key, val) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveMachine(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#D8DEE6] rounded-[6px] max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 pt-5 pb-4 border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Your machine</h2>
            <p className="text-xs text-[#475569] mt-1 leading-relaxed">
              These numbers set the defaults, the limits and the warnings everywhere on this site. They are saved in this browser only.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#0F172A] rounded"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-5 text-xs">
          <div className="space-y-2">
            <label className="block font-medium text-[#0F172A]">Start from</label>
            <select
              value={draft.id || 'haas-vf2'}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-[#1D4ED8] rounded-[6px] bg-white text-[#0F172A] focus:outline-none"
            >
              {MACHINE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
            <p className="text-[11.5px] text-[#475569] leading-relaxed">{draft.description}</p>
          </div>

          <div className="space-y-1.5">
            <label className="block font-medium text-[#0F172A]">Name</label>
            <input
              type="text"
              required
              value={draft.name}
              onChange={(e) => updateField('name', e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-[6px] bg-[#F1F5F9] focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-3 pt-1">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#475569]">
              WORK ENVELOPE
            </div>
            {[
              { label: 'X travel', key: 'xTravel', unit: 'mm' },
              { label: 'Y travel', key: 'yTravel', unit: 'mm' },
              { label: 'Z travel', key: 'zTravel', unit: 'mm' }
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4">
                <label className="text-[#0F172A] font-medium">{item.label}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    min="1"
                    required
                    value={draft[item.key]}
                    onChange={(e) => updateField(item.key, Number(e.target.value))}
                    className="w-32 px-3 py-1.5 text-right font-mono tabular-nums border border-[#CBD5E1] rounded-[6px] bg-[#F1F5F9] focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <span className="w-12 text-[#475569]">{item.unit}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3.5 pt-2 border-t border-[#E2E8F0]">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#475569]">
              LIMITS
            </div>
            {[
              { label: 'Fastest cutting feed', key: 'maxCutFeed', unit: 'mm/min' },
              { label: 'Fastest plunge', key: 'maxPlungeFeed', unit: 'mm/min' },
              { label: 'Rapid rate', key: 'rapidRate', unit: 'mm/min' },
              { label: 'Spindle maximum', key: 'spindleMax', unit: 'rpm' },
              { label: 'Spindle minimum', key: 'spindleMin', unit: 'rpm' },
              { label: 'Safe height above the stock', key: 'safeHeight', unit: 'mm' },
              { label: 'Largest shank the collet holds', key: 'maxShank', unit: 'mm' }
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4">
                <label className="text-[#0F172A] font-medium">{item.label}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={draft[item.key]}
                    onChange={(e) => updateField(item.key, Number(e.target.value))}
                    className="w-32 px-3 py-1.5 text-right font-mono tabular-nums border border-[#CBD5E1] rounded-[6px] bg-[#F1F5F9] focus:bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <span className="w-12 text-[#475569]">{item.unit}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
            <label className="block font-medium text-[#0F172A]">When a job needs another bit</label>
            <select
              value={draft.toolChangePolicy}
              onChange={(e) => updateField('toolChangePolicy', e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
            >
              <option value="Automatic tool changer (M6)">Automatic tool changer (M6)</option>
              <option value="One file per bit (recommended)">One file per bit (recommended)</option>
              <option value="Pause for manual tool change (M0)">Pause for manual tool change (M0)</option>
            </select>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] text-xs sm:text-sm font-medium rounded-[6px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium rounded-[6px]"
            >
              Save machine
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// INTERACTIVE 2D CAD BACKPLOT CANVAS COMPONENT
// ============================================================================
function ToolpathBackplotCanvas({
  result,
  machine,
  viewMode,
  showCutting,
  showNonCutting,
  showMachineEnvelope,
  progressPct
}) {
  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cursorCoord, setCursorCoord] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [result, showMachineEnvelope]);

  const activeBounds = useMemo(() => {
    if (!result) return { minX: -100, maxX: 100, minY: -100, maxY: 100 };
    if (!showMachineEnvelope || !machine) return result.bounds;
    const halfX = Number(machine.xTravel) / 2;
    const halfY = Number(machine.yTravel) / 2;
    return {
      minX: Math.min(result.bounds.minX, -halfX),
      maxX: Math.max(result.bounds.maxX, halfX),
      minY: Math.min(result.bounds.minY, -halfY),
      maxY: Math.max(result.bounds.maxY, halfY)
    };
  }, [result, showMachineEnvelope, machine]);

  const toScreen = (wx, wy, width, height) => {
    const { minX, maxX, minY, maxY } = activeBounds;
    const spanX = Math.max(10, maxX - minX);
    const spanY = Math.max(10, maxY - minY);
    const pad = 42;
    const baseScale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
    const scale = baseScale * zoom;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    return {
      sx: width / 2 + (wx - midX) * scale + pan.x,
      sy: height / 2 - (wy - midY) * scale + pan.y
    };
  };

  const toWorld = (sx, sy, width, height) => {
    const { minX, maxX, minY, maxY } = activeBounds;
    const spanX = Math.max(10, maxX - minX);
    const spanY = Math.max(10, maxY - minY);
    const pad = 42;
    const baseScale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
    const scale = baseScale * zoom;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    return {
      wx: (sx - width / 2 - pan.x) / scale + midX,
      wy: -(sy - height / 2 - pan.y) / scale + midY
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.7;
    const step = 24;
    for (let gx = pan.x % step; gx < w; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = pan.y % step; gy < h; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    if (showMachineEnvelope && machine) {
      const halfX = Number(machine.xTravel) / 2;
      const halfY = Number(machine.yTravel) / 2;
      const topLeft = toScreen(-halfX, halfY, w, h);
      const botRight = toScreen(halfX, -halfY, w, h);
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(topLeft.sx, topLeft.sy, botRight.sx - topLeft.sx, botRight.sy - topLeft.sy);
      ctx.setLineDash([]);
      ctx.fillStyle = '#B45309';
      ctx.font = '10px monospace';
      ctx.fillText(
        `${machine.name} Travel (${machine.xTravel}×${machine.yTravel} mm)`,
        topLeft.sx + 6,
        topLeft.sy + 13
      );
    }

    const origin = toScreen(0, 0, w, h);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(origin.sx - 10, origin.sy);
    ctx.lineTo(origin.sx + 10, origin.sy);
    ctx.moveTo(origin.sx, origin.sy - 10);
    ctx.lineTo(origin.sx, origin.sy + 10);
    ctx.stroke();

    if (showCutting) {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.4;
      result.regions.forEach((reg) => {
        reg.segments
          .filter((s) => s.isCutting)
          .forEach((s) => {
            const pStart = toScreen(s.x1, s.y1, w, h);
            ctx.beginPath();
            ctx.moveTo(pStart.sx, pStart.sy);
            s.polyPoints.forEach((pt) => {
              const pNext = toScreen(pt.x, pt.y, w, h);
              ctx.lineTo(pNext.sx, pNext.sy);
            });
            ctx.stroke();
          });
      });
    }

    if (showNonCutting) {
      if (viewMode === 'baseline' || viewMode === 'overlay') {
        ctx.strokeStyle = viewMode === 'overlay' ? 'rgba(220, 38, 38, 0.42)' : '#DC2626';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 4]);
        result.betweenRegionMovesBaseline.forEach((mv) => {
          const p1 = toScreen(mv.x1, mv.y1, w, h);
          const p2 = toScreen(mv.x2, mv.y2, w, h);
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      }

      if (viewMode === 'optimized' || viewMode === 'overlay') {
        ctx.strokeStyle = '#1D4ED8';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 3]);
        result.betweenRegionMovesOptimized.forEach((mv) => {
          const p1 = toScreen(mv.x1, mv.y1, w, h);
          const p2 = toScreen(mv.x2, mv.y2, w, h);
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.stroke();

          const mx = (p1.sx + p2.sx) / 2;
          const my = (p1.sy + p2.sy) / 2;
          const ang = Math.atan2(p2.sy - p1.sy, p2.sx - p1.sx);
          ctx.save();
          ctx.setLineDash([]);
          ctx.fillStyle = '#1D4ED8';
          ctx.translate(mx, my);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(5, 0);
          ctx.lineTo(-4, -3);
          ctx.lineTo(-4, 3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
        ctx.setLineDash([]);
      }

      result.localLinkResults.forEach((lnk) => {
        if (viewMode === 'baseline' || viewMode === 'overlay') {
          const p1 = toScreen(lnk.source.x, lnk.source.y, w, h);
          const p2 = toScreen(lnk.target.x, lnk.target.y, w, h);
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (
          (viewMode === 'optimized' || viewMode === 'overlay') &&
          (lnk.method === 'Direct Linking' || lnk.method === 'Constraint-Based Dijkstra')
        ) {
          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          lnk.waypoints.forEach((wp, idx) => {
            const pt = toScreen(wp.x, wp.y, w, h);
            if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
            else ctx.lineTo(pt.sx, pt.sy);
          });
          ctx.stroke();
        }
      });
    }

    const seq =
      viewMode === 'baseline'
        ? result.regions.map((_, idx) => idx)
        : result.optimizedOrder;

    seq.forEach((regIdx, stepIdx) => {
      const reg = result.regions[regIdx];
      const entryPt = toScreen(reg.entryPoint.x, reg.entryPoint.y, w, h);
      const exitPt = toScreen(reg.exitPoint.x, reg.exitPoint.y, w, h);

      ctx.fillStyle = '#DC2626';
      ctx.fillRect(exitPt.sx - 2.5, exitPt.sy - 2.5, 5, 5);

      ctx.fillStyle = viewMode === 'baseline' ? '#475569' : '#0F172A';
      ctx.beginPath();
      ctx.arc(entryPt.sx, entryPt.sy, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(stepIdx + 1), entryPt.sx, entryPt.sy);
    });

    if (result.optimizedTimeline && result.optimizedTimeline.length > 0) {
      const totalItems = result.optimizedTimeline.length;
      const targetIdx = Math.min(
        totalItems - 1,
        Math.max(0, Math.floor((progressPct / 100) * (totalItems - 1)))
      );
      const item = result.optimizedTimeline[targetIdx];
      const pt = item.pts[item.pts.length - 1];
      const sc = toScreen(pt.x, pt.y, w, h);

      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(29, 78, 216, 0.2)';
      ctx.beginPath();
      ctx.arc(sc.sx, sc.sy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(sc.sx, sc.sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [
    result,
    machine,
    activeBounds,
    viewMode,
    showCutting,
    showNonCutting,
    showMachineEnvelope,
    progressPct,
    zoom,
    pan
  ]);

  const handleWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoom((z) => Math.max(0.35, Math.min(8, +(z * factor).toFixed(3))));
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { wx, wy } = toWorld(sx, sy, rect.width, rect.height);
    setCursorCoord({ x: wx, y: wy });

    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const partWidth = result ? (result.bounds.maxX - result.bounds.minX).toFixed(2) : '0.00';
  const partHeight = result ? (result.bounds.maxY - result.bounds.minY).toFixed(2) : '0.00';
  const partZ = result ? result.bounds.minZ.toFixed(2) : '0.00';

  return (
    <div className="relative w-full h-[420px] border border-[#D8DEE6] rounded-[6px] overflow-hidden bg-[#F8FAFC] select-none">
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onMouseDown={(e) => {
          setIsDragging(true);
          setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
        onMouseMove={handleMouseMove}
        className="w-full h-full cursor-crosshair block"
      />

      <div className="absolute top-3 left-3 bg-white/95 border border-[#D8DEE6] rounded-[6px] px-3 py-2 text-[11px] text-[#334155] space-y-1">
        <div className="flex items-center gap-2">
          <span className="inline-block w-4 h-[2px] bg-[#1E293B]" />
          <span>Cutting Path (G1/G2/G3)</span>
        </div>
        {(viewMode === 'optimized' || viewMode === 'overlay') && (
          <>
            <div className="flex items-center gap-2">
              <span className="inline-block w-4 h-[2px] border-t-2 border-dashed border-[#1D4ED8]" />
              <span>Optimized Region Travel (Open-Path ATSP)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-4 h-[2.5px] bg-[#15803D]" />
              <span>Optimized Linking Moves (Direct / Dijkstra)</span>
            </div>
          </>
        )}
        {(viewMode === 'baseline' || viewMode === 'overlay') && (
          <div className="flex items-center gap-2">
            <span className="inline-block w-4 h-[2px] border-t-2 border-dashed border-[#DC2626]" />
            <span>Baseline CAM Non-Cutting Moves</span>
          </div>
        )}
      </div>

      <div className="absolute top-3 right-3 flex items-center gap-1 bg-white border border-[#D8DEE6] rounded-[6px] p-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(8, +(z * 1.25).toFixed(2)))}
          className="p-1.5 text-[#334155] hover:bg-[#F1F5F9] rounded"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.35, +(z / 1.25).toFixed(2)))}
          className="p-1.5 text-[#334155] hover:bg-[#F1F5F9] rounded"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="p-1.5 text-[#334155] hover:bg-[#F1F5F9] rounded"
          title="Fit View"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#475569] bg-white/95 border border-[#D8DEE6] rounded-[4px] px-3 py-1 tabular-nums">
        <span>
          X: {cursorCoord.x.toFixed(3)} mm &nbsp;|&nbsp; Y: {cursorCoord.y.toFixed(3)} mm &nbsp;|&nbsp; Z min: {partZ} mm
        </span>
        <span>
          Part Span: {partWidth} &times; {partHeight} mm &nbsp;|&nbsp; Zoom: {(zoom * 100).toFixed(0)}%
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// DEFAULT ABOUT & HELP CONTENT (EDITABLE BY ADMIN)
// ============================================================================
const ABOUT_STORAGE_KEY = 'nc_code_optimizer_about_v1';

const DEFAULT_ABOUT_CONTENT = {
  title: 'About & Help',
  overviewParagraph1:
    'NC Code Optimizer is a web-based platform that serves as a unified hub for hosting, discovering, simulating, and running CNC G-code optimizers (.nc, .tap, .cnc, .ngc) created by various developers. The platform is completely machine-agnostic and method-agnostic—the target machine type, axis configuration, target workpiece geometry, and optimization objectives depend entirely on each optimizer published by its developer.',
  overviewParagraph2:
    'You can configure your own machine work envelope, feedrate limits, spindle speed bounds, safe Z height, and tool collet capacity anytime under Edit machine so that toolpath checks and generated outputs align with the specific CNC equipment you operate.',
  howToUseTitle: 'How to Use NC Code Optimizer',
  howToUseSteps: [
    'Select an optimizer. On the Optimizers page, browse the catalog of published optimizers, review each developer’s target geometry specification, optimization capability, and Before & After sample toolpath previews, then click Use This Optimizer to open the workspace.',
    'Configure your machine and upload your NC file. Adjust your machine parameters under Edit machine if needed, then upload your .nc file. The cutter diameter is detected automatically from the G-code header when available, or can be entered manually in millimeters.',
    'Run the optimizer and check warnings. Click Run Optimization to execute the selected optimizer and generate an updated G-code program. Any part dimensions, cutter sizes, feedrates, or spindle speeds that exceed your configured machine profile limits are flagged immediately.',
    'Inspect the 2D toolpath simulation. Use the Overlay Comparison, Baseline NC, and Optimized NC views to inspect and compare the toolpath on the 2D canvas. Scroll to zoom, drag to pan, and use the timeline scrubber to step through the sequence.',
    'Download or save your result. Once optimization finishes, download the _OPTIMIZED.nc output directly to your computer, or sign in to save optimization records and files to your account.'
  ],
  beforeRunningTitle: 'Before Running on Your CNC Machine',
  beforeRunningItems: [
    'Verify work coordinate zero (G54). Confirm that the workpiece origin (X0 Y0 Z0) on your machine controller matches the coordinate setup used in your G-code file.',
    'Check Safe Z clearance. Ensure the Safe height above the stock setting in Edit machine clears all vises, clamps, and fixtures on your machine table.',
    'Perform a dry run first. Always verify generated G-code in your controller’s graphics simulator or run an above-stock air cut before machining actual material.'
  ],
  safetyChecksTitle: 'Machine Profiles & Safety Checks',
  safetyChecksItems: [
    'Work Envelope Verification: Compares the overall X, Y, and Z span of the toolpath against your configured machine axis travel limits.',
    'Feedrate & Spindle Guardrails: Ensures cutting feedrates, plunge rates, and spindle RPM values remain within your configured machine bounds.',
    'Tool & Collet Check: Alerts you if the specified cutter diameter exceeds the maximum shank size supported by your machine’s collet or tool holder.'
  ],
  supportedControllersTitle: 'Supported Controllers & Formats',
  supportedControllersText:
    'NC Code Optimizer supports standard RS-274 G-code files (.nc, .tap, .cnc, .ngc, .txt) across industrial and desktop CNC controllers, including Haas, Fanuc, Mazak, DMG MORI, Tormach PathPilot, GRBL, and Mach3/Mach4.',
  accountRolesTitle: 'Account Roles',
  accountRolesItems: [
    'Guest Users: Can browse published optimizers, upload .nc files, run 2D simulations, and download _OPTIMIZED.nc files without signing in.',
    'Regular Users: Can save optimization history and download previously generated .nc files from the Saved .nc tab, as well as edit their profile.',
    'Developers: Can publish, edit, and manage their own optimizers on the Optimizers catalog along with matching Before & After .nc toolpath samples and optional disclaimers.'
  ]
};

function loadSavedAboutContent() {
  try {
    const raw = localStorage.getItem(ABOUT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_ABOUT_CONTENT, ...parsed };
      }
    }
  } catch (e) {}
  return { ...DEFAULT_ABOUT_CONTENT };
}

function renderBoldLeadItem(text) {
  const colonIdx = text.indexOf(':');
  const dotIdx = text.indexOf('.');
  let splitIdx = -1;
  if (colonIdx > 0 && colonIdx <= 45 && (dotIdx === -1 || colonIdx < dotIdx)) {
    splitIdx = colonIdx + 1;
  } else if (dotIdx > 0 && dotIdx <= 55) {
    splitIdx = dotIdx + 1;
  }
  if (splitIdx > 0) {
    return (
      <>
        <strong className="text-[#0F172A]">{text.slice(0, splitIdx)}</strong>
        {text.slice(splitIdx)}
      </>
    );
  }
  return text;
}

// ============================================================================
// ABOUT & HELP VIEW COMPONENT (WITH ADMIN EDIT MODE)
// ============================================================================
function AboutAndHelpView({
  activeMachine,
  onEditMachine,
  aboutContent,
  isAdmin,
  isEditing,
  setIsEditing,
  onSaveAboutContent,
  onResetAboutContent
}) {
  const [draft, setDraft] = useState(aboutContent);

  useEffect(() => {
    setDraft(aboutContent);
  }, [aboutContent, isEditing]);

  const handleListTextChange = (key, rawLines) => {
    const arr = rawLines
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    setDraft((prev) => ({ ...prev, [key]: arr }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveAboutContent(draft);
    setIsEditing(false);
  };

  if (isAdmin && isEditing) {
    return (
      <div className="max-w-4xl mx-auto bg-white border border-[#D8DEE6] rounded-[6px] p-6 sm:p-8 space-y-5 text-xs">
        <div className="border-b border-[#E2E8F0] pb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Edit About &amp; Help Content</h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Changes saved here will immediately update the About &amp; Help page for all visitors.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetAboutContent();
                setIsEditing(false);
              }}
              className="px-3 py-1.5 bg-white border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] rounded-[6px] font-medium"
            >
              Reset Default
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-3 py-1.5 bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] rounded-[6px] font-medium"
            >
              Cancel
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Page Heading</label>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Overview Paragraph 1
            </label>
            <textarea
              rows={3}
              required
              value={draft.overviewParagraph1}
              onChange={(e) => setDraft((p) => ({ ...p, overviewParagraph1: e.target.value }))}
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Overview Paragraph 2 (Machine Configuration Note)
            </label>
            <textarea
              rows={2}
              value={draft.overviewParagraph2}
              onChange={(e) => setDraft((p) => ({ ...p, overviewParagraph2: e.target.value }))}
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-4">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Section 1 Title
              </label>
              <input
                type="text"
                value={draft.howToUseTitle}
                onChange={(e) => setDraft((p) => ({ ...p, howToUseTitle: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] mb-2"
              />
              <label className="block text-[11px] text-[#64748B] mb-1">
                Steps (one numbered step per line)
              </label>
              <textarea
                rows={6}
                value={(draft.howToUseSteps || []).join('\n')}
                onChange={(e) => handleListTextChange('howToUseSteps', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] leading-relaxed"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Section 2 Title
              </label>
              <input
                type="text"
                value={draft.beforeRunningTitle}
                onChange={(e) => setDraft((p) => ({ ...p, beforeRunningTitle: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] mb-2"
              />
              <label className="block text-[11px] text-[#64748B] mb-1">
                Checklist items (one bullet per line)
              </label>
              <textarea
                rows={4}
                value={(draft.beforeRunningItems || []).join('\n')}
                onChange={(e) => handleListTextChange('beforeRunningItems', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] leading-relaxed"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Section 3 Title
              </label>
              <input
                type="text"
                value={draft.safetyChecksTitle}
                onChange={(e) => setDraft((p) => ({ ...p, safetyChecksTitle: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] mb-2"
              />
              <label className="block text-[11px] text-[#64748B] mb-1">
                Safety check items (one bullet per line)
              </label>
              <textarea
                rows={4}
                value={(draft.safetyChecksItems || []).join('\n')}
                onChange={(e) => handleListTextChange('safetyChecksItems', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] leading-relaxed"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Section 4 Title
              </label>
              <input
                type="text"
                value={draft.supportedControllersTitle}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, supportedControllersTitle: e.target.value }))
                }
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] mb-2"
              />
              <textarea
                rows={3}
                value={draft.supportedControllersText}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, supportedControllersText: e.target.value }))
                }
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] leading-relaxed"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Section 5 Title
              </label>
              <input
                type="text"
                value={draft.accountRolesTitle}
                onChange={(e) => setDraft((p) => ({ ...p, accountRolesTitle: e.target.value }))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] mb-2"
              />
              <label className="block text-[11px] text-[#64748B] mb-1">
                Account role descriptions (one bullet per line)
              </label>
              <textarea
                rows={4}
                value={(draft.accountRolesItems || []).join('\n')}
                onChange={(e) => handleListTextChange('accountRolesItems', e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] leading-relaxed"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] font-medium rounded-[6px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-medium rounded-[6px] flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save About &amp; Help</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto bg-white border border-[#D8DEE6] rounded-[6px] p-6 sm:p-8 space-y-6 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
      <div className="border-b border-[#E2E8F0] pb-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-[#0F172A]">{aboutContent.title}</h1>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-3 py-1.5 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit About &amp; Help</span>
            </button>
          )}
        </div>
        <p>{aboutContent.overviewParagraph1}</p>
        {aboutContent.overviewParagraph2 && <p>{aboutContent.overviewParagraph2}</p>}
        <p className="text-xs text-[#475569]">
          Active machine profile:{' '}
          <strong className="text-[#0F172A]">{activeMachine.name}</strong> &mdash;{' '}
          <button
            type="button"
            onClick={onEditMachine}
            className="text-[#1D4ED8] font-semibold hover:underline"
          >
            Edit machine
          </button>
        </p>
      </div>

      <section className="space-y-2.5">
        <h2 className="text-base font-bold text-[#0F172A]">{aboutContent.howToUseTitle}</h2>
        <ol className="list-decimal pl-5 space-y-2">
          {(aboutContent.howToUseSteps || []).map((step, idx) => (
            <li key={idx}>{renderBoldLeadItem(step)}</li>
          ))}
        </ol>
      </section>

      <section className="space-y-2.5 border-t border-[#E2E8F0] pt-5">
        <h2 className="text-base font-bold text-[#0F172A]">{aboutContent.beforeRunningTitle}</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          {(aboutContent.beforeRunningItems || []).map((item, idx) => (
            <li key={idx}>{renderBoldLeadItem(item)}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2.5 border-t border-[#E2E8F0] pt-5">
        <h2 className="text-base font-bold text-[#0F172A]">{aboutContent.safetyChecksTitle}</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          {(aboutContent.safetyChecksItems || []).map((item, idx) => (
            <li key={idx}>{renderBoldLeadItem(item)}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 border-t border-[#E2E8F0] pt-5">
        <h2 className="text-base font-bold text-[#0F172A]">
          {aboutContent.supportedControllersTitle}
        </h2>
        <p>{aboutContent.supportedControllersText}</p>
      </section>

      <section className="space-y-2 border-t border-[#E2E8F0] pt-5">
        <h2 className="text-base font-bold text-[#0F172A]">{aboutContent.accountRolesTitle}</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          {(aboutContent.accountRolesItems || []).map((item, idx) => (
            <li key={idx}>{renderBoldLeadItem(item)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ============================================================================
// LANDING PAGE VIEW (LENS.ORG-INSPIRED FIRST PAGE, ACCESSIBLE VIA LOGO CLICK)
// ============================================================================
function HeroToolpathDemoSVG({ mode = 'side' }) {
  // Six asymmetric pockets laid out across a clean 2D workpiece grid
  const pockets = [
    { id: 1, path: 'M 28 34 L 70 30 L 76 58 L 32 62 Z', en: [50, 44], ex: [68, 52] },
    { id: 2, path: 'M 104 26 L 148 28 L 144 58 L 100 56 Z', en: [112, 38], ex: [138, 48] },
    { id: 3, path: 'M 178 30 L 222 36 L 216 64 L 174 58 Z', en: [188, 42], ex: [210, 54] },
    { id: 4, path: 'M 32 88 L 78 84 L 74 114 L 28 118 Z', en: [42, 100], ex: [68, 106] },
    { id: 5, path: 'M 106 86 L 150 90 L 146 118 L 102 114 Z', en: [116, 100], ex: [140, 108] },
    { id: 6, path: 'M 178 84 L 224 88 L 220 116 L 174 112 Z', en: [190, 96], ex: [212, 106] }
  ];

  // Scattered inefficient CAM sequence: 1 -> 6 -> 2 -> 4 -> 3 -> 5
  const beforeOrder = [0, 5, 1, 3, 2, 4];
  // Neat short optimized sequence: 1 -> 2 -> 3 -> 6 -> 5 -> 4
  const afterOrder = [0, 1, 2, 5, 4, 3];

  const renderPanel = (order, type, viewTitle, badgeColor, strokeColor, keyPrefix) => (
    <div className="bg-[#0B192C]/85 border border-white/15 rounded-[6px] p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-mono font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-[3px] border ${badgeColor}`}>
          {viewTitle}
        </span>
        <span className="text-[10px] font-mono text-slate-300/80">
          {type === 'before' ? 'Long air moves' : 'Short air moves'}
        </span>
      </div>

      <svg viewBox="0 0 252 142" className="w-full h-auto block rounded-[4px] bg-[#0F2137]">
        <defs>
          <pattern id={`hero-grid-${keyPrefix}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="252" height="142" fill={`url(#hero-grid-${keyPrefix})`} />

        {/* Unchanged cutting pockets */}
        {pockets.map((p) => (
          <path
            key={`${keyPrefix}-p-${p.id}`}
            d={p.path}
            fill="rgba(226,232,240,0.06)"
            stroke="rgba(226,232,240,0.72)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        ))}

        {/* Air travel lines between pockets */}
        {order.slice(0, -1).map((fromIdx, step) => {
          const toIdx = order[step + 1];
          const from = pockets[fromIdx].ex;
          const to = pockets[toIdx].en;
          return (
            <line
              key={`${keyPrefix}-l-${step}`}
              x1={from[0]}
              y1={from[1]}
              x2={to[0]}
              y2={to[1]}
              stroke={strokeColor}
              strokeWidth={type === 'before' ? '1.8' : '2.1'}
              strokeDasharray="4 3"
              opacity="0.95"
            />
          );
        })}

        {/* Visiting order dots */}
        {order.map((pIdx, step) => {
          const pt = pockets[pIdx].en;
          return (
            <g key={`${keyPrefix}-n-${step}`}>
              <circle
                cx={pt[0]}
                cy={pt[1]}
                r="7.5"
                fill={type === 'before' ? '#991B1B' : '#0369A1'}
                stroke="#FFFFFF"
                strokeWidth="1.1"
              />
              <text
                x={pt[0]}
                y={pt[1] + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="8"
                fontWeight="700"
                fontFamily="monospace"
              >
                {step + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );

  if (mode === 'before') {
    return renderPanel(
      beforeOrder,
      'before',
      'Before • Standard CAM',
      'bg-[#FEF2F2]/15 border-[#F87171]/50 text-[#FCA5A5]',
      '#F87171',
      'single-before'
    );
  }
  if (mode === 'after') {
    return renderPanel(
      afterOrder,
      'after',
      'After • Optimized',
      'bg-[#ECFDF5]/15 border-[#34D399]/50 text-[#6EE7B7]',
      '#34D399',
      'single-after'
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {renderPanel(
        beforeOrder,
        'before',
        'Before',
        'bg-[#FEF2F2]/15 border-[#F87171]/50 text-[#FCA5A5]',
        '#F87171',
        'side-before'
      )}
      {renderPanel(
        afterOrder,
        'after',
        'After',
        'bg-[#ECFDF5]/15 border-[#34D399]/50 text-[#6EE7B7]',
        '#34D399',
        'side-after'
      )}
    </div>
  );
}

function LandingPageView({ onExploreOptimizers, onLearnMore }) {
  const [heroMode, setHeroMode] = useState('side'); // 'side' | 'before' | 'after'
  const [slideIdx, setSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [imgFailed, setImgFailed] = useState({ mpl: false, dev: false });

  const slides = [
    {
      id: 'supporters',
      title: 'Supporters',
      src: '/mpl-logo.png',
      alt: 'Manufacturing Process Laboratory - Industrial Engineering, Telkom University',
      caption: 'Manufacturing Process Laboratory • Industrial Engineering, Telkom University',
      imgClass: 'max-h-[190px] w-full object-contain px-4 sm:px-6'
    },
    {
      id: 'developers',
      title: 'Optimizer Developers',
      src: '/optimizer-developers.jpg',
      alt: 'NC Code Optimizer student developers from 2025 and 2026 cohorts',
      caption: 'Haekal Arkan M. (2025) • Rido Amari (2026) • Dimas Fadilah L. N. H. (2026) • Farrel Maisoon M. (2026)',
      imgClass: 'max-h-[290px] w-full object-contain rounded-[4px]'
    }
  ];

  useEffect(() => {
    if (isPaused) return;
    const t = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(t);
  }, [isPaused, slides.length]);

  const currentSlide = slides[slideIdx];

  return (
    <div className="w-full">
      {/* ===================================================================
          HERO SECTION (LENS.ORG-INSPIRED BLUEPRINT BAND + CURVED TRANSITION)
      =================================================================== */}
      <section className="relative bg-gradient-to-br from-[#0B1B2E] via-[#122B4A] to-[#1A436E] text-white overflow-hidden">
        {/* Subtle CAD drafting grid background */}
        <div
          className="absolute inset-0 opacity-[0.14] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.45) 1px, transparent 1px)',
            backgroundSize: '40px 40px'
          }}
        />
        <svg
          className="absolute right-0 top-0 h-full w-1/2 opacity-[0.07] pointer-events-none"
          viewBox="0 0 400 400"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="300" cy="180" r="140" stroke="#93C5FD" strokeWidth="1" strokeDasharray="6 6" />
          <circle cx="300" cy="180" r="220" stroke="#93C5FD" strokeWidth="1" />
          <line x1="80" y1="180" x2="400" y2="180" stroke="#93C5FD" strokeWidth="0.8" />
          <line x1="300" y1="0" x2="300" y2="400" stroke="#93C5FD" strokeWidth="0.8" />
        </svg>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-20 lg:pt-16 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Side: Plain-Language Explanation */}
            <div className="lg:col-span-6 space-y-5">
              <div className="text-[11px] font-mono font-semibold tracking-[0.14em] uppercase text-[#7DD3FC]">
                Web-Based CNC Toolpath Platform
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.16]">
                Smarter paths for CNC machines, right in your browser
              </h1>

              <p className="text-sm sm:text-[15.5px] text-slate-200/95 leading-relaxed max-w-xl">
                When a CNC milling machine cuts a part, the cutting tool often wastes time moving through empty air between shapes. <strong className="text-white font-semibold">NC Code Optimizer</strong> reads your standard <code className="font-mono text-[#BAE6FD] bg-white/10 px-1.5 py-0.5 rounded">.nc</code> machining file, finds shorter travel paths without changing your part&apos;s cut shape, and lets you visually compare Before and After before running the machine.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onExploreOptimizers}
                  className="px-5 py-2.5 bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-sm font-semibold rounded-[6px] inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <span>Explore Optimizers</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onLearnMore}
                  className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/25 text-sm font-semibold rounded-[6px] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>How It Works</span>
                </button>
              </div>
            </div>

            {/* Right Side: Translucent Interactive Visualization Panel (Lens.org card style) */}
            <div className="lg:col-span-6">
              <div className="bg-[#0E2440]/90 backdrop-blur-sm border border-white/15 rounded-[8px] p-5 sm:p-6 shadow-2xl space-y-4">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-mono font-semibold tracking-[0.14em] uppercase text-[#38BDF8]">
                    Visual Concept
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white">
                    See What Optimization Changes
                  </h2>
                </div>

                {/* Underlined Tabs (Lens.org inspired) */}
                <div className="flex items-center gap-5 border-b border-white/15 text-xs font-medium">
                  {[
                    { id: 'side', label: 'Side-by-Side' },
                    { id: 'before', label: 'Before' },
                    { id: 'after', label: 'After' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHeroMode(tab.id)}
                      className={`pb-2.5 -mb-px border-b-2 transition-colors cursor-pointer ${
                        heroMode === tab.id
                          ? 'border-[#38BDF8] text-white font-semibold'
                          : 'border-transparent text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <HeroToolpathDemoSVG mode={heroMode} />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200 pt-0.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block w-3.5 h-[2px] bg-slate-200" />
                      <span>Actual cut (unchanged)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block w-3.5 h-0 border-t-2 border-dashed border-[#F87171]" />
                      <span>Air travel (before)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block w-3.5 h-0 border-t-2 border-dashed border-[#34D399]" />
                      <span>Air travel (after)</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lens.org-style curved bottom transition */}
        <div className="w-full overflow-hidden leading-none pointer-events-none">
          <svg
            viewBox="0 0 1440 72"
            preserveAspectRatio="none"
            className="w-full h-10 sm:h-14 lg:h-16 block"
            aria-hidden="true"
          >
            <path
              d="M0,18 L520,18 C610,18 625,68 725,68 L1440,68 L1440,72 L0,72 Z"
              fill="#F8FAFC"
            />
          </svg>
        </div>
      </section>

      {/* ===================================================================
          HISTORY / INITIATIVE & SUPPORTERS / DEVELOPERS SLIDER (LENS.ORG BAND)
      =================================================================== */}
      <section className="bg-[#F8FAFC] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Side: Initiative History */}
            <div className="lg:col-span-5 space-y-4">
              <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#0284C7]">
                Our Initiative
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] leading-tight">
                Born from Hands-On Research at the Manufacturing Process Laboratory
              </h2>
              <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
                <p>
                  <strong className="text-[#0F172A]">NC Code Optimizer</strong> began as an initiative at the <strong className="text-[#0F172A]">Manufacturing Process Laboratory</strong>, Industrial Engineering, <strong className="text-[#0F172A]">Telkom University</strong>. It emerged from repeated machining experiments and research projects aimed at producing more efficient CNC toolpaths—cutting down unnecessary non-productive movement while preserving the exact programmed geometry.
                </p>
                <p>
                  Over multiple cohorts, students developed specialized algorithms—from multi-pocket path sequencing and loop-based airtime minimization to geometry-adaptive point filtering. Instead of leaving these proven results locked inside isolated scripts and lab reports, this platform brings them together in one accessible, browser-based hub for students, makers, and engineers to explore, simulate, and run freely.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onExploreOptimizers}
                  className="px-5 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-semibold rounded-full transition-colors cursor-pointer"
                >
                  Browse Optimizers
                </button>
                <button
                  type="button"
                  onClick={onLearnMore}
                  className="px-5 py-2 bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#CBD5E1] text-xs sm:text-sm font-semibold rounded-full transition-colors cursor-pointer"
                >
                  About &amp; Help
                </button>
              </div>
            </div>

            {/* Right Side: Sliding Showcase (Supporters / Optimizer Developers) */}
            <div
              className="lg:col-span-7 space-y-2.5"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
            >
              {/* Gray slide heading + < > navigation arrows matching Lens.org */}
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[#64748B] tracking-tight">
                  {currentSlide.title}
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
                    }
                    className="w-7 h-7 flex items-center justify-center rounded-[4px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] border border-[#BAE6FD] transition-colors cursor-pointer"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                    className="w-7 h-7 flex items-center justify-center rounded-[4px] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] border border-[#BAE6FD] transition-colors cursor-pointer"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Clean bordered slide container */}
              <div className="bg-white border border-[#D8DEE6] rounded-[8px] shadow-sm overflow-hidden h-[340px] sm:h-[380px] flex flex-col items-center justify-center p-5 transition-all">
                {currentSlide.id === 'supporters' ? (
                  imgFailed.mpl ? (
                    <div className="text-center space-y-1.5 px-6">
                      <Building2 className="w-10 h-10 text-[#1D4ED8] mx-auto" />
                      <div className="text-base font-bold text-[#0F172A]">
                        Manufacturing Process Laboratory
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Industrial Engineering • Telkom University
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center w-full">
                      <img
                        src={currentSlide.src}
                        alt={currentSlide.alt}
                        onError={() => setImgFailed((p) => ({ ...p, mpl: true }))}
                        className={currentSlide.imgClass}
                      />
                      <p className="text-xs text-[#64748B] font-medium mt-6 text-center">
                        {currentSlide.caption}
                      </p>
                    </div>
                  )
                ) : imgFailed.dev ? (
                  <div className="text-center space-y-2 px-6">
                    <div className="text-base font-bold text-[#0F172A]">
                      Optimizer Developers (2025–2026)
                    </div>
                    <p className="text-xs text-[#64748B]">{currentSlide.caption}</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center w-full h-full">
                    <img
                      src={currentSlide.src}
                      alt={currentSlide.alt}
                      onError={() => setImgFailed((p) => ({ ...p, dev: true }))}
                      className={currentSlide.imgClass}
                    />
                    <p className="text-[11px] text-[#64748B] font-medium mt-2.5 text-center">
                      {currentSlide.caption}
                    </p>
                  </div>
                )}
              </div>

              {/* Pagination dots */}
              <div className="flex items-center justify-center gap-2 pt-1">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Show ${s.title}`}
                    className={`w-2.5 h-2.5 rounded-full transition-colors cursor-pointer ${
                      slideIdx === idx ? 'bg-[#0EA5E9]' : 'bg-[#CBD5E1] hover:bg-[#94A3B8]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SIMPLE 3-STEP WORKFLOW STRIP FOR FIRST-TIME VISITORS
      =================================================================== */}
      <section className="bg-white border-t border-[#E2E8F0] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#64748B]">
                Simple Workflow
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] mt-0.5">
                Ready in Three Straightforward Steps
              </h2>
            </div>
            <button
              type="button"
              onClick={onExploreOptimizers}
              className="text-xs sm:text-sm font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Go to Optimizers</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                title: 'Choose an Optimizer',
                desc: 'Browse community-built optimizers, compare their Before & After sample toolpaths, and pick one that matches your part geometry.'
              },
              {
                step: '02',
                title: 'Upload Your .nc File',
                desc: 'Configure your CNC machine travel limits, upload your standard .nc G-code from any CAM software, and run optimization right in your browser.'
              },
              {
                step: '03',
                title: 'Compare & Download',
                desc: 'Review the interactive 2D backplot, inspect travel reduction metrics, and download your _OPTIMIZED.nc file ready for verification.'
              }
            ].map((item) => (
              <div
                key={item.step}
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-5 space-y-2"
              >
                <span className="inline-block font-mono text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded-[4px]">
                  {item.step}
                </span>
                <h3 className="text-sm font-bold text-[#0F172A]">{item.title}</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT: NC CODE OPTIMIZER
// ============================================================================
export default function App() {
  // Navigation & Site Configuration ('landing' | 'catalog' | 'workspace' | 'publish' | 'saved' | 'admin' | 'profile' | 'about')
  const [activePage, setActivePage] = useState('landing');
  const [siteConfig, setSiteConfig] = useState(() => ({
    siteTitle: 'NC Code Optimizer',
    siteLogoUrl: '/nc-logo.png',
    defaultToolDiameter: 3.0,
    maxUploadMb: 25,
    webDeveloperSocialLinks: loadSavedWebDevSocials()
  }));

  const [activeMachine, setActiveMachine] = useState(() => loadSavedMachine());
  const [isMachineModalOpen, setIsMachineModalOpen] = useState(false);
  const [aboutContent, setAboutContent] = useState(() => loadSavedAboutContent());
  const [isEditingAbout, setIsEditingAbout] = useState(false);

  // Auth & User State (Clean: no hardcoded dummy accounts)
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState('signin'); // 'signin' | 'signup'
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authAction, setAuthAction] = useState('');
  const [actionLockMessage, setActionLockMessage] = useState('');
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authNameInput, setAuthNameInput] = useState('');
  const [authInstInput, setAuthInstInput] = useState('');
  const [authRoleChoice, setAuthRoleChoice] = useState('user');
  const [pendingGoogleUser, setPendingGoogleUser] = useState(null);
  const isManualAuthFlowRef = useRef(false);

  // Catalog Optimizers & Saved User Runs (Clean: starts empty, synced from Firestore)
  const [optimizers, setOptimizers] = useState([]);
  const [selectedOptimizer, setSelectedOptimizer] = useState(null);
  const [selectedDeveloperInfo, setSelectedDeveloperInfo] = useState(null);
  const [showWebDeveloperModal, setShowWebDeveloperModal] = useState(false);
  const [savedRuns, setSavedRuns] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Workspace State (Clean until user uploads their own .nc file & runs optimization)
  const [ncFileName, setNcFileName] = useState('');
  const [ncRawText, setNcRawText] = useState('');
  const [ncFileSize, setNcFileSize] = useState(0);
  const [toolDiameter, setToolDiameter] = useState(3.0);
  const [optResult, setOptResult] = useState(null);
  const [optError, setOptError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [optProgress, setOptProgress] = useState(0);
  const [optStageText, setOptStageText] = useState('');
  const fileInputRef = useRef(null);
  const optTimersRef = useRef({ intervalId: null, execTimeoutId: null });

  const clearOptimizationTimers = () => {
    if (optTimersRef.current.intervalId) {
      clearInterval(optTimersRef.current.intervalId);
      optTimersRef.current.intervalId = null;
    }
    if (optTimersRef.current.execTimeoutId) {
      clearTimeout(optTimersRef.current.execTimeoutId);
      optTimersRef.current.execTimeoutId = null;
    }
  };

  useEffect(() => {
    return () => clearOptimizationTimers();
  }, []);

  // 2D Backplot Simulation Controls
  const [viewMode, setViewMode] = useState('overlay');
  const [showCutting, setShowCutting] = useState(true);
  const [showNonCutting, setShowNonCutting] = useState(true);
  const [showMachineEnvelope, setShowMachineEnvelope] = useState(false);
  const [progressPct, setProgressPct] = useState(100);
  const [isPlaying, setIsPlaying] = useState(false);

  // Developer Upload / Edit Form State
  const [editingOptId, setEditingOptId] = useState(null);
  const [formOptName, setFormOptName] = useState('');
  const [formAuthorName, setFormAuthorName] = useState('');
  const [formGeometrySpec, setFormGeometrySpec] = useState('');
  const [formOptCapability, setFormOptCapability] = useState('');
  const [formDisclaimer, setFormDisclaimer] = useState('');
  const [formAnalysisMetricsText, setFormAnalysisMetricsText] = useState('');
  const [formPackageFile, setFormPackageFile] = useState('');
  const [formPackageDataUrl, setFormPackageDataUrl] = useState('');
  const [formBeforeSampleFileName, setFormBeforeSampleFileName] = useState('');
  const [formBeforeSampleContent, setFormBeforeSampleContent] = useState('');
  const [formSampleFileName, setFormSampleFileName] = useState('');
  const [formSampleContent, setFormSampleContent] = useState('');

  // Admin Upload Request Review State
  const [requestFilter, setRequestFilter] = useState('pending'); // 'pending' | 'rejected' | 'all'
  const [rejectingOptId, setRejectingOptId] = useState(null);
  const [rejectionReasonDraft, setRejectionReasonDraft] = useState('');

  // Edit Profile State
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileInstitution, setProfileInstitution] = useState('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [profileCurrentPassword, setProfileCurrentPassword] = useState('');
  const [profileNewPassword, setProfileNewPassword] = useState('');
  const [profileConfirmPassword, setProfileConfirmPassword] = useState('');
  const [profileSocialLinks, setProfileSocialLinks] = useState([]);

  // Admin Settings Draft
  const [adminTitleDraft, setAdminTitleDraft] = useState(siteConfig.siteTitle);
  const [webDevSocialLinksDraft, setWebDevSocialLinksDraft] = useState(() =>
    loadSavedWebDevSocials()
  );
  const [adminJsonDraft, setAdminJsonDraft] = useState(
    JSON.stringify(
      {
        siteTitle: 'NC Code Optimizer',
        defaultToolDiameter: 3.0,
        maxUploadMb: 25
      },
      null,
      2
    )
  );

  const [toast, setToast] = useState(null);
  const notify = (type, text) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev && prev.text === text ? null : prev));
    }, 4500);
  };

  const handleSaveMachineProfile = (updatedMachine) => {
    setActiveMachine(updatedMachine);
    try {
      localStorage.setItem(MACHINE_STORAGE_KEY, JSON.stringify(updatedMachine));
    } catch (e) {}
    if (activePage === 'workspace' && ncRawText && optResult) {
      runOptimizationNow(ncRawText, toolDiameter, updatedMachine);
    }
    notify('success', `Active machine set to "${updatedMachine.name}".`);
  };

  const detectedMachineInfo = useMemo(() => detectMachineFromNC(ncRawText), [ncRawText]);

  const syncProfileToState = (profile) => {
    const normalizedSocials = normalizeSocialLinks(profile.socialLinks);
    const normalizedProfile = { ...profile, socialLinks: normalizedSocials };
    saveLocalUserProfile(normalizedProfile);
    setCurrentUser(normalizedProfile);
    setProfileName(normalizedProfile.name || '');
    setProfileEmail(normalizedProfile.email || '');
    setProfileInstitution(normalizedProfile.institution || '');
    setProfilePhotoUrl(normalizedProfile.photoURL || '');
    setProfileSocialLinks(normalizedSocials);
    setAccounts((prev) => {
      const idx = prev.findIndex((a) => a.uid === profile.uid || a.email === profile.email);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...profile };
        return next;
      }
      return [profile, ...prev];
    });
  };

  const resetAuthModalState = () => {
    setAuthError('');
    setAuthAction('');
    setPendingGoogleUser(null);
    setAuthEmailInput('');
    setAuthPasswordInput('');
    setAuthNameInput('');
    setAuthInstInput('');
    setAuthRoleChoice('user');
  };

  const resolveGoogleUserProfile = async (gUser) => {
    const email = (gUser.email || '').trim();
    const googlePhoto = gUser.photoURL || '';

    if (!isGmailAddress(email) && email.toLowerCase() !== ADMIN_EMAIL) {
      if (auth) {
        await signOut(auth).catch(() => {});
      }
      setShowAuthModal(true);
      setAuthError(
        'Gmail sign-in only accepts @gmail.com accounts. Please sign in with a @gmail.com account or use an @optimizer.com email.'
      );
      return;
    }

    let existing = null;
    if (db) {
      try {
        const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', gUser.uid);
        const snap = await withTimeout(getDoc(userRef), 5000, 'Profile fetch');
        if (snap.exists()) {
          existing = { uid: gUser.uid, ...snap.data() };
        }
      } catch (err) {
        console.warn('Firestore profile read skipped/timed out, checking local cache:', err);
      }
    }

    if (!existing) {
      existing = loadLocalUserProfile(gUser.uid);
    }

    if (existing) {
      if (existing.status === 'inactive') {
        await signOut(auth);
        setAuthError('This account has been suspended by an Administrator.');
        return;
      }
      const merged = {
        ...existing,
        photoURL: existing.photoURL || googlePhoto
      };
      syncProfileToState(merged);
      setShowAuthModal(false);
      resetAuthModalState();
      notify('success', `Signed in with Gmail as ${merged.name}.`);
      return;
    }

    if (email.toLowerCase() === ADMIN_EMAIL) {
      const adminProfile = {
        uid: gUser.uid,
        name: gUser.displayName || 'System Administrator',
        email,
        institution: 'Platform Administration',
        photoURL: googlePhoto,
        role: 'admin',
        status: 'active',
        authProvider: 'Gmail'
      };
      if (db) {
        withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', gUser.uid),
            adminProfile
          ),
          5000,
          'Profile save'
        ).catch(() => {});
      }
      syncProfileToState(adminProfile);
      setShowAuthModal(false);
      resetAuthModalState();
      notify('success', `Signed in as Administrator (${adminProfile.name}).`);
      return;
    }

    setShowAuthModal(true);
    setPendingGoogleUser({
      uid: gUser.uid,
      name: gUser.displayName || email.split('@')[0] || 'Google User',
      email,
      photoURL: googlePhoto
    });
    setAuthNameInput(gUser.displayName || '');
    setAuthRoleChoice((prev) => (prev === 'developer' || prev === 'author' ? 'developer' : 'user'));
  };

  // ==========================================================================
  // FIREBASE AUTH & FIRESTORE SYNC
  // ==========================================================================
  useEffect(() => {
    if (!auth) return;

    let unsubAuth = () => {};
    let cancelled = false;

    (async () => {
      try {
        const cred = await getRedirectResult(auth);
        if (!cancelled && cred && cred.user && !cred.user.isAnonymous) {
          isManualAuthFlowRef.current = true;
          setAuthBusy(true);
          setAuthAction('google');
          setActionLockMessage('Completing Google sign-in...');
          try {
            setFirebaseUser(cred.user);
            await resolveGoogleUserProfile(cred.user);
          } catch (err) {
            setShowAuthModal(true);
            setAuthError(formatAuthError(err));
          } finally {
            isManualAuthFlowRef.current = false;
            setAuthBusy(false);
            setAuthAction('');
            setActionLockMessage('');
          }
        }
      } catch (err) {
        if (!cancelled && err && err.code) {
          setShowAuthModal(true);
          setAuthError(formatAuthError(err));
        }
      }

      if (cancelled) return;

      unsubAuth = onAuthStateChanged(auth, async (u) => {
        if (!u || u.isAnonymous) {
          setFirebaseUser(null);
          setCurrentUser(null);
          return;
        }
        setFirebaseUser(u);
        if (isManualAuthFlowRef.current) return;

        let profile = null;
        if (db) {
          try {
            const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', u.uid);
            const snap = await withTimeout(getDoc(userRef), 5000, 'Session profile check');
            if (snap.exists()) {
              profile = { uid: u.uid, ...snap.data() };
            }
          } catch (err) {
            console.warn('Firestore session check skipped:', err);
          }
        }

        if (!profile) {
          profile = loadLocalUserProfile(u.uid);
        }

        if (profile) {
          if (profile.status === 'inactive') {
            await signOut(auth);
            setCurrentUser(null);
            notify('error', 'This account has been suspended by an Administrator.');
            return;
          }
          syncProfileToState(profile);
        } else if ((u.email || '').toLowerCase() === ADMIN_EMAIL) {
          const adminProfile = {
            uid: u.uid,
            name: u.displayName || 'System Administrator',
            email: u.email,
            institution: 'Platform Administration',
            photoURL: u.photoURL || '',
            role: 'admin',
            status: 'active',
            authProvider: u.providerData?.[0]?.providerId || 'firebase'
          };
          if (db) {
            withTimeout(
              setDoc(
                doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', u.uid),
                adminProfile
              ),
              5000,
              'Admin profile save'
            ).catch(() => {});
          }
          syncProfileToState(adminProfile);
        }
      });
    })();

    return () => {
      cancelled = true;
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!db) return;
    const optCol = collection(db, 'artifacts', appId, 'public', 'data', 'optimizers');
    const unsubOpt = onSnapshot(
      optCol,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setOptimizers(items);
      },
      (err) => {
        console.warn('Optimizers listener error:', err);
      }
    );

    const usersCol = collection(db, 'artifacts', appId, 'public', 'data', 'user_accounts');
    const unsubUsers = onSnapshot(
      usersCol,
      (snap) => {
        const items = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
        setAccounts(items);
      },
      (err) => {
        console.warn('Accounts listener error:', err);
      }
    );

    const cfgDoc = doc(db, 'artifacts', appId, 'public', 'data', 'platform_settings', 'main');
    const unsubCfg = onSnapshot(
      cfgDoc,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setSiteConfig((prev) => ({
            ...prev,
            ...data,
            siteLogoUrl: data.siteLogoUrl || prev.siteLogoUrl || '/nc-logo.png'
          }));
          if (data.siteTitle) setAdminTitleDraft(data.siteTitle);
          if (Array.isArray(data.webDeveloperSocialLinks)) {
            const normalizedWebDev = normalizeSocialLinks(data.webDeveloperSocialLinks);
            setWebDevSocialLinksDraft(normalizedWebDev);
            try {
              localStorage.setItem(
                WEBDEV_SOCIALS_STORAGE_KEY,
                JSON.stringify(normalizedWebDev)
              );
            } catch (e) {}
          }
          if (data.aboutHelpContent && typeof data.aboutHelpContent === 'object') {
            const mergedAbout = { ...DEFAULT_ABOUT_CONTENT, ...data.aboutHelpContent };
            setAboutContent(mergedAbout);
            try {
              localStorage.setItem(ABOUT_STORAGE_KEY, JSON.stringify(mergedAbout));
            } catch (e) {}
          }
        }
      },
      () => {}
    );

    return () => {
      unsubOpt();
      unsubUsers();
      unsubCfg();
    };
  }, []);

  useEffect(() => {
    if (!db || !firebaseUser || !currentUser) return;
    const runsCol = collection(
      db,
      'artifacts',
      appId,
      'users',
      firebaseUser.uid,
      'saved_nc_runs'
    );
    return onSnapshot(
      runsCol,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
        setSavedRuns(items);
      },
      () => {}
    );
  }, [firebaseUser, currentUser]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setProgressPct((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, prev + 2);
      });
    }, 60);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // ==========================================================================
  // GOOGLE & EMAIL/PASSWORD AUTH HANDLERS
  // ==========================================================================
  const handleGoogleLogin = async () => {
    setAuthError('');
    if (!auth) {
      setAuthError(
        'Firebase Authentication is not configured yet. Set VITE_FIREBASE_* environment variables to sign in with Google.'
      );
      return;
    }

    isManualAuthFlowRef.current = true;
    setAuthBusy(true);
    setAuthAction('google');
    setActionLockMessage('Waiting for Gmail Sign-In...');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      setFirebaseUser(cred.user);
      setActionLockMessage('Loading account profile...');
      await resolveGoogleUserProfile(cred.user);
    } catch (err) {
      if (err?.code === 'auth/popup-blocked') {
        setActionLockMessage('Popup blocked. Redirecting to Gmail...');
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirErr) {
          setAuthError(formatAuthError(redirErr));
        }
      } else {
        setAuthError(formatAuthError(err));
      }
    } finally {
      isManualAuthFlowRef.current = false;
      setAuthBusy(false);
      setAuthAction('');
      setActionLockMessage('');
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setAuthError('');
    if (!auth) {
      setAuthError(
        'Firebase Authentication is not configured yet. Set VITE_FIREBASE_* environment variables to sign in with Google.'
      );
      return;
    }
    setAuthBusy(true);
    setAuthAction('google');
    setActionLockMessage('Redirecting to Gmail Sign-In...');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithRedirect(auth, provider);
    } catch (err) {
      setAuthError(formatAuthError(err));
      setAuthBusy(false);
      setAuthAction('');
      setActionLockMessage('');
    }
  };

  const handleCompleteGoogleSignup = async (e) => {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setAuthBusy(true);
    setAuthAction('google_role');
    setActionLockMessage('Creating Gmail account...');
    setAuthError('');

    try {
      const safeRole = authRoleChoice === 'developer' || authRoleChoice === 'author' ? 'developer' : 'user';
      const profile = {
        uid: pendingGoogleUser.uid,
        name: authNameInput.trim() || pendingGoogleUser.name,
        email: pendingGoogleUser.email,
        institution: authInstInput.trim() || '',
        photoURL: pendingGoogleUser.photoURL || '',
        role: safeRole,
        status: 'active',
        authProvider: 'Gmail'
      };

      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', profile.uid),
            profile
          ),
          5000,
          'Save profile'
        ).catch((err) => {
          console.warn('Firestore save skipped/timed out, saved locally:', err);
        });
      }

      syncProfileToState(profile);
      setShowAuthModal(false);
      resetAuthModalState();
      notify(
        'success',
        `Account created with Gmail as ${safeRole === 'developer' ? 'Developer' : 'Regular User'}.`
      );
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
      setAuthAction('');
      setActionLockMessage('');
    }
  };

  const handleEmailSignIn = async (e) => {
    e.preventDefault();
    setAuthError('');
    const email = authEmailInput.trim();
    const password = authPasswordInput;

    if (!email || !password) {
      setAuthError('Email and password are required.');
      return;
    }
    if (!isOptimizerDomainEmail(email) && email.toLowerCase() !== ADMIN_EMAIL) {
      setAuthError(
        'Direct email sign-in is only available for @optimizer.com accounts. For Gmail accounts, please click "Login with Gmail".'
      );
      return;
    }
    if (!auth) {
      setAuthError(
        'Firebase Authentication is not configured yet. Set VITE_FIREBASE_* environment variables to sign in.'
      );
      return;
    }

    isManualAuthFlowRef.current = true;
    setAuthBusy(true);
    setAuthAction('email');
    setActionLockMessage('Signing in...');
    try {
      const cred = await withTimeout(
        signInWithEmailAndPassword(auth, email, password),
        15000,
        'Email sign-in'
      );
      const u = cred.user;
      setFirebaseUser(u);

      let profile = null;
      if (db) {
        try {
          const snap = await withTimeout(
            getDoc(doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', u.uid)),
            5000,
            'Profile fetch'
          );
          if (snap.exists()) {
            profile = { uid: u.uid, ...snap.data() };
          }
        } catch (err) {
          console.warn('Firestore profile fetch skipped:', err);
        }
      }

      if (!profile) {
        profile = loadLocalUserProfile(u.uid);
      }

      if (!profile) {
        const isDefaultAdmin = email.toLowerCase() === ADMIN_EMAIL;
        profile = {
          uid: u.uid,
          name: u.displayName || email.split('@')[0],
          email: u.email || email,
          institution: '',
          photoURL: u.photoURL || '',
          role: isDefaultAdmin ? 'admin' : 'user',
          status: 'active',
          authProvider: 'Email/Password'
        };
        if (db) {
          withTimeout(
            setDoc(
              doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', u.uid),
              profile
            ),
            5000,
            'Profile save'
          ).catch(() => {});
        }
      }

      if (profile.status === 'inactive') {
        await signOut(auth);
        setAuthError('This account has been suspended by an Administrator.');
        return;
      }

      syncProfileToState(profile);
      setShowAuthModal(false);
      resetAuthModalState();
      notify('success', `Signed in as ${profile.name}.`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      isManualAuthFlowRef.current = false;
      setAuthBusy(false);
      setAuthAction('');
      setActionLockMessage('');
    }
  };

  const handleCreateEmailAccount = async (e) => {
    e.preventDefault();
    setAuthError('');
    const name = authNameInput.trim();
    const email = authEmailInput.trim();
    const password = authPasswordInput;

    if (!name || !email || !password) {
      setAuthError('Full name, email, and password are required.');
      return;
    }
    if (!isOptimizerDomainEmail(email) && email.toLowerCase() !== ADMIN_EMAIL) {
      setAuthError(
        'Direct account creation is restricted to @optimizer.com email addresses (e.g., name@optimizer.com). To register with Gmail, please use "Sign up with Gmail".'
      );
      return;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (!auth) {
      setAuthError(
        'Firebase Authentication is not configured yet. Set VITE_FIREBASE_* environment variables to create an account.'
      );
      return;
    }

    isManualAuthFlowRef.current = true;
    setAuthBusy(true);
    setAuthAction('signup');
    setActionLockMessage('Creating account...');
    try {
      const cred = await withTimeout(
        createUserWithEmailAndPassword(auth, email, password),
        15000,
        'Account creation'
      );
      await updateProfile(cred.user, { displayName: name });
      setFirebaseUser(cred.user);

      const isDefaultAdmin = email.toLowerCase() === ADMIN_EMAIL;
      const safeRole = isDefaultAdmin
        ? 'admin'
        : authRoleChoice === 'developer' || authRoleChoice === 'author'
        ? 'developer'
        : 'user';

      const profile = {
        uid: cred.user.uid,
        name,
        email,
        institution: authInstInput.trim() || '',
        photoURL: '',
        role: safeRole,
        status: 'active',
        authProvider: 'Email/Password'
      };

      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', cred.user.uid),
            profile
          ),
          5000,
          'Profile save'
        ).catch((err) => {
          console.warn('Firestore save skipped/timed out, saved locally:', err);
        });
      }

      syncProfileToState(profile);
      setShowAuthModal(false);
      resetAuthModalState();
      notify(
        'success',
        `Account created as ${
          safeRole === 'admin' ? 'Administrator' : safeRole === 'developer' ? 'Developer' : 'Regular User'
        }.`
      );
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      isManualAuthFlowRef.current = false;
      setAuthBusy(false);
      setAuthAction('');
      setActionLockMessage('');
    }
  };

  // ==========================================================================
  // WORKSPACE EXECUTION HANDLERS
  // ==========================================================================
  const incrementOptimizerUsageCount = async (optimizerId) => {
    if (!optimizerId) return;
    setOptimizers((prev) =>
      prev.map((item) =>
        item.id === optimizerId
          ? { ...item, usageCount: Number(item.usageCount || 0) + 1 }
          : item
      )
    );
    setSelectedOptimizer((prev) =>
      prev && prev.id === optimizerId
        ? { ...prev, usageCount: Number(prev.usageCount || 0) + 1 }
        : prev
    );
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', optimizerId),
          { usageCount: increment(1) },
          { merge: true }
        );
      } catch (err) {
        console.warn('Failed to increment optimizer usageCount in Firestore:', err);
      }
    }
  };

  const runOptimizationNow = (text = ncRawText, dia = toolDiameter, mach = activeMachine) => {
    if (!text || !text.trim()) {
      notify('error', 'Please upload an .nc file before running optimization.');
      return;
    }
    clearOptimizationTimers();
    setIsProcessing(true);
    setOptResult(null);
    setOptError('');
    setOptProgress(0);
    setOptStageText('Analyzing coordinates...');

    // Increment usage count in real time when user clicks Run Optimization
    if (selectedOptimizer?.id) {
      incrementOptimizerUsageCount(selectedOptimizer.id);
    }

    const defaultLoadingMs = 30000;
    const startTime = Date.now();

    optTimersRef.current.intervalId = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const ratio = Math.min(1, elapsed / defaultLoadingMs);
      const pct = Math.min(99, Math.floor(ratio * 100));

      let stageLabel = 'Analyzing coordinates...';
      if (ratio >= 0.82) {
        stageLabel = 'Generating optimized .nc output...';
      } else if (ratio >= 0.55) {
        stageLabel = 'Building 2D simulation...';
      } else if (ratio >= 0.25) {
        stageLabel = 'Optimizing toolpath...';
      }

      setOptProgress(pct);
      setOptStageText(stageLabel);

      if (elapsed >= defaultLoadingMs) {
        clearInterval(optTimersRef.current.intervalId);
        optTimersRef.current.intervalId = null;
        setOptProgress(99);
        setOptStageText('Generating optimized .nc output...');

        optTimersRef.current.execTimeoutId = setTimeout(() => {
          optTimersRef.current.execTimeoutId = null;
          try {
            const res = parseAndOptimizeNC(text, { toolDiameter: dia, machine: mach });
            setOptProgress(100);
            setOptResult(res);
            setProgressPct(100);
            setIsPlaying(false);
            notify('success', 'Optimization completed successfully.');
          } catch (err) {
            setOptError(err.message);
            notify('error', err.message);
          } finally {
            setIsProcessing(false);
            setOptStageText('');
          }
        }, 60);
      }
    }, 200);
  };

  const getOptimizerSampleNC = (opt) => {
    if (opt?.customSampleContent) return opt.customSampleContent;
    return generateFallbackSampleNC();
  };

  const handleUseOptimizer = (opt) => {
    clearOptimizationTimers();
    setSelectedOptimizer(opt);
    // Do NOT load author sample .nc into workspace; start clean until user uploads their own .nc
    setNcFileName('');
    setNcRawText('');
    setNcFileSize(0);
    setOptResult(null);
    setOptError('');
    setIsProcessing(false);
    setOptProgress(0);
    setOptStageText('');
    setToolDiameter(Number(siteConfig.defaultToolDiameter) || 3.0);
    setActivePage('workspace');
  };

  const handleUploadUserNC = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      const detectedDia = extractToolDiameterFromNC(content);
      if (detectedDia) setToolDiameter(detectedDia);
      setNcFileName(file.name);
      setNcRawText(content);
      setNcFileSize(file.size || content.length);
      // Clear previous optimization outputs until user runs optimization on this file
      setOptResult(null);
      setOptError('');
      setOptProgress(0);
      notify(
        'success',
        `Uploaded "${file.name}"${detectedDia ? ` (Detected Tool D=${detectedDia} mm)` : ''}. Click "Run Optimization" to process.`
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadNC = (content, baseName) => {
    const outName = baseName.replace(/\.[^.]+$/, '') + '_OPTIMIZED.nc';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveRunToAccount = async () => {
    if (!currentUser) {
      resetAuthModalState();
      setAuthTab('signin');
      setShowAuthModal(true);
      notify('info', 'Sign in to save optimized .nc files to your account.');
      return;
    }
    if (!optResult) return;

    const record = {
      id: `run-${Date.now()}`,
      fileName: ncFileName,
      optimizerName: selectedOptimizer?.name || 'NC Code Optimizer',
      machineName: activeMachine.name,
      baselineDist: Number(optResult.metrics.baselineTotalNonCutting.toFixed(3)),
      optimizedDist: Number(optResult.metrics.combinedTotalNonCutting.toFixed(3)),
      reductionPct: Number(optResult.metrics.totalReductionPct.toFixed(2)),
      optimizedNCContent: optResult.optimizedNCContent,
      savedAt: new Date().toLocaleString('en-US')
    };

    setActionLockMessage('Saving optimized .nc to account...');
    try {
      setSavedRuns((prev) => [record, ...prev]);
      if (db && firebaseUser) {
        await withTimeout(
          addDoc(
            collection(db, 'artifacts', appId, 'users', firebaseUser.uid, 'saved_nc_runs'),
            record
          ),
          5000,
          'Save run'
        ).catch(() => {});
      }
      notify('success', `Saved "${record.fileName}" to your account.`);
    } finally {
      setActionLockMessage('');
    }
  };

  // ==========================================================================
  // DEVELOPER UPLOAD / EDIT / DELETE & ADMIN APPROVAL HANDLERS
  // ==========================================================================
  const resetAuthorForm = () => {
    setEditingOptId(null);
    setFormOptName('');
    setFormAuthorName(currentUser?.name || '');
    setFormGeometrySpec('');
    setFormOptCapability('');
    setFormDisclaimer('');
    setFormAnalysisMetricsText('');
    setFormPackageFile('');
    setFormPackageDataUrl('');
    setFormBeforeSampleFileName('');
    setFormBeforeSampleContent('');
    setFormSampleFileName('');
    setFormSampleContent('');
  };

  const startEditOptimizer = (opt) => {
    setEditingOptId(opt.id);
    setFormOptName(opt.name);
    setFormAuthorName(opt.developerName || opt.authorName || '');
    setFormGeometrySpec(opt.geometrySpec);
    setFormOptCapability(opt.optimizationCapability);
    setFormDisclaimer(opt.disclaimer || '');
    setFormAnalysisMetricsText((opt.analysisMetrics || []).join(', '));
    setFormPackageFile(opt.packageFileName || '');
    setFormPackageDataUrl(opt.packageFileDataUrl || '');
    setFormBeforeSampleFileName(opt.beforeSampleFileName || '');
    setFormBeforeSampleContent(opt.customBeforeSampleContent || '');
    setFormSampleFileName(opt.sampleFileName || '');
    setFormSampleContent(opt.customSampleContent || '');
    setActivePage('publish');
  };

  const handleDownloadPackageZip = (opt) => {
    if (opt.packageFileDataUrl) {
      const a = document.createElement('a');
      a.href = opt.packageFileDataUrl;
      a.download = opt.packageFileName || 'optimizer_package.zip';
      a.click();
      return;
    }
    notify(
      'info',
      `Package file "${opt.packageFileName || 'optimizer.zip'}" has no binary payload stored (exceeded browser storage limit or uploaded prior to archive capture).`
    );
  };

  const handlePublishSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser || (currentUser.role !== 'developer' && currentUser.role !== 'author' && currentUser.role !== 'admin')) {
      notify('error', 'Only Developers or Admins can upload optimizers.');
      return;
    }
    if (!formOptName.trim() || !formGeometrySpec.trim() || !formOptCapability.trim()) {
      notify('error', 'Optimizer Name, Target Geometry Specification, and Optimization Capability are required.');
      return;
    }
    if (!formBeforeSampleContent.trim()) {
      notify('error', 'Before Optimizer Sample (.nc) is required. Please upload the baseline .nc file with the same geometry as the After sample.');
      return;
    }
    if (!formSampleContent.trim()) {
      notify('error', 'After Optimizer Sample (.nc) is required. Please upload the optimized .nc file with the same geometry as the Before sample.');
      return;
    }

    const parsedMetrics = formAnalysisMetricsText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);

    const existingOpt = editingOptId ? optimizers.find((o) => o.id === editingOptId) : null;
    // Developer uploads or resubmissions always go to 'pending' for Admin approval
    const nextStatus = currentUser.role === 'admin'
      ? (existingOpt?.status === 'active' ? 'active' : 'active')
      : 'pending';

    const payload = {
      id: editingOptId || `opt-${Date.now()}`,
      name: formOptName.trim(),
      developerName: formAuthorName.trim() || currentUser.name,
      developerEmail: existingOpt?.developerEmail || existingOpt?.authorEmail || currentUser.email,
      developerUid: existingOpt?.developerUid || existingOpt?.authorUid || currentUser.uid,
      developerPhotoUrl: existingOpt?.developerPhotoUrl || existingOpt?.authorPhotoUrl || currentUser.photoURL || '',
      developerInstitution:
        !existingOpt ||
        existingOpt.developerUid === currentUser.uid ||
        existingOpt.authorUid === currentUser.uid ||
        (existingOpt.developerEmail || existingOpt.authorEmail || '').toLowerCase() ===
          (currentUser.email || '').toLowerCase()
          ? currentUser.institution || existingOpt?.developerInstitution || ''
          : existingOpt?.developerInstitution || '',
      developerSocialLinks: getCleanSocialLinks(
        !existingOpt ||
        existingOpt.developerUid === currentUser.uid ||
        existingOpt.authorUid === currentUser.uid ||
        (existingOpt.developerEmail || existingOpt.authorEmail || '').toLowerCase() ===
          (currentUser.email || '').toLowerCase()
          ? currentUser.socialLinks || existingOpt?.developerSocialLinks || []
          : existingOpt?.developerSocialLinks || []
      ),
      authorName: formAuthorName.trim() || currentUser.name,
      authorEmail: existingOpt?.authorEmail || currentUser.email,
      authorUid: existingOpt?.authorUid || currentUser.uid,
      authorPhotoUrl: existingOpt?.authorPhotoUrl || currentUser.photoURL || '',
      usageCount: Number(existingOpt?.usageCount || 0),
      geometrySpec: formGeometrySpec.trim(),
      optimizationCapability: formOptCapability.trim(),
      disclaimer: formDisclaimer.trim(),
      analysisMetrics:
        parsedMetrics.length > 0
          ? parsedMetrics
          : ['Total Non-Cutting Travel (mm)', 'Non-Cutting Reduction (%)'],
      beforeSampleFileName: formBeforeSampleFileName || 'Before_Optimizer_Sample.nc',
      customBeforeSampleContent: formBeforeSampleContent || '',
      sampleFileName: formSampleFileName || 'Results_Optimizer_Sample.nc',
      customSampleContent: formSampleContent || '',
      packageFileName: formPackageFile || 'Custom_NC_Optimizer_Package.zip',
      packageFileDataUrl: formPackageDataUrl || '',
      status: nextStatus,
      rejectionReason: '',
      submittedAt: new Date().toLocaleString('en-US'),
      createdAt: existingOpt?.createdAt || new Date().toISOString().slice(0, 10)
    };

    setActionLockMessage(
      nextStatus === 'pending'
        ? 'Submitting optimizer upload request...'
        : 'Uploading optimizer...'
    );
    try {
      if (editingOptId) {
        setOptimizers((prev) => prev.map((item) => (item.id === editingOptId ? payload : item)));
      } else {
        setOptimizers((prev) => [payload, ...prev]);
      }

      const payloadToSave = { ...payload };
      if (new Blob([JSON.stringify(payloadToSave)]).size > 940 * 1024 && payloadToSave.packageFileDataUrl) {
        payloadToSave.packageFileDataUrl = '';
        notify(
          'info',
          `Package "${payloadToSave.packageFileName}" stored as filename only to stay within the database 1 MB document limit.`
        );
      }

      if (db && firebaseUser) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', payloadToSave.id),
            payloadToSave
          ),
          5000,
          'Save optimizer'
        );
      }

      resetAuthorForm();
      if (nextStatus === 'pending') {
        notify(
          'success',
          `Optimizer "${payload.name}" uploaded and is now waiting for Admin approval.`
        );
      } else {
        notify('success', `Published "${payload.name}" to the Optimizers catalog.`);
        setActivePage('catalog');
      }
    } catch (err) {
      notify('error', `Failed to upload optimizer: ${err?.message || 'Permission denied'}`);
    } finally {
      setActionLockMessage('');
    }
  };

  const handleApproveUploadRequest = async (opt) => {
    setActionLockMessage(`Approving "${opt.name}"...`);
    try {
      const updated = {
        ...opt,
        status: 'active',
        rejectionReason: '',
        reviewedAt: new Date().toLocaleString('en-US')
      };
      setOptimizers((prev) => prev.map((item) => (item.id === opt.id ? updated : item)));
      if (rejectingOptId === opt.id) {
        setRejectingOptId(null);
        setRejectionReasonDraft('');
      }
      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', opt.id),
            { status: 'active', rejectionReason: '', reviewedAt: updated.reviewedAt },
            { merge: true }
          ),
          5000,
          'Approve optimizer'
        );
      }
      notify('success', `Approved and published "${opt.name}" to the Optimizers catalog.`);
    } catch (err) {
      notify('error', `Failed to approve request: ${err?.message || 'Permission denied'}`);
    } finally {
      setActionLockMessage('');
    }
  };

  const handleRejectUploadRequest = async (opt) => {
    const reason = rejectionReasonDraft.trim();
    if (!reason) {
      notify('error', 'Please enter a rejection reason so the Developer knows what to revise.');
      return;
    }
    setActionLockMessage(`Rejecting "${opt.name}"...`);
    try {
      const updated = {
        ...opt,
        status: 'rejected',
        rejectionReason: reason,
        reviewedAt: new Date().toLocaleString('en-US')
      };
      setOptimizers((prev) => prev.map((item) => (item.id === opt.id ? updated : item)));
      setRejectingOptId(null);
      setRejectionReasonDraft('');
      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', opt.id),
            { status: 'rejected', rejectionReason: reason, reviewedAt: updated.reviewedAt },
            { merge: true }
          ),
          5000,
          'Reject optimizer'
        );
      }
      notify('info', `Rejected "${opt.name}" with feedback sent to the Developer.`);
    } catch (err) {
      notify('error', `Failed to reject request: ${err?.message || 'Permission denied'}`);
    } finally {
      setActionLockMessage('');
    }
  };

  const handleDeleteOptimizer = async (optId) => {
    setActionLockMessage('Deleting optimizer...');
    try {
      if (db) {
        await withTimeout(
          deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', optId)),
          6000,
          'Delete optimizer'
        );
      }
      setOptimizers((prev) => prev.filter((o) => o.id !== optId));
      if (selectedOptimizer?.id === optId) {
        setSelectedOptimizer(null);
      }
      notify('info', 'Optimizer permanently deleted.');
    } catch (err) {
      console.error('Delete optimizer error:', err);
      notify('error', `Failed to delete optimizer: ${err?.message || 'Permission denied'}`);
    } finally {
      setActionLockMessage('');
    }
  };

  // ==========================================================================
  // EDIT PROFILE SUBMIT HANDLER (NAME, EMAIL, PASSWORD, WORKSHOP, PHOTO)
  // ==========================================================================
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const trimmedName = profileName.trim() || currentUser.name;
    const trimmedEmail = profileEmail.trim() || currentUser.email;
    const trimmedInst = profileInstitution.trim();

    if (profileNewPassword && profileNewPassword.length < 6) {
      notify('error', 'New password must be at least 6 characters.');
      return;
    }
    if (profileNewPassword && profileNewPassword !== profileConfirmPassword) {
      notify('error', 'New password and confirmation do not match.');
      return;
    }

    setActionLockMessage('Updating account profile...');
    try {
      const emailChanged = trimmedEmail.toLowerCase() !== (currentUser.email || '').toLowerCase();
      const wantsPasswordChange = Boolean(profileNewPassword);

      if (
        emailChanged &&
        currentUser.authProvider !== 'Gmail' &&
        currentUser.authProvider !== 'Google OAuth' &&
        !isOptimizerDomainEmail(trimmedEmail) &&
        trimmedEmail.toLowerCase() !== ADMIN_EMAIL
      ) {
        notify('error', 'Direct account email addresses must use the @optimizer.com domain.');
        return;
      }

      if (firebaseUser) {
        if ((emailChanged || wantsPasswordChange) && profileCurrentPassword) {
          const cred = EmailAuthProvider.credential(firebaseUser.email, profileCurrentPassword);
          await reauthenticateWithCredential(firebaseUser, cred);
        }

        if (trimmedName !== firebaseUser.displayName) {
          await updateProfile(firebaseUser, { displayName: trimmedName }).catch(() => {});
        }

        if (emailChanged) {
          try {
            await updateEmail(firebaseUser, trimmedEmail);
          } catch (emailErr) {
            if (emailErr?.code === 'auth/operation-not-allowed') {
              await verifyBeforeUpdateEmail(firebaseUser, trimmedEmail);
              notify(
                'info',
                `Verification email sent to ${trimmedEmail}. Your login email will update after confirmation.`
              );
            } else {
              throw emailErr;
            }
          }
        }

        if (wantsPasswordChange) {
          await updatePassword(firebaseUser, profileNewPassword);
        }
      }

      const previousEmail = currentUser.email;
      const cleanedSocialLinks = getCleanSocialLinks(profileSocialLinks);
      const updatedUser = {
        ...currentUser,
        name: trimmedName,
        email: trimmedEmail,
        institution: trimmedInst,
        photoURL: profilePhotoUrl,
        socialLinks: cleanedSocialLinks
      };

      syncProfileToState(updatedUser);

      const updatedOptimizers = optimizers.map((opt) => {
        const isOwner =
          (opt.authorUid && opt.authorUid === currentUser.uid) ||
          (opt.authorEmail && opt.authorEmail.toLowerCase() === (previousEmail || '').toLowerCase());
        if (!isOwner) return opt;
        return {
          ...opt,
          developerName: trimmedName,
          developerEmail: trimmedEmail,
          developerUid: currentUser.uid,
          developerPhotoUrl: profilePhotoUrl,
          developerInstitution: trimmedInst,
          developerSocialLinks: cleanedSocialLinks,
          authorName: trimmedName,
          authorEmail: trimmedEmail,
          authorUid: currentUser.uid,
          authorPhotoUrl: profilePhotoUrl
        };
      });
      setOptimizers(updatedOptimizers);

      if (db && firebaseUser) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', firebaseUser.uid),
            updatedUser,
            { merge: true }
          ),
          5000,
          'Save profile'
        );

        for (const opt of updatedOptimizers) {
          const isOwner =
            (opt.authorUid && opt.authorUid === currentUser.uid) ||
            (opt.authorEmail && opt.authorEmail.toLowerCase() === trimmedEmail.toLowerCase());
          if (isOwner) {
            await setDoc(
              doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', opt.id),
              {
                developerName: trimmedName,
                developerEmail: trimmedEmail,
                developerUid: currentUser.uid,
                developerPhotoUrl: profilePhotoUrl,
                developerInstitution: trimmedInst,
                developerSocialLinks: cleanedSocialLinks,
                authorName: trimmedName,
                authorEmail: trimmedEmail,
                authorUid: currentUser.uid,
                authorPhotoUrl: profilePhotoUrl
              },
              { merge: true }
            ).catch(() => {});
          }
        }
      }

      setProfileCurrentPassword('');
      setProfileNewPassword('');
      setProfileConfirmPassword('');
      notify('success', 'Account profile updated successfully.');
    } catch (err) {
      notify('error', formatAuthError(err));
    } finally {
      setActionLockMessage('');
    }
  };

  // ==========================================================================
  // ADMIN HANDLERS (AUTO-SUSPEND OPTIMIZERS WHEN ACCOUNT IS SUSPENDED)
  // ==========================================================================
  const displayedAccounts = useMemo(() => {
    const map = new Map();
    accounts.forEach((acc) => map.set(acc.uid, acc));
    if (currentUser && !map.has(currentUser.uid)) {
      map.set(currentUser.uid, currentUser);
    }
    return Array.from(map.values());
  }, [accounts, currentUser]);

  const toggleAccountStatus = async (uid) => {
    if (uid === currentUser?.uid) {
      notify('error', 'Your own Administrator account cannot be suspended.');
      return;
    }

    const target = displayedAccounts.find((a) => a.uid === uid);
    if (!target) return;
    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    const nextOptStatus = nextStatus === 'inactive' ? 'suspended' : 'active';
    const updatedAcc = { ...target, uid, status: nextStatus };

    const matchingOpts = optimizers.filter(
      (opt) =>
        (opt.authorUid && opt.authorUid === uid) ||
        (opt.authorEmail &&
          target.email &&
          opt.authorEmail.toLowerCase() === target.email.toLowerCase())
    );

    setActionLockMessage(
      nextStatus === 'inactive'
        ? 'Suspending account and developer optimizers...'
        : 'Activating account and developer optimizers...'
    );
    try {
      setAccounts((prev) => prev.map((acc) => (acc.uid === uid ? updatedAcc : acc)));
      setOptimizers((prev) =>
        prev.map((opt) =>
          matchingOpts.some((m) => m.id === opt.id)
            ? { ...opt, status: nextOptStatus }
            : opt
        )
      );

      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'user_accounts', uid),
            updatedAcc,
            { merge: true }
          ),
          5000,
          'Update account status'
        );

        for (const opt of matchingOpts) {
          await setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', opt.id),
            { status: nextOptStatus },
            { merge: true }
          );
        }
      }

      notify(
        'info',
        nextStatus === 'inactive'
          ? `Account "${target.name}" and ${matchingOpts.length} optimizer(s) are now SUSPENDED.`
          : `Account "${target.name}" and ${matchingOpts.length} optimizer(s) are now ACTIVE.`
      );
    } catch (err) {
      notify('error', `Failed to update account status: ${err?.message || 'Permission denied'}`);
    } finally {
      setActionLockMessage('');
    }
  };

  const toggleOptimizerStatus = async (opt) => {
    const nextStatus = opt.status === 'suspended' ? 'active' : 'suspended';
    setActionLockMessage('Updating optimizer status...');
    try {
      setOptimizers((prev) =>
        prev.map((item) => (item.id === opt.id ? { ...item, status: nextStatus } : item))
      );
      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'optimizers', opt.id),
            { status: nextStatus },
            { merge: true }
          ),
          5000,
          'Update optimizer status'
        );
      }
      notify('info', `Optimizer "${opt.name}" is now ${nextStatus.toUpperCase()}.`);
    } catch (err) {
      notify('error', `Failed to update optimizer status: ${err?.message || 'Permission denied'}`);
    } finally {
      setActionLockMessage('');
    }
  };

  const handleSaveAdminConfig = async (e) => {
    e.preventDefault();
    let parsedJson = {};
    try {
      parsedJson = JSON.parse(adminJsonDraft);
    } catch (err) {
      notify('error', 'Invalid JSON format in site configuration editor.');
      return;
    }

    const updated = {
      ...siteConfig,
      ...parsedJson,
      siteTitle: adminTitleDraft.trim() || parsedJson.siteTitle || 'NC Code Optimizer'
    };
    setActionLockMessage('Saving website configuration...');
    try {
      setSiteConfig(updated);
      if (updated.defaultToolDiameter) setToolDiameter(Number(updated.defaultToolDiameter));

      if (db && firebaseUser) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'platform_settings', 'main'),
            updated
          ),
          5000,
          'Save site config'
        ).catch(() => {});
      }
      notify('success', 'Website branding and configuration updated.');
    } finally {
      setActionLockMessage('');
    }
  };

  const handleSaveWebDevSocials = async (e) => {
    e.preventDefault();
    const cleaned = getCleanSocialLinks(webDevSocialLinksDraft);
    setActionLockMessage('Saving web developer social media...');
    try {
      setWebDevSocialLinksDraft(cleaned);
      setSiteConfig((prev) => ({
        ...prev,
        webDeveloperSocialLinks: cleaned
      }));
      try {
        localStorage.setItem(WEBDEV_SOCIALS_STORAGE_KEY, JSON.stringify(cleaned));
      } catch (err) {}

      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'platform_settings', 'main'),
            { webDeveloperSocialLinks: cleaned },
            { merge: true }
          ),
          5000,
          'Save web developer social media'
        ).catch(() => {});
      }
      notify('success', 'Web developer social media links updated.');
    } finally {
      setActionLockMessage('');
    }
  };

  const handleSaveAboutContent = async (updatedAbout) => {
    const cleanAbout = { ...DEFAULT_ABOUT_CONTENT, ...updatedAbout };
    setActionLockMessage('Saving About & Help content...');
    try {
      setAboutContent(cleanAbout);
      try {
        localStorage.setItem(ABOUT_STORAGE_KEY, JSON.stringify(cleanAbout));
      } catch (e) {}

      if (db) {
        await withTimeout(
          setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'platform_settings', 'main'),
            { aboutHelpContent: cleanAbout },
            { merge: true }
          ),
          5000,
          'Save About & Help'
        ).catch(() => {});
      }
      notify('success', 'About & Help content updated.');
    } finally {
      setActionLockMessage('');
    }
  };

  const handleResetAboutContent = async () => {
    await handleSaveAboutContent(DEFAULT_ABOUT_CONTENT);
  };

  const pendingUploadRequests = useMemo(
    () => optimizers.filter((opt) => opt.status === 'pending'),
    [optimizers]
  );

  const filteredOptimizers = useMemo(() => {
    return optimizers.filter((opt) => {
      // Only published ('active') optimizers are visible on Home (hide pending, rejected, suspended)
      const effectiveStatus = opt.status || 'active';
      if (effectiveStatus !== 'active') return false;
      const authorAcc = displayedAccounts.find(
        (a) =>
          (opt.authorUid && a.uid === opt.authorUid) ||
          (opt.authorEmail && a.email && a.email.toLowerCase() === opt.authorEmail.toLowerCase())
      );
      if (authorAcc && authorAcc.status === 'inactive') return false;

      return (
        opt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (opt.developerName || opt.authorName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        opt.geometrySpec.toLowerCase().includes(searchQuery.toLowerCase()) ||
        opt.optimizationCapability.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [optimizers, displayedAccounts, searchQuery]);

  const dynamicMetricRows = useMemo(
    () => buildDynamicMetricRows(selectedOptimizer?.analysisMetrics, optResult),
    [selectedOptimizer, optResult]
  );

  const resolveAuthorAvatar = (opt) => {
    const matchedAcc = displayedAccounts.find(
      (a) =>
        ((opt.developerUid || opt.authorUid) &&
          a.uid === (opt.developerUid || opt.authorUid)) ||
        ((opt.developerEmail || opt.authorEmail) &&
          a.email &&
          a.email.toLowerCase() === (opt.developerEmail || opt.authorEmail).toLowerCase())
    );
    return matchedAcc?.photoURL || opt.developerPhotoUrl || opt.authorPhotoUrl || '';
  };

  const resolveDeveloperInfo = (opt) => {
    const devUid = opt.developerUid || opt.authorUid;
    const devEmail = opt.developerEmail || opt.authorEmail;
    const matchedAcc = displayedAccounts.find(
      (a) =>
        (devUid && a.uid === devUid) ||
        (devEmail && a.email && a.email.toLowerCase() === devEmail.toLowerCase())
    );
    const rawSocials =
      (Array.isArray(matchedAcc?.socialLinks) && matchedAcc.socialLinks.length > 0
        ? matchedAcc.socialLinks
        : null) ||
      (Array.isArray(opt.developerSocialLinks) && opt.developerSocialLinks.length > 0
        ? opt.developerSocialLinks
        : null) ||
      [];

    return {
      name: opt.developerName || opt.authorName || matchedAcc?.name || 'Unknown Developer',
      photoURL: matchedAcc?.photoURL || opt.developerPhotoUrl || opt.authorPhotoUrl || '',
      institution: matchedAcc?.institution || opt.developerInstitution || '',
      socialLinks: getCleanSocialLinks(rawSocials),
      optimizerName: opt.name || ''
    };
  };

  const isAuthorOrAdmin =
    currentUser &&
    (currentUser.role === 'developer' || currentUser.role === 'author' || currentUser.role === 'admin');
  const isAdmin = currentUser && currentUser.role === 'admin';

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A] flex flex-col font-sans">
      {/* =====================================================================
          TOP NAVIGATION BAR (ABOUT & HELP AT RIGHTMOST POSITION FOR ALL ROLES)
      ===================================================================== */}
      <header className="bg-white border-b border-[#D8DEE6] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div
            onClick={() => setActivePage('landing')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
            title="Back to Overview"
          >
            <img
              src={siteConfig.siteLogoUrl || '/nc-logo.png'}
              alt="NC Code Optimizer Logo"
              className="w-8 h-8 object-contain rounded-[6px]"
            />
            <span className="font-bold text-[16px] tracking-tight text-[#0F172A]">
              {siteConfig.siteTitle}
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActivePage('catalog')}
              className={`px-3 py-1.5 rounded-[6px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                activePage === 'catalog'
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                  : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              Optimizers
            </button>

            {isAuthorOrAdmin && (
              <button
                type="button"
                onClick={() => {
                  resetAuthorForm();
                  setActivePage('publish');
                }}
                className={`px-3 py-1.5 rounded-[6px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                  activePage === 'publish'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                    : 'text-[#334155] hover:bg-[#F1F5F9]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Optimizer</span>
              </button>
            )}

            {currentUser && (
              <button
                type="button"
                onClick={() => setActivePage('saved')}
                className={`px-3 py-1.5 rounded-[6px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                  activePage === 'saved'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                    : 'text-[#334155] hover:bg-[#F1F5F9]'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Saved .nc ({savedRuns.length})</span>
              </button>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setActivePage('requests')}
                  className={`px-3 py-1.5 rounded-[6px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                    activePage === 'requests'
                      ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                      : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Inbox className="w-3.5 h-3.5" />
                  <span>Upload Request</span>
                  {pendingUploadRequests.length > 0 && (
                    <span className="px-1.5 py-0.2 bg-[#D97706] text-white text-[10px] font-mono font-bold rounded-full">
                      {pendingUploadRequests.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActivePage('admin')}
                  className={`px-3 py-1.5 rounded-[6px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                    activePage === 'admin'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              </>
            )}

            {/* Rightmost Tab for Every Role: About & Help */}
            <button
              type="button"
              onClick={() => setActivePage('about')}
              className={`px-3 py-1.5 rounded-[6px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activePage === 'about'
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                  : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>About &amp; Help</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {!currentUser ? (
              <button
                type="button"
                onClick={() => {
                  resetAuthModalState();
                  setAuthTab('signin');
                  setShowAuthModal(true);
                }}
                className="px-3 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium rounded-[6px] flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileName(currentUser.name || '');
                    setProfileEmail(currentUser.email || '');
                    setProfileInstitution(currentUser.institution || '');
                    setProfilePhotoUrl(currentUser.photoURL || '');
                    setProfileSocialLinks(normalizeSocialLinks(currentUser.socialLinks));
                    setProfileCurrentPassword('');
                    setProfileNewPassword('');
                    setProfileConfirmPassword('');
                    setActivePage('profile');
                  }}
                  className="px-2.5 py-1.5 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-medium rounded-[6px] flex items-center gap-2"
                  title="Edit Profile"
                >
                  {currentUser.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt={currentUser.name}
                      className="w-5 h-5 rounded-full object-cover border border-[#CBD5E1]"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-[9.5px] font-bold flex items-center justify-center">
                      {getInitials(currentUser.name)}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[120px] truncate">{currentUser.name}</span>
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                    {currentUser.role === 'author' ? 'developer' : currentUser.role}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (auth) {
                      try {
                        await signOut(auth);
                      } catch (e) {}
                    }
                    setCurrentUser(null);
                    setSavedRuns([]);
                    if (['publish', 'admin', 'saved', 'profile'].includes(activePage)) {
                      setActivePage('landing');
                    }
                    notify('info', 'Signed out.');
                  }}
                  className="p-1.5 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#334155] rounded-[6px]"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div
            className={`px-4 py-2 rounded-[6px] border text-xs flex items-center justify-between ${
              toast.type === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : toast.type === 'success'
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} className="underline ml-4">
              Close
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MAIN CONTENT VIEWS
      ===================================================================== */}
      {activePage === 'landing' && (
        <main className="flex-1 w-full">
          <LandingPageView
            onExploreOptimizers={() => setActivePage('catalog')}
            onLearnMore={() => setActivePage('about')}
          />
        </main>
      )}

      {activePage !== 'landing' && (
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5">
        {/* -------------------------------------------------------------------
            VIEW 1: OPTIMIZERS CATALOG (BEFORE/AFTER PREVIEW + AUTHOR PHOTO)
        ------------------------------------------------------------------- */}
        {activePage === 'catalog' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="text-base font-bold text-[#0F172A]">Published Toolpath Optimizers</h1>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-72">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search optimizer, developer, or geometry..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[6px] bg-white focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                {isAuthorOrAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      resetAuthorForm();
                      setActivePage('publish');
                    }}
                    className="px-3 py-1.5 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium rounded-[6px] flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Optimizer</span>
                  </button>
                )}
              </div>
            </div>

            {filteredOptimizers.length === 0 ? (
              <div className="bg-white border border-dashed border-[#CBD5E1] rounded-[6px] p-10 text-center space-y-3">
                <div className="text-sm font-semibold text-[#0F172A]">
                  No published toolpath optimizers available yet
                </div>
                <p className="text-xs text-[#64748B] max-w-md mx-auto">
                  {isAuthorOrAdmin
                    ? 'Click "+ Add Optimizer" to publish a toolpath optimizer with your Results Optimizer Sample (.nc) file.'
                    : 'Sign in with a Developer or Administrator account to publish a new toolpath optimizer.'}
                </p>
                {isAuthorOrAdmin && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        resetAuthorForm();
                        setActivePage('publish');
                      }}
                      className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Optimizer</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredOptimizers.map((opt) => {
                  const devName = opt.developerName || opt.authorName || 'Unknown Developer';
                  const devUid = opt.developerUid || opt.authorUid;
                  const devEmail = opt.developerEmail || opt.authorEmail;
                  const usageCount = Number(opt.usageCount || 0);
                  const canEdit =
                    isAdmin ||
                    ((currentUser?.role === 'developer' || currentUser?.role === 'author') &&
                      (devUid === currentUser.uid || devEmail === currentUser.email));
                  const authorAvatar = resolveAuthorAvatar(opt);

                  return (
                    <div
                      key={opt.id}
                      className="bg-white border border-[#D8DEE6] rounded-[6px] flex flex-col justify-between overflow-hidden"
                    >
                      <div>
                        <div className="border-b border-[#D8DEE6]">
                          <BeforeAfterSamplePreview
                            beforeNcText={opt.customBeforeSampleContent || ''}
                            afterNcText={opt.customSampleContent || ''}
                            heightClass="h-40"
                          />
                        </div>

                        <div className="p-4 space-y-3">
                          <div>
                            <h2 className="text-[15px] font-bold text-[#0F172A] leading-snug">
                              {opt.name}
                            </h2>
                            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedDeveloperInfo(resolveDeveloperInfo(opt))}
                                className="flex items-center gap-2 min-w-0 text-left group cursor-pointer rounded-[4px] py-0.5 pr-1 hover:bg-[#F8FAFC] transition-colors"
                                title="View Developer Profile"
                              >
                                {authorAvatar ? (
                                  <img
                                    src={authorAvatar}
                                    alt={devName}
                                    className="w-8 h-8 rounded-full object-cover object-top border border-[#CBD5E1] group-hover:border-[#1D4ED8] shrink-0 transition-colors"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] group-hover:border-[#1D4ED8] text-[#1D4ED8] text-[11px] font-bold flex items-center justify-center shrink-0 transition-colors">
                                    {getInitials(devName)}
                                  </div>
                                )}
                                <span className="text-xs text-[#475569] font-mono truncate">
                                  Developer:{' '}
                                  <span className="text-[#0F172A] font-medium group-hover:text-[#1D4ED8] group-hover:underline">
                                    {devName}
                                  </span>
                                </span>
                              </button>

                              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] px-2 py-0.5 rounded-[4px] shrink-0">
                                <Play className="w-3 h-3 text-[#64748B]" />
                                <span>Used {usageCount.toLocaleString()} {usageCount === 1 ? 'time' : 'times'}</span>
                              </span>
                            </div>
                          </div>

                          <div className="border-t border-[#E2E8F0] pt-2.5 space-y-2 text-xs">
                            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] p-2.5">
                              <span className="font-semibold text-[#334155] block mb-0.5">
                                Target Geometry Specification
                              </span>
                              <span className="text-[#475569]">{opt.geometrySpec}</span>
                            </div>

                            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] p-2.5">
                              <span className="font-semibold text-[#334155] block mb-0.5">
                                Optimization Capability
                              </span>
                              <span className="text-[#475569] leading-relaxed">
                                {opt.optimizationCapability}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 pt-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleUseOptimizer(opt)}
                            className="flex-1 min-w-[165px] py-2 px-3 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium rounded-[6px] flex items-center justify-center gap-1.5"
                          >
                            <span>Use This Optimizer</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>

                          {opt.customBeforeSampleContent && opt.customBeforeSampleContent.trim() && (
                            <button
                              type="button"
                              onClick={() => {
                                const blob = new Blob([opt.customBeforeSampleContent], { type: 'text/plain;charset=utf-8' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = opt.beforeSampleFileName || 'Before_Optimizer_Sample.nc';
                                a.click();
                                URL.revokeObjectURL(url);
                              }}
                              className="py-2 px-2.5 bg-white border border-[#FECACA] hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-medium rounded-[6px] flex items-center gap-1 whitespace-nowrap"
                              title="Download Before Optimizer Sample (.nc)"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Before (.nc)</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              const content = getOptimizerSampleNC(opt);
                              const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = opt.sampleFileName || 'Results_Optimizer_Sample.nc';
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="py-2 px-2.5 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#334155] text-xs font-medium rounded-[6px] flex items-center gap-1 whitespace-nowrap"
                            title="Download After / Results Optimizer Sample (.nc)"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>After (.nc)</span>
                          </button>

                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditOptimizer(opt)}
                                className="p-2 border border-[#CBD5E1] hover:bg-[#F1F5F9] text-[#334155] rounded-[6px]"
                                title="Edit Optimizer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteOptimizer(opt.id)}
                                className="p-2 border border-[#FECACA] hover:bg-[#FEF2F2] text-[#B91C1C] rounded-[6px]"
                                title="Delete Optimizer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 2: WORKSPACE PAGE (OPENED ONLY WHEN "USE THIS OPTIMIZER" CLICKED)
        ------------------------------------------------------------------- */}
        {activePage === 'workspace' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#64748B]">
                    Your machine:
                  </span>
                  <span className="text-sm font-bold text-[#0F172A]">{activeMachine.name}</span>

                  {detectedMachineInfo && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] px-2 py-0.5 rounded-[4px]">
                      <span>Detected NC dialect: {detectedMachineInfo.label}</span>
                      {detectedMachineInfo.presetId !== activeMachine.id && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetPreset = MACHINE_PRESETS.find(
                              (p) => p.id === detectedMachineInfo.presetId
                            );
                            if (targetPreset) handleSaveMachineProfile(targetPreset);
                          }}
                          className="text-[#1D4ED8] font-semibold hover:underline ml-1"
                        >
                          Switch
                        </button>
                      )}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#475569] tabular-nums">
                  <span>
                    Envelope: {activeMachine.xTravel} &times; {activeMachine.yTravel} &times;{' '}
                    {activeMachine.zTravel} mm
                  </span>
                  <span>Max Cut Feed: {activeMachine.maxCutFeed} mm/min</span>
                  <span>Rapid: {activeMachine.rapidRate} mm/min</span>
                  <span>
                    Spindle: {activeMachine.spindleMin}&ndash;{activeMachine.spindleMax} rpm
                  </span>
                  <span>Safe Z: {activeMachine.safeHeight} mm</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setIsMachineModalOpen(true)}
                  className="px-3 py-1.5 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50 text-[#0F172A] text-xs font-medium rounded-[6px] flex items-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Edit machine</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#D8DEE6] rounded-[6px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[11px] font-mono uppercase text-[#64748B]">Optimizer:</span>
                <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                  {selectedOptimizer?.name || 'NC Code Optimizer'}
                </span>
                {(selectedOptimizer?.developerName || selectedOptimizer?.authorName) && (
                  <span className="text-xs font-mono text-[#64748B]">
                    ({selectedOptimizer.developerName || selectedOptimizer.authorName})
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setActivePage('catalog')}
                className="text-xs text-[#1D4ED8] font-medium hover:underline disabled:opacity-50 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Optimizers</span>
              </button>
            </div>

            {selectedOptimizer?.disclaimer && selectedOptimizer.disclaimer.trim() && (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[6px] p-3.5 text-xs text-[#92400E] flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-[#92400E]">
                    Disclaimer &amp; Algorithm Limitations
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-[#78350F]">
                    {selectedOptimizer.disclaimer}
                  </p>
                </div>
              </div>
            )}

            {optResult && !isProcessing && optResult.warnings && optResult.warnings.length > 0 && (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[6px] p-3 text-xs text-[#B45309] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Machine Limit Warnings ({activeMachine.name})</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px]">
                  {optResult.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* LEFT COLUMN: NC INPUT, CUTTER & OUTPUT ACTIONS */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 space-y-4">
                  <h2 className="text-sm font-bold text-[#0F172A]">NC Input &amp; Cutter</h2>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      1. Upload NC File (.nc)
                    </label>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".nc,.tap,.cnc,.ngc,.txt"
                      onChange={handleUploadUserNC}
                      disabled={isProcessing}
                      className="hidden"
                    />

                    {!ncFileName ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (!isProcessing) fileInputRef.current?.click();
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        className="border border-dashed border-[#94A3B8] hover:border-[#1D4ED8] rounded-[6px] p-5 text-center cursor-pointer bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 transition-colors"
                      >
                        <Upload className="w-5 h-5 text-[#1D4ED8] mx-auto mb-1.5" />
                        <div className="text-xs font-medium text-[#0F172A]">
                          Select .nc, .tap, .cnc, or .ngc file
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-1">
                          Click to browse file from your computer
                        </div>
                      </div>
                    ) : (
                      <div className="border border-[#86EFAC] bg-[#F0FDF4] rounded-[6px] p-3.5 space-y-2.5 select-none">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-[6px] bg-white border border-[#BBF7D0] flex items-center justify-center shrink-0 mt-0.5">
                              <FileCode2 className="w-4 h-4 text-[#15803D]" />
                            </div>
                            <div className="min-w-0">
                              <div className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase tracking-wide text-[#15803D] bg-[#DCFCE7] px-1.5 py-0.5 rounded">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>File Uploaded</span>
                              </div>
                              <div
                                className="text-xs font-mono font-bold text-[#0F172A] truncate mt-1"
                                title={ncFileName}
                              >
                                {ncFileName}
                              </div>
                              <div className="text-[11px] font-mono text-[#475569] mt-0.5">
                                {ncRawText.split(/\r?\n/).length.toLocaleString()} lines &bull;{' '}
                                {(ncFileSize / 1024).toFixed(1)} KB
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#BBF7D0] flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#166534]">
                            Locked for optimization
                          </span>
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1 bg-white hover:bg-[#F8FAFC] disabled:opacity-50 border border-[#86EFAC] text-[#166534] text-[11px] font-semibold rounded-[4px] inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Change File</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      2. Tool Diameter (mm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="100"
                      disabled={isProcessing}
                      value={toolDiameter}
                      onChange={(e) => setToolDiameter(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-[6px] bg-white disabled:bg-[#F8FAFC] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isProcessing || !ncRawText}
                    onClick={() => runOptimizationNow(ncRawText, toolDiameter, activeMachine)}
                    className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#94A3B8] disabled:cursor-not-allowed text-white text-sm font-medium rounded-[6px] flex items-center justify-center gap-2 transition-colors"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Optimizing... ({optProgress}%)</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Run Optimization</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Download & Save Buttons: Always visible, disabled until optimization finishes */}
                <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={!optResult || isProcessing}
                    onClick={() => handleDownloadNC(optResult.optimizedNCContent, ncFileName)}
                    className={`w-full py-2 px-3 text-xs sm:text-sm font-medium rounded-[6px] flex items-center justify-center gap-1.5 transition-colors ${
                      !optResult || isProcessing
                        ? 'bg-[#E2E8F0] text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
                        : 'bg-[#15803D] hover:bg-[#166534] text-white cursor-pointer'
                    }`}
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Optimized .nc</span>
                  </button>

                  <button
                    type="button"
                    disabled={!optResult || isProcessing}
                    onClick={handleSaveRunToAccount}
                    className={`w-full py-2 px-3 text-xs sm:text-sm font-medium rounded-[6px] border flex items-center justify-center gap-1.5 transition-colors ${
                      !optResult || isProcessing
                        ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                        : 'bg-white border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] cursor-pointer'
                    }`}
                  >
                    <Save className={`w-4 h-4 ${!optResult || isProcessing ? 'text-[#94A3B8]' : 'text-[#1D4ED8]'}`} />
                    <span>Save to Account</span>
                  </button>

                  {(!optResult || isProcessing) && (
                    <p className="text-[11px] text-[#64748B] text-center pt-0.5">
                      Complete &ldquo;Run Optimization&rdquo; to enable download and saving.
                    </p>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: VISUAL LOADING PROCESS / 2D BACKPLOT & ANALYSIS RESULTS */}
              <div className="lg:col-span-8 space-y-4">
                {optError && !isProcessing && (
                  <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-4 rounded-[6px] text-xs">
                    {optError}
                  </div>
                )}

                {isProcessing ? (
                  <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-12 sm:p-16 flex flex-col items-center justify-center text-center space-y-4">
                    <div className="w-12 h-12 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center">
                      <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
                    </div>

                    <h2 className="text-base font-bold text-[#0F172A]">
                      {optStageText || 'Analyzing coordinates...'}
                    </h2>

                    <div className="w-full max-w-md space-y-1.5 pt-1">
                      <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1D4ED8] transition-all duration-200 ease-out rounded-full"
                          style={{ width: `${optProgress}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] text-right tabular-nums">
                        {optProgress}%
                      </div>
                    </div>
                  </div>
                ) : !optResult ? (
                  <>
                    {/* EMPTY STATE: 2D Toolpath Backplot Simulation */}
                    <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-bold text-[#0F172A]">
                            2D Toolpath Backplot Simulation
                          </h2>
                          <p className="text-xs text-[#64748B] font-mono">
                            Waiting for user .nc file and optimization run
                          </p>
                        </div>
                      </div>

                      <div className="w-full h-[340px] border border-dashed border-[#CBD5E1] rounded-[6px] bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center space-y-2">
                        <FileCode2 className="w-8 h-8 text-[#94A3B8]" />
                        <div className="text-xs sm:text-sm font-semibold text-[#334155]">
                          {ncFileName
                            ? `Ready to optimize "${ncFileName}"`
                            : 'No NC Toolpath Loaded'}
                        </div>
                        <p className="text-xs text-[#64748B] max-w-md">
                          {ncFileName
                            ? 'Click "Run Optimization" on the left panel to generate the 2D toolpath backplot comparison.'
                            : 'Upload your .nc file in Step 1 and click "Run Optimization" to visualize baseline vs. optimized toolpaths.'}
                        </p>
                      </div>
                    </div>

                    {/* EMPTY STATE: Analysis Results */}
                    <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-[#0F172A]">Analysis Results</h2>
                        <span className="text-[11px] font-mono bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] px-2.5 py-0.5 rounded-[4px]">
                          Pending Optimization
                        </span>
                      </div>

                      <div className="border border-dashed border-[#CBD5E1] rounded-[6px] bg-[#F8FAFC] py-8 px-4 text-center text-xs text-[#64748B]">
                        Analysis metrics will appear here after you upload an <code className="font-mono">.nc</code> file and complete <strong className="text-[#334155]">Run Optimization</strong>.
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-bold text-[#0F172A]">
                            2D Toolpath Backplot Simulation
                          </h2>
                          <p className="text-xs text-[#64748B] font-mono tabular-nums">
                            Programmed Cutting Distance: {optResult.metrics.programmedCuttingDist.toFixed(3)} mm
                          </p>
                        </div>

                        <div className="inline-flex border border-[#CBD5E1] rounded-[6px] overflow-hidden text-xs">
                          {[
                            { id: 'overlay', label: 'Overlay Comparison' },
                            { id: 'baseline', label: 'Baseline NC' },
                            { id: 'optimized', label: 'Optimized NC' }
                          ].map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setViewMode(tab.id)}
                              className={`px-2.5 py-1.5 font-medium ${
                                viewMode === tab.id
                                  ? 'bg-[#0F172A] text-white'
                                  : 'bg-white text-[#334155] hover:bg-[#F8FAFC]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2 text-xs">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="flex items-center gap-1.5 cursor-pointer text-[#334155]">
                            <input
                              type="checkbox"
                              checked={showCutting}
                              onChange={(e) => setShowCutting(e.target.checked)}
                            />
                            <span>Cutting Path</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer text-[#334155]">
                            <input
                              type="checkbox"
                              checked={showNonCutting}
                              onChange={(e) => setShowNonCutting(e.target.checked)}
                            />
                            <span>Non-Cutting Moves</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer text-[#334155]">
                            <input
                              type="checkbox"
                              checked={showMachineEnvelope}
                              onChange={(e) => setShowMachineEnvelope(e.target.checked)}
                            />
                            <span>Machine Travel</span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2 min-w-[200px]">
                          <button
                            type="button"
                            onClick={() => {
                              if (progressPct >= 100) setProgressPct(0);
                              setIsPlaying((p) => !p);
                            }}
                            className="p-1 bg-white border border-[#CBD5E1] rounded hover:bg-[#F1F5F9] text-[#0F172A]"
                          >
                            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          </button>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={progressPct}
                            onChange={(e) => {
                              setIsPlaying(false);
                              setProgressPct(Number(e.target.value));
                            }}
                            className="w-28 accent-[#1D4ED8] cursor-pointer"
                          />
                          <span className="font-mono text-[11px] tabular-nums text-[#475569] w-9 text-right">
                            {progressPct}%
                          </span>
                        </div>
                      </div>

                      <ToolpathBackplotCanvas
                        result={optResult}
                        machine={activeMachine}
                        viewMode={viewMode}
                        showCutting={showCutting}
                        showNonCutting={showNonCutting}
                        showMachineEnvelope={showMachineEnvelope}
                        progressPct={progressPct}
                      />
                    </div>

                    <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-[#0F172A]">Analysis Results</h2>
                        <span className="text-[11px] font-mono bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] px-2.5 py-0.5 rounded-[4px]">
                          Cutting Segments Preserved ({optResult.counts.cuttingSegments})
                        </span>
                      </div>

                      <div className="overflow-x-auto border border-[#E2E8F0] rounded-[6px]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-mono">
                              <th className="py-2.5 px-3">Metric</th>
                              <th className="py-2.5 px-3 text-right">Baseline</th>
                              <th className="py-2.5 px-3 text-right">Optimized</th>
                              <th className="py-2.5 px-3 text-right">Difference / Reduction</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0] font-mono tabular-nums">
                            {dynamicMetricRows.map((row, idx) => (
                              <tr key={idx}>
                                <td className="py-2.5 px-3 font-sans font-medium text-[#0F172A]">
                                  {row.label}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#334155]">
                                  {row.baseline}
                                </td>
                                <td className="py-2.5 px-3 text-right font-semibold text-[#1D4ED8]">
                                  {row.optimized}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-semibold ${
                                    row.isImproved ? 'text-[#15803D]' : 'text-[#475569]'
                                  }`}
                                >
                                  {row.delta}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 3: UPLOAD / EDIT OPTIMIZER (REQUIRES ADMIN APPROVAL FOR DEVELOPERS)
        ------------------------------------------------------------------- */}
        {activePage === 'publish' && isAuthorOrAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#D8DEE6] rounded-[6px] p-5">
              <div className="border-b border-[#E2E8F0] pb-3 mb-4 flex items-center justify-between">
                <div>
                  <h1 className="text-base font-bold text-[#0F172A]">
                    {editingOptId ? 'Edit & Resubmit Optimizer' : 'Upload Toolpath Optimizer'}
                  </h1>
                  {!isAdmin && (
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Uploaded optimizers are reviewed by an Admin before being published to the Optimizers catalog.
                    </p>
                  )}
                </div>
                {editingOptId && (
                  <button
                    type="button"
                    onClick={resetAuthorForm}
                    className="text-xs text-[#1D4ED8] hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {editingOptId && (() => {
                const currentEditingOpt = optimizers.find((o) => o.id === editingOptId);
                if (currentEditingOpt?.status === 'rejected' && currentEditingOpt?.rejectionReason) {
                  return (
                    <div className="mb-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] p-3 text-xs text-[#991B1B] space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>Upload Request Rejected by Admin</span>
                      </div>
                      <p className="leading-relaxed">
                        <strong>Rejection Reason:</strong> {currentEditingOpt.rejectionReason}
                      </p>
                      <p className="text-[11px] text-[#B91C1C]">
                        Update the fields or files below and click <strong>Upload Optimizer</strong> to resubmit for approval.
                      </p>
                    </div>
                  );
                }
                return null;
              })()}

              <form onSubmit={handlePublishSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Optimizer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formOptName}
                      onChange={(e) => setFormOptName(e.target.value)}
                      placeholder="Example: Two-Stage NC-Based Non-Cutting Optimizer"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Developer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formAuthorName}
                      onChange={(e) => setFormAuthorName(e.target.value)}
                      placeholder="Developer full name"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Target Geometry Specification *
                  </label>
                  <input
                    type="text"
                    required
                    value={formGeometrySpec}
                    onChange={(e) => setFormGeometrySpec(e.target.value)}
                    placeholder="Example: Asymmetric multi-pocket geometry (2D contour-parallel pocket milling)"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Optimization Capability *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formOptCapability}
                    onChange={(e) => setFormOptCapability(e.target.value)}
                    placeholder="Example: Optimizes tool travel between cutting regions using Open-Path ATSP and local linking moves using Dijkstra while preserving cutting segments"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Disclaimer / Algorithm Limitations <span className="font-normal text-[#64748B]">(Optional)</span>
                  </label>
                  <textarea
                    rows={3}
                    value={formDisclaimer}
                    onChange={(e) => setFormDisclaimer(e.target.value)}
                    placeholder="Example: Best suited for 2D pocket roughing with distinct islands. Not intended for 3D surface finishing. Always run a controller dry-run before machining."
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                  />
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Displayed to users at the top of your optimizer&apos;s workspace page.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Workspace Analysis Table Template Rows (Comma-Separated)
                  </label>
                  <input
                    type="text"
                    value={formAnalysisMetricsText}
                    onChange={(e) => setFormAnalysisMetricsText(e.target.value)}
                    placeholder="Example: Total Non-Cutting Travel (mm), Tool Travel Between Cutting Regions (mm), Toolpath Linking Movements (mm)"
                    className="w-full px-3 py-2 font-mono text-[11.5px] border border-[#CBD5E1] rounded-[6px]"
                  />
                </div>

                <div className="space-y-3">
                  <div className="border border-[#CBD5E1] rounded-[6px] p-3 bg-[#F8FAFC]">
                    <div className="font-semibold text-[#0F172A] mb-1">
                      Optimizer Package (.zip)
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Admin can download and inspect this .zip file before approving. Keep under ~500 KB for inline database storage.
                    </p>
                    <label className="inline-block px-2.5 py-1.5 bg-white border border-[#94A3B8] rounded cursor-pointer hover:bg-[#F1F5F9] mt-1.5">
                      Select .zip
                      <input
                        type="file"
                        accept=".zip"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setFormPackageFile(f.name);
                          if (f.size <= 500 * 1024) {
                            const r = new FileReader();
                            r.onload = (ev) =>
                              setFormPackageDataUrl(String(ev.target?.result || ''));
                            r.readAsDataURL(f);
                          } else {
                            setFormPackageDataUrl('');
                            notify(
                              'info',
                              `Selected "${f.name}" (${(f.size / 1024).toFixed(0)} KB). Files above 500 KB store filename only to stay within the 1 MB database document limit.`
                            );
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                    {formPackageFile && (
                      <div className="text-[11px] font-mono text-[#15803D] mt-1.5 truncate">
                        {formPackageFile}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11.5px] font-semibold text-[#334155]">
                      Before &amp; After Sample Toolpath Files *
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Both <strong>Before</strong> and <strong>After</strong> <code className="font-mono">.nc</code> files are required and must use the <strong>exact same part geometry</strong> for side-by-side comparison on the Optimizers page.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                      <div className="border border-[#FECACA] rounded-[6px] p-3 bg-[#FEF2F2]/50">
                        <div className="font-semibold text-[#991B1B] mb-1">
                          Before Optimizer Sample (.nc) *
                        </div>
                        <p className="text-[11px] text-[#7F1D1D]/80">
                          Original unoptimized baseline .nc (same geometry as After).
                        </p>
                        <label className="inline-block px-2.5 py-1.5 bg-white border border-[#FCA5A5] text-[#991B1B] rounded cursor-pointer hover:bg-[#FEF2F2] mt-1.5">
                          Select Before .nc
                          <input
                            type="file"
                            accept=".nc,.tap,.cnc,.ngc,.txt"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              setFormBeforeSampleFileName(f.name);
                              const r = new FileReader();
                              r.onload = (ev) =>
                                setFormBeforeSampleContent(String(ev.target?.result || ''));
                              r.readAsText(f);
                            }}
                            className="hidden"
                          />
                        </label>
                        {formBeforeSampleFileName ? (
                          <div className="text-[11px] font-mono text-[#15803D] mt-1.5 truncate">
                            {formBeforeSampleFileName}
                          </div>
                        ) : (
                          <div className="text-[10.5px] text-[#B91C1C] mt-1.5">Required</div>
                        )}
                      </div>

                      <div className="border border-[#BFDBFE] rounded-[6px] p-3 bg-[#EFF6FF]/60">
                        <div className="font-semibold text-[#1E3A8A] mb-1">
                          After Optimizer Sample (.nc) *
                        </div>
                        <p className="text-[11px] text-[#1E40AF]/80">
                          Optimized output .nc result (same geometry as Before).
                        </p>
                        <label className="inline-block px-2.5 py-1.5 bg-white border border-[#93C5FD] text-[#1D4ED8] rounded cursor-pointer hover:bg-[#EFF6FF] mt-1.5">
                          Select After .nc
                          <input
                            type="file"
                            accept=".nc,.tap,.cnc,.ngc,.txt"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              setFormSampleFileName(f.name);
                              const r = new FileReader();
                              r.onload = (ev) =>
                                setFormSampleContent(String(ev.target?.result || ''));
                              r.readAsText(f);
                            }}
                            className="hidden"
                          />
                        </label>
                        {formSampleFileName ? (
                          <div className="text-[11px] font-mono text-[#15803D] mt-1.5 truncate">
                            {formSampleFileName}
                          </div>
                        ) : (
                          <div className="text-[10.5px] text-[#1D4ED8] mt-1.5">Required</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {(formBeforeSampleContent || formSampleContent) && (
                  <div className="border border-[#D8DEE6] rounded-[6px] overflow-hidden">
                    <div className="bg-[#F8FAFC] px-3 py-1.5 border-b border-[#E2E8F0] text-[11px] font-mono text-[#475569] flex flex-wrap items-center justify-between gap-2">
                      <span>Optimizers Card Before &amp; After Preview</span>
                      <span className="truncate">
                        {formBeforeSampleFileName || 'Before missing'} &rarr; {formSampleFileName || 'After missing'}
                      </span>
                    </div>
                    <BeforeAfterSamplePreview
                      beforeNcText={formBeforeSampleContent}
                      afterNcText={formSampleContent}
                      heightClass="h-40"
                    />
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium rounded-[6px] flex items-center gap-1.5"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Optimizer</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-3 h-fit">
              <h2 className="text-sm font-bold text-[#0F172A]">Your Uploaded Optimizers</h2>
              <div className="space-y-2.5">
                {optimizers
                  .filter(
                    (o) =>
                      isAdmin ||
                      o.authorUid === currentUser.uid ||
                      o.authorEmail === currentUser.email
                  )
                  .map((opt) => (
                    <div
                      key={opt.id}
                      className="border border-[#E2E8F0] rounded-[6px] p-3 space-y-2 bg-[#F8FAFC]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-xs text-[#0F172A] truncate">
                              {opt.name}
                            </span>
                            {opt.status === 'pending' && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] rounded">
                                PENDING APPROVAL
                              </span>
                            )}
                            {opt.status === 'rejected' && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded">
                                REJECTED
                              </span>
                            )}
                            {opt.status === 'suspended' && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded">
                                SUSPENDED
                              </span>
                            )}
                            {(opt.status === 'active' || !opt.status) && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] rounded">
                                PUBLISHED
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B] mt-0.5">
                            {opt.packageFileName} &bull; {opt.createdAt}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditOptimizer(opt)}
                            className="px-2.5 py-1 bg-white border border-[#CBD5E1] rounded text-xs text-[#334155] hover:bg-[#F1F5F9]"
                          >
                            {opt.status === 'rejected' ? 'Edit & Resubmit' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOptimizer(opt.id)}
                            className="px-2.5 py-1 bg-white border border-[#FECACA] rounded text-xs text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {opt.status === 'rejected' && opt.rejectionReason && (
                        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[4px] p-2 text-[11px] text-[#991B1B]">
                          <strong>Rejection Reason:</strong> {opt.rejectionReason}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 4: SAVED .NC RUNS
        ------------------------------------------------------------------- */}
        {activePage === 'saved' && currentUser && (
          <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h1 className="text-base font-bold text-[#0F172A]">Saved Optimized .nc Files</h1>
                <p className="text-xs text-[#64748B] mt-0.5">{currentUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('catalog')}
                className="px-3 py-1.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-[6px]"
              >
                Browse Optimizers
              </button>
            </div>

            {savedRuns.length === 0 ? (
              <div className="text-center py-10 text-xs text-[#64748B] border border-dashed border-[#CBD5E1] rounded-[6px]">
                No saved .nc files yet. Open an optimizer from Optimizers, run an optimization, and click &ldquo;Save to Account&rdquo;.
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-[6px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-mono">
                      <th className="py-2.5 px-3">NC File</th>
                      <th className="py-2.5 px-3">Optimizer & Machine</th>
                      <th className="py-2.5 px-3 text-right">Baseline (mm)</th>
                      <th className="py-2.5 px-3 text-right">Optimized (mm)</th>
                      <th className="py-2.5 px-3 text-right">Reduction</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] font-mono tabular-nums">
                    {savedRuns.map((run) => (
                      <tr key={run.id}>
                        <td className="py-2.5 px-3 font-sans font-semibold text-[#0F172A]">
                          {run.fileName}
                          <div className="text-[10.5px] font-mono font-normal text-[#64748B]">
                            {run.savedAt}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-sans text-[#334155]">
                          {run.optimizerName}
                          <div className="text-[10.5px] font-mono text-[#64748B]">
                            {run.machineName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">{run.baselineDist.toFixed(3)}</td>
                        <td className="py-2.5 px-3 text-right text-[#1D4ED8]">
                          {run.optimizedDist.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#15803D] font-bold">
                          -{run.reductionPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadNC(run.optimizedNCContent, run.fileName)}
                              className="px-2.5 py-1 bg-[#15803D] text-white rounded text-[11px] font-sans"
                            >
                              Download .nc
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setSavedRuns((prev) => prev.filter((r) => r.id !== run.id));
                                if (db && firebaseUser) {
                                  try {
                                    await deleteDoc(
                                      doc(
                                        db,
                                        'artifacts',
                                        appId,
                                        'users',
                                        firebaseUser.uid,
                                        'saved_nc_runs',
                                        run.id
                                      )
                                    );
                                  } catch (e) {}
                                }
                              }}
                              className="px-2 py-1 border border-[#FECACA] text-[#B91C1C] rounded text-[11px] font-sans"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 5: ADMIN PANEL (ACCOUNTS + AUTO-SUSPENDED OPTIMIZERS + BRANDING)
        ------------------------------------------------------------------- */}
        {activePage === 'admin' && isAdmin && (
          <div className="space-y-6">
            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-3">
              <h1 className="text-base font-bold text-[#0F172A]">
                User &amp; Developer Account Management
              </h1>

              <div className="overflow-x-auto border border-[#E2E8F0] rounded-[6px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] font-mono text-[#475569]">
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Email &amp; Provider</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {displayedAccounts.map((acc) => (
                      <tr key={acc.uid}>
                        <td className="py-2.5 px-3 font-medium text-[#0F172A]">
                          <div className="flex items-center gap-2">
                            {acc.photoURL ? (
                              <img
                                src={acc.photoURL}
                                alt={acc.name}
                                className="w-6 h-6 rounded-full object-cover border border-[#CBD5E1]"
                              />
                            ) : (
                              <span className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold flex items-center justify-center">
                                {getInitials(acc.name)}
                              </span>
                            )}
                            <div>
                              <div>{acc.name}</div>
                              <div className="text-[11px] text-[#64748B] font-normal">
                                {acc.institution}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#334155]">
                          {acc.email}
                          <div className="text-[10.5px] text-[#64748B]">{acc.authProvider}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono uppercase">
                          <span className="px-2 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1]">
                            {acc.role === 'author' ? 'developer' : acc.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {acc.status === 'active' ? (
                            <span className="text-[#15803D] font-semibold">ACTIVE</span>
                          ) : (
                            <span className="text-[#B91C1C] font-semibold">SUSPENDED</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {acc.uid !== currentUser?.uid && acc.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => toggleAccountStatus(acc.uid)}
                              className={`px-3 py-1 rounded text-xs font-medium border ${
                                acc.status === 'active'
                                  ? 'border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2]'
                                  : 'border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]'
                              }`}
                            >
                              {acc.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0F172A]">
                  Published Optimizer Moderation
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    resetAuthorForm();
                    setActivePage('publish');
                  }}
                  className="px-3 py-1.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-[6px]"
                >
                  + Add Optimizer
                </button>
              </div>

              {optimizers.length === 0 ? (
                <div className="text-center py-6 text-xs text-[#64748B] border border-dashed border-[#CBD5E1] rounded-[6px]">
                  No published optimizers in database.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#E2E8F0] rounded-[6px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] font-mono text-[#475569]">
                        <th className="py-2.5 px-3">Optimizer Name</th>
                        <th className="py-2.5 px-3">Developer</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {optimizers.map((opt) => (
                        <tr key={opt.id}>
                          <td className="py-2.5 px-3 font-medium text-[#0F172A]">
                            {opt.name}
                            <div className="text-[10.5px] font-mono text-[#64748B]">
                              {opt.packageFileName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[#334155]">{opt.developerName || opt.authorName}</td>
                          <td className="py-2.5 px-3 font-mono">
                            {opt.status === 'suspended' ? (
                              <span className="text-[#B91C1C] font-semibold">SUSPENDED</span>
                            ) : opt.status === 'pending' ? (
                              <span className="text-[#B45309] font-semibold">PENDING</span>
                            ) : opt.status === 'rejected' ? (
                              <span className="text-[#DC2626] font-semibold">REJECTED</span>
                            ) : (
                              <span className="text-[#15803D] font-semibold">ACTIVE</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right space-x-1.5">
                            <button
                              type="button"
                              onClick={() => toggleOptimizerStatus(opt)}
                              className={`px-2.5 py-1 border rounded text-xs ${
                                opt.status === 'suspended'
                                  ? 'border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]'
                                  : 'border-[#FDE68A] text-[#B45309] hover:bg-[#FFFBEB]'
                              }`}
                            >
                              {opt.status === 'suspended' ? 'Activate' : 'Suspend'}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditOptimizer(opt)}
                              className="px-2.5 py-1 border border-[#CBD5E1] rounded text-xs hover:bg-[#F1F5F9]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOptimizer(opt.id)}
                              className="px-2.5 py-1 border border-[#FECACA] text-[#B91C1C] rounded text-xs hover:bg-[#FEF2F2]"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-4">
              <h2 className="text-base font-bold text-[#0F172A]">
                Website Branding &amp; Configuration Editor
              </h2>

              <form onSubmit={handleSaveAdminConfig} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Website Name</label>
                    <input
                      type="text"
                      value={adminTitleDraft}
                      onChange={(e) => setAdminTitleDraft(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Upload Website Logo
                    </label>
                    <label className="block px-3 py-2 border border-[#CBD5E1] rounded-[6px] bg-[#F8FAFC] cursor-pointer hover:bg-[#F1F5F9] text-center">
                      Select Logo (.png / .svg / .jpg)
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const r = new FileReader();
                          r.onload = (ev) =>
                            setSiteConfig((prev) => ({
                              ...prev,
                              siteLogoUrl: String(ev.target?.result || '')
                            }));
                          r.readAsDataURL(f);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1 font-mono">
                    Site JSON Configuration
                  </label>
                  <textarea
                    rows={5}
                    value={adminJsonDraft}
                    onChange={(e) => setAdminJsonDraft(e.target.value)}
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] font-mono text-xs bg-[#0F172A] text-[#E2E8F0]"
                  />
                </div>

                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0F172A] hover:bg-[#1E293B] text-white font-medium rounded-[6px]"
                >
                  Apply Website Updates
                </button>
              </form>
            </div>

            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Web Developer Social Media (Farrel Maisoon Maulana)
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Configure social media links shown when visitors click &ldquo;Farrel Maisoon Maulana&rdquo; in the footer.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setWebDevSocialLinksDraft((prev) => [
                      ...prev,
                      {
                        id: `webdev-soc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        platform: 'instagram',
                        customPlatform: '',
                        url: ''
                      }
                    ])
                  }
                  className="px-3 py-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] text-xs font-semibold rounded-[6px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Link</span>
                </button>
              </div>

              <form onSubmit={handleSaveWebDevSocials} className="space-y-3 text-xs">
                {webDevSocialLinksDraft.length === 0 ? (
                  <div className="border border-dashed border-[#CBD5E1] rounded-[6px] p-4 text-center text-xs text-[#64748B] bg-[#F8FAFC]">
                    No web developer social media links added yet. Click &ldquo;+ Add Link&rdquo; to add Instagram, LinkedIn, YouTube, Google Scholar, or a custom platform.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {webDevSocialLinksDraft.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="border border-[#CBD5E1] rounded-[6px] p-3 bg-[#F8FAFC] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold text-[#334155]">
                            Platform #{idx + 1}
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setWebDevSocialLinksDraft((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="px-2 py-0.5 text-[11px] text-[#B91C1C] hover:bg-[#FEF2F2] border border-transparent hover:border-[#FECACA] rounded inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>

                        <select
                          value={item.platform || 'instagram'}
                          onChange={(e) => {
                            const nextPlatform = e.target.value;
                            setWebDevSocialLinksDraft((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      platform: nextPlatform,
                                      customPlatform:
                                        nextPlatform === 'other' ? row.customPlatform || '' : ''
                                    }
                                  : row
                              )
                            );
                          }}
                          className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
                        >
                          {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        {item.platform === 'other' && (
                          <input
                            type="text"
                            value={item.customPlatform || ''}
                            onChange={(e) =>
                              setWebDevSocialLinksDraft((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, customPlatform: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Enter platform name (e.g., GitHub, ORCID, Portfolio)"
                            className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
                          />
                        )}

                        <input
                          type="text"
                          value={item.url || ''}
                          onChange={(e) =>
                            setWebDevSocialLinksDraft((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, url: e.target.value } : row
                              )
                            )
                          }
                          placeholder={
                            item.platform === 'instagram'
                              ? 'https://instagram.com/username'
                              : item.platform === 'linkedin'
                              ? 'https://linkedin.com/in/username'
                              : item.platform === 'youtube'
                              ? 'https://youtube.com/@channel'
                              : item.platform === 'google_scholar'
                              ? 'https://scholar.google.com/citations?user=...'
                              : 'https://your-link.com'
                          }
                          className="w-full px-3 py-2 font-mono text-[11.5px] border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-medium rounded-[6px] inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Web Developer Social Media</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  About &amp; Help Page Content
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Customize the overview, usage steps, safety checklist, and account role descriptions on the About &amp; Help page.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditingAbout(true);
                  setActivePage('about');
                }}
                className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit About &amp; Help</span>
              </button>
            </div>
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 5B: ADMIN UPLOAD REQUEST REVIEW PAGE
        ------------------------------------------------------------------- */}
        {activePage === 'requests' && isAdmin && (
          <div className="space-y-5">
            <div className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-base font-bold text-[#0F172A]">
                  Optimizer Upload Requests
                </h1>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Review uploaded optimizer metadata, inspect the 2D sample toolpath, download .zip and .nc files, and accept or reject submissions.
                </p>
              </div>

              <div className="inline-flex border border-[#CBD5E1] rounded-[6px] overflow-hidden text-xs shrink-0">
                {[
                  {
                    id: 'pending',
                    label: `Pending (${optimizers.filter((o) => o.status === 'pending').length})`
                  },
                  {
                    id: 'rejected',
                    label: `Rejected (${optimizers.filter((o) => o.status === 'rejected').length})`
                  },
                  {
                    id: 'all',
                    label: `All (${optimizers.length})`
                  }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRequestFilter(tab.id)}
                    className={`px-3 py-1.5 font-medium ${
                      requestFilter === tab.id
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const displayedRequests = optimizers.filter((opt) => {
                if (requestFilter === 'pending') return opt.status === 'pending';
                if (requestFilter === 'rejected') return opt.status === 'rejected';
                return true;
              });

              if (displayedRequests.length === 0) {
                return (
                  <div className="bg-white border border-dashed border-[#CBD5E1] rounded-[6px] p-10 text-center space-y-2">
                    <Clock className="w-7 h-7 text-[#94A3B8] mx-auto" />
                    <div className="text-sm font-semibold text-[#0F172A]">
                      No {requestFilter === 'all' ? '' : requestFilter} optimizer upload requests
                    </div>
                    <p className="text-xs text-[#64748B]">
                      New optimizer uploads submitted by Developers will appear here for review.
                    </p>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {displayedRequests.map((opt) => {
                    const devName = opt.developerName || opt.authorName || 'Unknown Developer';
                    const devEmail = opt.developerEmail || opt.authorEmail || '-';
                    const isRejectFormOpen = rejectingOptId === opt.id;
  
                    return (
                      <div
                        key={opt.id}
                        className="bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-[15px] font-bold text-[#0F172A]">
                                {opt.name}
                              </h2>
                              {opt.status === 'pending' && (
                                <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] rounded">
                                  PENDING APPROVAL
                                </span>
                              )}
                              {opt.status === 'rejected' && (
                                <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded">
                                  REJECTED
                                </span>
                              )}
                              {(opt.status === 'active' || !opt.status) && (
                                <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] rounded">
                                  PUBLISHED
                                </span>
                              )}
                              {opt.status === 'suspended' && (
                                <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded">
                                  SUSPENDED
                                </span>
                              )}
                            </div>

                            <div className="text-xs font-mono text-[#475569]">
                              Developer: <strong className="text-[#0F172A]">{devName}</strong> ({devEmail}) &bull; Submitted: {opt.submittedAt || opt.createdAt}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadPackageZip(opt)}
                              className="px-3 py-1.5 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
                            >
                              <FileArchive className="w-3.5 h-3.5 text-[#1D4ED8]" />
                              <span>Download {opt.packageFileName || 'Package (.zip)'}</span>
                            </button>

                            {opt.customBeforeSampleContent && opt.customBeforeSampleContent.trim() && (
                              <button
                                type="button"
                                onClick={() => {
                                  const blob = new Blob([opt.customBeforeSampleContent], { type: 'text/plain;charset=utf-8' });
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = opt.beforeSampleFileName || 'Before_Optimizer_Sample.nc';
                                  a.click();
                                  URL.revokeObjectURL(url);
                                }}
                                className="px-3 py-1.5 bg-white border border-[#FECACA] hover:bg-[#FEF2F2] text-[#991B1B] text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
                              >
                                <Download className="w-3.5 h-3.5 text-[#DC2626]" />
                                <span>Before: {opt.beforeSampleFileName || 'Sample (.nc)'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                const content = getOptimizerSampleNC(opt);
                                const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = opt.sampleFileName || 'Results_Optimizer_Sample.nc';
                                a.click();
                                URL.revokeObjectURL(url);
                              }}
                              className="px-3 py-1.5 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5 text-[#15803D]" />
                              <span>After: {opt.sampleFileName || 'Sample (.nc)'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                          <div className="lg:col-span-7 space-y-2.5">
                            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] p-2.5">
                              <span className="font-semibold text-[#334155] block mb-0.5">
                                Target Geometry Specification
                              </span>
                              <span className="text-[#475569]">{opt.geometrySpec}</span>
                            </div>

                            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] p-2.5">
                              <span className="font-semibold text-[#334155] block mb-0.5">
                                Optimization Capability
                              </span>
                              <span className="text-[#475569] leading-relaxed">
                                {opt.optimizationCapability}
                              </span>
                            </div>

                            {opt.disclaimer && opt.disclaimer.trim() && (
                              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[4px] p-2.5">
                                <span className="font-semibold text-[#92400E] block mb-0.5">
                                  Disclaimer / Algorithm Limitations
                                </span>
                                <span className="text-[#78350F] whitespace-pre-line leading-relaxed">
                                  {opt.disclaimer}
                                </span>
                              </div>
                            )}

                            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[4px] p-2.5">
                              <span className="font-semibold text-[#334155] block mb-0.5">
                                Workspace Analysis Table Template Rows
                              </span>
                              <span className="font-mono text-[11px] text-[#334155]">
                                {(opt.analysisMetrics || []).join(', ')}
                              </span>
                            </div>
                          </div>

                          <div className="lg:col-span-5">
                            <div className="border border-[#D8DEE6] rounded-[6px] overflow-hidden h-full flex flex-col">
                              <div className="bg-[#F8FAFC] px-3 py-1.5 border-b border-[#E2E8F0] text-[11px] font-mono text-[#475569]">
                                Before &amp; After Toolpath Preview
                              </div>
                              <BeforeAfterSamplePreview
                                beforeNcText={opt.customBeforeSampleContent || ''}
                                afterNcText={opt.customSampleContent || ''}
                                heightClass="h-44 flex-1"
                              />
                            </div>
                          </div>
                        </div>

                        {opt.status === 'rejected' && opt.rejectionReason && (
                          <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] p-3 text-xs text-[#991B1B]">
                            <strong>Previous Rejection Reason:</strong> {opt.rejectionReason}
                          </div>
                        )}

                        {isRejectFormOpen ? (
                          <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] p-3.5 space-y-2.5 text-xs">
                            <label className="block font-semibold text-[#991B1B]">
                              Rejection Reason (visible to Developer) *
                            </label>
                            <textarea
                              rows={2}
                              value={rejectionReasonDraft}
                              onChange={(e) => setRejectionReasonDraft(e.target.value)}
                              placeholder="Explain why this upload request is rejected and what the Developer should fix..."
                              className="w-full px-3 py-2 border border-[#FCA5A5] rounded-[6px] bg-white text-[#0F172A]"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingOptId(null);
                                  setRejectionReasonDraft('');
                                }}
                                className="px-3 py-1.5 bg-white border border-[#CBD5E1] rounded-[6px] text-[#334155] font-medium"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectUploadRequest(opt)}
                                className="px-3 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-[6px] font-medium"
                              >
                                Confirm Reject
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingOptId(opt.id);
                                setRejectionReasonDraft(opt.rejectionReason || '');
                              }}
                              className="px-3.5 py-1.5 bg-white border border-[#FECACA] hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>

                            {opt.status !== 'active' && (
                              <button
                                type="button"
                                onClick={() => handleApproveUploadRequest(opt)}
                                className="px-4 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium rounded-[6px] inline-flex items-center gap-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Accept &amp; Publish</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 6: EDIT ACCOUNT PROFILE (PHOTO, NAME, EMAIL, PASSWORD, WORKSHOP)
        ------------------------------------------------------------------- */}
        {activePage === 'profile' && currentUser && (
          <div className="max-w-xl mx-auto bg-white border border-[#D8DEE6] rounded-[6px] p-5 space-y-4">
            <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
              <div>
                <h1 className="text-base font-bold text-[#0F172A]">Edit Account Profile</h1>
                <p className="text-[11px] font-mono text-[#64748B] mt-0.5">
                  Role: {currentUser.role.toUpperCase()} &bull; {currentUser.authProvider}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('catalog')}
                className="text-xs text-[#1D4ED8] hover:underline"
              >
                Back to Optimizers
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div className="flex items-center gap-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-3.5">
                {profilePhotoUrl ? (
                  <img
                    src={profilePhotoUrl}
                    alt={profileName}
                    className="w-16 h-16 rounded-full object-cover border border-[#CBD5E1] shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-lg font-bold flex items-center justify-center shrink-0">
                    {getInitials(profileName)}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="font-semibold text-[#0F172A]">Profile Photo</div>
                  <p className="text-[11px] text-[#64748B]">
                    Displayed in a circular frame beside your name on published optimizers.
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="px-2.5 py-1.5 bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] text-[#0F172A] font-medium rounded-[6px] cursor-pointer inline-flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const compressed = await compressProfileImage(f);
                            setProfilePhotoUrl(compressed);
                          } catch (err) {
                            notify('error', err.message);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                    {profilePhotoUrl && (
                      <button
                        type="button"
                        onClick={() => setProfilePhotoUrl('')}
                        className="px-2.5 py-1.5 bg-white border border-[#FECACA] text-[#B91C1C] rounded-[6px] hover:bg-[#FEF2F2]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Laboratory / Workshop
                </label>
                <input
                  type="text"
                  value={profileInstitution}
                  onChange={(e) => setProfileInstitution(e.target.value)}
                  placeholder="e.g., Telkom University — CNC Manufacturing Lab"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                />
              </div>

              <div className="border-t border-[#E2E8F0] pt-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#0F172A]">
                      Social Media Links <span className="font-normal text-[#64748B]">(Optional)</span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Add one or more social media or academic profile links to display on your Developer Information card.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProfileSocialLinks((prev) => [
                        ...prev,
                        {
                          id: `soc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          platform: 'instagram',
                          customPlatform: '',
                          url: ''
                        }
                      ])
                    }
                    className="px-2.5 py-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] rounded-[6px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>

                {profileSocialLinks.length === 0 ? (
                  <div className="border border-dashed border-[#CBD5E1] rounded-[6px] p-3 text-center text-[11px] text-[#64748B] bg-[#F8FAFC]">
                    No social media links added yet. Click &ldquo;Add Link&rdquo; if you want to share Instagram, LinkedIn, YouTube, Google Scholar, or another link.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {profileSocialLinks.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="border border-[#CBD5E1] rounded-[6px] p-3 bg-[#F8FAFC] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-semibold text-[#334155]">
                            Platform #{idx + 1}
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setProfileSocialLinks((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="px-2 py-0.5 text-[11px] text-[#B91C1C] hover:bg-[#FEF2F2] border border-transparent hover:border-[#FECACA] rounded inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>

                        <select
                          value={item.platform || 'instagram'}
                          onChange={(e) => {
                            const nextPlatform = e.target.value;
                            setProfileSocialLinks((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      platform: nextPlatform,
                                      customPlatform:
                                        nextPlatform === 'other' ? row.customPlatform || '' : ''
                                    }
                                  : row
                              )
                            );
                          }}
                          className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
                        >
                          {SOCIAL_PLATFORM_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        {item.platform === 'other' && (
                          <input
                            type="text"
                            value={item.customPlatform || ''}
                            onChange={(e) =>
                              setProfileSocialLinks((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, customPlatform: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Enter platform name (e.g., GitHub, ORCID, Website)"
                            className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
                          />
                        )}

                        <input
                          type="text"
                          value={item.url || ''}
                          onChange={(e) =>
                            setProfileSocialLinks((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, url: e.target.value } : row
                              )
                            )
                          }
                          placeholder={
                            item.platform === 'instagram'
                              ? 'https://instagram.com/username'
                              : item.platform === 'linkedin'
                              ? 'https://linkedin.com/in/username'
                              : item.platform === 'youtube'
                              ? 'https://youtube.com/@channel'
                              : item.platform === 'google_scholar'
                              ? 'https://scholar.google.com/citations?user=...'
                              : 'https://your-link.com'
                          }
                          className="w-full px-3 py-2 font-mono text-[11.5px] border border-[#CBD5E1] rounded-[6px] bg-white text-[#0F172A]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-[#E2E8F0] pt-3.5 space-y-3">
                <div className="font-semibold text-[#0F172A]">
                  Security &amp; Password Update (Optional)
                </div>

                <div>
                  <label className="block font-medium text-[#334155] mb-1">
                    Current Password (required when changing email or password)
                  </label>
                  <input
                    type="password"
                    value={profileCurrentPassword}
                    onChange={(e) => setProfileCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={profileNewPassword}
                      onChange={(e) => setProfileNewPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={profileConfirmPassword}
                      onChange={(e) => setProfileConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActivePage('catalog')}
                  className="px-4 py-2 bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] font-medium rounded-[6px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-medium rounded-[6px]"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        )}

        {/* -------------------------------------------------------------------
            VIEW 7: ABOUT & HELP (AVAILABLE FOR ALL ROLES AT RIGHTMOST TAB)
        ------------------------------------------------------------------- */}
        {activePage === 'about' && (
          <AboutAndHelpView
            activeMachine={activeMachine}
            onEditMachine={() => setIsMachineModalOpen(true)}
            aboutContent={aboutContent}
            isAdmin={isAdmin}
            isEditing={isEditingAbout}
            setIsEditing={setIsEditingAbout}
            onSaveAboutContent={handleSaveAboutContent}
            onResetAboutContent={handleResetAboutContent}
          />
        )}
      </main>
      )}

      <YourMachineModal
        isOpen={isMachineModalOpen}
        onClose={() => setIsMachineModalOpen(false)}
        activeMachine={activeMachine}
        onSaveMachine={handleSaveMachineProfile}
      />

      {/* =====================================================================
          DEVELOPER PROFILE MODAL (OPENED WHEN CLICKING DEVELOPER ON HOME)
      ===================================================================== */}
      {selectedDeveloperInfo && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedDeveloperInfo(null)}
        >
          <div
            className="bg-white border border-[#D8DEE6] rounded-[6px] max-w-md w-full p-6 space-y-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
              <h2 className="text-base font-bold text-[#0F172A]">Developer Information</h2>
              <button
                type="button"
                onClick={() => setSelectedDeveloperInfo(null)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] rounded"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center space-y-3 pt-1">
              {selectedDeveloperInfo.photoURL ? (
                <img
                  src={selectedDeveloperInfo.photoURL}
                  alt={selectedDeveloperInfo.name}
                  className="w-36 h-36 sm:w-40 sm:h-40 rounded-full object-cover object-top border-2 border-[#CBD5E1] shadow-sm"
                />
              ) : (
                <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-[#EFF6FF] border-2 border-[#BFDBFE] text-[#1D4ED8] text-3xl font-bold flex items-center justify-center shadow-sm">
                  {getInitials(selectedDeveloperInfo.name)}
                </div>
              )}

              <div>
                <div className="text-lg font-bold text-[#0F172A]">
                  {selectedDeveloperInfo.name}
                </div>
                <span className="inline-block mt-1.5 text-[11px] font-mono uppercase px-2.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                  Developer
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-xs sm:text-[13px]">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[#334155]">
                  <Building2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span>Laboratory / Workshop</span>
                </div>
                <div className="text-[#0F172A] font-medium pl-5.5">
                  {selectedDeveloperInfo.institution && selectedDeveloperInfo.institution.trim()
                    ? selectedDeveloperInfo.institution
                    : 'Not specified'}
                </div>
              </div>

              {Array.isArray(selectedDeveloperInfo.socialLinks) &&
                selectedDeveloperInfo.socialLinks.length > 0 && (
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-3.5 space-y-2">
                    <div className="font-semibold text-[#334155]">Social Media</div>
                    <div className="flex flex-wrap gap-2">
                      {selectedDeveloperInfo.socialLinks.map((soc) => {
                        const href = sanitizeHref(soc.url);
                        return (
                          <a
                            key={soc.id}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EFF6FF] border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-[6px] text-xs font-semibold text-[#0F172A] hover:text-[#1D4ED8] transition-colors group"
                          >
                            <span>{formatSocialLabel(soc)}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#1D4ED8] shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDeveloperInfo(null)}
                className="px-4 py-2 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium rounded-[6px]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          WEB DEVELOPER MODAL (OPENED WHEN CLICKING FARREL MAISOON MAULANA)
      ===================================================================== */}
      {showWebDeveloperModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setShowWebDeveloperModal(false)}
        >
          <div
            className="bg-white border border-[#D8DEE6] rounded-[6px] max-w-sm w-full p-5 space-y-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">Web Developer</h2>
                <p className="text-xs font-medium text-[#475569] mt-0.5">
                  Farrel Maisoon Maulana
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWebDeveloperModal(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A] rounded"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const webDevLinks = getCleanSocialLinks(
                siteConfig.webDeveloperSocialLinks || webDevSocialLinksDraft
              );
              return (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-3.5 space-y-2 text-xs">
                  <div className="font-semibold text-[#334155]">Social Media</div>
                  {webDevLinks.length === 0 ? (
                    <p className="text-[#64748B] text-[11.5px]">
                      No social media links configured yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {webDevLinks.map((soc) => {
                        const href = sanitizeHref(soc.url);
                        return (
                          <a
                            key={soc.id}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EFF6FF] border border-[#CBD5E1] hover:border-[#1D4ED8] rounded-[6px] text-xs font-semibold text-[#0F172A] hover:text-[#1D4ED8] transition-colors group"
                          >
                            <span>{formatSocialLabel(soc)}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#1D4ED8] shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="pt-1 flex items-center justify-between gap-2">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowWebDeveloperModal(false);
                    setActivePage('admin');
                  }}
                  className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Edit Social Media
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setShowWebDeveloperModal(false)}
                className="px-4 py-1.5 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium rounded-[6px]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          ACCOUNT SIGN-IN / CREATE ACCOUNT MODAL
      ===================================================================== */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D8DEE6] rounded-[6px] max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <img
                  src={siteConfig.siteLogoUrl || '/nc-logo.png'}
                  alt="Logo"
                  className="w-6 h-6 object-contain rounded"
                />
                <h2 className="text-base font-bold text-[#0F172A]">
                  {pendingGoogleUser ? 'Select Account Role' : siteConfig.siteTitle}
                </h2>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setShowAuthModal(false);
                  resetAuthModalState();
                }}
                className="p-1 text-[#64748B] hover:text-[#0F172A] disabled:opacity-40"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {authError && (
              <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] px-3 py-2 rounded-[6px] text-xs space-y-1.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
                {auth && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleRedirectLogin}
                    className="text-[11px] font-semibold underline text-[#1D4ED8] hover:text-[#1E40AF] pl-6"
                  >
                    Use Gmail Redirect Sign-In instead
                  </button>
                )}
              </div>
            )}

            {pendingGoogleUser ? (
              <form onSubmit={handleCompleteGoogleSignup} className="space-y-3.5 text-xs">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-3">
                  <div className="text-[#64748B] text-[11px] font-mono">Signed in with Gmail</div>
                  <div className="font-semibold text-[#0F172A] mt-0.5">{pendingGoogleUser.email}</div>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    disabled={authBusy}
                    value={authNameInput}
                    onChange={(e) => setAuthNameInput(e.target.value)}
                    placeholder="Your display name"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Workshop / Laboratory (optional)
                  </label>
                  <input
                    type="text"
                    disabled={authBusy}
                    value={authInstInput}
                    onChange={(e) => setAuthInstInput(e.target.value)}
                    placeholder="e.g., CNC Manufacturing Lab"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1.5">
                    Choose Your Role *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => setAuthRoleChoice('user')}
                      className={`p-3 rounded-[6px] border text-left transition-colors disabled:opacity-50 ${
                        authRoleChoice === 'user'
                          ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#0F172A]'
                          : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="font-bold text-xs">Regular User</div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        Save optimized .nc files and manage profile
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => setAuthRoleChoice('developer')}
                      className={`p-3 rounded-[6px] border text-left transition-colors disabled:opacity-50 ${
                        authRoleChoice === 'developer' || authRoleChoice === 'author'
                          ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#0F172A]'
                          : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="font-bold text-xs">Developer</div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        Publish, edit, and manage optimizers
                      </div>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white font-semibold rounded-[6px] flex items-center justify-center gap-2"
                >
                  {authBusy && authAction === 'google_role' && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{authBusy && authAction === 'google_role' ? 'Saving...' : 'Complete Account Setup'}</span>
                </button>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setAuthTab('signin');
                      setAuthError('');
                    }}
                    className={`py-2 px-3 rounded-[6px] font-semibold border disabled:opacity-50 ${
                      authTab === 'signin'
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                        : 'bg-white text-[#475569] border-[#CBD5E1]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setAuthTab('signup');
                      setAuthError('');
                    }}
                    className={`py-2 px-3 rounded-[6px] font-semibold border disabled:opacity-50 ${
                      authTab === 'signup'
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                        : 'bg-white text-[#475569] border-[#CBD5E1]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-[#0F172A] border border-[#CBD5E1] text-xs sm:text-sm font-semibold rounded-[6px] flex items-center justify-center gap-2.5"
                >
                  {authBusy && authAction === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>
                    {authBusy && authAction === 'google'
                      ? 'Connecting to Gmail...'
                      : authTab === 'signin'
                      ? 'Login with Gmail'
                      : 'Sign up with Gmail'}
                  </span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-[#E2E8F0]" />
                  <span className="shrink-0 mx-3 text-[11px] font-mono uppercase text-[#64748B]">
                    or with @optimizer.com
                  </span>
                  <div className="flex-grow border-t border-[#E2E8F0]" />
                </div>

                {authTab === 'signin' ? (
                  <form onSubmit={handleEmailSignIn} className="space-y-3 text-xs">
                    <input
                      type="email"
                      required
                      disabled={authBusy}
                      value={authEmailInput}
                      onChange={(e) => setAuthEmailInput(e.target.value)}
                      placeholder="Email Address (username@optimizer.com)"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                    />
                    <input
                      type="password"
                      required
                      disabled={authBusy}
                      value={authPasswordInput}
                      onChange={(e) => setAuthPasswordInput(e.target.value)}
                      placeholder="Password"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                    />
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full py-2.5 px-4 bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-50 text-white font-semibold rounded-[6px] flex items-center justify-center gap-2"
                    >
                      {authBusy && authAction === 'email' && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{authBusy && authAction === 'email' ? 'Signing in...' : 'Sign In'}</span>
                    </button>
                    <p className="text-[11px] text-[#64748B] text-center">
                      Guest users can run optimizations by clicking &ldquo;Use This Optimizer&rdquo; without signing in.
                    </p>
                  </form>
                ) : (
                  <form onSubmit={handleCreateEmailAccount} className="space-y-3 text-xs">
                    <input
                      type="text"
                      required
                      disabled={authBusy}
                      value={authNameInput}
                      onChange={(e) => setAuthNameInput(e.target.value)}
                      placeholder="Full Name *"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                    />
                    <div className="space-y-1">
                      <input
                        type="email"
                        required
                        disabled={authBusy}
                        value={authEmailInput}
                        onChange={(e) => setAuthEmailInput(e.target.value)}
                        placeholder="Email Address (username@optimizer.com) *"
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                      />
                      <p className="text-[11px] text-[#64748B]">
                        Direct account creation only supports <strong className="text-[#334155]">@optimizer.com</strong>. Use <strong className="text-[#334155]">Sign up with Gmail</strong> above for <code className="font-mono">@gmail.com</code>.
                      </p>
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      disabled={authBusy}
                      value={authPasswordInput}
                      onChange={(e) => setAuthPasswordInput(e.target.value)}
                      placeholder="Password (min. 6 characters) *"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      disabled={authBusy}
                      value={authInstInput}
                      onChange={(e) => setAuthInstInput(e.target.value)}
                      placeholder="Workshop / Laboratory (optional)"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-[6px] disabled:bg-[#F8FAFC]"
                    />

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1.5">
                        Account Role *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => setAuthRoleChoice('user')}
                          className={`p-2.5 rounded-[6px] border text-left transition-colors disabled:opacity-50 ${
                            authRoleChoice === 'user'
                              ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#0F172A]'
                              : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="font-bold">Regular User</div>
                          <div className="text-[10.5px] text-[#64748B]">Save .nc &amp; profile</div>
                        </button>
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={() => setAuthRoleChoice('developer')}
                          className={`p-2.5 rounded-[6px] border text-left transition-colors disabled:opacity-50 ${
                            authRoleChoice === 'developer' || authRoleChoice === 'author'
                              ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#0F172A]'
                              : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="font-bold">Developer</div>
                          <div className="text-[10.5px] text-[#64748B]">Publish optimizers</div>
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white font-semibold rounded-[6px] flex items-center justify-center gap-2"
                    >
                      {authBusy && authAction === 'signup' && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{authBusy && authAction === 'signup' ? 'Creating account...' : 'Create Account'}</span>
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          GLOBAL LOADING OVERLAY
      ===================================================================== */}
      {(Boolean(actionLockMessage) || authBusy) && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4 cursor-wait"
          role="status"
          aria-live="polite"
        >
          <div className="bg-white border border-[#D8DEE6] rounded-[6px] shadow-md px-5 py-4 max-w-xs w-full space-y-3 text-center">
            <div className="flex items-center justify-center gap-2.5">
              <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
              <span className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                {actionLockMessage || 'Processing, please wait...'}
              </span>
            </div>

            {authAction === 'google' && (
              <div className="pt-1 border-t border-[#E2E8F0] flex items-center justify-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={handleGoogleRedirectLogin}
                  className="text-[#1D4ED8] font-medium hover:underline cursor-pointer"
                >
                  Use Gmail Redirect Login
                </button>
                <span className="text-[#CBD5E1]">|</span>
                <button
                  type="button"
                  onClick={() => {
                    isManualAuthFlowRef.current = false;
                    setAuthBusy(false);
                    setAuthAction('');
                    setActionLockMessage('');
                    setAuthError('Google sign-in was cancelled.');
                  }}
                  className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimal Engineering Footer */}
      <footer className="bg-white border-t border-[#D8DEE6] py-3 px-4 sm:px-6 text-[11px] text-[#64748B]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 font-mono">
          <span>Version 1.0.0</span>
          <span>
            Created by{' '}
            <button
              type="button"
              onClick={() => setShowWebDeveloperModal(true)}
              className="text-[#0F172A] hover:text-[#1D4ED8] font-semibold underline decoration-[#CBD5E1] hover:decoration-[#1D4ED8] cursor-pointer transition-colors"
            >
              Farrel Maisoon Maulana
            </button>
          </span>
        </div>
      </footer>
    </div>
  );
}
