/**
 * Background & Contrast Utilities (Frontend)
 * Mengelola validasi latar belakang warna solid / gambar cover,
 * pemotongan rasio 16:9 berbasis posisi fokus, dan pemeriksaan kontras WCAG.
 */

export const MAX_BG_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ACCEPTED_BG_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const SOLID_COLOR_PRESETS = [
  { id: 'white', label: 'Putih', hex: '#FFFFFF' },
  { id: 'off-white', label: 'Abu Sangat Terang', hex: '#F9FAFB' },
  { id: 'light-gray', label: 'Abu Terang', hex: '#E5E7EB' },
  { id: 'dark-gray', label: 'Abu Gelap', hex: '#374151' },
  { id: 'black', label: 'Hitam', hex: '#111827' },
];

export const BG_FOCUS_POSITIONS = [
  { id: 'center', label: 'Tengah', objectPosition: '50% 50%' },
  { id: 'top', label: 'Atas', objectPosition: '50% 0%' },
  { id: 'bottom', label: 'Bawah', objectPosition: '50% 100%' },
  { id: 'left', label: 'Kiri', objectPosition: '0% 50%' },
  { id: 'right', label: 'Kanan', objectPosition: '100% 50%' },
];

export const DEFAULT_SLIDE_BACKGROUND = {
  type: 'solid',
  color: '#FFFFFF',
  imageDataUri: null,
  croppedDataUri: null,
  imageMimeType: null,
  imageName: null,
  naturalWidth: 0,
  naturalHeight: 0,
  focusPosition: 'center',
  overlayOpacity: 0,
  brightness: 100,
  textBackdrop: false,
};

/**
 * Normalisasi konfigurasi latar slide (aman untuk draft lama tanpa properti background)
 */
export function normalizeSlideBackground(bg) {
  if (!bg || typeof bg !== 'object') {
    return { ...DEFAULT_SLIDE_BACKGROUND };
  }
  const type = bg.type === 'image' && bg.imageDataUri ? 'image' : 'solid';
  const overlayOpacity =
    typeof bg.overlayOpacity === 'number'
      ? Math.max(0, Math.min(0.85, bg.overlayOpacity))
      : typeof bg.brightness === 'number'
      ? Math.max(0, Math.min(0.85, (100 - bg.brightness) / 100))
      : 0;
  return {
    type,
    color: bg.color || '#FFFFFF',
    imageDataUri: type === 'image' ? bg.imageDataUri : null,
    croppedDataUri: type === 'image' ? (bg.croppedDataUri || null) : null,
    imageMimeType: bg.imageMimeType || null,
    imageName: bg.imageName || null,
    naturalWidth: Number(bg.naturalWidth) || 0,
    naturalHeight: Number(bg.naturalHeight) || 0,
    focusPosition: BG_FOCUS_POSITIONS.some((p) => p.id === bg.focusPosition) ? bg.focusPosition : 'center',
    overlayOpacity,
    brightness: Math.round((1 - overlayOpacity) * 100),
    textBackdrop: Boolean(bg.textBackdrop),
  };
}

/**
 * Menentukan apakah layout/slide termasuk jenis Cover Depan atau Cover Belakang.
 */
export function isCoverOrClosingLayout(layoutId = '', slideType = '', layoutCategory = '') {
  const id = String(layoutId || '').toLowerCase();
  const cat = String(layoutCategory || '').toLowerCase();
  const st = String(slideType || '').toLowerCase();
  if (cat === 'cover' || cat === 'closing') return true;
  if (id === 'cover' || id === 'closing' || id.startsWith('cover-') || id.startsWith('closing-')) return true;
  if (!id && (st === 'cover' || st === 'closing')) return true;
  if (cat === '' && (st === 'cover' || st === 'closing')) return true;
  return false;
}

/**
 * Validasi berkas gambar latar di sisi klien (JPG, PNG, WebP, maks 5 MB)
 */
export function validateBackgroundImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Tidak ada berkas yang dipilih.' };
  }

  const ext = (file.name || '').split('.').pop()?.toLowerCase();
  const validExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  const validMime = ACCEPTED_BG_MIME_TYPES.includes(file.type);

  if (!validMime && !validExt) {
    return {
      valid: false,
      error: 'Format gambar tidak didukung. Gunakan format JPG, PNG, atau WebP.',
    };
  }

  if (file.size > MAX_BG_IMAGE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `Ukuran gambar (${sizeMb} MB) melebihi batas maksimal 5 MB.`,
    };
  }

  return { valid: true };
}

/**
 * Membaca dan memvalidasi dimensi gambar dari File, serta menghasilkan cropped 16:9 data URI
 */
