import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Check,
  X,
  Trash2,
  Send,
  Copy,
  Sparkles,
  Tag,
  ShieldCheck,
  Package,
  Award,
} from 'lucide-react';
import { AppState, CoachProduct, ProductCategory, RankLetter } from '../types';
import { buildWhatsappOrderUrl, formatFcfa } from '../engine/coachAdminEngine';
import { getEffectiveRankDays } from '../engine/trainingEngine';
import { computeAscensionGateStatus } from '../engine/ascensionQuests';
import { COACH_AVATAR_URL, COACH_NAME } from '../engine/communityEngine';
import { AthleteAvatar } from './AthleteAvatar';
import { playSetCompleteCue, vibrate } from '../utils/audio';

interface ShopViewProps {
  state: AppState;
}

const RANK_ORDER: Record<RankLetter, number> = { E: 0, B: 1, A: 2, S: 3 };

const CATEGORY_TABS: { id: 'all' | ProductCategory; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'packs', label: 'Packs Promo' },
  { id: 'nutrition', label: 'ZEX Nutrition' },
  { id: 'apparel', label: 'Tenues' },
  { id: 'accessories', label: 'Accessoires' },
];

export const ShopView: React.FC<ShopViewProps> = ({ state }) => {
  const [category, setCategory] = useState<'all' | ProductCategory>('all');
  const [selectedProduct, setSelectedProduct] = useState<CoachProduct | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const consecutiveDays = useMemo(
    () => getEffectiveRankDays(state.profile, state.workouts, state.restDays),
    [state.profile, state.workouts, state.restDays]
  );
  const userRank = useMemo(
    () => ({
      current: computeAscensionGateStatus(
        consecutiveDays,
        state.rankDiscipline,
        state.ascensionTrials
      ).effectiveTier,
    }),
    [consecutiveDays, state.rankDiscipline, state.ascensionTrials]
  );

  const getEffectivePrice = (p: CoachProduct): { finalPrice: number; discountPct: number } => {
    if (
      p.rankDiscount &&
      RANK_ORDER[userRank.current.letter] >= RANK_ORDER[p.rankDiscount.minRank]
    ) {
      const discounted = Math.round(p.priceFcfa * (1 - p.rankDiscount.percent / 100));
      return { finalPrice: discounted, discountPct: p.rankDiscount.percent };
    }
    return { finalPrice: p.priceFcfa, discountPct: 0 };
  };

  const featuredProduct = useMemo(
    () => state.shopProducts.find((p) => p.featured && p.inStock) ?? state.shopProducts[0] ?? null,
    [state.shopProducts]
  );

  const filteredProducts = useMemo(() => {
    if (category === 'all') return state.shopProducts;
    return state.shopProducts.filter((p) => p.category === category);
  }, [state.shopProducts, category]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const product = state.shopProducts.find((p) => p.id === id);
        if (!product) return null;
        const { finalPrice } = getEffectivePrice(product);
        return { product: { ...product, priceFcfa: finalPrice }, rawProduct: product, qty };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, state.shopProducts, userRank.current.letter]);

  const totalCartCount = cartItems.reduce((acc, it) => acc + it.qty, 0);
  const totalCartFcfa = cartItems.reduce((acc, it) => acc + it.product.priceFcfa * it.qty, 0);

  const addToCart = (product: CoachProduct, qty = 1) => {
    if (!product.inStock) return;
    vibrate(12);
    playSetCompleteCue();
    setCart((prev) => ({ ...prev, [product.id]: (prev[product.id] ?? 0) + qty }));
    showToast(`${product.name} ajouté au panier`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) => {
      const next = (prev[productId] ?? 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const handleOrderWhatsapp = (items: { product: CoachProduct; qty: number }[]) => {
    if (items.length === 0) return;
    const { url, message } = buildWhatsappOrderUrl(
      state.shopWhatsappPhone,
      items,
      state.profile.name,
      deliveryNote
    );
    navigator.clipboard?.writeText(message).catch(() => {});
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast('Commande prête sur WhatsApp (et copiée)');
  };

  const handleCopyOrder = (items: { product: CoachProduct; qty: number }[]) => {
    if (items.length === 0) return;
    const { message } = buildWhatsappOrderUrl(
      state.shopWhatsappPhone,
      items,
      state.profile.name,
      deliveryNote
    );
    navigator.clipboard?.writeText(message).catch(() => {});
    showToast('Récapitulatif de commande copié !');
  };

  return (
    <div className="space-y-5 pb-20">
      {/* Live Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs shadow-2xl flex items-center gap-1.5 animate-pop-in max-w-[90vw] truncate">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* 1. CLEAN HEADER BAR */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-400">
            ZEX NUTRITION • ZÉRO EXCUSE
          </p>
          <h1 className="font-display text-3xl font-extrabold uppercase text-white leading-none mt-0.5">
            Boutique Coach
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCartOpen(true)}
            className={`relative px-3.5 py-2 rounded-full border text-xs font-extrabold flex items-center gap-1.5 transition ${
              totalCartCount > 0
                ? 'bg-amber-500 text-zinc-950 border-amber-400'
                : 'bg-zinc-900 text-zinc-300 border-zinc-800'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Panier ({totalCartCount})</span>
          </button>
        </div>
      </div>

      {/* 2. FEATURED PROMO HERO CARD (PACK DUO WHEY + CRÉATINE) */}
      {featuredProduct && category === 'all' && (
        <section
          onClick={() => {
            setSelectedProduct(featuredProduct);
            setDetailQty(1);
          }}
          className="cursor-pointer rounded-3xl overflow-hidden bg-gradient-to-br from-amber-500/18 via-[#141418] to-[#101014] border border-amber-500/45 p-4 flex flex-col sm:flex-row items-center gap-4 hover:border-amber-400 transition"
        >
          <div className="w-full sm:w-40 aspect-square rounded-2xl overflow-hidden bg-white shrink-0 border border-white/10 shadow-xl">
            <img
              src={featuredProduct.imageUrl}
              alt={featuredProduct.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0 w-full space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Tag className="w-3 h-3" /> {featuredProduct.badge ?? 'Offre Vedette'}
              </span>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                Sélection Coach ZE
              </span>
            </div>

            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white leading-tight">
                {featuredProduct.name}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{featuredProduct.formatLabel}</p>
            </div>

            <div className="flex items-end justify-between gap-2 pt-1">
              <div>
                {featuredProduct.compareAtFcfa && (
                  <p className="text-xs text-zinc-500 line-through font-bold">
                    {formatFcfa(featuredProduct.compareAtFcfa)}
                  </p>
                )}
                <p className="font-display text-3xl font-extrabold text-amber-400 leading-none">
                  {formatFcfa(getEffectivePrice(featuredProduct).finalPrice)}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  addToCart(featuredProduct, 1);
                }}
                className="px-4 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 active:scale-95 transition"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" /> Panier
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3. CATEGORY FILTER PILLS */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase border shrink-0 transition ${
                active
                  ? 'bg-amber-500/15 border-amber-400 text-amber-300'
                  : 'bg-[#121216] border-zinc-800/90 text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 4. PRODUCT GRID */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-3xl bg-[#111115] border border-zinc-800 p-8 text-center space-y-2">
          <Package className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-zinc-300">Aucun produit dans cette catégorie</p>
          <p className="text-xs text-zinc-500">
            Le Coach peut en ajouter depuis l’Espace Admin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filteredProducts.map((p) => {
            const { finalPrice, discountPct } = getEffectivePrice(p);
            const inCartQty = cart[p.id] ?? 0;

            return (
              <div
                key={p.id}
                onClick={() => {
                  setSelectedProduct(p);
                  setDetailQty(1);
                }}
                className={`cursor-pointer rounded-3xl overflow-hidden bg-[#111115] border flex flex-col transition hover:border-amber-500/45 ${
                  p.inStock ? 'border-zinc-800/90' : 'border-zinc-800/50 opacity-70'
                }`}
              >
                <div className="relative aspect-square bg-zinc-950 overflow-hidden">
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className={`w-full h-full object-cover ${
                      p.category === 'apparel' ? 'object-top' : 'object-center'
                    }`}
                  />
                  {!p.inStock ? (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-zinc-950/90 border border-rose-500/50 text-rose-300 text-[9px] font-black uppercase">
                      Rupture
                    </span>
                  ) : p.badge ? (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-zinc-950/85 border border-amber-400/50 text-amber-300 text-[9px] font-black uppercase">
                      {p.badge}
                    </span>
                  ) : null}

                  {discountPct > 0 && p.inStock && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-emerald-500 text-zinc-950 text-[9px] font-black uppercase">
                      -{discountPct}% Rang {userRank.current.letter}
                    </span>
                  )}
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-white leading-snug line-clamp-2">
                      {p.name}
                    </h3>
                    <p className="text-[10px] text-zinc-400 mt-0.5 truncate">{p.formatLabel}</p>
                  </div>

                  <div className="flex items-end justify-between gap-1.5 pt-1">
                    <div>
                      {(p.compareAtFcfa || discountPct > 0) && (
                        <p className="text-[10px] text-zinc-500 line-through font-bold leading-none">
                          {formatFcfa(p.compareAtFcfa ?? p.priceFcfa)}
                        </p>
                      )}
                      <p className="font-display text-lg sm:text-xl font-extrabold text-amber-400 leading-tight">
                        {formatFcfa(finalPrice)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!p.inStock}
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(p, 1);
                      }}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition active:scale-95 ${
                        !p.inStock
                          ? 'bg-zinc-900 text-zinc-600'
                          : inCartQty > 0
                          ? 'bg-emerald-500 text-zinc-950 font-black text-xs'
                          : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                      }`}
                      aria-label={`Ajouter ${p.name} au panier`}
                    >
                      {inCartQty > 0 ? inCartQty : <Plus className="w-4 h-4 stroke-[2.5]" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. FLOATING CART SUMMARY BAR */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 inset-x-4 max-w-md mx-auto z-30 animate-pop-in">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full py-3.5 px-5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-2xl shadow-amber-500/25 flex items-center justify-between font-extrabold text-xs uppercase tracking-wider"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              Voir mon panier ({totalCartCount})
            </span>
            <span className="font-display text-lg">{formatFcfa(totalCartFcfa)}</span>
          </button>
        </div>
      )}

      {/* ================================================================== */}
      {/* PRODUCT DETAIL SHEET                                               */}
      {/* ================================================================== */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedProduct(null)}
        >
          {(() => {
            const { finalPrice, discountPct } = getEffectivePrice(selectedProduct);
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 animate-pop-in"
              >
                <div className="relative aspect-square max-h-72 w-full bg-zinc-950 overflow-hidden">
                  <img
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    className={`w-full h-full ${
                      selectedProduct.category === 'apparel'
                        ? 'object-cover object-top'
                        : 'object-contain bg-white'
                    }`}
                  />
                  <button
                    onClick={() => setSelectedProduct(null)}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/75 text-white flex items-center justify-center"
                    aria-label="Fermer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  {selectedProduct.badge && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-black uppercase">
                      {selectedProduct.badge}
                    </span>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-2xl font-extrabold uppercase text-white leading-tight">
                        {selectedProduct.name}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {selectedProduct.formatLabel}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {(selectedProduct.compareAtFcfa || discountPct > 0) && (
                        <p className="text-xs text-zinc-500 line-through font-bold">
                          {formatFcfa(selectedProduct.compareAtFcfa ?? selectedProduct.priceFcfa)}
                        </p>
                      )}
                      <p className="font-display text-2xl font-extrabold text-amber-400 leading-none">
                        {formatFcfa(finalPrice)}
                      </p>
                    </div>
                  </div>

                  {selectedProduct.rankDiscount && (
                    <div className="px-3 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs">
                      <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-emerald-200 font-semibold">
                        {discountPct > 0
                          ? `Avantage actif : -${discountPct}% appliqué grâce à ton Rang ${userRank.current.code}`
                          : `Avantage Club : -${selectedProduct.rankDiscount.percent}% dès le Rang ${selectedProduct.rankDiscount.minRank}`}
                      </span>
                    </div>
                  )}

                  {/* Highlights */}
                  {selectedProduct.highlights.length > 0 && (
                    <ul className="space-y-1.5">
                      {selectedProduct.highlights.map((h) => (
                        <li key={h} className="flex items-center gap-2 text-xs text-zinc-200">
                          <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Coach Tip */}
                  {selectedProduct.coachTip && (
                    <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-start gap-2.5">
                      <AthleteAvatar
                        name={COACH_NAME}
                        avatarUrl={COACH_AVATAR_URL}
                        avatarPreset="coach"
                        rankCode="S PRIME"
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Conseil Coach ZE
                        </p>
                        <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">
                          {selectedProduct.coachTip}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Quantity + Order Actions */}
                  {selectedProduct.inStock ? (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-full p-1">
                          <button
                            type="button"
                            onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                            className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-300 flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-extrabold text-white">
                            {detailQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDetailQty((q) => q + 1)}
                            className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-300 flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            addToCart(selectedProduct, detailQty);
                            setSelectedProduct(null);
                          }}
                          className="flex-1 py-3 rounded-full bg-zinc-900 border border-amber-500/50 text-amber-300 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
                        >
                          <ShoppingBag className="w-4 h-4" /> + Panier
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleOrderWhatsapp([
                            { product: { ...selectedProduct, priceFcfa: finalPrice }, qty: detailQty },
                          ])
                        }
                        className="w-full py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition"
                      >
                        <Send className="w-4 h-4" />
                        Commander ({formatFcfa(finalPrice * detailQty)})
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-center text-xs font-bold text-rose-300">
                      Produit temporairement en rupture de stock
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ================================================================== */}
      {/* CART & WHATSAPP ORDER DRAWER                                       */}
      {/* ================================================================== */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden animate-pop-in"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                Mon Panier ({totalCartCount})
              </h3>
              <button
                onClick={() => setCartOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cartItems.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <ShoppingBag className="w-8 h-8 text-zinc-600 mx-auto" />
                  <p className="text-xs font-bold text-zinc-400">Ton panier est vide</p>
                </div>
              ) : (
                <>
                  {cartItems.map(({ product, qty }) => (
                    <div
                      key={product.id}
                      className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center gap-3"
                    >
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-14 h-14 rounded-xl object-cover bg-white shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">
                          {product.name}
                        </p>
                        <p className="text-[11px] font-bold text-amber-400 mt-0.5">
                          {formatFcfa(product.priceFcfa * qty)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => updateCartQty(product.id, -1)}
                          className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center"
                        >
                          {qty === 1 ? (
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="w-5 text-center text-xs font-extrabold text-white">
                          {qty}
                        </span>
                        <button
                          onClick={() => updateCartQty(product.id, 1)}
                          className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <label className="block space-y-1 pt-1">
                    <span className="text-[11px] font-bold text-zinc-400">
                      Quartier / Note de livraison (optionnel)
                    </span>
                    <input
                      type="text"
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Ex: Livraison soir, quartier..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </label>
                </>
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="p-4 border-t border-zinc-800 bg-[#0D0D11] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Total à régler
                  </span>
                  <span className="font-display text-2xl font-extrabold text-amber-400">
                    {formatFcfa(totalCartFcfa)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      handleCopyOrder(cartItems.map((c) => ({ product: c.product, qty: c.qty })))
                    }
                    className="px-3.5 py-3 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" /> Copier
                  </button>
                  <button
                    onClick={() =>
                      handleOrderWhatsapp(
                        cartItems.map((c) => ({ product: c.product, qty: c.qty }))
                      )
                    }
                    className="flex-1 py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" /> Commander sur WhatsApp
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

