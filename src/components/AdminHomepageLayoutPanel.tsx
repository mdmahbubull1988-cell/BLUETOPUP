import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  GripVertical,
  LayoutGrid,
  Loader2,
  Monitor,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { BANNERS, DIRECT_STORE_GAME_ID } from '../data/catalog';
import type {
  CatalogGame,
  CatalogPackage,
  GameItem,
  HomeBanner,
  PackageOption,
} from '../types';
import { GameTileArt } from './GameArtwork';

export interface HomepageLayoutSavePayload {
  games: Array<Omit<CatalogGame, 'updatedAt'>>;
  packages: Array<Omit<CatalogPackage, 'updatedAt'>>;
  banners: Array<Omit<HomeBanner, 'updatedAt'>>;
  summary: string;
}

interface AdminHomepageLayoutPanelProps {
  games: CatalogGame[];
  packages: CatalogPackage[];
  effectiveGames: GameItem[];
  banners: HomeBanner[];
  isProcessing: boolean;
  onSaveLayout: (payload: HomepageLayoutSavePayload) => Promise<void>;
}

type DragGroup =
  | { kind: 'banner' }
  | { kind: 'product' }
  | { kind: 'category' }
  | { kind: 'game'; category: string };

interface ActiveDragState {
  group: DragGroup;
  fromIndex: number;
  overIndex: number;
  label: string;
  x: number;
  y: number;
}

interface DraftProduct {
  id: string;
  gameId: string;
  gameName: string;
  gameShortCode: string;
  gameGradientFrom: string;
  gameGradientTo: string;
  gameImageUrl?: string;
  name: string;
  englishName?: string;
  sku?: string;
  offerBadge: string;
  price: number;
  originalPrice?: number;
  costPrice: number;
  inStock: boolean;
  stockCount?: number;
  variants?: string;
  specLabel?: string;
  description?: string;
  images?: string[];
  isFlashSale?: boolean;
  isFeatured?: boolean;
  sortOrder: number;
}

interface DraftGame {
  id: string;
  category: string;
  name: string;
  shortCode: string;
  inputLabel: string;
  inputPlaceholder: string;
  requiresUidCheck: boolean;
  gradientFrom: string;
  gradientTo: string;
  imageUrl?: string;
  rules: string;
  sortOrder: number;
}

interface DraftBanner {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  from: string;
  to: string;
  imageUrl?: string;
  targetGameId: string;
  sortOrder: number;
}

function arrayMove<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) {
    return arr;
  }
  const copy = arr.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function isSameGroup(a: DragGroup, b: DragGroup): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'game' && b.kind === 'game') {
    return a.category === b.category;
  }
  return true;
}

function groupKey(group: DragGroup): string {
  return group.kind === 'game' ? `game:${group.category}` : group.kind;
}

