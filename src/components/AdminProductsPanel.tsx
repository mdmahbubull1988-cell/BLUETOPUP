import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Link2,
  Loader2,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_PACKAGES, DIRECT_STORE_GAME_ID } from '../data/catalog';
import type { CatalogPackage, GameItem } from '../types';
import {
  compressGalleryImage,
  isValidImageSrc,
  MAX_PRODUCT_IMAGES,
  PRESET_PRODUCT_IMAGES,
} from '../utils/imageUpload';

interface AdminProductsPanelProps {
  packages: CatalogPackage[];
  packagesCustomMode?: boolean;
  effectiveGames: GameItem[];
  isProcessing: boolean;
  onSavePackage: (pkg: Omit<CatalogPackage, 'updatedAt'>) => Promise<void>;
  onDeletePackage: (packageId: string) => Promise<void>;
  onDeleteAllPackages?: () => Promise<void>;
  onSeedDefaultPackages: () => Promise<void>;
}

export const AdminProductsPanel: React.FC<AdminProductsPanelProps> = ({
  packages,
  packagesCustomMode = false,
  effectiveGames,
  isProcessing,
  onSavePackage,
  onDeletePackage,
  onDeleteAllPackages,
  onSeedDefaultPackages,
}) => {
  // Toolbar & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterGameId, setFilterGameId] = useState<string>('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(true);

  // Gallery upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [showLinkPresets, setShowLinkPresets] = useState(false);
  const [customImageUrl, setCustomImageUrl] = useState('');

  // Form fields
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgGameId, setPkgGameId] = useState<string>(DIRECT_STORE_GAME_ID);
  const [pkgName, setPkgName] = useState('');
  const [pkgEnglishName, setPkgEnglishName] = useState('');
  const [pkgSku, setPkgSku] = useState('');
  const [pkgPrice, setPkgPrice] = useState('');
  const [pkgOriginalPrice, setPkgOriginalPrice] = useState('');
  const [pkgCostPrice, setPkgCostPrice] = useState('');
  const [pkgStockCount, setPkgStockCount] = useState('20');
  const [pkgVariants, setPkgVariants] = useState('');
  const [pkgSpecLabel, setPkgSpecLabel] = useState('');
  const [pkgOffer, setPkgOffer] = useState('');
  const [pkgDescription, setPkgDescription] = useState('');
  const [pkgSortOrder, setPkgSortOrder] = useState('100');
  const [pkgIsFlashSale, setPkgIsFlashSale] = useState(false);
  const [pkgIsFeatured, setPkgIsFeatured] = useState(true);

  const [confirmAction, setConfirmAction] = useState<
    | { title: string; description: string; confirmLabel: string; onConfirm: () => Promise<void> }
    | null
  >(null);

  const effectivePackages =
    packages.length > 0 || packagesCustomMode ? packages : DEFAULT_PACKAGES;

  const lowStockCount = useMemo(
    () =>
      effectivePackages.filter((p) => {
        const count = typeof p.stockCount === 'number' ? p.stockCount : p.inStock ? 20 : 0;
        return count <= 5 || !p.inStock;
      }).length,
    [effectivePackages]
  );

  const displayedPackages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectivePackages.filter((pkg) => {
      if (filterGameId !== 'all' && pkg.gameId !== filterGameId) return false;
      const count =
        typeof pkg.stockCount === 'number' ? pkg.stockCount : pkg.inStock ? 20 : 0;
      if (lowStockOnly && count > 5 && pkg.inStock) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        (pkg.englishName || '').toLowerCase().includes(q) ||
        (pkg.sku || '').toLowerCase().includes(q) ||
        (pkg.description || '').toLowerCase().includes(q)
      );
    });
  }, [effectivePackages, filterGameId, lowStockOnly, searchQuery]);

  const resetForm = () => {
    setEditingPkgId(null);
    setPkgGameId(DIRECT_STORE_GAME_ID);
    setPkgName('');
    setPkgEnglishName('');
    setPkgSku('');
    setPkgPrice('');
    setPkgOriginalPrice('');
    setPkgCostPrice('');
    setPkgStockCount('20');
    setPkgVariants('');
    setPkgSpecLabel('');
    setPkgOffer('');
    setPkgDescription('');
    setPkgSortOrder(String((effectivePackages.length + 1) * 10));
    setPkgIsFlashSale(false);
    setPkgIsFeatured(true);
    setImages([]);
    setImageError(null);
    setCustomImageUrl('');
  };

  const handleEditPackage = (pkg: CatalogPackage) => {
    setEditingPkgId(pkg.id);
    setPkgGameId(pkg.gameId);
    setPkgName(pkg.name);
    setPkgEnglishName(pkg.englishName || '');
    setPkgSku(pkg.sku || '');
    setPkgPrice(String(pkg.price));
    setPkgOriginalPrice(pkg.originalPrice ? String(pkg.originalPrice) : '');
    setPkgCostPrice(String(pkg.costPrice));
    setPkgStockCount(
      typeof pkg.stockCount === 'number' ? String(pkg.stockCount) : pkg.inStock ? '20' : '0'
    );
    setPkgVariants(pkg.variants || '');
    setPkgSpecLabel(pkg.specLabel || '');
    setPkgOffer(pkg.offerBadge || '');
    setPkgDescription(pkg.description || '');
    setPkgSortOrder(String(pkg.sortOrder));
    setPkgIsFlashSale(Boolean(pkg.isFlashSale));
    setPkgIsFeatured(Boolean(pkg.isFeatured));
    setImages(pkg.images || []);
    setImageError(null);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setImageError(null);
    const remainingSlots = MAX_PRODUCT_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setImageError(`সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি আপলোড করা যাবে।`);
      return;
    }

    const picked = Array.from(fileList).slice(0, remainingSlots);
    setUploadingImages(true);
    try {
      const compressed: string[] = [];
      for (const file of picked) {
        const dataUrl = await compressGalleryImage(file);
        compressed.push(dataUrl);
      }
      setImages((prev) => [...prev, ...compressed].slice(0, MAX_PRODUCT_IMAGES));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'ছবি প্রসেস করতে সমস্যা হয়েছে।');
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddUrlImage = () => {
    setImageError(null);
    const trimmed = customImageUrl.trim();
    if (!isValidImageSrc(trimmed)) {
      setImageError('সঠিক ছবির লিংক দিন (https://... বা /assets/...)।');
      return;
    }
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setImageError(`সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি যোগ করা যাবে।`);
      return;
    }
    setImages((prev) => [...prev, trimmed].slice(0, MAX_PRODUCT_IMAGES));
    setCustomImageUrl('');
  };

  const handleAddPresetImage = (url: string) => {
    setImageError(null);
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setImageError(`সর্বোচ্চ ${MAX_PRODUCT_IMAGES}টি ছবি যোগ করা যাবে।`);
      return;
    }
    if (images.includes(url)) return;
    setImages((prev) => [...prev, url].slice(0, MAX_PRODUCT_IMAGES));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = pkgName.trim().slice(0, 80);
    const sell = Math.min(50000, Math.max(1, Math.round(Number(pkgPrice) || 0)));
    const cost = Math.min(50000, Math.max(0, Math.round(Number(pkgCostPrice) || 0)));
    const orig = Math.min(100000, Math.max(0, Math.round(Number(pkgOriginalPrice) || 0)));
    const stock = Math.min(100000, Math.max(0, Math.round(Number(pkgStockCount) || 0)));
    const sort = Math.min(10000, Math.max(0, Math.round(Number(pkgSortOrder) || 100)));
    if (!cleanName || sell <= 0) return;

    const id =
      editingPkgId || `pkg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const autoSku =
      pkgSku.trim().toUpperCase().slice(0, 32) ||
      `BTU-${id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

    await onSavePackage({
      id,
      gameId: pkgGameId,
      name: cleanName,
      englishName: pkgEnglishName.trim().slice(0, 80),
      sku: autoSku,
      offerBadge: pkgOffer.trim().slice(0, 32),
      price: sell,
      originalPrice: orig,
      costPrice: cost,
      inStock: stock > 0,
      stockCount: stock,
      variants: pkgVariants.trim().slice(0, 160),
      specLabel: pkgSpecLabel.trim().slice(0, 80),
      description: pkgDescription.trim().slice(0, 1000),
      images: images.slice(0, MAX_PRODUCT_IMAGES),
      isFlashSale: pkgIsFlashSale,
      isFeatured: pkgIsFeatured,
      sortOrder: sort,
    });
    resetForm();
  };

  return (
    <div className="space-y-5">
      {packages.length === 0 && (
        <div className="bg-[#EEF6FE] border border-[#CFE3F9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#0B2A4A]">
              {packagesCustomMode
                ? 'সব প্যাকেজ মুছে ফেলা হয়েছে — এখন তালিকা খালি'
                : 'ডিফল্ট প্যাকেজ ও পণ্য ডাটাবেসে সেভ নেই'}
            </p>
            <p className="text-xs text-[#526A84]">
              {packagesCustomMode
                ? 'উপরের ফর্ম থেকে নিজের মতো নতুন পণ্য যোগ করুন অথবা চাইলে ডিফল্ট প্যাকেজগুলো আবার চালু করুন।'
                : 'যেকোনো প্যাকেজ সরাসরি এডিট বা ডিলিট করতে পারবেন; চাইলে ডিফল্টগুলো এক ক্লিকে ডাটাবেসে চালু করুন।'}
            </p>
          </div>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onSeedDefaultPackages}
            className="min-h-[42px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            সব ডিফল্ট পণ্য চালু করুন
          </button>
        </div>
      )}

      {/* E-Commerce Top Toolbar */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#7E93A9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="পণ্যের নাম বা SKU..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] focus:outline-none focus:border-[#1472D6]"
          />
        </div>

        <select
          value={filterGameId}
          onChange={(e) => setFilterGameId(e.target.value)}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
        >
          <option value="all">সব প্রোডাক্ট</option>
          <option value={DIRECT_STORE_GAME_ID}>সরাসরি হোম পেজ প্রোডাক্ট</option>
          {effectiveGames
            .filter((g) => g.id !== DIRECT_STORE_GAME_ID)
            .map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
        </select>

        <button
          type="button"
          onClick={() => setLowStockOnly((v) => !v)}
          className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            lowStockOnly
              ? 'bg-amber-50 border-amber-300 text-[#B45309]'
              : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84] hover:border-[#8CC0F2]'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          কম স্টক (≤৫): <span className="font-mono-num">{lowStockCount}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setFilterGameId('all');
            setLowStockOnly(false);
          }}
          className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#D9E8F7] text-xs font-bold text-[#526A84] hover:bg-[#F5FAFF] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          রিসেট
        </button>

        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="min-h-[42px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
        >
          {formOpen ? (
            <>
              <ChevronUp className="w-4 h-4" />
              ফর্ম বন্ধ
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              নতুন পণ্য যোগ করুন
            </>
          )}
        </button>
      </div>

      {/* E-Commerce Product Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#D9E8F7] rounded-2xl p-5 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#EEF6FE]">
            <div>
              <h2 className="text-base font-extrabold text-[#0B2A4A]">
                {editingPkgId
                  ? 'প্রোডাক্ট এডিট করুন (গ্যালারি ছবি ও বিবরণ)'
                  : 'নতুন প্রোডাক্ট যোগ করুন (কোনো ক্যাটাগরি লাগবে না)'}
              </h2>
              <p className="text-xs text-[#526A84] mt-0.5">
                ছবি, নাম ও দাম দিয়ে সেভ করলেই প্রতিটি প্রোডাক্ট সরাসরি হোম পেজে যোগ হয়ে যাবে
              </p>
            </div>
            {editingPkgId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[36px] px-3 rounded-lg bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#526A84] hover:text-[#0B2A4A] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Gallery Images Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0B2A4A]">
                পণ্যের গ্যালারি ছবি ({images.length}/{MAX_PRODUCT_IMAGES})
              </span>
              <button
                type="button"
                onClick={() => setShowLinkPresets((v) => !v)}
                className="text-xs font-bold text-[#1472D6] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                লিংক / প্রিসেট ছবি
                {showLinkPresets ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Drag & Drop + File Picker */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFilesSelected(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-[#8CC0F2] bg-[#F5FAFF]/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-[#1472D6] text-white flex items-center justify-center shrink-0">
                  {uploadingImages ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <ImagePlus className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B2A4A]">
                    ফোন বা পিসির গ্যালারি থেকে সরাসরি ছবি দিন
                  </p>
                  <p className="text-xs text-[#526A84]">
                    একসাথে সর্বোচ্চ {MAX_PRODUCT_IMAGES}টি ছবি (JPG, PNG, WEBP) সিলেক্ট বা ড্র্যাগ করুন
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImages || images.length >= MAX_PRODUCT_IMAGES}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                গ্যালারি থেকে ছবি বাছুন
              </button>
            </div>

            {showLinkPresets && (
              <div className="bg-[#F5FAFF] border border-[#D9E8F7] rounded-xl p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={customImageUrl}
                    onChange={(e) => setCustomImageUrl(e.target.value)}
                    placeholder="ছবির লিংক পেস্ট করুন (https://...)"
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-white border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
                  />
                  <button
                    type="button"
                    onClick={handleAddUrlImage}
                    className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    লিংক যোগ করুন
                  </button>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-[#526A84] mb-1.5">
                    রেডিমেড প্রিসেট ছবি (ট্যাপ করে যোগ করুন):
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {PRESET_PRODUCT_IMAGES.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleAddPresetImage(preset.url)}
                        className="border border-[#D9E8F7] bg-white rounded-xl p-1.5 hover:border-[#1472D6] transition-colors cursor-pointer text-center"
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full aspect-[4/3] object-cover rounded-lg mb-1"
                        />
                        <span className="block text-[10px] font-bold text-[#0B2A4A] truncate">
                          {preset.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {imageError && (
              <p className="text-xs font-semibold text-red-600">{imageError}</p>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {images.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(0, 24)}`}
                    className="relative group rounded-xl border border-[#D9E8F7] bg-[#F5FAFF] overflow-hidden aspect-square"
                  >
                    <img
                      src={src}
                      alt={`Product preview ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (idx === 0) return;
                          setImages((prev) => {
                            const copy = [...prev];
                            const [item] = copy.splice(idx, 1);
                            copy.unshift(item);
                            return copy;
                          });
                        }}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                          idx === 0
                            ? 'bg-[#1472D6] text-white'
                            : 'bg-white/90 text-[#0B2A4A] hover:bg-white'
                        }`}
                      >
                        {idx === 0 ? 'Cover' : 'Set Cover'}
                      </button>
                      <button
                        type="button"
                        aria-label="Remove image"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-6 h-6 rounded-md bg-red-600 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Core E-Commerce Fields Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                পণ্যের নাম (বাংলা / মূল নাম) *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="যেমন: 115 Diamond বা রয়্যাল পাঞ্জাবি"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                নাম (ইংরেজি — ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={80}
                value={pkgEnglishName}
                onChange={(e) => setPkgEnglishName(e.target.value)}
                placeholder="e.g. Royal Edition / 115 Diamond"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                সার্ভিস (ঐচ্ছিক)
              </label>
              <select
                value={pkgGameId}
                onChange={(e) => setPkgGameId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              >
                <option value={DIRECT_STORE_GAME_ID}>
                  কোনো ক্যাটাগরি নেই (হোম পেজ)
                </option>
                {effectiveGames
                  .filter((g) => g.id !== DIRECT_STORE_GAME_ID)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                বিক্রয় দাম (৳) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={50000}
                value={pkgPrice}
                onChange={(e) => setPkgPrice(e.target.value)}
                placeholder="2150"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                আগের দাম (৳)
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                value={pkgOriginalPrice}
                onChange={(e) => setPkgOriginalPrice(e.target.value)}
                placeholder="2600"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                স্টক *
              </label>
              <input
                type="number"
                required
                min={0}
                max={100000}
                value={pkgStockCount}
                onChange={(e) => setPkgStockCount(e.target.value)}
                placeholder="20"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>
          </div>

          {/* Core E-Commerce Fields Row 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                সাইজ / ভ্যারিয়েন্ট (কমা দিয়ে)
              </label>
              <input
                type="text"
                maxLength={160}
                value={pkgVariants}
                onChange={(e) => setPkgVariants(e.target.value)}
                placeholder="যেমন: BD Server, Global বা M, L, XL"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ম্যাটেরিয়াল / ডেলিভারি স্পেক
              </label>
              <input
                type="text"
                maxLength={80}
                value={pkgSpecLabel}
                onChange={(e) => setPkgSpecLabel(e.target.value)}
                placeholder="যেমন: ১০০% প্রিমিয়াম কটন বা ইনস্ট্যান্ট টপ-আপ"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                কেনা দাম / খরচ (৳)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={pkgCostPrice}
                onChange={(e) => setPkgCostPrice(e.target.value)}
                placeholder="0"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                SKU কোড (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={32}
                value={pkgSku}
                onChange={(e) => setPkgSku(e.target.value.toUpperCase())}
                placeholder="BTU-101"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num uppercase text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                অফার ট্যাগ
              </label>
              <input
                type="text"
                maxLength={32}
                value={pkgOffer}
                onChange={(e) => setPkgOffer(e.target.value)}
                placeholder="Popular"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-bold text-[#0B2A4A]"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                ক্রম
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={pkgSortOrder}
                onChange={(e) => setPkgSortOrder(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] font-mono-num text-xs font-bold text-[#0B2A4A]"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
              বিস্তারিত বিবরণ (Description)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={pkgDescription}
              onChange={(e) => setPkgDescription(e.target.value)}
              placeholder="যেমন: ১০০% অরিজিনাল প্রোডাক্ট, ডেলিভারি নিয়ম, কোয়ালিটি এবং গুরুত্বপূর্ণ তথ্য লিখুন..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5FAFF] border border-[#D9E8F7] text-xs font-semibold text-[#0B2A4A] leading-relaxed"
            />
          </div>

          {/* Toggles + Publish Button */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#EEF6FE]">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B2A4A] cursor-pointer select-none min-h-[38px]">
                <input
                  type="checkbox"
                  checked={pkgIsFlashSale}
                  onChange={(e) => setPkgIsFlashSale(e.target.checked)}
                  className="w-4 h-4 accent-[#1472D6] rounded"
                />
                <Zap className="w-3.5 h-3.5 text-[#D97706]" />
                ফ্ল্যাশ সেলে দেখান
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B2A4A] cursor-pointer select-none min-h-[38px]">
                <input
                  type="checkbox"
                  checked={pkgIsFeatured}
                  onChange={(e) => setPkgIsFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#1472D6] rounded"
                />
                <Star className="w-3.5 h-3.5 text-[#1472D6]" />
                ফিচার্ড কালেকশন
              </label>
            </div>

            <button
              type="submit"
              disabled={isProcessing || uploadingImages}
              className="min-h-[44px] px-6 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Package className="w-4 h-4" />
              )}
              {editingPkgId ? 'পণ্য আপডেট করুন' : 'পণ্য পাবলিশ করুন'}
            </button>
          </div>
        </form>
      )}

      {/* Published Products Catalog List */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#EEF6FE] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B2A4A]">
              সকল প্রোডাক্ট ও প্যাকেজ ({displayedPackages.length})
            </h3>
            <span className="text-xs text-[#526A84]">
              যেকোনো প্যাকেজ কাস্টমাইজ (Edit) বা ডিলিট করতে পারবেন
            </span>
          </div>
          {onDeleteAllPackages && effectivePackages.length > 0 && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() =>
                setConfirmAction({
                  title: 'সব প্যাকেজ মুছে ফেলবেন?',
                  description: `মোট ${effectivePackages.length}টি প্যাকেজ/প্রোডাক্ট সাইট থেকে স্থায়ীভাবে মুছে যাবে। পরে চাইলে যেকোনো সময় নতুন পণ্য যোগ করতে বা ডিফল্ট ফিরিয়ে আনতে পারবেন।`,
                  confirmLabel: `সব (${effectivePackages.length}টি) মুছুন`,
                  onConfirm: onDeleteAllPackages,
                })
              }
              className="min-h-[36px] px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              সব প্যাকেজ মুছুন ({effectivePackages.length})
            </button>
          )}
        </div>

        {displayedPackages.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526A84]">
            খোঁজার সাথে মিলিয়ে কোনো পণ্য পাওয়া যায়নি।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF6FE]">
            {displayedPackages.map((pkg) => {
              const gameLabel =
                pkg.gameId === DIRECT_STORE_GAME_ID
                  ? 'হোম পেজ প্রোডাক্ট'
                  : effectiveGames.find((g) => g.id === pkg.gameId)?.name || pkg.gameId;
              const profit = pkg.price - pkg.costPrice;
              const stockVal =
                typeof pkg.stockCount === 'number'
                  ? pkg.stockCount
                  : pkg.inStock
                  ? 20
                  : 0;
              const coverImg = pkg.images && pkg.images.length > 0 ? pkg.images[0] : null;
              const hasDiscount =
                typeof pkg.originalPrice === 'number' && pkg.originalPrice > pkg.price;
              const discountPct = hasDiscount
                ? Math.round(
                    ((pkg.originalPrice! - pkg.price) / pkg.originalPrice!) * 100
                  )
                : 0;

              return (
                <div
                  key={pkg.id}
                  className="p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl border border-[#D9E8F7] bg-[#EEF6FE] overflow-hidden shrink-0 flex items-center justify-center">
                      {coverImg ? (
                        <img
                          src={coverImg}
                          alt={pkg.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-6 h-6 text-[#1472D6]" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#0B2A4A] truncate">
                        {pkg.name}
                        {pkg.englishName ? (
                          <span className="ml-1.5 font-normal text-xs text-[#526A84]">
                            ({pkg.englishName})
                          </span>
                        ) : null}
                      </p>

                      <p className="text-xs text-[#526A84] font-mono-num flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{gameLabel}</span>
                        {pkg.sku && <span>· SKU: {pkg.sku}</span>}
                        <span className="font-bold text-[#1472D6]">· বিক্রয় ৳{pkg.price}</span>
                        {hasDiscount && (
                          <span className="line-through text-[#7E93A9]">
                            ৳{pkg.originalPrice} (-{discountPct}%)
                          </span>
                        )}
                        <span>· খরচ ৳{pkg.costPrice}</span>
                        <span className="text-[#0F8A4D] font-bold">· লাভ ৳{profit}</span>
                      </p>

                      <p className="text-[11px] text-[#526A84] truncate">
                        স্টক: <strong className="font-mono-num">{stockVal}</strong>
                        {pkg.variants ? ` · ভ্যারিয়েন্ট: ${pkg.variants}` : ''}
                        {pkg.isFlashSale ? ' · ফ্ল্যাশ সেল' : ''}
                        {pkg.isFeatured ? ' · ফিচার্ড' : ''}
                        {pkg.images && pkg.images.length > 0
                          ? ` · ${pkg.images.length}টি ছবি`
                          : ''}
                      </p>

                      {pkg.description && (
                        <p className="text-xs text-[#526A84] line-clamp-1">
                          {pkg.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        onSavePackage({
                          ...pkg,
                          inStock: !pkg.inStock,
                          stockCount: !pkg.inStock ? Math.max(1, stockVal || 20) : 0,
                        })
                      }
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                        pkg.inStock && stockVal > 0
                          ? stockVal <= 5
                            ? 'bg-amber-50 text-[#B45309] border border-amber-200'
                            : 'bg-emerald-50 text-[#0F8A4D] border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {pkg.inStock && stockVal > 0
                        ? `Stock: ${stockVal}`
                        : 'Stock Out'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEditPackage(pkg)}
                      aria-label={`Edit ${pkg.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg border border-[#D9E8F7] text-[#1472D6] hover:bg-[#EEF6FE] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() =>
                        setConfirmAction({
                          title: 'প্যাকেজটি মুছে ফেলবেন?',
                          description: `"${pkg.name}" (৳${pkg.price}) সাইট থেকে মুছে যাবে।`,
                          confirmLabel: 'মুছে ফেলুন',
                          onConfirm: () => onDeletePackage(pkg.id),
                        })
                      }
                      aria-label={`Delete ${pkg.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2A4A]/55 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#D9E8F7] rounded-t-3xl sm:rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </span>
                <h3 className="text-base font-extrabold text-[#0B2A4A]">
                  {confirmAction.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setConfirmAction(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#526A84] hover:bg-[#EEF6FE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#526A84] leading-relaxed">
              {confirmAction.description}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[42px] rounded-xl border border-[#D9E8F7] text-xs font-bold text-[#526A84] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
                className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
