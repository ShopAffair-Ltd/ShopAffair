import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ShieldCheck,
  Star,
  Plus,
  Send,
  Pin,
  PackageSearch,
  SlidersHorizontal,
  Share,
  Pencil,
  Trash2,
  Users,
  Ban,
  ShieldOff,
  Store,
  Camera,
  Check,
  Loader2,
  EyeOff,
  Sparkles,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { UserProfile, MarketProduct, TradeVisibility } from '../types';
import { useAuth } from '../context/AuthContext';
import { useAuthModal } from '../context/AuthModalContext';
import { useTrades } from '../context/TradeContext';
import { useMarket } from '../context/MarketContext';
import { useStore } from '../context/StoreContext';
import QrShareModal from './modals/QrShareModal';
import {
  StoreTab,
  WallPost,
  CATEGORY_CHIPS
} from './storeConstants';
import { Avatar, WallPostComponent } from './storeComponents';
import AddProductSheet from './storeAddProductSheet';
import * as wallPostService from '../services/wallPostService';
import type { WallPost as ApiWallPost } from '../services/wallPostService';
import { fetchMyFollowers, StoreFollower } from '../services/followService';
import { chatService } from '../services/chatService';
import { userService } from '../services/userService';
import { uploadImage } from '../services/UploadService';
import { fetchSubscriptionStatus, SubscriptionStatus } from '../services/paymentService';

function mapApiPost(apiPost: ApiWallPost, currentUserId: string): WallPost {
  return {
    id: apiPost.id,
    caption: apiPost.content,
    timestamp: apiPost.createdAt,
    isPinned: apiPost.isPinned,
    likes: apiPost.likesCount,
    likedByMe: apiPost.likedByMe,
    comments: apiPost.comments.map((c) => ({
      id: c.id,
      authorId: c.author.id,
      authorName: c.author.name,
      isSeller: c.author.id === currentUserId,
      content: c.content,
      timestamp: c.createdAt,
      isPending: c.isPending
    }))
  };
}

