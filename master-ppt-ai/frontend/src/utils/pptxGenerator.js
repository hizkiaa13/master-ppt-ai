import PptxGenJS from 'pptxgenjs';
import { validateSlideDeckBeforeExport } from './slideContentValidator.js';
import { computeLogoBounds } from '../components/Generator/LogoUploader.jsx';
import {
  normalizeSlideBackground,
  isCoverOrClosingLayout,
  cropCoverImageTo16x9DataUri,
} from './backgroundUtils.js';
import {
  resolvePlaceholderTypography,
  resolveSpacingConfig,
  equalizePointCardHeights,
  DEFAULT_TYPOGRAPHY_CONFIG,
} from './typographySystem.js';

/**
 * Convert hex color string to 6-char hex without '#'
 */
function hexToRgb(hex) {
  if (!hex) return '000000';
  return hex.replace('#', '').trim().toUpperCase();
}

/**
 * Client-side high-fidelity PPTX export using PptxGenJS
 * Mendukung konfigurasi latar warna solid & gambar latar cover (tertanam langsung),
 * lapisan gelap transparan, logo berskala cm -> inci, dan tipografi terpadu.
 */
export async function generateFinalPPTX(slides, recommendations, title, options = {}) {
  const validation = validateSlideDeckBeforeExport(slides, title);
  if (!validation.isValid && options.enforceValidation) {
    throw new Error(
      `Terdapat ${validation.invalidSlides.length} slide yang masih kosong atau berupa placeholder.`
    );
  }

  const pres = new PptxGenJS();

  pres.layout = 'LAYOUT_16x9';
  pres.author = 'Master PPT AI';
  pres.company = 'Master PPT AI';
  pres.title = title || 'Base Master PowerPoint';
  pres.subject = 'Dihasilkan oleh Master PPT AI (Base Master)';

  const headingFont = recommendations?.fonts?.heading || 'Montserrat';
  const bodyFont = recommendations?.fonts?.body || 'Open Sans';
  const typographyConfig = options?.typographyConfig || DEFAULT_TYPOGRAPHY_CONFIG;
  const spacing = resolveSpacingConfig(typographyConfig);
  const logoConfig = options?.logoConfig;

  for (let sIdx = 0; sIdx < slides.length; sIdx++) {
    const slideData = slides[sIdx];
    const slide = pres.addSlide();
    const layoutId = slideData.layoutId || slideData.layout || 'three-points';
    const isCover = layoutId.startsWith('cover-') || slideData.slideType === 'cover';
    const isClosing = layoutId.startsWith('cover-back') || layoutId.startsWith('closing-') || slideData.slideType === 'closing';
    const allowBgImage = isCoverOrClosingLayout(layoutId, slideData.slideType);
    const bg = normalizeSlideBackground(slideData.background);

    // 1. Latar Belakang Slide (Solid Color atau Gambar Tertanam Khusus Cover Depan/Belakang)
    if (allowBgImage && bg.type === 'image' && (bg.croppedDataUri || bg.imageDataUri)) {
      slide.background = { color: hexToRgb(bg.color || '111827') };
      try {
        // Gunakan hasil crop 16:9 sesuai fokus (JPG/PNG) agar tertanam utuh tanpa distorsi & aman di PowerPoint
        const embedData =
          bg.croppedDataUri ||
          (await cropCoverImageTo16x9DataUri(bg.imageDataUri, bg.focusPosition));
        if (embedData) {
          slide.addImage({
            data: embedData,
            x: 0,
            y: 0,
            w: 10,
            h: 5.625,
          });
        }
        // Lapisan gelap transparan penuh di atas gambar, di bawah teks & logo
        if (bg.overlayOpacity > 0) {
          const pptxTransparency = Math.max(0, Math.min(100, Math.round((1 - bg.overlayOpacity) * 100)));
          slide.addShape(pres.ShapeType.rect, {
            x: 0,
            y: 0,
            w: 10,
            h: 5.625,
            fill: { color: '000000', transparency: pptxTransparency },
            line: { transparency: 100 },
          });
        }
      } catch (bgErr) {
        console.warn('Gagal menyematkan gambar latar ke PPTX:', bgErr.message);
      }
    } else {
      slide.background = { color: hexToRgb(bg.color || 'FFFFFF') };
    }

    // 2. Render Setiap Placeholder (di atas lapisan latar)
    const displayPlaceholders = equalizePointCardHeights(
      slideData.placeholders || [],
      typographyConfig,
      layoutId,
      960,
      540
    );

    displayPlaceholders.forEach((placeholder) => {
      const rawX = parseFloat(placeholder.position?.x) || 0;
      const rawY = parseFloat(placeholder.position?.y) || 0;
      const rawW = parseFloat(placeholder.position?.w) || 10;
      const rawH = parseFloat(placeholder.position?.h) || 10;

      const isPercent = rawW > 10 || rawH > 10 || rawX > 10 || rawY > 10 || slideData.layoutId;
      const x = isPercent ? (rawX / 100) * 10 : Math.max(0, rawX);
      const y = isPercent ? (rawY / 100) * 5.625 : Math.max(0, rawY);
      const w = isPercent ? (rawW / 100) * 10 : Math.min(10, Math.max(0.5, rawW));
      const h = isPercent ? (rawH / 100) * 5.625 : Math.min(5.625, Math.max(0.3, rawH));

      const isPointCard =
        placeholder.id?.startsWith('point-') &&
        !isCover &&
        !isClosing &&
        layoutId !== 'table-of-contents' &&
        layoutId !== 'one-point';

      if (isPointCard) {
        slide.addShape(pres.ShapeType.roundRect, {
          x: Math.max(0, x - 0.05),
          y: Math.max(0, y - 0.05),
          w: w + 0.1,
          h: h + 0.1,
          fill: { color: 'F9FAFB' },
          line: { color: 'E5E7EB', width: 1 },
          rectRadius: 0.08,
        });
      } else if (bg.textBackdrop && placeholder.type === 'text' && (placeholder.content || '').trim()) {
        // Lapisan gelap transparan di belakang area teks (ketika dipilih pengguna)
        slide.addShape(pres.ShapeType.roundRect, {
          x: Math.max(0, x - 0.06),
          y: Math.max(0, y - 0.04),
          w: w + 0.12,
          h: h + 0.08,
          fill: { color: '111827', transparency: 28 },
          line: { transparency: 100 },
          rectRadius: 0.08,
        });
      }

      if (layoutId === 'table-of-contents' && placeholder.id?.startsWith('point-')) {
        slide.addShape(pres.ShapeType.line, {
          x,
          y: y + h - 0.05,
          w,
          h: 0,
          line: { color: 'E5E7EB', width: 1 },
        });
      }

      if (placeholder.type === 'text') {
        const typo = resolvePlaceholderTypography(placeholder, typographyConfig);
        const isTitle = typo.role === 'title';
        const defaultColor = isTitle ? '000000' : '1F2937';
        const rawColor = placeholder.customColor || typo.color || placeholder.color || defaultColor;
        const textColor = hexToRgb(rawColor);

        const align = placeholder.align || typo.align || (isCover && layoutId === 'cover-front' ? 'center' : 'left');

        const resolvedLineSpacing = isPointCard || typo.role === 'body'
          ? Math.round((spacing.lineHeightBody || 1.5) * (typo.fontSize || 16))
          : Math.round((isTitle ? (spacing.lineHeightTitle || 1.2) : (typo.lineHeight || 1.35)) * (typo.fontSize || (isTitle ? 32 : 16)));

        const textOptions = {
          x: isPointCard ? x + 0.08 : x,
          y: isPointCard ? y + 0.08 : y,
          w: isPointCard ? Math.max(0.5, w - 0.16) : w,
          h: isPointCard ? Math.max(0.3, h - 0.16) : h,
          fontSize: typo.fontSize || placeholder.fontSize || (isTitle ? 32 : 16),
          fontFace: typo.fontFamily || placeholder.font || (isTitle ? headingFont : bodyFont),
          color: textColor,
          align,
          valign: isPointCard ? 'top' : (isTitle ? 'middle' : 'top'),
          isTextBox: true,
          wrap: true,
          bold: typo.isBold !== undefined ? typo.isBold : (placeholder.isBold !== undefined ? !!placeholder.isBold : isTitle),
          italic: !!placeholder.isItalic,
          underline: !!placeholder.isUnderline,
          lineSpacing: resolvedLineSpacing,
          margin: isPointCard ? [6, 8, 6, 8] : [0, 0, 0, 0],
        };

        const colonMatch = isPointCard && typeof placeholder.content === 'string' && placeholder.content.match(/^([^:\n]{2,45}):\s*([\s\S]+)$/);
        if (colonMatch) {
          slide.addText([
            { text: `${colonMatch[1]}:\n`, options: { bold: true, fontSize: (typo.fontSize || 16) + 0.5 } },
            { text: colonMatch[2], options: { bold: false } },
          ], textOptions);
        } else {
          slide.addText(placeholder.content || '', textOptions);
        }
      } else if (placeholder.type === 'image' || placeholder.id?.startsWith('chart-')) {
        slide.addShape(pres.ShapeType.roundRect, {
          x,
          y,
          w,
          h,
          fill: { color: 'F9FAFB' },
          line: { color: 'E5E7EB', width: 1.5, dashType: 'dash' },
          rectRadius: 0.08,
        });

        slide.addText(placeholder.placeholder || 'Area Visual / Diagram Hitam & Putih', {
          x,
          y: y + h / 2 - 0.4,
          w,
          h: 0.8,
          fontSize: 13,
          fontFace: headingFont,
          color: '4B5563',
          align: 'center',
          valign: 'middle',
          bold: true,
        });
      }
    });

    // 3. Render Logo Presentasi Global di lapisan paling atas (di atas gambar & teks)
    if (logoConfig?.enabled && logoConfig?.dataUri) {
      try {
        const bounds = computeLogoBounds(logoConfig);
        if (bounds) {
          if (logoConfig.backdropFrame) {
            slide.addShape(pres.ShapeType.roundRect, {
              x: Math.max(0, bounds.x - 0.06),
              y: Math.max(0, bounds.y - 0.06),
              w: bounds.w + 0.12,
              h: bounds.h + 0.12,
              fill: { color: 'FFFFFF' },
              line: { color: 'E5E7EB', width: 0.75 },
              rectRadius: 0.05,
            });
          }
          slide.addImage({
            data: logoConfig.dataUri,
            x: bounds.x,
            y: bounds.y,
            w: bounds.w,
            h: bounds.h,
            sizing: { type: 'contain', w: bounds.w, h: bounds.h },
          });
        }
      } catch (logoErr) {
        console.warn('Gagal menambahkan logo ke slide:', logoErr.message);
      }
    }
  }

  const fileName = `${title || 'presentasi'}-master.pptx`;
  await pres.writeFile({ fileName });
  return fileName;
}

export { validateSlideDeckBeforeExport };

export default {
  generateFinalPPTX,
  validateSlideDeckBeforeExport,
};
