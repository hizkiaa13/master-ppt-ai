import React, { useState, useRef, useCallback } from 'react';
import { Upload, X, RefreshCw, Info } from 'lucide-react';
import toast from 'react-hot-toast';

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const ACCEPTED_TYPES = ['image/png', 'image/jpeg'];

export const SLIDE_WIDTH_CM = 33.87;
export const SLIDE_HEIGHT_CM = 19.05;
const CM_PER_INCH = 2.54;
const MAX_LOGO_HEIGHT_RATIO = 0.15; // Maksimal 15% tinggi slide untuk logo tegak/persegi

/**
 * Logo position constants.
 * Coordinates are computed in PPTX inches (slide = 10 x 5.625 inches).
 */
const LOGO_POSITIONS = [
  { id: 'top-left',     label: 'Kiri Atas',   row: 'top',    col: 'left'  },
  { id: 'top-right',    label: 'Kanan Atas',  row: 'top',    col: 'right' },
  { id: 'bottom-left',  label: 'Kiri Bawah',  row: 'bottom', col: 'left'  },
  { id: 'bottom-right', label: 'Kanan Bawah', row: 'bottom', col: 'right' },
];

const LOGO_SIZES = [
  {
    id: 'small',
    label: 'Kecil',
    widthCm: 2.5,
    cmLabel: '2,5 cm',
    widthIn: Number((2.5 / CM_PER_INCH).toFixed(4)), // ~0.984 in
    proportionPct: 7,
    shortHint: 'Cocok untuk slide teks padat',
    recommended: false,
  },
  {
    id: 'medium',
    label: 'Sedang',
    widthCm: 3.8,
    cmLabel: '3,8 cm',
    widthIn: Number((3.8 / CM_PER_INCH).toFixed(4)), // ~1.496 in
    proportionPct: 11,
    shortHint: 'Pilihan default sebagian besar slide',
    recommended: true,
  },
  {
    id: 'large',
    label: 'Besar',
    widthCm: 5.0,
    cmLabel: '5,0 cm',
    widthIn: Number((5.0 / CM_PER_INCH).toFixed(4)), // ~1.969 in
    proportionPct: 15,
    shortHint: 'Untuk slide ringkas sedikit teks',
    recommended: false,
  },
];

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

function validateImageData(dataUri) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('File bukan gambar yang valid atau gambar rusak.'));
    img.src = dataUri;
  });
}

/**
 * Hitung dimensi logo aktual dalam sentimeter dengan pembatasan tinggi <= 15% tinggi slide (2,86 cm)
 * untuk logo berbentuk tegak atau persegi agar tetap proporsional.
 */
export function computeLogoDimensionsCm(logoConfig) {
  if (!logoConfig?.enabled || !logoConfig?.dataUri) return null;

  const sizeDef = LOGO_SIZES.find((s) => s.id === logoConfig.size) || LOGO_SIZES[1];
  const natW = logoConfig.naturalWidth || 200;
  const natH = logoConfig.naturalHeight || 100;
  const aspectRatio = natW / natH;

  let wCm = sizeDef.widthCm;
  let hCm = wCm / aspectRatio;

  const maxHCm = SLIDE_HEIGHT_CM * MAX_LOGO_HEIGHT_RATIO; // 2.8575 cm
  if (hCm > maxHCm) {
    hCm = maxHCm;
    wCm = hCm * aspectRatio;
  }

  return {
    wCm: Number(wCm.toFixed(2)),
    hCm: Number(hCm.toFixed(2)),
    sizeDef,
  };
}

/**
 * Compute the logo bounding box in PPTX inches for PptxGenJS (slide = 10 x 5.625 in).
 * Mengonversi nilai cm (2,5 / 3,8 / 5,0 cm -> ~0,98 / ~1,50 / ~1,97 inci) di balik layar
 * serta menjaga batas tinggi <= 15% tinggi slide untuk logo tegak/persegi.
 */
export function computeLogoBounds(logoConfig) {
  if (!logoConfig?.enabled || !logoConfig?.dataUri) return null;

  const sizeDef = LOGO_SIZES.find((s) => s.id === logoConfig.size) || LOGO_SIZES[1];
  const { naturalWidth = 200, naturalHeight = 100 } = logoConfig;
  const aspectRatio = naturalWidth / naturalHeight;

  let w = sizeDef.widthCm / CM_PER_INCH; // ~0.984, ~1.496, ~1.969 in
  let h = w / aspectRatio;

  // Batas tinggi maksimal 15% tinggi slide (0.84375 in pada tinggi 5.625 in) untuk logo tegak/persegi
  const maxHeightIn = 5.625 * MAX_LOGO_HEIGHT_RATIO;
  if (aspectRatio <= 1.15 && h > maxHeightIn) {
    h = maxHeightIn;
    w = h * aspectRatio;
  } else if (h > 5.625 * 0.22) {
    // Pengaman batas wajar jika gambar sedikit tinggi
    h = 5.625 * 0.22;
    w = h * aspectRatio;
  }

  const margin = 0.25;
  const position = logoConfig.position || 'top-right';

  const x = position.includes('left') ? margin : 10 - margin - w;
  const y = position.includes('top') ? margin : 5.625 - margin - h;

  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
  };
}

