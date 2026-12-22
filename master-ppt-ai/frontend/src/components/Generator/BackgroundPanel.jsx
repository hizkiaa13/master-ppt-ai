import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Palette,
  Image as ImageIcon,
  Upload,
  Trash2,
  AlertTriangle,
  Check,
  Sliders,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  SOLID_COLOR_PRESETS,
  BG_FOCUS_POSITIONS,
  normalizeSlideBackground,
  isCoverOrClosingLayout,
  validateBackgroundImageFile,
  readAndInspectBackgroundImage,
  cropCoverImageTo16x9DataUri,
  evaluateSlideContrast,
} from '../../utils/backgroundUtils';
import { resolvePlaceholderTypography } from '../../utils/typographySystem';

export default function BackgroundPanel({
  currentSlide,
  currentSlideIndex,
  totalSlides,
  layoutDef,
  typographyConfig,
  onUpdateSlideBackground,
  onApplyColorToAllContentSlides,
  onApplyContrastTextColor,
  onApplyDarkTextBackdrop,
  embedded = false,
}) {
  const fileInputRef = useRef(null);
  const fileInputId = useId();
  const [isUploading, setIsUploading] = useState(false);
  const [lowResWarning, setLowResWarning] = useState(null);
  const [previousBgSnapshot, setPreviousBgSnapshot] = useState(null);
  const [uiMode, setUiMode] = useState('solid');
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const layoutId = currentSlide?.layoutId || currentSlide?.layout || '';
  const isCoverOrClosing = isCoverOrClosingLayout(
    layoutId,
    currentSlide?.slideType,
    layoutDef?.category
  );
  const isFrontCover =
    layoutDef?.category === 'cover' ||
    layoutId.startsWith('cover-') ||
    (currentSlide?.slideType === 'cover' && currentSlideIndex === 0);

  const slideRoleLabel = isCoverOrClosing
    ? isFrontCover
      ? 'Cover Depan'
      : 'Cover Belakang'
    : 'Slide Isi';

  const bg = normalizeSlideBackground(currentSlide?.background);

  useEffect(() => {
    setUiMode(isCoverOrClosing && bg.type === 'image' ? 'image' : 'solid');
    setLowResWarning(null);
  }, [currentSlideIndex, layoutId, isCoverOrClosing, bg.type]);

  // Kumpulkan warna teks aktif pada slide saat ini tanpa mengubahnya diam-diam
  const activeTextColors = (currentSlide?.placeholders || [])
    .filter((p) => p.type === 'text')
    .map((p) => resolvePlaceholderTypography(p, typographyConfig).color);

  const contrastCheck = evaluateSlideContrast(currentSlide, activeTextColors);

  const commitBackgroundChange = (nextBg) => {
    setPreviousBgSnapshot(bg);
    onUpdateSlideBackground(nextBg);
  };

  const handleSelectSolidMode = () => {
    setUiMode('solid');
    if (bg.type === 'solid') return;
    commitBackgroundChange({
      ...bg,
      type: 'solid',
      imageDataUri: null,
      croppedDataUri: null,
      overlayOpacity: 0,
      brightness: 100,
    });
    setLowResWarning(null);
  };

  const handleColorPick = (hex) => {
    commitBackgroundChange({
      ...bg,
      type: 'solid',
      color: hex.toUpperCase(),
      imageDataUri: null,
      croppedDataUri: null,
      overlayOpacity: 0,
      brightness: 100,
    });
  };

  const handleImageUpload = async (file) => {
    if (!isCoverOrClosing) {
      toast.error('Gambar latar hanya tersedia untuk cover depan dan cover belakang.');
      return;
    }

    const check = validateBackgroundImageFile(file);
    if (!check.valid) {
      toast.error(check.error);
      return;
    }

    setIsUploading(true);
    try {
      const inspected = await readAndInspectBackgroundImage(file);
      const focusPosition = bg.focusPosition || 'center';
      const croppedDataUri = await cropCoverImageTo16x9DataUri(inspected.dataUri, focusPosition);

      if (inspected.isLowResolution) {
        setLowResWarning(
          `Resolusi gambar (${inspected.naturalWidth}×${inspected.naturalHeight} px) tergolong kecil dan dapat terlihat pecah saat dicetak.`
        );
      } else {
        setLowResWarning(null);
      }

      setUiMode('image');
      commitBackgroundChange({
        type: 'image',
        color: bg.color || '#111827',
        imageDataUri: inspected.dataUri,
        croppedDataUri,
        imageMimeType: file.type,
        imageName: file.name,
        naturalWidth: inspected.naturalWidth,
        naturalHeight: inspected.naturalHeight,
        focusPosition,
        overlayOpacity: bg.overlayOpacity > 0 ? bg.overlayOpacity : 0.35,
        brightness: bg.overlayOpacity > 0 ? Math.round((1 - bg.overlayOpacity) * 100) : 65,
        textBackdrop: Boolean(bg.textBackdrop),
      });
      toast.success('Gambar latar cover berhasil dipasang.');
    } catch (err) {
      toast.error(err.message || 'Gagal memproses gambar latar.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFocusChange = async (newFocus) => {
    if (bg.type !== 'image' || !bg.imageDataUri) return;
    const croppedDataUri = await cropCoverImageTo16x9DataUri(bg.imageDataUri, newFocus);
    commitBackgroundChange({
      ...bg,
      focusPosition: newFocus,
      croppedDataUri,
    });
  };

  const handleOverlayChange = (opacityVal) => {
    const clamped = Math.max(0, Math.min(0.75, opacityVal));
    commitBackgroundChange({
      ...bg,
      overlayOpacity: clamped,
      brightness: Math.round((1 - clamped) * 100),
    });
  };

  const handleRemoveImage = () => {
    setLowResWarning(null);
    commitBackgroundChange({
      ...bg,
      type: 'solid',
      color: '#FFFFFF',
      imageDataUri: null,
      croppedDataUri: null,
      imageName: null,
      imageMimeType: null,
      overlayOpacity: 0,
      brightness: 100,
      textBackdrop: false,
    });
    toast.success('Gambar latar dihapus dan dikembalikan ke putih.');
  };

  const handleCancelBackgroundChange = () => {
    if (!previousBgSnapshot) return;
    onUpdateSlideBackground(previousBgSnapshot);
    setPreviousBgSnapshot(null);
    toast('Perubahan latar dibatalkan.');
  };

  const activeMode = isCoverOrClosing ? (bg.type === 'image' ? 'image' : uiMode) : 'solid';
  const focusCss = BG_FOCUS_POSITIONS.find((p) => p.id === bg.focusPosition)?.objectPosition || '50% 50%';

  return (
    <div className={embedded ? 'space-y-3.5' : 'bg-white border border-gray-200 rounded-xl p-4 shadow-xs space-y-3.5'}>
      {/* Input file selalu ter-mount di DOM agar pemilih file selalu dapat dibuka */}
      <input
        id={fileInputId}
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleImageUpload(file);
          }
          e.target.value = '';
        }}
      />
      {/* Header Panel */}
      <div className="flex items-center justify-between pb-2 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-gray-800" />
          <span className="text-xs font-bold text-gray-900">Latar Belakang</span>
        </div>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-200">
          {slideRoleLabel}
        </span>
      </div>

      {/* Pilihan Mode Latar: Grid 2 Kolom */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleSelectSolidMode}
          className={`p-2 rounded-lg border text-left transition-all ${
            activeMode === 'solid'
              ? 'border-gray-900 bg-gray-50 shadow-2xs'
              : 'border-gray-200 bg-white hover:border-gray-300'
          }`}
        >
          <div className="w-full h-7 rounded border border-gray-200 mb-1.5 flex items-center justify-center" style={{ backgroundColor: bg.color || '#FFFFFF' }}>
            <span className="w-2.5 h-2.5 rounded-full border border-gray-300 bg-white/80" />
          </div>
          <span className="block text-[11px] font-semibold text-gray-900">Warna Solid</span>
        </button>

        <button
          type="button"
          disabled={!isCoverOrClosing}
          onClick={() => {
            if (!isCoverOrClosing) return;
            setUiMode('image');
            if (bg.imageDataUri) {
              commitBackgroundChange({ ...bg, type: 'image' });
            } else {
              fileInputRef.current?.click();
            }
          }}
          className={`p-2 rounded-lg border text-left transition-all ${
            !isCoverOrClosing
              ? 'border-gray-200 bg-gray-50 opacity-55 cursor-not-allowed'
              : activeMode === 'image'
              ? 'border-gray-900 bg-gray-50 shadow-2xs'
              : 'border-gray-200 bg-white hover:border-gray-300'
          }`}
        >
          <div className="w-full h-7 rounded border border-gray-200 bg-gray-100 mb-1.5 flex items-center justify-center overflow-hidden">
            {isCoverOrClosing && bg.imageDataUri ? (
              <img src={bg.imageDataUri} alt="" className="w-full h-full object-cover" />
            ) : (
              <ImageIcon className="w-3.5 h-3.5 text-gray-400" />
            )}
          </div>
          <span className="block text-[11px] font-semibold text-gray-900">Gambar Latar</span>
        </button>
      </div>

      {/* Keterangan Nonaktif untuk Slide Isi */}
      {!isCoverOrClosing && (
        <p className="text-[11px] text-gray-500 bg-[#F9FAFB] border border-gray-200 rounded-lg px-2.5 py-2 leading-snug">
          Gambar latar hanya tersedia untuk cover depan dan cover belakang.
        </p>
      )}

      {/* MODE WARNA SOLID */}
      {activeMode === 'solid' && (
        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-1.5">
              Warna Cepat Monokrom
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {SOLID_COLOR_PRESETS.map((preset) => {
                const isSelected = (bg.color || '#FFFFFF').toUpperCase() === preset.hex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleColorPick(preset.hex)}
                    title={preset.label}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-all ${
                      isSelected ? 'border-2 border-gray-900 scale-105' : 'border-gray-300 hover:border-gray-500'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && (
                      <Check
                        className={`w-3.5 h-3.5 ${
                          ['#111827', '#374151'].includes(preset.hex) ? 'text-white' : 'text-gray-900'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pemilih Warna Bebas */}
          <div className="flex items-center justify-between gap-2 bg-[#F9FAFB] border border-gray-200 rounded-lg px-2.5 py-2">
            <span className="text-[11px] font-medium text-gray-700">Warna Kustom</span>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <span className="text-[11px] font-mono text-gray-600 uppercase">{bg.color || '#FFFFFF'}</span>
              <input
                type="color"
                value={bg.color || '#FFFFFF'}
                onChange={(e) => handleColorPick(e.target.value)}
                className="w-7 h-6 rounded border border-gray-300 cursor-pointer p-0 bg-transparent"
              />
            </label>
          </div>

          {/* Terapkan ke Slide Ini vs Semua Slide Isi */}
          {!isCoverOrClosing && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleColorPick(bg.color || '#FFFFFF')}
                className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-[10px] font-semibold text-gray-800 transition-colors"
              >
                Hanya Slide Ini
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyColorToAllContentSlides(bg.color || '#FFFFFF');
                  toast.success('Warna diterapkan ke seluruh slide isi.');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-gray-900 bg-gray-900 hover:bg-gray-800 text-[10px] font-semibold text-white transition-colors"
              >
                Semua Slide Isi
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODE GAMBAR (HANYA COVER DEPAN & BELAKANG) */}
      {isCoverOrClosing && activeMode === 'image' && (
        <div className="space-y-3 pt-1">
          {!bg.imageDataUri ? (
            <label
              htmlFor={fileInputId}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleImageUpload(dropped);
              }}
              className={`block border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-all ${
                isDraggingOver
                  ? 'border-gray-900 bg-gray-100'
                  : 'border-gray-300 hover:border-gray-500 hover:bg-gray-50'
              }`}
            >
              {isUploading ? (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-5 h-5 border-2 border-gray-400 border-t-gray-900 rounded-full animate-spin" />
                  <span className="text-[11px] text-gray-500">Memproses gambar...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <Upload className="w-5 h-5 text-gray-500" />
                  <span className="text-xs font-semibold text-gray-800">Klik atau Seret Gambar Cover</span>
                  <span className="text-[10px] text-gray-400">JPG, PNG, WebP · Maks 5 MB</span>
                </div>
              )}
            </label>
          ) : (
            <div className="space-y-3">
              {/* Pratinjau Mini Cover 16:9 */}
              <div className="relative aspect-[16/9] w-full rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
                <img
                  src={bg.imageDataUri}
                  alt={bg.imageName || 'Cover background'}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: focusCss }}
                />
                <div
                  className="absolute inset-0 bg-black pointer-events-none"
                  style={{ opacity: bg.overlayOpacity || 0 }}
                />
                <div className="absolute top-1.5 right-1.5 flex gap-1">
                  <label
                    htmlFor={fileInputId}
                    className="px-2 py-1 rounded bg-white/90 hover:bg-white text-gray-900 text-[10px] font-semibold border border-gray-200 shadow-xs cursor-pointer"
                  >
                    Ganti
                  </label>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="p-1 rounded bg-white/90 hover:bg-red-50 text-red-600 border border-gray-200 shadow-xs"
                    title="Hapus gambar latar"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {lowResWarning && (
                <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-2 text-[10px] text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{lowResWarning}</span>
                </div>
              )}

              {/* Posisi Fokus Crop 16:9 */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                  Posisi Fokus Pemotongan (16:9)
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {BG_FOCUS_POSITIONS.map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => handleFocusChange(pos.id)}
                      className={`py-1 rounded text-[10px] font-medium border transition-colors ${
                        bg.focusPosition === pos.id
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lapisan Gelap Transparan */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-gray-700 flex items-center gap-1">
                    <Sliders className="w-3 h-3" /> Lapisan Gelap Transparan
                  </span>
                  <span className="font-mono text-gray-600">{Math.round((bg.overlayOpacity || 0) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.75"
                  step="0.05"
                  value={bg.overlayOpacity || 0}
                  onChange={(e) => handleOverlayChange(parseFloat(e.target.value))}
                  className="w-full accent-gray-900 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Peringatan Keterbacaan Kontras (Tanpa Mengubah Warna Teks Diam-Diam) */}
      {contrastCheck.hasLowContrast && (
        <div className="bg-[#F9FAFB] border border-gray-300 rounded-lg p-3 space-y-2.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-gray-900 shrink-0 mt-0.5" />
            <div className="text-[11px] text-gray-700 leading-snug">
              <span className="font-bold text-gray-900 block">Kontras teks rendah ({contrastCheck.minRatio}:1)</span>
              Teks berisiko sulit dibaca di atas latar ini. Pilih tindakan penyesuaian:
            </div>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onApplyContrastTextColor(contrastCheck.recommendedTextColor)}
              className="w-full py-1.5 px-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded text-[11px] font-semibold transition-colors"
            >
              Ubah Teks ke {contrastCheck.recommendedTextColor === '#FFFFFF' ? 'Putih' : 'Hitam'} Otomatis
            </button>

            <button
              type="button"
              onClick={() => {
                if (bg.type === 'image') {
                  handleOverlayChange(Math.max(0.55, bg.overlayOpacity || 0));
                  toast.success('Lapisan gelap transparan ditambahkan.');
                } else {
                  onApplyDarkTextBackdrop();
                }
              }}
              className="w-full py-1.5 px-2.5 bg-white hover:bg-gray-100 text-gray-900 border border-gray-300 rounded text-[11px] font-semibold transition-colors"
            >
              Tambah Lapisan Gelap Transparan
            </button>

            {previousBgSnapshot && (
              <button
                type="button"
                onClick={handleCancelBackgroundChange}
                className="w-full py-1.5 px-2.5 bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 rounded text-[11px] font-medium transition-colors"
              >
                Batalkan Perubahan
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