function buildInitialDrafts(
  games: CatalogGame[],
  packages: CatalogPackage[],
  effectiveGames: GameItem[],
  banners: HomeBanner[]
): {
  banners: DraftBanner[];
  games: DraftGame[];
  categories: string[];
  products: DraftProduct[];
} {
  // Banners
  const sourceBanners: HomeBanner[] = banners.length > 0 ? banners : BANNERS;
  const draftBanners: DraftBanner[] = sourceBanners
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((b, idx) => ({
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      cta: b.cta,
      from: b.from,
      to: b.to,
      imageUrl: b.imageUrl,
      targetGameId: b.targetGameId,
      sortOrder: typeof b.sortOrder === 'number' ? b.sortOrder : idx * 10,
    }));

  // Games (prefer Firestore catalog games if present, else effectiveGames)
  const gameSource: Array<CatalogGame | GameItem> =
    games.length > 0 ? games : effectiveGames;
  const gameMap = new Map<string, DraftGame>();
  const draftGames: DraftGame[] = gameSource
    .slice()
    .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100))
    .map((g, idx) => {
      const normalized: DraftGame = {
        id: g.id,
        category: (g.category || 'Top Up').trim() || 'Top Up',
        name: g.name,
        shortCode: g.shortCode,
        inputLabel: g.inputLabel,
        inputPlaceholder: g.inputPlaceholder,
        requiresUidCheck: Boolean(g.requiresUidCheck),
        gradientFrom: g.gradientFrom,
        gradientTo: g.gradientTo,
        imageUrl: g.imageUrl,
        rules: g.rules,
        sortOrder: typeof g.sortOrder === 'number' ? g.sortOrder : idx * 10,
      };
      gameMap.set(normalized.id, normalized);
      return normalized;
    });

  // Categories ordered by first appearance in sorted games (excluding direct store pseudo-game)
  const visibleGames = draftGames.filter((g) => g.id !== DIRECT_STORE_GAME_ID);
  const categories = Array.from(
    new Set(visibleGames.map((g) => g.category).filter(Boolean))
  );

  // Products
  const rawProducts: Array<{ pkg: PackageOption | CatalogPackage; game?: DraftGame }> =
    packages.length > 0
      ? packages.map((pkg) => ({ pkg, game: gameMap.get(pkg.gameId) }))
      : effectiveGames.flatMap((g) =>
          g.packages.map((pkg) => ({
            pkg,
            game: gameMap.get(pkg.gameId || g.id) || {
              id: g.id,
              category: g.category,
              name: g.name,
              shortCode: g.shortCode,
              inputLabel: g.inputLabel,
              inputPlaceholder: g.inputPlaceholder,
              requiresUidCheck: Boolean(g.requiresUidCheck),
              gradientFrom: g.gradientFrom,
              gradientTo: g.gradientTo,
              imageUrl: g.imageUrl,
              rules: g.rules,
              sortOrder: g.sortOrder ?? 100,
            },
          }))
        );

  const seenPkgIds = new Set<string>();
  const draftProducts: DraftProduct[] = [];
  rawProducts.forEach(({ pkg, game }, idx) => {
    if (!pkg.id || seenPkgIds.has(pkg.id)) return;
    seenPkgIds.add(pkg.id);
    const fallbackGameId = pkg.gameId || game?.id || DIRECT_STORE_GAME_ID;
    draftProducts.push({
      id: pkg.id,
      gameId: fallbackGameId,
      gameName: game?.name || 'Direct Store',
      gameShortCode: game?.shortCode || 'BT',
      gameGradientFrom: game?.gradientFrom || '#1E88E5',
      gameGradientTo: game?.gradientTo || '#0B4A93',
      gameImageUrl: game?.imageUrl,
      name: pkg.name,
      englishName: pkg.englishName,
      sku: pkg.sku,
      offerBadge: pkg.offerBadge || '',
      price: Number(pkg.price) || 1,
      originalPrice: pkg.originalPrice,
      costPrice: Number(pkg.costPrice ?? pkg.price) || 0,
      inStock: pkg.inStock !== false,
      stockCount: pkg.stockCount,
      variants: pkg.variants,
      specLabel: pkg.specLabel,
      description: pkg.description,
      images: pkg.images,
      isFlashSale: Boolean(pkg.isFlashSale),
      isFeatured: Boolean(pkg.isFeatured),
      sortOrder: typeof pkg.sortOrder === 'number' ? pkg.sortOrder : idx * 10,
    });
  });

  draftProducts.sort((a, b) => {
    const diff = a.sortOrder - b.sortOrder;
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  return {
    banners: draftBanners,
    games: draftGames,
    categories,
    products: draftProducts,
  };
}

export const AdminHomepageLayoutPanel: React.FC<AdminHomepageLayoutPanelProps> = ({
  games,
  packages,
  effectiveGames,
  banners,
  isProcessing,
  onSaveLayout,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [focusFilter, setFocusFilter] = useState<'all' | 'banners' | 'products' | 'categories'>('all');

  const [draftBanners, setDraftBanners] = useState<DraftBanner[]>([]);
  const [draftGames, setDraftGames] = useState<DraftGame[]>([]);
  const [draftCategories, setDraftCategories] = useState<string[]>([]);
  const [draftProducts, setDraftProducts] = useState<DraftProduct[]>([]);

  const [baselineSig, setBaselineSig] = useState('');
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const activeDragRef = useRef<ActiveDragState | null>(null);
  const pointerCleanupRef = useRef<(() => void) | null>(null);

  // Quick edit modals
  const [editingProduct, setEditingProduct] = useState<DraftProduct | null>(null);
  const [editingGame, setEditingGame] = useState<DraftGame | null>(null);
  const [editingCategory, setEditingCategory] = useState<{ oldName: string; newName: string } | null>(
    null
  );
  const [newGameCategoryDraft, setNewGameCategoryDraft] = useState('');

  const syncFromSource = () => {
    const initial = buildInitialDrafts(games, packages, effectiveGames, banners);
    setDraftBanners(initial.banners);
    setDraftGames(initial.games);
    setDraftCategories(initial.categories);
    setDraftProducts(initial.products);
    setBaselineSig(
      JSON.stringify({
        banners: initial.banners.map((b, i) => [b.id, i]),
        categories: initial.categories,
        games: initial.games.map((g) => [g.id, g.name, g.shortCode, g.category]),
        products: initial.products.map((p) => [
          p.id,
          p.name,
          p.price,
          p.originalPrice ?? null,
          p.offerBadge,
          p.inStock,
          Boolean(p.isFeatured),
          Boolean(p.isFlashSale),
        ]),
      })
    );
  };

  // Initialize & re-sync only when user has no unsaved edits
  const isDirty = useMemo(() => {
    if (!baselineSig) return false;
    const currentSig = JSON.stringify({
      banners: draftBanners.map((b, i) => [b.id, i]),
      categories: draftCategories,
      games: draftGames.map((g) => [g.id, g.name, g.shortCode, g.category]),
      products: draftProducts.map((p) => [
        p.id,
        p.name,
        p.price,
        p.originalPrice ?? null,
        p.offerBadge,
        p.inStock,
        Boolean(p.isFeatured),
        Boolean(p.isFlashSale),
      ]),
    });
    return currentSig !== baselineSig;
  }, [baselineSig, draftBanners, draftCategories, draftGames, draftProducts]);

  const sourceFingerprint = useMemo(
    () =>
      JSON.stringify({
        g: games.map((x) => `${x.id}:${x.sortOrder}:${x.category}:${x.name}`),
        p: packages.map(
          (x) =>
            `${x.id}:${x.sortOrder}:${x.inStock}:${x.isFeatured}:${x.isFlashSale}:${x.price}:${x.name}`
        ),
        b: banners.map((x) => `${x.id}:${x.sortOrder}:${x.title}`),
        eg: effectiveGames.length,
      }),
    [games, packages, banners, effectiveGames.length]
  );

  useEffect(() => {
    if (!isDirty) {
      syncFromSource();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceFingerprint]);

  // Clean up pointer listeners on unmount
  useEffect(() => {
    return () => {
      if (pointerCleanupRef.current) pointerCleanupRef.current();
    };
  }, []);

  // Commit reorder action
  const applyReorder = (group: DragGroup, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    if (group.kind === 'banner') {
      setDraftBanners((prev) => arrayMove(prev, fromIndex, toIndex));
    } else if (group.kind === 'product') {
      setDraftProducts((prev) => arrayMove(prev, fromIndex, toIndex));
    } else if (group.kind === 'category') {
      setDraftCategories((prev) => arrayMove(prev, fromIndex, toIndex));
    } else if (group.kind === 'game') {
      setDraftGames((prev) => {
        const inCat = prev.filter(
          (g) => g.id !== DIRECT_STORE_GAME_ID && g.category === group.category
        );
        const moved = arrayMove(inCat, fromIndex, toIndex);
        let cursor = 0;
        return prev.map((g) => {
          if (g.id !== DIRECT_STORE_GAME_ID && g.category === group.category) {
            return moved[cursor++];
          }
          return g;
        });
      });
    }
  };

  // Smooth unified Touch + Mouse Pointer Drag handler
  const startPointerDrag = (
    e: React.PointerEvent,
    group: DragGroup,
    fromIndex: number,
    label: string
  ) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    if (pointerCleanupRef.current) pointerCleanupRef.current();

    const gKey = groupKey(group);
    const initial: ActiveDragState = {
      group,
      fromIndex,
      overIndex: fromIndex,
      label,
      x: e.clientX,
      y: e.clientY,
    };
    activeDragRef.current = initial;
    setActiveDrag(initial);

    const handleMove = (ev: PointerEvent) => {
      const current = activeDragRef.current;
      if (!current) return;
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const dropTarget = el?.closest(`[data-drag-group="${gKey}"]`) as HTMLElement | null;
      const idxRaw = dropTarget?.getAttribute('data-drag-index');
      const nextOver =
        idxRaw !== null && idxRaw !== undefined && !Number.isNaN(Number(idxRaw))
          ? Number(idxRaw)
          : current.overIndex;

      const updated: ActiveDragState = {
        ...current,
        overIndex: nextOver,
        x: ev.clientX,
        y: ev.clientY,
      };
      activeDragRef.current = updated;
      setActiveDrag(updated);
    };

    const finishDrag = () => {
      const current = activeDragRef.current;
      activeDragRef.current = null;
      setActiveDrag(null);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      pointerCleanupRef.current = null;

      if (current && current.fromIndex !== current.overIndex) {
        applyReorder(current.group, current.fromIndex, current.overIndex);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);

    pointerCleanupRef.current = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  };

  // Toggle product quick flags
  const toggleProductField = (
    productId: string,
    field: 'inStock' | 'isFeatured' | 'isFlashSale'
  ) => {
    setDraftProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, [field]: !p[field] } : p))
    );
  };

  // Save inline quick edits
  const handleApplyProductEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const cleanName = editingProduct.name.trim().slice(0, 80);
    if (!cleanName) return;
    const cleanPrice = Math.max(1, Math.min(50000, Number(editingProduct.price) || 1));
    const cleanOriginal =
      editingProduct.originalPrice && editingProduct.originalPrice > 0
        ? Math.min(100000, Math.round(editingProduct.originalPrice))
        : undefined;
    const cleanBadge = (editingProduct.offerBadge || '').trim().slice(0, 32);

    setDraftProducts((prev) =>
      prev.map((p) =>
        p.id === editingProduct.id
          ? {
              ...p,
              name: cleanName,
              price: cleanPrice,
              originalPrice: cleanOriginal,
              offerBadge: cleanBadge,
              inStock: editingProduct.inStock,
              isFeatured: Boolean(editingProduct.isFeatured),
              isFlashSale: Boolean(editingProduct.isFlashSale),
            }
          : p
      )
    );
    setEditingProduct(null);
  };

  const handleApplyCategoryRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const nextName = editingCategory.newName.trim().slice(0, 48);
    if (!nextName || nextName === editingCategory.oldName) {
      setEditingCategory(null);
      return;
    }

    setDraftGames((prev) =>
      prev.map((g) =>
        g.category === editingCategory.oldName ? { ...g, category: nextName } : g
      )
    );
    setDraftCategories((prev) => {
      const replaced = prev.map((c) => (c === editingCategory.oldName ? nextName : c));
      return Array.from(new Set(replaced));
    });
    setEditingCategory(null);
  };

  const handleApplyGameEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame) return;
    const cleanName = editingGame.name.trim().slice(0, 80);
    const cleanCat = (newGameCategoryDraft.trim() || editingGame.category || 'Top Up').slice(
      0,
      48
    );
    const cleanCode = (editingGame.shortCode.trim() || cleanName.slice(0, 2)).slice(0, 6);
    if (!cleanName) return;

    setDraftGames((prev) => {
      const next = prev.map((g) =>
        g.id === editingGame.id
          ? {
              ...g,
              name: cleanName,
              shortCode: cleanCode.toUpperCase(),
              category: cleanCat,
            }
          : g
      );
      // Sync category list (append new category if created, drop empty ones)
      const activeCats = new Set(
        next.filter((g) => g.id !== DIRECT_STORE_GAME_ID).map((g) => g.category)
      );
      setDraftCategories((cats) => {
        const kept = cats.filter((c) => activeCats.has(c));
        if (!kept.includes(cleanCat) && activeCats.has(cleanCat)) {
          kept.push(cleanCat);
        }
        return kept;
      });
      return next;
    });

    setEditingGame(null);
    setNewGameCategoryDraft('');
  };

  // Build final normalized payload for single-batch Firestore save
  const handleCommitLayout = async () => {
    // 1. Order games by draftCategories order first, preserving intra-category order
    const orderedVisibleGames: DraftGame[] = [];
    draftCategories.forEach((cat) => {
      draftGames
        .filter((g) => g.id !== DIRECT_STORE_GAME_ID && g.category === cat)
        .forEach((g) => orderedVisibleGames.push(g));
    });
    // Append any orphan games not in draftCategories just in case
    draftGames
      .filter(
        (g) =>
          g.id !== DIRECT_STORE_GAME_ID &&
          !orderedVisibleGames.some((o) => o.id === g.id)
      )
      .forEach((g) => orderedVisibleGames.push(g));

    const directGame = draftGames.find((g) => g.id === DIRECT_STORE_GAME_ID);
    const finalGames: Array<Omit<CatalogGame, 'updatedAt'>> = [
      ...orderedVisibleGames.map((g, idx) => ({
        id: g.id,
        category: g.category.slice(0, 48),
        name: g.name.slice(0, 80),
        shortCode: g.shortCode.slice(0, 6),
        inputLabel: g.inputLabel.slice(0, 80),
        inputPlaceholder: g.inputPlaceholder.slice(0, 100),
        requiresUidCheck: Boolean(g.requiresUidCheck),
        gradientFrom: g.gradientFrom,
        gradientTo: g.gradientTo,
        ...(g.imageUrl ? { imageUrl: g.imageUrl } : {}),
        rules: (g.rules || '').slice(0, 240),
        sortOrder: Math.min(10000, idx * 10),
      })),
      ...(directGame
        ? [
            {
              id: directGame.id,
              category: directGame.category.slice(0, 48),
              name: directGame.name.slice(0, 80),
              shortCode: directGame.shortCode.slice(0, 6),
              inputLabel: directGame.inputLabel.slice(0, 80),
              inputPlaceholder: directGame.inputPlaceholder.slice(0, 100),
              requiresUidCheck: Boolean(directGame.requiresUidCheck),
              gradientFrom: directGame.gradientFrom,
              gradientTo: directGame.gradientTo,
              ...(directGame.imageUrl ? { imageUrl: directGame.imageUrl } : {}),
              rules: (directGame.rules || '').slice(0, 240),
              sortOrder: Math.min(10000, orderedVisibleGames.length * 10),
            },
          ]
        : []),
    ];

    const finalPackages: Array<Omit<CatalogPackage, 'updatedAt'>> = draftProducts.map(
      (p, idx) => ({
        id: p.id,
        gameId: p.gameId,
        name: p.name.slice(0, 80),
        ...(p.englishName ? { englishName: p.englishName.slice(0, 80) } : {}),
        ...(p.sku ? { sku: p.sku.slice(0, 32) } : {}),
        offerBadge: (p.offerBadge || '').slice(0, 32),
        price: Math.max(1, Math.min(50000, p.price)),
        ...(typeof p.originalPrice === 'number' && p.originalPrice > 0
          ? { originalPrice: Math.min(100000, p.originalPrice) }
          : {}),
        costPrice: Math.max(0, Math.min(50000, p.costPrice)),
        inStock: Boolean(p.inStock),
        ...(typeof p.stockCount === 'number'
          ? { stockCount: Math.max(0, Math.min(100000, Math.round(p.stockCount))) }
          : {}),
        ...(p.variants ? { variants: p.variants.slice(0, 160) } : {}),
        ...(p.specLabel ? { specLabel: p.specLabel.slice(0, 80) } : {}),
        ...(p.description ? { description: p.description.slice(0, 1000) } : {}),
        ...(p.images && p.images.length > 0 ? { images: p.images } : {}),
        ...(p.isFlashSale ? { isFlashSale: true } : {}),
        ...(p.isFeatured ? { isFeatured: true } : {}),
        sortOrder: Math.min(10000, idx * 10),
      })
    );

    const finalBanners: Array<Omit<HomeBanner, 'updatedAt'>> = draftBanners.map(
      (b, idx) => ({
        id: b.id,
        title: b.title.slice(0, 80),
        subtitle: (b.subtitle || '').slice(0, 120),
        cta: b.cta.slice(0, 40),
        from: b.from,
        to: b.to,
        ...(b.imageUrl ? { imageUrl: b.imageUrl } : {}),
        targetGameId: b.targetGameId.slice(0, 128),
        sortOrder: Math.min(10000, idx * 10),
      })
    );

    await onSaveLayout({
      games: finalGames,
      packages: finalPackages,
      banners: finalBanners,
      summary: `হোমপেজ সাজানো: ${finalBanners.length} ব্যানার, ${draftCategories.length} ক্যাটাগরি, ${finalPackages.length} প্রোডাক্ট`,
    });
  };

  const visibleProductCount = draftProducts.filter((p) => p.inStock).length;
  const hiddenProductCount = draftProducts.length - visibleProductCount;

  const isDraggingGroup = (g: DragGroup) =>
    activeDrag !== null && isSameGroup(activeDrag.group, g);

  return (
    <div className="space-y-4 pb-24">
      {/* Intro & Controls Bar */}
      <div className="bg-white border border-[#D9E8F7] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EEF6FE] border border-[#CFE3F9] flex items-center justify-center text-[#1472D6] shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#0B2A4A]">
                হোমপেজ ডেমো সাজান (Drag &amp; Slide)
              </h2>
              <p className="text-xs text-[#526A84] mt-0.5 leading-relaxed">
                প্রতিটি কার্ডের <strong className="text-[#0B2A4A]">⋮⋮ হ্যান্ডেল</strong> ধরে
                স্লাইড করে (বা ← → ↑ ↓ বাটনে চাপ দিয়ে) কোন ব্যানার, প্রোডাক্ট ও ক্যাটাগরি
                কোনটার পর কোনটা থাকবে তা সাজিয়ে নিন। অ্যাডমিন ও সাব-অ্যাডমিন—দুজনেই এটি
                এডিট করতে পারবেন।
              </p>
            </div>
          </div>

          {/* Preview Device Toggle */}
          <div className="inline-flex bg-[#EEF6FE] p-1 rounded-xl border border-[#D9E8F7] shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                previewDevice === 'mobile'
                  ? 'bg-white text-[#1472D6] shadow-xs'
                  : 'text-[#526A84] hover:text-[#0B2A4A]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              মোবাইল ডেমো
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                previewDevice === 'desktop'
                  ? 'bg-white text-[#1472D6] shadow-xs'
                  : 'text-[#526A84] hover:text-[#0B2A4A]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              ওয়েব ডেমো
            </button>
          </div>
        </div>

        {/* Section Filter Chips + Save Shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EEF6FE]">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'সম্পূর্ণ হোমপেজ' },
                { id: 'banners', label: `ব্যানার (${draftBanners.length})` },
                {
                  id: 'products',
                  label: `প্রোডাক্ট (${visibleProductCount}/${draftProducts.length})`,
                },
                {
                  id: 'categories',
                  label: `ক্যাটাগরি (${draftCategories.length})`,
                },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFocusFilter(chip.id)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  focusFilter === chip.id
                    ? 'bg-[#1472D6] text-white shadow-xs'
                    : 'bg-[#F5FAFF] text-[#4D6178] border border-[#D9E8F7] hover:border-[#8CC0F2]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isDirty && (
              <button
                type="button"
                onClick={syncFromSource}
                disabled={isProcessing}
                className="min-h-[36px] px-3 rounded-xl border border-[#CFE3F9] bg-white text-[#526A84] hover:text-[#0B2A4A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                রিসেট
              </button>
            )}
            <button
              type="button"
              onClick={handleCommitLayout}
              disabled={isProcessing || !isDirty}
              className={`min-h-[36px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                isDirty
                  ? 'bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white shadow-sm'
                  : 'bg-[#E6F0FB] text-[#526A84]'
              }`}
            >
              {isProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isDirty ? (
                <Save className="w-3.5 h-3.5" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              {isDirty ? 'সেভ ও লাইভ করুন' : 'সব সেভ আছে'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Demo Viewport Frame */}
      <div
        className={`mx-auto transition-all duration-300 ${
          previewDevice === 'mobile'
            ? 'max-w-[440px] rounded-[28px] border-[6px] border-[#0B2A4A] bg-[#F4F8FD] shadow-[0_18px_40px_rgba(11,42,74,0.16)] overflow-hidden'
            : 'w-full rounded-2xl border border-[#CFE3F9] bg-[#F4F8FD] shadow-sm overflow-hidden'
        }`}
      >
        {/* Mock Browser / Phone Top Bar */}
        <div className="bg-[#0B2A4A] text-white px-4 py-2.5 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex gap-1 shrink-0">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              <span className="w-2 h-2 rounded-full bg-amber-300" />
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </span>
            <span className="font-bold truncate text-[#CBE4FF]">
              BlueTopUp · লাইভ হোমপেজ ডেমো
            </span>
          </div>
          <span className="text-[10px] font-semibold text-[#9BC6F5] shrink-0">
            {previewDevice === 'mobile' ? 'মোবাইল ভিউ' : 'ওয়েব ভিউ'}
          </span>
        </div>

        <div className="p-3 sm:p-4 space-y-5">
          {/* 1. BANNERS DEMO */}
          {(focusFilter === 'all' || focusFilter === 'banners') && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-[#0B2A4A]">
                  ১. হোম ব্যানার স্লাইডার (স্লাইড করে সাজান)
                </h3>
                <span className="text-[11px] font-semibold text-[#526A84]">
                  {draftBanners.length}টি ব্যানার
                </span>
              </div>

              <div
                className={`grid gap-2.5 ${
                  previewDevice === 'mobile'
                    ? 'grid-cols-1'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {draftBanners.map((banner, idx) => {
                  const group: DragGroup = { kind: 'banner' };
                  const isSource =
                    isDraggingGroup(group) && activeDrag?.fromIndex === idx;
                  const isTarget =
                    isDraggingGroup(group) &&
                    activeDrag?.overIndex === idx &&
                    activeDrag?.fromIndex !== idx;

                  return (
                    <motion.div
                      layout={!prefersReducedMotion}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      key={banner.id}
                      data-drag-group="banner"
                      data-drag-index={idx}
                      className={`relative rounded-xl overflow-hidden border transition-shadow ${
                        isTarget
                          ? 'drop-slot-pulse scale-[1.015] border-[#1472D6]'
                          : isSource
                            ? 'opacity-40 scale-[0.96] border-dashed border-[#1472D6]'
                            : 'border-[#CFE3F9] shadow-xs'
                      }`}
                    >
                      <div
                        className="p-3 text-white min-h-[92px] flex flex-col justify-between relative"
                        style={{
                          background: `linear-gradient(135deg, ${banner.from}, ${banner.to})`,
                        }}
                      >
                        {banner.imageUrl && (
                          <>
                            <img
                              src={banner.imageUrl}
                              alt={banner.title}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-r from-[#061A33]/90 via-[#0B2A4A]/60 to-[#0B2A4A]/20"
                            />
                          </>
                        )}
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onPointerDown={(e) =>
                                startPointerDrag(e, group, idx, banner.title)
                              }
                              aria-label="ব্যানার ড্র্যাগ করুন"
                              className="w-7 h-7 rounded-lg bg-black/40 hover:bg-black/60 text-white flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
                            >
                              <GripVertical className="w-4 h-4" />
                            </button>
                            <span className="px-2 py-0.5 rounded-md bg-white/90 text-[#0B2A4A] font-mono-num text-[10px] font-extrabold">
                              #{idx + 1}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => applyReorder(group, idx, idx - 1)}
                              aria-label="আগে নিন"
                              className="w-7 h-7 rounded-lg bg-black/40 hover:bg-black/60 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draftBanners.length - 1}
                              onClick={() => applyReorder(group, idx, idx + 1)}
                              aria-label="পরে নিন"
                              className="w-7 h-7 rounded-lg bg-black/40 hover:bg-black/60 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="relative z-10 mt-2">
                          <p className="text-[10px] text-[#CBE4FF] truncate">
                            {banner.subtitle}
                          </p>
                          <p className="text-xs font-extrabold truncate">
                            {banner.title}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. HOMEPAGE PRODUCTS DEMO GRID */}
          {(focusFilter === 'all' || focusFilter === 'products') && (
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#0B2A4A]">
                    ২. সকল প্রোডাক্ট ও টপ-আপ অফার (হোমপেজে যেভাবে দেখাবে)
                  </h3>
                  <p className="text-[11px] text-[#526A84]">
                    দৃশ্যমান: {visibleProductCount}টি · লুকানো: {hiddenProductCount}টি
                  </p>
                </div>
              </div>

              {draftProducts.length === 0 ? (
                <div className="bg-white border border-dashed border-[#CFE3F9] rounded-xl p-6 text-center text-xs text-[#526A84]">
                  এখনও কোনো প্রোডাক্ট নেই। &ldquo;প্যাকেজ ও দাম&rdquo; ট্যাব থেকে প্রোডাক্ট যোগ করুন।
                </div>
              ) : (
                <div
                  className={`grid gap-2.5 ${
                    previewDevice === 'mobile'
                      ? 'grid-cols-2'
                      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                  }`}
                >
                  {draftProducts.map((product, idx) => {
                    const group: DragGroup = { kind: 'product' };
                    const isSource =
                      isDraggingGroup(group) && activeDrag?.fromIndex === idx;
                    const isTarget =
                      isDraggingGroup(group) &&
                      activeDrag?.overIndex === idx &&
                      activeDrag?.fromIndex !== idx;
                    const coverSrc = product.images?.[0] || product.gameImageUrl;
                    const hasDiscount =
                      typeof product.originalPrice === 'number' &&
                      product.originalPrice > product.price;
                    const discountPct = hasDiscount
                      ? Math.round(
                          ((product.originalPrice! - product.price) /
                            product.originalPrice!) *
                            100
                        )
                      : 0;

                    return (
                      <motion.div
                        layout={!prefersReducedMotion}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        key={product.id}
                        data-drag-group="product"
                        data-drag-index={idx}
                        className={`relative bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-shadow ${
                          isTarget
                            ? 'drop-slot-pulse scale-[1.025] border-[#1472D6]'
                            : isSource
                              ? 'opacity-35 scale-[0.95] border-dashed border-[#1472D6]'
                              : product.inStock
                                ? 'border-[#D9E8F7] shadow-xs'
                                : 'border-dashed border-amber-300 opacity-65 bg-amber-50/30'
                        }`}
                      >
                        {/* Top Drag & Index Overlay */}
                        <div className="relative aspect-[4/3] bg-[#EEF6FE] overflow-hidden">
                          {coverSrc ? (
                            <img
                              src={coverSrc}
                              alt={product.name}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <GameTileArt
                              shortCode={product.gameShortCode}
                              from={product.gameGradientFrom}
                              to={product.gameGradientTo}
                              size="sm"
                            />
                          )}

                          <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                            <button
                              type="button"
                              onPointerDown={(e) =>
                                startPointerDrag(e, group, idx, product.name)
                              }
                              aria-label="প্রোডাক্ট ড্র্যাগ করুন"
                              className="w-7 h-7 rounded-lg bg-[#0B2A4A]/80 hover:bg-[#0B2A4A] text-white flex items-center justify-center shadow-xs cursor-grab active:cursor-grabbing touch-none"
                            >
                              <GripVertical className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-1.5 py-0.5 rounded-md bg-white/95 text-[#0B2A4A] font-mono-num text-[10px] font-extrabold shadow-xs">
                              #{idx + 1}
                            </span>
                          </div>

                          {discountPct > 0 && (
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#0F8A4D] text-white font-mono-num text-[10px] font-bold shadow-xs">
                              -{discountPct}%
                            </span>
                          )}

                          {!product.inStock && (
                            <div className="absolute inset-0 bg-[#0B2A4A]/45 flex items-center justify-center pointer-events-none">
                              <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                হোমপেজে লুকানো
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                          <div>
                            <div className="flex items-center gap-1 flex-wrap">
                              {product.isFlashSale && (
                                <span className="text-[9.5px] font-bold text-rose-600 inline-flex items-center gap-0.5">
                                  <Flame className="w-2.5 h-2.5" /> Flash
                                </span>
                              )}
                              {product.isFeatured && (
                                <span className="text-[9.5px] font-bold text-amber-600 inline-flex items-center gap-0.5">
                                  <Sparkles className="w-2.5 h-2.5" /> Featured
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] sm:text-xs font-bold text-[#0B2A4A] line-clamp-2 leading-snug">
                              {product.name}
                            </p>
                            <div className="flex items-baseline gap-1 mt-0.5">
                              <span className="font-mono-num text-xs font-extrabold text-[#1472D6]">
                                ৳{product.price}
                              </span>
                              {hasDiscount && (
                                <span className="font-mono-num text-[10px] text-[#7E93A9] line-through">
                                  ৳{product.originalPrice}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Quick controls */}
                          <div className="pt-1.5 border-t border-[#EEF6FE] flex items-center justify-between gap-1">
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => applyReorder(group, idx, idx - 1)}
                                aria-label="আগে নিন"
                                className="w-6 h-6 rounded-md bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#1472D6] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draftProducts.length - 1}
                                onClick={() => applyReorder(group, idx, idx + 1)}
                                aria-label="পরে নিন"
                                className="w-6 h-6 rounded-md bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#1472D6] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleProductField(product.id, 'isFeatured')
                                }
                                title="ফিচার্ড টগল"
                                className={`w-6 h-6 rounded-md flex items-center justify-center cursor-pointer ${
                                  product.isFeatured
                                    ? 'bg-amber-100 text-amber-600'
                                    : 'bg-[#F5FAFF] text-[#7E93A9] hover:text-amber-600'
                                }`}
                              >
                                <Star
                                  className={`w-3 h-3 ${product.isFeatured ? 'fill-current' : ''}`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleProductField(product.id, 'inStock')}
                                title={
                                  product.inStock
                                    ? 'হোমপেজ থেকে লুকান'
                                    : 'হোমপেজে দেখান'
                                }
                                className={`w-6 h-6 rounded-md flex items-center justify-center cursor-pointer ${
                                  product.inStock
                                    ? 'bg-emerald-50 text-[#0F8A4D]'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {product.inStock ? (
                                  <Eye className="w-3 h-3" />
                                ) : (
                                  <EyeOff className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingProduct({ ...product })}
                                title="দ্রুত এডিট করুন"
                                className="w-6 h-6 rounded-md bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#0B2A4A] flex items-center justify-center cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. CATEGORIES & GAMES DEMO */}
          {(focusFilter === 'all' || focusFilter === 'categories') && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#0B2A4A]">
                    ৩. ক্যাটাগরি ও গেম সাজান (কোনটার পর কোনটা)
                  </h3>
                  <p className="text-[11px] text-[#526A84]">
                    ক্যাটাগরি বক্সটি ↑ ↓ দিয়ে উপরে-নিচে নিন এবং ভেতরের গেমগুলো ← → বা ড্র্যাগ করে সাজান
                  </p>
                </div>
              </div>

              {draftCategories.length === 0 ? (
                <div className="bg-white border border-dashed border-[#CFE3F9] rounded-xl p-6 text-center text-xs text-[#526A84]">
                  কোনো ক্যাটাগরি পাওয়া যায়নি।
                </div>
              ) : (
                <div className="space-y-3">
                  {draftCategories.map((category, catIdx) => {
                    const catGroup: DragGroup = { kind: 'category' };
                    const isCatSource =
                      isDraggingGroup(catGroup) && activeDrag?.fromIndex === catIdx;
                    const isCatTarget =
                      isDraggingGroup(catGroup) &&
                      activeDrag?.overIndex === catIdx &&
                      activeDrag?.fromIndex !== catIdx;

                    const catGames = draftGames.filter(
                      (g) => g.id !== DIRECT_STORE_GAME_ID && g.category === category
                    );
                    const gameGroup: DragGroup = { kind: 'game', category };

                    return (
                      <motion.div
                        layout={!prefersReducedMotion}
                        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        key={category}
                        data-drag-group="category"
                        data-drag-index={catIdx}
                        className={`bg-white rounded-2xl border p-3 transition-shadow ${
                          isCatTarget
                            ? 'drop-slot-pulse border-[#1472D6]'
                            : isCatSource
                              ? 'opacity-40 scale-[0.97] border-dashed border-[#1472D6]'
                              : 'border-[#D9E8F7] shadow-xs'
                        }`}
                      >
                        {/* Category Header */}
                        <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[#EEF6FE]">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onPointerDown={(e) =>
                                startPointerDrag(e, catGroup, catIdx, category)
                              }
                              aria-label="ক্যাটাগরি ড্র্যাগ করুন"
                              className="w-8 h-8 rounded-lg bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#1472D6] flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none"
                            >
                              <GripVertical className="w-4 h-4" />
                            </button>
                            <span className="px-2 py-0.5 rounded-md bg-[#0B2A4A] text-white font-mono-num text-[10px] font-extrabold shrink-0">
                              #{catIdx + 1}
                            </span>
                            <h4 className="text-xs sm:text-sm font-extrabold text-[#0B2A4A] truncate">
                              {category}
                            </h4>
                            <span className="text-[11px] text-[#526A84] shrink-0">
                              ({catGames.length})
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={catIdx === 0}
                              onClick={() =>
                                applyReorder(catGroup, catIdx, catIdx - 1)
                              }
                              aria-label="ক্যাটাগরি উপরে নিন"
                              className="w-7 h-7 rounded-lg bg-[#F5FAFF] border border-[#D9E8F7] text-[#1472D6] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={catIdx === draftCategories.length - 1}
                              onClick={() =>
                                applyReorder(catGroup, catIdx, catIdx + 1)
                              }
                              aria-label="ক্যাটাগরি নিচে নিন"
                              className="w-7 h-7 rounded-lg bg-[#F5FAFF] border border-[#D9E8F7] text-[#1472D6] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCategory({
                                  oldName: category,
                                  newName: category,
                                })
                              }
                              title="ক্যাটাগরির নাম এডিট করুন"
                              className="w-7 h-7 rounded-lg bg-[#EEF6FE] hover:bg-[#DCEBFC] text-[#0B2A4A] flex items-center justify-center cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Games Grid inside Category */}
                        <div
                          className={`grid gap-2 ${
                            previewDevice === 'mobile'
                              ? 'grid-cols-3'
                              : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'
                          }`}
                        >
                          {catGames.map((game, gIdx) => {
                            const isGSource =
                              isDraggingGroup(gameGroup) &&
                              activeDrag?.fromIndex === gIdx;
                            const isGTarget =
                              isDraggingGroup(gameGroup) &&
                              activeDrag?.overIndex === gIdx &&
                              activeDrag?.fromIndex !== gIdx;

                            return (
                              <motion.div
                                layout={!prefersReducedMotion}
                                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                                key={game.id}
                                data-drag-group={groupKey(gameGroup)}
                                data-drag-index={gIdx}
                                className={`bg-[#F8FBFF] rounded-xl border p-1.5 flex flex-col items-center text-center transition-shadow ${
                                  isGTarget
                                    ? 'drop-slot-pulse scale-[1.03] border-[#1472D6] bg-white'
                                    : isGSource
                                      ? 'opacity-35 scale-[0.94] border-dashed border-[#1472D6]'
                                      : 'border-[#E1EFFD]'
                                }`}
                              >
                                <div className="relative w-full aspect-square rounded-lg overflow-hidden bg-[#EEF6FE]">
                                  <GameTileArt
                                    shortCode={game.shortCode}
                                    from={game.gradientFrom}
                                    to={game.gradientTo}
                                    imageUrl={game.imageUrl}
                                    size="sm"
                                  />
                                  <button
                                    type="button"
                                    onPointerDown={(e) =>
                                      startPointerDrag(e, gameGroup, gIdx, game.name)
                                    }
                                    aria-label="গেম ড্র্যাগ করুন"
                                    className="absolute top-1 left-1 w-6 h-6 rounded-md bg-[#0B2A4A]/80 text-white flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
                                  >
                                    <GripVertical className="w-3 h-3" />
                                  </button>
                                  <span className="absolute bottom-1 right-1 px-1 rounded bg-white/95 text-[#0B2A4A] font-mono-num text-[9px] font-extrabold">
                                    #{gIdx + 1}
                                  </span>
                                </div>

                                <p className="mt-1.5 text-[10.5px] font-bold text-[#0B2A4A] line-clamp-1 w-full">
                                  {game.name}
                                </p>

                                <div className="mt-1 w-full flex items-center justify-between gap-0.5">
                                  <button
                                    type="button"
                                    disabled={gIdx === 0}
                                    onClick={() =>
                                      applyReorder(gameGroup, gIdx, gIdx - 1)
                                    }
                                    aria-label="বামে নিন"
                                    className="w-5 h-5 rounded bg-white border border-[#D9E8F7] text-[#1472D6] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowLeft className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingGame({ ...game });
                                      setNewGameCategoryDraft(game.category);
                                    }}
                                    title="গেম এডিট বা ক্যাটাগরি বদলান"
                                    className="w-5 h-5 rounded bg-[#EEF6FE] text-[#0B2A4A] flex items-center justify-center cursor-pointer"
                                  >
                                    <Edit3 className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={gIdx === catGames.length - 1}
                                    onClick={() =>
                                      applyReorder(gameGroup, gIdx, gIdx + 1)
                                    }
                                    aria-label="ডানে নিন"
                                    className="w-5 h-5 rounded bg-white border border-[#D9E8F7] text-[#1472D6] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowRight className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Floating Drag Ghost Pill */}
      <AnimatePresence>
        {activeDrag && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1.05 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
            className="fixed z-[120] pointer-events-none px-3 py-1.5 rounded-xl bg-[#0B2A4A] text-white text-xs font-bold drag-pill-shadow flex items-center gap-1.5 -translate-x-1/2 -translate-y-full"
            style={{ left: activeDrag.x, top: Math.max(24, activeDrag.y - 16) }}
          >
            <GripVertical className="w-3.5 h-3.5 text-[#9BC6F5]" />
            <span className="max-w-[180px] truncate">{activeDrag.label}</span>
            <span className="text-[#9BC6F5] font-mono-num">
              #{activeDrag.overIndex + 1}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Bottom Save Bar when Unsaved Changes Exist */}
      <AnimatePresence>
        {isDirty && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-xl bg-[#0B2A4A] text-white rounded-2xl px-4 py-3 shadow-[0_14px_34px_rgba(11,42,74,0.35)] border border-white/15 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">
                হোমপেজ সাজানো পরিবর্তন হয়েছে
              </p>
              <p className="text-[10.5px] text-[#9BC6F5] truncate">
                সেভ না করলে কাস্টমারদের হোমপেজে দেখাবে না
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={syncFromSource}
                disabled={isProcessing}
                className="touch-press min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleCommitLayout}
                disabled={isProcessing}
                className="touch-press light-sheen-btn min-h-[38px] px-4 rounded-xl bg-[#0F8A4D] hover:bg-[#0B6F3D] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isProcessing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                সেভ ও লাইভ
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick-Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-[100] bg-[#0B2A4A]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyProductEdit}
            className="w-full max-w-md bg-white rounded-2xl border border-[#CFE3F9] shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3.5 bg-[#F5FAFF] border-b border-[#D9E8F7] flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0B2A4A]">
                প্রোডাক্ট দ্রুত এডিট
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#E6F0FB] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#526A84]" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                  প্রোডাক্টের নাম
                </label>
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm font-medium focus:outline-none focus:border-[#1472D6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                    বিক্রয় মূল্য (৳)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    required
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        price: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm font-mono-num font-bold focus:outline-none focus:border-[#1472D6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                    আগের দাম (ঐচ্ছিক ৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={editingProduct.originalPrice ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        originalPrice: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                    placeholder="যেমন: 500"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm font-mono-num focus:outline-none focus:border-[#1472D6]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                  অফার ব্যাজ (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={editingProduct.offerBadge}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      offerBadge: e.target.value,
                    })
                  }
                  placeholder="যেমন: Hot Offer / Best Seller"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm focus:outline-none focus:border-[#1472D6]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      inStock: !editingProduct.inStock,
                    })
                  }
                  className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                    editingProduct.inStock
                      ? 'bg-emerald-50 border-emerald-300 text-[#0F8A4D]'
                      : 'bg-amber-50 border-amber-300 text-amber-800'
                  }`}
                >
                  {editingProduct.inStock ? 'হোমে দৃশ্যমান' : 'লুকানো আছে'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      isFeatured: !editingProduct.isFeatured,
                    })
                  }
                  className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                    editingProduct.isFeatured
                      ? 'bg-amber-100 border-amber-300 text-amber-800'
                      : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
                  }`}
                >
                  {editingProduct.isFeatured ? '★ Featured' : 'Featured নয়'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      isFlashSale: !editingProduct.isFlashSale,
                    })
                  }
                  className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                    editingProduct.isFlashSale
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-[#F5FAFF] border-[#D9E8F7] text-[#526A84]'
                  }`}
                >
                  {editingProduct.isFlashSale ? 'Flash Sale' : 'নরমাল'}
                </button>
              </div>
            </div>
            <div className="px-4 py-3 bg-[#F5FAFF] border-t border-[#D9E8F7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#CFE3F9] bg-white text-xs font-bold text-[#526A84] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-extrabold cursor-pointer"
              >
                ডেমোতে অ্যাপ্লাই করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Rename Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-[100] bg-[#0B2A4A]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyCategoryRename}
            className="w-full max-w-sm bg-white rounded-2xl border border-[#CFE3F9] shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3.5 bg-[#F5FAFF] border-b border-[#D9E8F7] flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0B2A4A]">
                ক্যাটাগরির নাম পরিবর্তন
              </h3>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#E6F0FB] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#526A84]" />
              </button>
            </div>
            <div className="p-4 space-y-2">
              <label className="block text-xs font-bold text-[#0B2A4A]">
                নতুন ক্যাটাগরির নাম
              </label>
              <input
                type="text"
                maxLength={48}
                required
                value={editingCategory.newName}
                onChange={(e) =>
                  setEditingCategory({
                    ...editingCategory,
                    newName: e.target.value,
                  })
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm font-semibold focus:outline-none focus:border-[#1472D6]"
              />
              <p className="text-[11px] text-[#526A84]">
                এই ক্যাটাগরির সব গেম একসাথে নতুন নামে চলে যাবে।
              </p>
            </div>
            <div className="px-4 py-3 bg-[#F5FAFF] border-t border-[#D9E8F7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#CFE3F9] bg-white text-xs font-bold text-[#526A84] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-extrabold cursor-pointer"
              >
                নাম বদলান
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Edit / Move Game Modal */}
      {editingGame && (
        <div className="fixed inset-0 z-[100] bg-[#0B2A4A]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyGameEdit}
            className="w-full max-w-sm bg-white rounded-2xl border border-[#CFE3F9] shadow-xl overflow-hidden"
          >
            <div className="px-4 py-3.5 bg-[#F5FAFF] border-b border-[#D9E8F7] flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0B2A4A]">
                গেম/সার্ভিস এডিট ও ক্যাটাগরি বদল
              </h3>
              <button
                type="button"
                onClick={() => setEditingGame(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#E6F0FB] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#526A84]" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                  নাম
                </label>
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={editingGame.name}
                  onChange={(e) =>
                    setEditingGame({ ...editingGame, name: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm font-semibold focus:outline-none focus:border-[#1472D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                  শর্ট কোড (ছবি না থাকলে দেখাবে)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={editingGame.shortCode}
                  onChange={(e) =>
                    setEditingGame({
                      ...editingGame,
                      shortCode: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm font-mono-num uppercase focus:outline-none focus:border-[#1472D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B2A4A] mb-1">
                  কোন ক্যাটাগরিতে থাকবে? (নতুন নাম লিখলেও হবে)
                </label>
                <input
                  type="text"
                  maxLength={48}
                  list="bluetopup-layout-categories"
                  required
                  value={newGameCategoryDraft}
                  onChange={(e) => setNewGameCategoryDraft(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFE3F9] text-sm focus:outline-none focus:border-[#1472D6]"
                />
                <datalist id="bluetopup-layout-categories">
                  {draftCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>
            <div className="px-4 py-3 bg-[#F5FAFF] border-t border-[#D9E8F7] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingGame(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#CFE3F9] bg-white text-xs font-bold text-[#526A84] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#1472D6] hover:bg-[#0E5CB5] text-white text-xs font-extrabold cursor-pointer"
              >
                আপডেট করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
