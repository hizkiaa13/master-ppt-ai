/**
 * Server-side Slide Background Validator
 * Memvalidasi aturan latar belakang per jenis slide:
 * - Gambar latar HANYA untuk cover depan dan cover belakang (JPG, PNG, WebP, maks 5 MB)
 * - Slide isi, agenda, chart, testimoni hanya diizinkan memakai warna solid
 */

const MAX_BG_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_PREFIX_REGEX = /^data:image\/(jpeg|jpg|png|webp)(?:;[^,]*)?;base64,/i;

function isCoverOrClosingSlide(slide, index, totalSlides) {
  const layoutId = String(slide?.layoutId || slide?.layout || '').toLowerCase();
  const slideType = String(slide?.slideType || '').toLowerCase();
  if (layoutId === 'cover' || layoutId === 'closing' || layoutId.startsWith('cover-') || layoutId.startsWith('closing-')) return true;
  if (slideType === 'cover' || slideType === 'closing') return true;
  if (!layoutId && (index === 0 || index === totalSlides - 1)) return true;
  return false;
}

/**
 * Validasi seluruh array slides terkait konfigurasi background
 * @returns {{ valid: boolean, error?: string }}
 */
function validateSlidesBackgrounds(slides = []) {
  if (!Array.isArray(slides)) {
    return { valid: true };
  }

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const bg = slide?.background;
    if (!bg || bg.type !== 'image') continue;

    if (!isCoverOrClosingSlide(slide, i, slides.length)) {
      return {
        valid: false,
        error: `Slide ${i + 1} bukan cover depan atau cover belakang sehingga tidak diperbolehkan memakai gambar latar.`,
      };
    }

    const dataUri = bg.imageDataUri || bg.croppedDataUri;
    if (dataUri) {
      const trimmed = typeof dataUri === 'string' ? dataUri.trim() : '';
      if (!trimmed || !ALLOWED_MIME_PREFIX_REGEX.test(trimmed)) {
        return {
          valid: false,
          error: `Format gambar latar pada Slide ${i + 1} tidak valid. Gunakan JPG, PNG, atau WebP.`,
        };
      }

      const base64Part = (trimmed.split(',')[1] || '').replace(/\s+/g, '');
      if (!base64Part || /[^A-Za-z0-9+/=]/.test(base64Part)) {
        return {
          valid: false,
          error: `Data gambar latar pada Slide ${i + 1} rusak atau tidak valid.`,
        };
      }
      const approxBytes = Buffer.byteLength(base64Part, 'base64');
      if (approxBytes > MAX_BG_IMAGE_BYTES) {
        return {
          valid: false,
          error: `Ukuran gambar latar pada Slide ${i + 1} melebihi batas maksimal 5 MB.`,
        };
      }
    }
  }

  return { valid: true };
}

module.exports = {
  MAX_BG_IMAGE_BYTES,
  isCoverOrClosingSlide,
  validateSlidesBackgrounds,
};