export function readAndInspectBackgroundImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const dataUri = reader.result;
      const img = new window.Image();
      img.onerror = () => reject(new Error('Berkas gambar rusak atau tidak valid.'));
      img.onload = () => {
        resolve({
          dataUri,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          isLowResolution: img.naturalWidth < 1280 || img.naturalHeight < 720,
        });
      };
      img.src = dataUri;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Memotong gambar ke rasio 16:9 secara proporsional sesuai posisi fokus
 * untuk disematkan langsung ke PPTX (JPEG/PNG).
 */
export function cropCoverImageTo16x9DataUri(dataUri, focusPosition = 'center') {
  return new Promise((resolve) => {
    if (!dataUri || typeof document === 'undefined') {
      resolve(dataUri || null);
      return;
    }

    const img = new window.Image();
    img.onerror = () => resolve(dataUri);
    img.onload = () => {
      const natW = img.naturalWidth || 1920;
      const natH = img.naturalHeight || 1080;
      const targetRatio = 16 / 9;
      const imgRatio = natW / natH;

      let sx = 0;
      let sy = 0;
      let sWidth = natW;
      let sHeight = natH;

      if (imgRatio > targetRatio) {
        sHeight = natH;
        sWidth = Math.round(natH * targetRatio);
        if (focusPosition === 'left') sx = 0;
        else if (focusPosition === 'right') sx = Math.max(0, natW - sWidth);
        else sx = Math.max(0, Math.round((natW - sWidth) / 2));
      } else if (imgRatio < targetRatio) {
        sWidth = natW;
        sHeight = Math.round(natW / targetRatio);
        if (focusPosition === 'top') sy = 0;
        else if (focusPosition === 'bottom') sy = Math.max(0, natH - sHeight);
        else sy = Math.max(0, Math.round((natH - sHeight) / 2));
      }

      const outW = Math.min(1920, Math.max(1280, sWidth));
      const outH = Math.round(outW / targetRatio);

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, outW, outH);

      try {
        resolve(canvas.toDataURL('image/jpeg', 0.92));
      } catch {
        resolve(dataUri);
      }
    };
    img.src = dataUri;
  });
}

/**
 * Menghitung luminance relatif WCAG (0..1) dari hex
 */
export function getRelativeLuminance(hex) {
  const rgb = hexToRgbTuple(hex);
  const transform = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(rgb.r) + 0.7152 * transform(rgb.g) + 0.0722 * transform(rgb.b);
}

export function hexToRgbTuple(hex) {
  const clean = String(hex || '#FFFFFF').replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

export function getContrastRatio(hex1, hex2) {
  const l1 = getRelativeLuminance(hex1);
  const l2 = getRelativeLuminance(hex2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * Memeriksa keterbacaan kontras teks slide terhadap latar saat ini.
 * Mengembalikan { hasLowContrast, minRatio, recommendedTextColor, bgEffectiveLuminance }
 */
export function evaluateSlideContrast(slide, resolvedColors = []) {
  const bg = normalizeSlideBackground(slide?.background);

  if (bg.textBackdrop) {
    // Teks memiliki lapisan gelap transparan (rgb 17,24,39 @ ~75%), sehingga teks terang terbaca jelas
    const minWithBackdrop = resolvedColors.reduce((min, c) => {
      const ratio = getContrastRatio(c || '#FFFFFF', '#1F2937');
      return Math.min(min, ratio);
    }, 21);
    return {
      hasLowContrast: minWithBackdrop < 4.5,
      minRatio: Number(minWithBackdrop.toFixed(2)),
      recommendedTextColor: '#FFFFFF',
      isBgDark: true,
    };
  }

  let effectiveBgHex = bg.color || '#FFFFFF';
  if (bg.type === 'image') {
    // Untuk gambar: jika overlay >= 0.45 anggap efektif cukup gelap; jika tidak, uji terhadap kemungkinan area terang/sedang
    if (bg.overlayOpacity >= 0.45) {
      effectiveBgHex = '#1F2937';
    } else {
      // Gambar tanpa scrim cukup gelap berisiko tak terbaca baik oleh teks hitam maupun putih
      effectiveBgHex = '#808080';
    }
  }

  const bgLum = getRelativeLuminance(effectiveBgHex);
  const isBgDark = bgLum < 0.35;
  const recommendedTextColor = isBgDark ? '#FFFFFF' : '#111827';

  const colorsToCheck = resolvedColors.length > 0 ? resolvedColors : ['#111827'];
  let minRatio = 21;
  colorsToCheck.forEach((c) => {
    const ratio = getContrastRatio(c || '#111827', effectiveBgHex);
    if (ratio < minRatio) minRatio = ratio;
  });

  return {
    hasLowContrast: minRatio < 4.5,
    minRatio: Number(minRatio.toFixed(2)),
    recommendedTextColor,
    isBgDark,
  };
}