/**
 * Compute logo bounds as percentages (0-100) for the 16:9 preview canvas
 * berdasarkan proporsi sentimeter terhadap lebar slide 33,87 cm x 19,05 cm.
 */
export function computeLogoPercent(logoConfig) {
  const dims = computeLogoDimensionsCm(logoConfig);
  if (!dims) return null;

  const wPct = (dims.wCm / SLIDE_WIDTH_CM) * 100;
  const hPct = (dims.hCm / SLIDE_HEIGHT_CM) * 100;
  const marginX = 2.5;
  const marginY = 4.4;
  const position = logoConfig.position || 'top-right';

  const x = position.includes('left') ? marginX : Math.max(0, 100 - marginX - wPct);
  const y = position.includes('top') ? marginY : Math.max(0, 100 - marginY - hPct);

  return { x, y, w: wPct, h: hPct };
}

/**
 * Get the safe-area rectangle that the logo occupies (in percent 0-100).
 */
export function getLogoSafeArea(logoConfig) {
  const pct = computeLogoPercent(logoConfig);
  if (!pct) return null;
  const pad = 1;
  return {
    x: Math.max(0, pct.x - pad),
    y: Math.max(0, pct.y - pad),
    w: Math.min(100, pct.w + pad * 2),
    h: Math.min(100, pct.h + pad * 2),
    right: Math.min(100, pct.x + pct.w + pad),
    bottom: Math.min(100, pct.y + pct.h + pad),
  };
}

/**
 * Check if a placeholder overlaps with the logo safe area.
 */
export function doesOverlapLogo(placeholder, logoConfig) {
  const safeArea = getLogoSafeArea(logoConfig);
  if (!safeArea || !placeholder?.position) return false;

  const p = placeholder.position;
  const rawX = parseFloat(p.x) || 0;
  const rawY = parseFloat(p.y) || 0;
  const rawW = parseFloat(p.w) || 10;
  const rawH = parseFloat(p.h) || 10;

  const isPercent = rawW > 10 || rawH > 10 || rawX > 10 || rawY > 10;
  const pctX = isPercent ? rawX : rawX * 10;
  const pctY = isPercent ? rawY : rawY * 10;
  const pctW = isPercent ? rawW : rawW * 10;
  const pctH = isPercent ? rawH : rawH * 10;

  const pRight = pctX + pctW;
  const pBottom = pctY + pctH;

  return !(pctX >= safeArea.right || pRight <= safeArea.x || pctY >= safeArea.bottom || pBottom <= safeArea.y);
}