export default function MyStoreView() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user: activeProfile, updateUser } = useAuth();
  const { openLogin } = useAuthModal();
  const { openStoreUpgrade } = useStore();
  const { deleteTrade, editTrade } = useTrades();
  const { products, addProduct, editProduct, deleteProduct, refresh: refreshMarket } = useMarket();
  const onBack = () => navigate('/');

  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<StoreTab>(
    tabParam === 'wall' || tabParam === 'settings' ? tabParam : 'catalogue'
  );

  useEffect(() => {
    refreshMarket();
  }, [refreshMarket]);

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param === 'wall' || param === 'catalogue' || param === 'settings') {
      setActiveTab(param);
    }
  }, [searchParams]);

  // ---- Wall state -----------------------------------------------------
  const [wallPosts, setWallPosts] = useState<WallPost[]>([]);
  const [wallLoading, setWallLoading] = useState(true);
  const [wallError, setWallError] = useState<string | null>(null);
  const [postDraft, setPostDraft] = useState('');
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // ---- Catalogue state --------------------------------------------------
  const [activeCategoryChip, setActiveCategoryChip] = useState('All');

  // ---- Settings / seller management state --------------------------------
  const [productSheetOpen, setProductSheetOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MarketProduct | null>(null);
  const [keepPrivate, setKeepPrivate] = useState(false);
  const [followers, setFollowers] = useState<StoreFollower[]>([]);
  const [followersLoading, setFollowersLoading] = useState(true);
  const [blockActionId, setBlockActionId] = useState<string | null>(null);

  // ---- Store profile settings form state ---------------------------------
  const [storeNameDraft, setStoreNameDraft] = useState(activeProfile?.storeName || '');
  const [storeCategoryDraft, setStoreCategoryDraft] = useState(activeProfile?.storeCategory || 'Electronics');
  const [storeLocationDraft, setStoreLocationDraft] = useState(activeProfile?.location || 'Nigeria');
  const [storeBioDraft, setStoreBioDraft] = useState(activeProfile?.bio || '');
  const [coverImageDraft, setCoverImageDraft] = useState(activeProfile?.coverImage || '');
  const [storeProfileSaving, setStoreProfileSaving] = useState(false);
  const [storeProfileSaved, setStoreProfileSaved] = useState(false);
  const [storeProfileError, setStoreProfileError] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);

  useEffect(() => {
    if (!activeProfile) return;
    fetchSubscriptionStatus()
      .then(setSubStatus)
      .catch(() => {});
  }, [activeProfile?.id, activeProfile?.isPro, activeProfile?.storePlan]);

  useEffect(() => {
    if (!activeProfile) return;
    setStoreNameDraft(activeProfile.storeName || '');
    setStoreCategoryDraft(activeProfile.storeCategory || 'Electronics');
    setStoreLocationDraft(activeProfile.location || 'Nigeria');
    setStoreBioDraft(activeProfile.bio || '');
    setCoverImageDraft(activeProfile.coverImage || '');
  }, [
    activeProfile?.id,
    activeProfile?.storeName,
    activeProfile?.storeCategory,
    activeProfile?.location,
    activeProfile?.bio,
    activeProfile?.coverImage
  ]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProfile) return;
    setUploadingCover(true);
    setStoreProfileError(null);
    try {
      const url = await uploadImage(file);
      setCoverImageDraft(url);
      const updated = await userService.updateMyStoreProfile({ coverImage: url });
      updateUser({ ...activeProfile, ...updated, coverImage: url });
      setStoreProfileSaved(true);
      setTimeout(() => setStoreProfileSaved(false), 2500);
    } catch {
      setStoreProfileError('Could not upload cover image. Please try again.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveStoreProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    setStoreProfileSaving(true);
    setStoreProfileSaved(false);
    setStoreProfileError(null);
    try {
      const payload = {
        storeName: storeNameDraft.trim(),
        storeCategory: storeCategoryDraft.trim(),
        location: storeLocationDraft.trim(),
        bio: storeBioDraft.trim(),
        ...(coverImageDraft ? { coverImage: coverImageDraft } : {})
      };
      const updated = await userService.updateMyStoreProfile(payload);
      updateUser({ ...activeProfile, ...updated, ...payload });
      setStoreProfileSaved(true);
      setTimeout(() => setStoreProfileSaved(false), 2500);
    } catch {
      setStoreProfileError('Failed to save store profile settings. Please try again.');
    } finally {
      setStoreProfileSaving(false);
    }
  };

  useEffect(() => {
    fetchMyFollowers()
      .then(setFollowers)
      .catch(() => setFollowers([]))
      .finally(() => setFollowersLoading(false));
  }, []);

  const handleToggleBlock = async (follower: StoreFollower) => {
    setBlockActionId(follower.id);
    try {
      if (follower.isBlocked) {
        await chatService.unblockUser(follower.id);
      } else {
        await chatService.blockUser(follower.id);
      }
      setFollowers((prev) =>
        prev.map((f) => (f.id === follower.id ? { ...f, isBlocked: !f.isBlocked } : f))
      );
    } catch {
    } finally {
      setBlockActionId(null);
    }
  };

  useEffect(() => {
    if (!activeProfile) return;
    let cancelled = false;
    setWallLoading(true);
    wallPostService
      .getWallPosts(activeProfile.username)
      .then((posts) => {
        if (cancelled) return;
        setWallPosts(posts.map((p) => mapApiPost(p, activeProfile.id)));
        setWallError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setWallError('Could not load wall posts.');
      })
      .finally(() => {
        if (!cancelled) setWallLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeProfile?.username]);

  const isStoreActive = Boolean(activeProfile?.isPro && !subStatus?.isExpired);

  // Own inventory: real products from this seller (case-insensitive + by sellerId)
  const storeProducts = activeProfile
    ? products.filter(
        (p) =>
          (p.sellerUsername && activeProfile.username && p.sellerUsername.trim().toLowerCase() === activeProfile.username.trim().toLowerCase()) ||
          (p.sellerId && activeProfile.id && p.sellerId === activeProfile.id)
      )
    : [];
  const filteredProducts = storeProducts.filter((p) => {
    if (activeCategoryChip === 'All') return true;
    if (activeCategoryChip === 'Sales Offers') return p.tradeType === 'Supply' || !p.tradeType;
    if (activeCategoryChip === 'Purchase Offers') return p.tradeType === 'Request';
    if (activeCategoryChip === 'Private') return p.visibility === 'PRIVATE' || !isStoreActive;
    return (p.category ?? '').toLowerCase() === activeCategoryChip.toLowerCase();
  });

  const totalSales = storeProducts.reduce((sum, p) => sum + p.salesCount, 0);
  const totalReviews = storeProducts.reduce((sum, p) => sum + p.reviewsCount, 0);
  const avgRating =
    storeProducts.length > 0
      ? (storeProducts.reduce((sum, p) => sum + p.rating, 0) / storeProducts.length).toFixed(1)
      : '0.0';

  const [showStoreQrModal, setShowStoreQrModal] = useState(false);

  // ---- SHARE STORE FUNCTION ----------------------------------------------
  const handleShareStore = () => {
    if (!activeProfile) return;
    setShowStoreQrModal(true);
  };

  // ---- Wall handlers ------------------------------------------------------

  const handleSendPost = async () => {
    if (!isStoreActive) {
      openStoreUpgrade();
      return;
    }
    if (!postDraft.trim() || !activeProfile) return;
    const content = postDraft.trim();
    setPostDraft('');
    try {
      const created = await wallPostService.createWallPost(content);
      setWallPosts((prev) => [mapApiPost(created, activeProfile.id), ...prev]);
    } catch {
      setWallError('Could not publish post. Please try again.');
      setPostDraft(content);
    }
  };

  const toggleLike = async (postId: string) => {
    if (!activeProfile) return;
    setWallPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p
      )
    );
    try {
      const updated = await wallPostService.toggleLike(postId);
      setWallPosts((prev) => prev.map((p) => (p.id === postId ? mapApiPost(updated, activeProfile.id) : p)));
    } catch {
      setWallPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p
        )
      );
    }
  };

  const togglePin = async (postId: string) => {
    if (!activeProfile) return;
    try {
      const updated = await wallPostService.togglePin(postId);
      setWallPosts((prev) => prev.map((p) => (p.id === postId ? mapApiPost(updated, activeProfile.id) : p)));
    } catch {
      setWallError('Could not update pin. Please try again.');
    }
  };

  const handleSendComment = async (postId: string) => {
    if (!isStoreActive) {
      openStoreUpgrade();
      return;
    }
    if (!activeProfile) return;
    const draft = (commentDrafts[postId] || '').trim();
    if (!draft) return;
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    try {
      const updated = await wallPostService.addComment(postId, draft);
      setWallPosts((prev) => prev.map((p) => (p.id === postId ? mapApiPost(updated, activeProfile.id) : p)));
    } catch {
      setWallError('Could not send comment. Please try again.');
      setCommentDrafts((prev) => ({ ...prev, [postId]: draft }));
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeProfile) return;
    try {
      const updated = await wallPostService.deleteComment(commentId);
      setWallPosts((prev) => prev.map((p) => (p.id === updated.id ? mapApiPost(updated, activeProfile.id) : p)));
    } catch {
      setWallError('Could not delete comment. Please try again.');
    }
  };

  // Pinned posts float to the top, most recent otherwise.
  const sortedPosts = [...wallPosts].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const pendingCommentsCount = wallPosts.reduce(
    (acc, p) => acc + (p.comments?.filter((c) => c.isPending).length || 0),
    0
  );

  // ---- Catalogue / Settings product handlers -------------------------------

  const [productActionError, setProductActionError] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  // Guards against duplicate in-flight delete/make-private requests from
  // rapid repeat clicks on the confirmation modal's buttons.
  const [isProductActionPending, setIsProductActionPending] = useState(false);

  const handleAddOrEditProduct = async (
    productInput: Omit<MarketProduct, 'id' | 'sellerUsername' | 'sellerName' | 'rating' | 'salesCount' | 'reviewsCount'>
  ) => {
    setProductActionError(null);
    try {
      if (editingProduct) {
        await editProduct(editingProduct.id, productInput);
      } else {
        await addProduct(productInput);
      }
      setProductSheetOpen(false);
      setEditingProduct(null);
    } catch (err) {
      console.error(err);
      setProductActionError('Could not save product. Please try again.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (isProductActionPending) return;
    setIsProductActionPending(true);
    setProductActionError(null);
    const rawId = id.replace(/^trade:/, '');
    try {
      if (id.startsWith('trade:')) {
        await deleteTrade(rawId);
        await refreshMarket();
      } else {
        await deleteProduct(id);
      }
      setDeleteConfirmId(null);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404 && !id.startsWith('trade:')) {
        try {
          await deleteTrade(rawId);
          await refreshMarket();
          setDeleteConfirmId(null);
          return;
        } catch (tradeErr: unknown) {
          console.error(tradeErr);
          const tradeMsg =
            (tradeErr as { response?: { data?: { message?: string } } })?.response?.data?.message;
          setProductActionError(tradeMsg ?? 'Could not delete trade. Please try again.');
          return;
        } finally {
          setIsProductActionPending(false);
        }
      }
      console.error(err);
      const backendMessage =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setProductActionError(backendMessage ?? 'Could not delete item. Please try again.');
    } finally {
      setIsProductActionPending(false);
    }
  };

  // Alternative to deleting from the catalogue delete popup: hides the
  // product from the open market while keeping it in the seller's own
  // store/catalogue, instead of removing it permanently.
  const handleMakePrivate = async (id: string, nextVisibility: 'PRIVATE' | 'MARKET' = 'PRIVATE') => {
    if (isProductActionPending) return;
    setIsProductActionPending(true);
    setProductActionError(null);
    const rawId = id.replace(/^trade:/, '');
    try {
      if (id.startsWith('trade:')) {
        await editTrade(rawId, {
          visibility: nextVisibility === 'PRIVATE' ? TradeVisibility.PRIVATE : TradeVisibility.MARKET
        });
        await refreshMarket();
      } else {
        await editProduct(id, { visibility: nextVisibility });
      }
      setDeleteConfirmId(null);
    } catch (err: unknown) {
      console.error(err);
      const backendMessage =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setProductActionError(backendMessage ?? 'Could not update item. Please try again.');
    } finally {
      setIsProductActionPending(false);
    }
  };

  const openAddProduct = () => {
    if (!isStoreActive) {
      openStoreUpgrade();
      return;
    }
    setEditingProduct(null);
    setKeepPrivate(false);
    setProductSheetOpen(true);
  };

  const openEditProduct = (product: MarketProduct) => {
    if (!isStoreActive) {
      openStoreUpgrade();
      return;
    }
    if (product.id.startsWith('trade:')) {
      navigate(`/trade/${product.id.replace(/^trade:/, '')}/edit`);
      return;
    }
    setEditingProduct(product);
    setKeepPrivate(product.visibility === 'PRIVATE');
    setProductSheetOpen(true);
  };

  const closeDeleteConfirm = () => {
    if (isProductActionPending) return;
    setDeleteConfirmId(null);
    setProductActionError(null);
  };

  if (!activeProfile || activeProfile.verificationStatus === 'GUEST') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-white space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-purple-50 text-purple-600 flex items-center justify-center text-3xl shadow-sm">
          🏪
        </div>
        <h2 className="text-lg font-display font-bold text-slate-900">Manage Your Store</h2>
        <p className="text-xs font-sans text-slate-500 max-w-xs leading-relaxed">
          Log in with your seller account to manage your catalogue, wall posts, and merchant profile.
        </p>
        <button
          onClick={openLogin}
          className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white font-sans font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white h-full overflow-hidden">
      <div className="px-4 pt-4 pb-3 flex items-center gap-3 border-b border-slate-100 shrink-0">
        <button
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 outline-none"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <span className="block text-[10px] font-sans text-slate-400">Merchant Dashboard</span>
          <span className="text-sm font-sans font-extrabold text-slate-900 truncate block">My Store</span>
        </div>
        <button
          onClick={handleShareStore}
          className="w-9 h-9 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title="Share your store"
        >
          <Share className="w-4 h-4" />
        </button>
      </div>

      <div
        className="flex-1 overflow-y-auto no-scrollbar"
        // Ensure ample clearance for the fixed BottomNav bar plus gesture bar
        // so the last wall post and its reactions/comments are fully visible.
        style={{ paddingBottom: 'max(140px, calc(140px + env(safe-area-inset-bottom, 0px)))' }}
      >
        <div className="relative">
          <div className="h-24 w-full bg-slate-800 relative overflow-hidden">
            {activeProfile.coverImage && (
              <img src={activeProfile.coverImage} alt="Store Cover" className="w-full h-full object-cover opacity-80" />
            )}
          </div>

          <div className="px-4">
            <div className="flex items-end justify-between -mt-8 relative z-10">
              <div className="w-16 h-16 rounded-full bg-white border-4 border-white shadow-md overflow-hidden flex items-center justify-center bg-purple-100 text-purple-600 font-display font-black text-xl">
                {activeProfile.profilePicture ? (
                  <img src={activeProfile.profilePicture} alt={activeProfile.name} className="w-full h-full object-cover" />
                ) : (
                  activeProfile.name.charAt(0).toUpperCase()
                )}
              </div>
              {isStoreActive ? (
                <span className="mb-1 text-[10px] font-sans font-bold px-2.5 py-1 rounded-full bg-green-50 text-green-600 border border-green-200 flex items-center gap-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                  Available
                </span>
              ) : (
                <button
                  type="button"
                  onClick={openStoreUpgrade}
                  className="mb-1 text-[10px] font-sans font-bold px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 flex items-center gap-1 cursor-pointer transition-colors shadow-xs active:scale-95"
                  title="Store plan expired - click to renew"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Closed • Payment Due
                </button>
              )}
            </div>

            <div className="mt-2">
              <h2 className="text-base font-display font-black text-slate-900 flex items-center gap-1.5">
                {activeProfile.storeName || activeProfile.name}
                {activeProfile.verificationStatus === 'VERIFIED' && (
                  <ShieldCheck className="w-4 h-4 text-teal-500 fill-teal-50" />
                )}
              </h2>
              <div className="flex items-center gap-2 mt-1 text-[11px] font-sans text-slate-500">
                <span>{activeProfile.location || 'Nigeria'}</span>
                <span className="w-1 h-1 rounded-full bg-slate-300" />
                <span>{activeProfile.storeCategory || 'Electronics'}</span>
                <button
                  type="button"
                  onClick={openStoreUpgrade}
                  className="px-2.5 py-0.5 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 font-bold flex items-center gap-1 text-[10px] cursor-pointer transition-colors active:scale-95"
                >
                  <Sparkles className="w-2.5 h-2.5 text-orange-500" />
                  {isStoreActive ? `${activeProfile.storePlan || 'Pro Plan'} • Upgrade` : 'Payment Due • Renew'}
                </button>
              </div>

              <p className="text-[12px] font-sans text-slate-500 mt-2 leading-relaxed">
                {activeProfile.bio ||
                  'Your one-stop shop for authentic gadgets, phones, and accessories. Fast delivery across Nigeria. All products come with warranty.'}
              </p>

              <div className="flex items-center gap-2 mt-2 text-[11px] font-sans font-bold text-slate-700">
                <span className="flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {avgRating} ({totalReviews} reviews)
                </span>
                <span className="w-1 h-1 rounded-full bg-slate-300" />
                <span>{totalSales} sales</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 mt-4 border-b border-slate-100 flex items-center gap-5">
          {(['wall', 'catalogue', 'settings'] as StoreTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative pb-2.5 text-xs font-sans cursor-pointer transition-colors outline-none border-0 bg-transparent appearance-none ${activeTab === tab ? 'text-slate-900 font-bold' : 'text-slate-400 font-medium'
                }`}
            >
              {tab === 'wall' ? 'Store Wall' : tab === 'catalogue' ? 'Catalogue' : 'Settings'}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* STORE WALL */}
          {activeTab === 'wall' && (
            <motion.div key="wall" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 mt-3">
              {pendingCommentsCount > 0 && (
                <div className="mb-3 p-2.5 sm:p-3 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-purple-100/40 border border-purple-200/90 rounded-xl flex items-center justify-between gap-2.5 shadow-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
                      <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      <span>{pendingCommentsCount} Pending Customer Engagement{pendingCommentsCount > 1 ? 's' : ''}</span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] font-sans text-purple-800/80 mt-0.5 leading-snug">
                      Your Trial Plan has reached its 5-person engagement limit. Upgrade to unlock all comments and engage up to 1,000 members.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openStoreUpgrade}
                    className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white text-[10px] sm:text-xs font-bold rounded-lg shrink-0 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    Upgrade
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2.5 mb-4">
                <div className="mb-1">
                  <Avatar profile={activeProfile} size={36} />
                </div>
                <textarea
                  rows={1}
                  value={postDraft}
                  onFocus={() => {
                    if (!isStoreActive) {
                      openStoreUpgrade();
                    }
                  }}
                  onClick={() => {
                    if (!isStoreActive) {
                      openStoreUpgrade();
                    }
                  }}
                  onChange={(e) => {
                    if (!isStoreActive) {
                      openStoreUpgrade();
                      return;
                    }
                    setPostDraft(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (!isStoreActive) {
                      e.preventDefault();
                      openStoreUpgrade();
                      return;
                    }
                    // Enter inserts newline by default! Ctrl+Enter or Cmd+Enter submits
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      handleSendPost();
                    }
                  }}
                  placeholder={isStoreActive ? "Share an update with your customers…" : "Renew store plan to post updates…"}
                  className="flex-1 text-[12px] font-sans px-3.5 py-2 min-h-[40px] bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:border-purple-300 focus:bg-white transition-colors placeholder:text-slate-400 resize-none max-h-28 overflow-y-auto leading-normal [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                />
                <button
                  onClick={isStoreActive ? handleSendPost : openStoreUpgrade}
                  disabled={isStoreActive && !postDraft.trim()}
                  className="w-10 h-10 rounded-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-200 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors outline-none shadow-sm shadow-orange-200 disabled:shadow-none mb-0.5"
                >
                  <Send className="w-4 h-4 -ml-0.5" />
                </button>
              </div>

              {wallError && (
                <div className="mb-3 p-2.5 bg-red-50 text-red-700 rounded-lg border border-red-100 text-[11px] font-sans font-semibold">
                  {wallError}
                </div>
              )}

              {wallLoading ? (
                <p className="text-[11px] font-sans text-slate-400 text-center mt-6">Loading wall posts…</p>
              ) : (
                <div className="space-y-3 pb-12">
                  {sortedPosts.map((post) => (
                    <WallPostComponent
                      key={post.id}
                      post={post}
                      profile={activeProfile}
                      onToggleLike={toggleLike}
                      onTogglePin={togglePin}
                      onToggleComments={(postId) => setOpenCommentsFor(openCommentsFor === postId ? null : postId)}
                      onSendComment={handleSendComment}
                      onDeleteComment={handleDeleteComment}
                      onCommentInputFocus={() => {
                        if (!isStoreActive) openStoreUpgrade();
                      }}
                      currentUserId={activeProfile.id}
                      openCommentsFor={openCommentsFor}
                      commentDrafts={commentDrafts}
                      setCommentDrafts={setCommentDrafts}
                    />
                  ))}
                  {sortedPosts.length === 0 && (
                    <p className="text-[11px] font-sans text-slate-400 text-center mt-6">No posts yet. Share an update above.</p>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* CATALOGUE */}
          {activeTab === 'catalogue' && (
            <motion.div key="catalogue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3">
              <div className="px-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-3">
                {['All', 'Sales Offers', 'Purchase Offers', 'Private', ...CATEGORY_CHIPS.filter((c) => c !== 'All')].map((chip) => (
                  <button
                    key={chip}
                    onClick={() => setActiveCategoryChip(chip)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-sans font-bold cursor-pointer outline-none border ${activeCategoryChip === chip
                      ? 'bg-orange-50 text-orange-500 border-orange-200'
                      : 'bg-white text-slate-500 border-slate-200'
                      }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Information card for store owners who haven't registered or upgraded */}
              {!isStoreActive && (
                <div className="mx-4 mb-2.5 p-2.5 sm:p-3 bg-gradient-to-r from-amber-50 via-orange-50/50 to-amber-50 border border-amber-200/90 rounded-xl flex items-center justify-between gap-2.5 text-left shadow-xs">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      Your store catalog is only visible to you.
                    </p>
                    <p className="text-[10px] sm:text-[11px] font-sans text-amber-900/80 mt-0.5 font-medium leading-snug">
                      Upgrade your account to make your products visible to customers and other users.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openStoreUpgrade}
                    className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white text-[10px] sm:text-xs font-bold rounded-lg shrink-0 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    Upgrade
                  </button>
                </div>
              )}

              <div className="px-4 grid grid-cols-2 gap-2">
                <button
                  onClick={openAddProduct}
                  className="aspect-square rounded-xl border-2 border-dashed border-slate-200 hover:border-purple-300 hover:bg-purple-50/40 flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-purple-500 transition-colors cursor-pointer outline-none"
                >
                  <Plus className="w-5 h-5" />
                  <span className="text-[10px] font-sans font-bold">Add Product</span>
                </button>

                {filteredProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className={`bg-white border rounded-xl overflow-hidden group relative ${
                      prod.visibility === 'PRIVATE' || !isStoreActive
                        ? 'border-amber-300 ring-1 ring-amber-200/70'
                        : 'border-slate-100'
                    }`}
                  >
                    <div className="aspect-square w-full bg-slate-50 relative overflow-hidden">
                      <img src={prod.image} alt={prod.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      <div className="absolute top-1.5 left-1.5 flex flex-col gap-1 items-start">
                        {(prod.visibility === 'PRIVATE' || !isStoreActive) && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[8px] font-sans font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-sm shrink-0">
                            <EyeOff className="w-2.5 h-2.5" />
                            Private
                          </span>
                        )}
                        {prod.visibility === 'STORE' && isStoreActive && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-600/90 text-white text-[8px] font-sans font-bold uppercase tracking-wider shadow-sm">
                            My Store Only
                          </span>
                        )}
                        {prod.tradeType === 'Request' ? (
                          <span className="px-1.5 py-0.5 rounded bg-purple-600/90 text-white text-[8px] font-sans font-bold uppercase tracking-wider shadow-sm">
                            Purchase Offer
                          </span>
                        ) : prod.tradeType === 'Supply' ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[8px] font-sans font-bold uppercase tracking-wider shadow-sm">
                            Sales Offer
                          </span>
                        ) : null}
                      </div>
                      <div className="absolute top-1.5 right-1.5 flex gap-1">
                        <button
                          onClick={() => openEditProduct(prod)}
                          className="w-6 h-6 rounded-full bg-white/90 backdrop-blur-sm border border-slate-100 flex items-center justify-center text-slate-500 hover:text-purple-600 cursor-pointer outline-none shadow-sm"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        {/* MS4 FIX: Delete shows popup with two choices */}
                        <button
                          onClick={() => setDeleteConfirmId(prod.id)}
                          className="w-6 h-6 rounded-full bg-white/90 backdrop-blur-sm border border-slate-100 flex items-center justify-center text-slate-500 hover:text-rose-600 cursor-pointer outline-none shadow-sm"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="p-2 relative">
                      <h4 className="text-[10px] font-sans font-bold text-slate-800 line-clamp-1">{prod.title}</h4>
                      <div className="flex items-center gap-1 text-[9px] font-sans text-slate-400 mt-0.5">
                        <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
                        {prod.rating} · {
                          !isStoreActive
                            ? 'Private (Only visible to you)'
                            : prod.visibility === 'PRIVATE'
                            ? 'Private (only you)'
                            : 'Open Market'
                        }
                      </div>
                      <p className="text-[10px] font-sans font-extrabold text-slate-800 mt-0.5">₦{prod.price.toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>

              {filteredProducts.length === 0 && (
                <p className="text-[11px] font-sans text-slate-400 text-center mt-6 px-4">No products listed yet.</p>
              )}
            </motion.div>
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <motion.div key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 mt-3 space-y-3">
              {/* STORE PLAN & CAPACITY CARD (Voluntary upgrade / plan management in Settings) */}
              {(() => {
                const planName = activeProfile.storePlan === 'TRIAL'
                  ? 'Trial Plan'
                  : activeProfile.storePlan === 'STARTER'
                  ? 'Standard Plan'
                  : activeProfile.storePlan
                  ? `${activeProfile.storePlan} Plan`
                  : activeProfile.isPro
                  ? 'Standard Plan'
                  : 'Free Store';

                const planCapacity = activeProfile.storePlan === 'TRIAL'
                  ? '5 customer engagement slots'
                  : '1,000 members (expandable to 50,000)';

                return (
                  <div className={`p-3 sm:p-3.5 border rounded-xl shadow-xs space-y-2.5 ${
                    !isStoreActive
                      ? 'bg-gradient-to-br from-amber-50 via-orange-50/50 to-amber-50 border-amber-200/90'
                      : 'bg-gradient-to-br from-purple-50 via-indigo-50/40 to-purple-100/30 border-purple-200/90'
                  }`}>
                    {/* Header Row: Icon + Title + Status Badge + Action Button */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-white flex items-center justify-center shrink-0 shadow-xs ${
                          !isStoreActive ? 'bg-amber-500' : 'bg-purple-600'
                        }`}>
                          {!isStoreActive ? <AlertCircle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {!isStoreActive ? 'Store Plan Expired' : 'Store Plan & Capacity'}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-extrabold uppercase tracking-wide shrink-0 ${
                            !isStoreActive ? 'bg-red-500 text-white' : 'bg-purple-600 text-white'
                          }`}>
                            {!isStoreActive ? 'Renewal Due' : planName}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={openStoreUpgrade}
                        className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white text-[11px] font-bold rounded-lg transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1"
                      >
                        {!isStoreActive ? (
                          <>
                            <RefreshCw className="w-3 h-3" />
                            <span>Renew Plan</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3" />
                            <span>Change Plan</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Explanatory Description full-width so it never wraps awkwardly */}
                    <p className="text-[11px] font-sans text-slate-600 leading-snug">
                      {!isStoreActive
                        ? 'Your merchant subscription has expired. Renew your plan to restore member capacity and keep your items active on the Open Market.'
                        : `Current Capacity: ${planCapacity}. Catalogue and store wall active on the Open Market.`}
                    </p>

                    {pendingCommentsCount > 0 && (
                      <div className="p-2 bg-amber-100/70 border border-amber-200 rounded-lg flex items-center justify-between text-[10px] text-amber-900 gap-2">
                        <span className="truncate"><strong>{pendingCommentsCount} pending engagement{pendingCommentsCount > 1 ? 's' : ''}</strong> waiting to be unlocked.</span>
                        <button
                          type="button"
                          onClick={openStoreUpgrade}
                          className="font-bold underline text-purple-700 hover:text-purple-900 shrink-0 cursor-pointer"
                        >
                          Upgrade Now
                        </button>
                      </div>
                    )}

                    <div className="pt-1.5 border-t border-slate-200/60 flex items-center justify-between text-[9px] text-slate-500 font-sans">
                      <span>Standard: ₦3,500/mo (1,000 members • Promo credits apply) • Trial: ₦499.9/mo</span>
                    </div>
                  </div>
                );
              })()}

              {/* Store Profile & Branding */}
              <form onSubmit={handleSaveStoreProfile} className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Store className="w-3.5 h-3.5 text-purple-600" />
                    <span className="text-[10px] font-sans font-bold text-slate-600 uppercase tracking-wide">
                      Store Profile & Branding
                    </span>
                  </div>
                  {storeProfileSaved && (
                    <span className="text-[10px] font-sans font-bold text-emerald-600 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Saved
                    </span>
                  )}
                </div>

                {storeProfileError && (
                  <div className="p-2.5 bg-red-50 text-red-700 rounded-lg border border-red-100 text-[11px] font-sans font-semibold">
                    {storeProfileError}
                  </div>
                )}

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[10px] font-sans font-bold text-slate-400 uppercase mb-1">
                      Cover Banner
                    </label>
                    <div className="flex items-center gap-2.5">
                      <div className="h-12 w-24 rounded-lg bg-slate-800 overflow-hidden shrink-0 border border-slate-200">
                        {coverImageDraft && (
                          <img src={coverImageDraft} alt="Cover preview" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        disabled={uploadingCover}
                        className="px-3 py-2 bg-white border border-slate-200 hover:border-purple-300 rounded-lg text-[11px] font-sans font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {uploadingCover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5 text-purple-600" />}
                        {uploadingCover ? 'Uploading...' : 'Change Cover'}
                      </button>
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleCoverUpload}
                        className="hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-sans font-bold text-slate-400 uppercase mb-1">
                      Store Name
                    </label>
                    <input
                      type="text"
                      value={storeNameDraft}
                      onChange={(e) => setStoreNameDraft(e.target.value)}
                      placeholder={activeProfile.name}
                      maxLength={100}
                      className="w-full text-xs font-sans px-3 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:border-purple-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-sans font-bold text-slate-400 uppercase mb-1">
                        Category
                      </label>
                      <select
                        value={storeCategoryDraft}
                        onChange={(e) => setStoreCategoryDraft(e.target.value)}
                        className="w-full text-xs font-sans px-2.5 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:border-purple-400"
                      >
                        {CATEGORY_CHIPS.filter((c) => c !== 'All').map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-sans font-bold text-slate-400 uppercase mb-1">
                        Location
                      </label>
                      <input
                        type="text"
                        value={storeLocationDraft}
                        onChange={(e) => setStoreLocationDraft(e.target.value)}
                        placeholder="e.g. Lagos, Nigeria"
                        maxLength={120}
                        className="w-full text-xs font-sans px-3 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-sans font-bold text-slate-400 uppercase mb-1">
                      Store Bio
                    </label>
                    <textarea
                      value={storeBioDraft}
                      onChange={(e) => setStoreBioDraft(e.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder="Describe what you sell, delivery times, and warranty..."
                      className="w-full text-xs font-sans px-3 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:border-purple-400 resize-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={storeProfileSaving}
                  className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-sans font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {storeProfileSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  {storeProfileSaving ? 'Saving Store Settings...' : 'Save Store Profile'}
                </button>
              </form>

              <button
                onClick={openAddProduct}
                className="w-full flex items-center gap-3 p-3 bg-slate-50 border border-slate-100 rounded-xl hover:bg-purple-50/40 hover:border-purple-200 transition-colors cursor-pointer outline-none text-left"
              >
                <div className="w-9 h-9 rounded-full bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500 shrink-0">
                  <Plus className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-sans font-bold text-slate-800">Add Product</span>
                  <span className="block text-[10px] font-sans text-slate-400">List a new item in your catalogue</span>
                </div>
              </button>

              <div className="bg-slate-50 border border-slate-100 rounded-xl overflow-hidden">
                <div className="px-3 pt-3 pb-1 flex items-center gap-2">
                  <PackageSearch className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[10px] font-sans font-bold text-slate-400 uppercase tracking-wide">
                    Inventory Management
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {storeProducts.map((prod) => (
                    <div key={prod.id} className="flex items-center gap-2.5 px-3 py-2.5">
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-white border border-slate-100 shrink-0">
                        <img src={prod.image} alt={prod.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-sans font-bold text-slate-800 truncate">{prod.title}</span>
                          {prod.visibility === 'PRIVATE' && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-200 text-[8px] font-sans font-extrabold uppercase flex items-center gap-0.5 shrink-0">
                              <EyeOff className="w-2.5 h-2.5" /> Private
                            </span>
                          )}
                          {prod.visibility === 'STORE' && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 border border-indigo-100 text-[8px] font-sans font-bold uppercase shrink-0">
                              My Store
                            </span>
                          )}
                          {prod.tradeType === 'Request' ? (
                            <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-600 border border-purple-100 text-[8px] font-sans font-bold uppercase shrink-0">
                              Purchase Offer
                            </span>
                          ) : prod.tradeType === 'Supply' ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 border border-emerald-100 text-[8px] font-sans font-bold uppercase shrink-0">
                              Sales Offer
                            </span>
                          ) : null}
                        </div>
                        <span className="block text-[9px] font-sans text-slate-400">₦{prod.price.toLocaleString()} · {prod.condition}</span>
                      </div>
                      <button
                        onClick={() => openEditProduct(prod)}
                        className="w-7 h-7 rounded-full bg-white border border-slate-100 flex items-center justify-center text-slate-500 hover:text-purple-600 cursor-pointer outline-none shrink-0"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(prod.id)}
                        className="w-7 h-7 rounded-full bg-white border border-slate-100 flex items-center justify-center text-slate-500 hover:text-rose-600 cursor-pointer outline-none shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {storeProducts.length === 0 && (
                    <p className="text-[11px] font-sans text-slate-400 text-center py-4">No products yet.</p>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-xl overflow-hidden">
                <div className="px-3 pt-3 pb-1 flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[10px] font-sans font-bold text-slate-400 uppercase tracking-wide">
                    Followers ({followers.length})
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {followersLoading ? (
                    <p className="text-[11px] font-sans text-slate-400 text-center py-4">Loading followers...</p>
                  ) : followers.length === 0 ? (
                    <p className="text-[11px] font-sans text-slate-400 text-center py-4">No followers yet.</p>
                  ) : (
                    followers.map((f) => (
                      <div key={f.id} className="flex items-center gap-2.5 px-3 py-2.5">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-white font-sans font-bold text-xs shrink-0 overflow-hidden"
                          style={{ backgroundColor: f.avatarColor ?? '#7C3AED' }}
                        >
                          {f.profilePicture ? (
                            <img src={f.profilePicture} alt="" className="w-full h-full object-cover" />
                          ) : (
                            f.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-[11px] font-sans font-bold text-slate-800 truncate">@{f.username}</span>
                          <span className="block text-[9px] font-sans text-slate-400">{f.name}</span>
                        </div>
                        <button
                          onClick={() => handleToggleBlock(f)}
                          disabled={blockActionId === f.id}
                          title={f.isBlocked ? 'Unblock from store chat' : 'Block from store chat'}
                          className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer outline-none shrink-0 disabled:opacity-50 transition-colors ${f.isBlocked
                            ? 'bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100'
                            : 'bg-white border-slate-100 text-slate-500 hover:text-rose-600'
                            }`}
                        >
                          {f.isBlocked ? <ShieldOff className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                <div className="flex items-center gap-2 mb-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[10px] font-sans font-bold text-slate-400 uppercase tracking-wide">
                    Publishing Options
                  </span>
                </div>
                <p className="text-[10px] font-sans text-slate-500 leading-relaxed">
                  Choose where new products appear when you add them — Open Market, My Store, or kept private —
                  from the Add Product screen. Product images can be updated any time via Edit on a listing above.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {productSheetOpen && (
          <AddProductSheet
            editingProduct={editingProduct}
            keepPrivate={keepPrivate}
            setKeepPrivate={setKeepPrivate}
            submitError={productActionError}
            onClose={() => {
              setProductSheetOpen(false);
              setEditingProduct(null);
            }}
            onSubmit={handleAddOrEditProduct}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteConfirmId && (() => {
          const targetProd = storeProducts.find((p) => p.id === deleteConfirmId);
          if (!targetProd) return null;
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6"
              onClick={closeDeleteConfirm}
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-2xl p-5 w-full max-w-xs shadow-xl"
              >
                <h3 className="text-sm font-display font-bold text-slate-900 mb-1">What would you like to do?</h3>
                <p className="text-[11px] font-sans text-slate-500 mb-4">"{targetProd.title}"</p>
                {productActionError && (
                  <p className="text-[11px] font-sans text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 mb-3">
                    {productActionError}
                  </p>
                )}
                <div className="space-y-2">
                  <button
                    onClick={() =>
                      handleMakePrivate(
                        targetProd.id,
                        targetProd.visibility === 'PRIVATE' ? 'MARKET' : 'PRIVATE'
                      )
                    }
                    disabled={isProductActionPending}
                    className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-sans font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isProductActionPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {targetProd.visibility === 'PRIVATE'
                      ? 'Make Public (show on Open Market)'
                      : 'Make Private (only you can see)'}
                  </button>
                  <button
                    onClick={() => handleDeleteProduct(targetProd.id)}
                    disabled={isProductActionPending}
                    className="w-full py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-sans font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isProductActionPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Delete Trade Permanently
                  </button>
                  <button
                    onClick={closeDeleteConfirm}
                    disabled={isProductActionPending}
                    className="w-full py-2 text-slate-400 font-sans text-xs cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {activeProfile && (
        <QrShareModal
          isOpen={showStoreQrModal}
          onClose={() => setShowStoreQrModal(false)}
          kind="store"
          title={activeProfile.storeName || `${activeProfile.name}'s Store`}
          subtitle={`@${activeProfile.username}`}
          url={`${window.location.origin}/store/${activeProfile.id}`}
          imageUrl={activeProfile.coverImage || activeProfile.profilePicture}
        />
      )}
    </div>
  );
}