// ─── Main Component ───────────────────────────────────────────
export default function LogoUploader({ logoConfig, onLogoChange }) {
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileSelect = useCallback(async (file) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('Format file tidak didukung. Gunakan PNG atau JPEG.');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error(`Ukuran file terlalu besar (maks 2 MB). File Anda: ${(file.size / 1024 / 1024).toFixed(1)} MB.`);
      return;
    }

    setIsLoading(true);
    try {
      const dataUri = await readFileAsDataURL(file);
      const dimensions = await validateImageData(dataUri);

      onLogoChange({
        enabled: true,
        dataUri,
        position: logoConfig?.position || 'top-right',
        size: logoConfig?.size || 'medium',
        backdropFrame: Boolean(logoConfig?.backdropFrame),
        originalName: file.name,
        mimeType: file.type,
        naturalWidth: dimensions.width,
        naturalHeight: dimensions.height,
      });

      toast.success('Logo berhasil diunggah!');
    } catch (err) {
      toast.error(err.message || 'Gagal memproses file logo.');
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [logoConfig, onLogoChange]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleRemoveLogo = () => {
    onLogoChange(null);
    toast.success('Logo dihapus.');
  };

  const handlePositionChange = (pos) => {
    if (!logoConfig?.enabled) return;
    onLogoChange({ ...logoConfig, position: pos });
  };

  const handleSizeChange = (sz) => {
    if (!logoConfig?.enabled) return;
    onLogoChange({ ...logoConfig, size: sz });
  };

  const hasLogo = logoConfig?.enabled && logoConfig?.dataUri;
  const activeDimsCm = hasLogo ? computeLogoDimensionsCm(logoConfig) : null;

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-700 mb-1">
          Logo Presentasi
        </label>
        <p className="text-[11px] text-gray-500">
          Opsional. Ditampilkan pada seluruh slide (ukuran slide 33,87 cm × 19,05 cm). Sarankan PNG transparan.
        </p>
      </div>

      {!hasLogo ? (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-all"
        >
          {isLoading ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-gray-400 border-t-gray-900 rounded-full animate-spin" />
              <span className="text-xs text-gray-500">Memproses file...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-6 h-6 text-gray-400" />
              <span className="text-xs font-medium text-gray-700">Unggah Logo</span>
              <span className="text-[10px] text-gray-400">PNG atau JPEG, maks 2 MB</span>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelect(file);
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Logo File Card */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center gap-3">
            <div className="w-16 h-12 bg-white border border-gray-200 rounded flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={logoConfig.dataUri}
                alt="Logo preview"
                className="max-w-full max-h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-gray-900 truncate">{logoConfig.originalName}</p>
              <p className="text-[10px] text-gray-500">
                {logoConfig.mimeType === 'image/png' ? 'PNG' : 'JPEG'} · Ukuran di slide:{' '}
                {String(activeDimsCm?.wCm || 3.8).replace('.', ',')} cm × {String(activeDimsCm?.hCm || 1.9).replace('.', ',')} cm
              </p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 rounded border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 transition-colors"
                title="Ganti Logo"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="p-1.5 rounded border border-gray-200 bg-white text-red-500 hover:bg-red-50 transition-colors"
                title="Hapus Logo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelect(file);
              }}
            />
          </div>

          {/* Position Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-1.5">
              Posisi Logo pada Semua Slide
            </label>
            <div className="grid grid-cols-2 gap-2">
              {LOGO_POSITIONS.map((pos) => {
                const isActive = logoConfig.position === pos.id;
                return (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => handlePositionChange(pos.id)}
                    className={`relative p-2.5 rounded-lg border transition-all text-left ${
                      isActive
                        ? 'border-gray-900 bg-gray-50 shadow-xs'
                        : 'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <div className="w-full aspect-[16/9] bg-white border border-gray-200 rounded mb-1.5 relative overflow-hidden">
                      <div
                        className={`absolute w-3 h-2 bg-gray-900 rounded-sm ${
                          pos.row === 'top' ? 'top-1' : 'bottom-1'
                        } ${pos.col === 'left' ? 'left-1' : 'right-1'}`}
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="space-y-0.5">
                          <div className="w-6 h-0.5 bg-gray-200 rounded" />
                          <div className="w-5 h-0.5 bg-gray-100 rounded" />
                        </div>
                      </div>
                    </div>
                    <span className={`text-[10px] font-medium ${isActive ? 'text-gray-900' : 'text-gray-600'}`}>
                      {pos.label}
                    </span>
                    {isActive && (
                      <div className="absolute top-1.5 right-1.5 w-3 h-3 bg-gray-900 rounded-full flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-white rounded-full" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector with Mini Slide Previews & Centimeter Labels Only */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold text-gray-700">
                Ukuran Logo (Skala Slide 33,87 cm × 19,05 cm)
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LOGO_SIZES.map((sz) => {
                const isActive = (logoConfig.size || 'medium') === sz.id;
                const previewPctW = (sz.widthCm / SLIDE_WIDTH_CM) * 100;
                const previewPctH = Math.min(15, previewPctW * 0.75);
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => handleSizeChange(sz.id)}
                    className={`relative p-2.5 rounded-lg border transition-all text-left flex flex-col justify-between ${
                      isActive
                        ? 'border-gray-900 bg-gray-50 shadow-xs'
                        : 'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <div>
                      {/* Mini Slide Preview Berskala */}
                      <div className="w-full aspect-[16/9] bg-white border border-gray-200 rounded mb-2 relative overflow-hidden">
                        <div
                          className="absolute top-1 right-1 bg-gray-900 rounded-[2px] flex items-center justify-center overflow-hidden"
                          style={{
                            width: `${previewPctW * 1.4}%`,
                            height: `${previewPctH * 1.4}%`,
                          }}
                        >
                          <img src={logoConfig.dataUri} alt="" className="w-full h-full object-contain opacity-90" />
                        </div>
                        <div className="absolute left-1.5 bottom-2 space-y-0.5">
                          <div className="w-7 h-0.5 bg-gray-300 rounded" />
                          <div className="w-5 h-0.5 bg-gray-200 rounded" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-gray-900">
                          {sz.label} · {sz.cmLabel}
                        </span>
                      </div>
                      {sz.recommended && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-gray-900 text-white text-[9px] font-semibold">
                          Disarankan
                        </span>
                      )}
                      <p className="text-[10px] text-gray-500 mt-1 leading-snug">
                        {sz.shortHint}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional white frame/backdrop behind logo (OFF by default) */}
          <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={Boolean(logoConfig.backdropFrame)}
              onChange={(e) => onLogoChange({ ...logoConfig, backdropFrame: e.target.checked })}
              className="w-3.5 h-3.5 text-gray-900 rounded border-gray-300 focus:ring-gray-900"
            />
            <span className="text-[11px] text-gray-700 font-medium">
              Tambahkan latar putih &amp; bingkai tipis di belakang logo
            </span>
          </label>

          {/* Info tip */}
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-gray-50 border border-gray-100">
            <Info className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
            <p className="text-[10px] text-gray-500 leading-relaxed">
              Logo persegi atau tegak otomatis dibatasi hingga 15% tinggi slide agar tetap proporsional pada preview dan file PPTX.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export { LOGO_POSITIONS, LOGO_SIZES };
