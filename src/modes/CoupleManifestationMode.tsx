import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Plus,
  Link2,
  Lock,
  Globe,
  Copy,
  Check,
  Eye,
  EyeOff,
  ArrowRight,
  Flame,
  Users,
} from 'lucide-react';
import { useSankalpa } from '../context/SankalpaContext';
import { LIFE_CHAPTERS } from '../data/seedData';
import { LifeChapter, ManifestationItem, PriorityTag } from '../types';
import {
  formatINR,
  getTotalPodFunded,
  isCoupleVisibleFulfilled,
  smartParseProductUrl,
} from '../utils/auspicious';
import { ItemIcon } from '../components/Motifs';
import { NativeDialog } from '../components/NativeDialog';

interface CoupleManifestationModeProps {
  onGoToGuestPatrika: () => void;
}

const DEMO_URLS = [
  { label: 'Amazon', url: 'https://www.amazon.in/dp/delonghi-dedica-espresso' },
  { label: 'Flipkart', url: 'https://www.flipkart.com/marshall-acton-iii-speaker' },
  { label: 'IKEA', url: 'https://www.ikea.com/in/en/p/stockholm-brass-lamp' },
  { label: 'MakeMyTrip', url: 'https://www.makemytrip.com/hotels/ubud-private-pool-villa' },
];

export const CoupleManifestationMode: React.FC<CoupleManifestationModeProps> = ({
  onGoToGuestPatrika,
}) => {
  const { state, addManifestation, togglePublishToPatrika, toggleWeddingMode, showToast } =
    useSankalpa();

  const [selectedChapter, setSelectedChapter] = useState<LifeChapter | 'All'>('All');
  const [quickUrl, setQuickUrl] = useState('');
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [formUrl, setFormUrl] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formStore, setFormStore] = useState<ManifestationItem['sourceStore']>('Amazon');
  const [formPrice, setFormPrice] = useState('4501');
  const [formChapter, setFormChapter] = useState<LifeChapter>('First Kitchen');
  const [formPriority, setFormPriority] = useState<PriorityTag>('Must-Have');
  const [formStoryNote, setFormStoryNote] = useState('');
  const [formPublished, setFormPublished] = useState(true);
  const [formAllowPod, setFormAllowPod] = useState(false);
  const [formIcon, setFormIcon] = useState<ManifestationItem['accentIcon']>('sparkles');
  const [formError, setFormError] = useState('');

  const publishedCount = state.items.filter((i) => i.publishedToPatrika).length;
  const illuminatedCount = state.items.filter((i) => isCoupleVisibleFulfilled(i)).length;

  const applySmartAutoFill = (urlToParse: string) => {
    const parsed = smartParseProductUrl(urlToParse);
    if (!parsed) return;
    setFormUrl(urlToParse);
    setFormTitle(parsed.title);
    setFormBrand(parsed.brand);
    setFormStore(parsed.sourceStore);
    setFormPrice(String(parsed.price));
    setFormChapter(parsed.chapter);
    setFormPriority(parsed.priority);
    setFormStoryNote(parsed.storyNote);
    setFormAllowPod(parsed.allowGroupPod);
    setFormIcon(parsed.accentIcon);
    setFormError('');
  };

  const openCreatorWithUrl = (urlVal: string) => {
    if (urlVal.trim()) {
      applySmartAutoFill(urlVal);
    } else {
      setFormUrl('');
      setFormTitle('');
      setFormBrand('');
      setFormPrice('3101');
      setFormStoryNote('');
      setFormError('');
    }
    setCreatorOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return setFormError('Enter a title.');
    const numericPrice = Number(formPrice);
    if (!numericPrice || numericPrice < 101) return setFormError('Enter valid price.');
    if (!formStoryNote.trim()) return setFormError('Add a short story note.');

    addManifestation({
      title: formTitle.trim(),
      brand: formBrand.trim() || formStore,
      sourceStore: formStore,
      productUrl: formUrl.trim() || 'https://sankalpa.wed/wish',
      price: Math.round(numericPrice),
      chapter: formChapter,
      priority: formPriority,
      storyNote: formStoryNote.trim(),
      publishedToPatrika: formPublished,
      allowGroupPod: formAllowPod || numericPrice >= 12000,
      accentIcon: formIcon,
    });
    setCreatorOpen(false);
    setQuickUrl('');
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(state.profile.shareableSlug);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    showToast('Patrika Link Copied');
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const visibleItems =
    selectedChapter === 'All'
      ? state.items
      : state.items.filter((i) => i.chapter === selectedChapter);

  return (
    <div className="space-y-6">
      {/* Compact Couple Header & Wedding Mode Toggle */}
      <section className="rounded-3xl silk-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
              My Dreams
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                state.profile.weddingModeUnlocked
                  ? 'bg-[#3E6B48]/15 text-[#3E6B48] dark:text-[#8CD19B]'
                  : 'bg-[#625347]/15 text-[#625347] dark:text-[#C5B7A6]'
              }`}
            >
              {state.profile.weddingModeUnlocked ? 'Patrika Live' : 'Private'}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold text-[#625347] dark:text-[#C5B7A6]">
            <span>{state.items.length} Saved</span>
            <span>•</span>
            <span className="text-[#1B5E63] dark:text-[#7CD7DC]">{publishedCount} Published</span>
            <span>•</span>
            <span className="text-[#B57210] dark:text-[#F6B93B]">{illuminatedCount} Lit</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.profile.weddingModeUnlocked && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-[#D4AF37]/40 bg-[#FAF6F0] dark:bg-[#1E1916] cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#3E6B48]" /> : <Copy className="w-3.5 h-3.5 text-[#E59A24]" />}
              {copiedLink ? 'Copied' : 'Copy Link'}
            </button>
          )}
          <button
            type="button"
            onClick={toggleWeddingMode}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              state.profile.weddingModeUnlocked
                ? 'border border-[#C83E2B]/40 text-[#C83E2B] dark:text-[#F28B7D]'
                : 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white'
            }`}
          >
            {state.profile.weddingModeUnlocked ? (
              <>
                <Lock className="w-3.5 h-3.5" /> Pause Patrika
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5" /> Unlock Patrika
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onGoToGuestPatrika}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1B5E63] text-white cursor-pointer"
          >
            Preview <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Quick Paste Creator Bar */}
      <section className="rounded-2xl silk-card p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Link2 className="w-4 h-4 text-[#625347] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
            placeholder="Paste Amazon, Flipkart, IKEA or MakeMyTrip link..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {DEMO_URLS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => openCreatorWithUrl(s.url)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#E59A24]/12 text-[#8F590A] dark:text-[#F6B93B] border border-[#D4AF37]/30 cursor-pointer"
            >
              +{s.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => openCreatorWithUrl(quickUrl)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Dream
          </button>
        </div>
      </section>

      {/* Chapter Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', ...LIFE_CHAPTERS.map((c) => c.id)] as const).map((chap) => (
          <button
            key={chap}
            type="button"
            onClick={() => setSelectedChapter(chap)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
              selectedChapter === chap
                ? 'bg-[#241C16] dark:bg-[#E59A24] text-white dark:text-[#1E1916]'
                : 'silk-card text-[#625347] dark:text-[#C5B7A6]'
            }`}
          >
            {chap === 'All' ? `All (${state.items.length})` : chap}
          </button>
        ))}
      </div>

      {/* Compact Lantern Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {visibleItems.map((item) => {
          const fulfilled = isCoupleVisibleFulfilled(item);
          const podFunded = getTotalPodFunded(item);
          const podPct = Math.min(100, Math.round((podFunded / item.price) * 100));

          return (
            <motion.article
              key={item.id}
              layout
              className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${
                fulfilled
                  ? 'bg-gradient-to-b from-[#FFF8E8] to-[#FFFDF9] dark:from-[#2E2419] dark:to-[#241E1A] border border-[#E59A24]/65 marigold-glow'
                  : 'silk-card lantern-soft-glow'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                        fulfilled
                          ? 'bg-gradient-to-br from-[#E59A24] to-[#C83E2B] text-white border-[#E59A24]'
                          : 'bg-[#FAF6F0] dark:bg-[#1E1916] text-[#C83E2B] dark:text-[#F6B93B] border-[#D4AF37]/35'
                      }`}
                    >
                      <ItemIcon icon={item.accentIcon} className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold text-[#241C16] dark:text-[#F8F1E7]">
                        {formatINR(item.price)}
                      </div>
                      <div className="text-[10px] font-semibold text-[#625347] dark:text-[#C5B7A6]">
                        {item.chapter}
                      </div>
                    </div>
                  </div>

                  {fulfilled ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#3E6B48] text-white">
                      <Flame className="w-3 h-3 text-[#F6B93B]" /> Lit
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E59A24]/15 text-[#9C610C] dark:text-[#F6B93B]">
                      {item.priority}
                    </span>
                  )}
                </div>

                <h3 className="font-serif-display text-base font-bold text-[#241C16] dark:text-[#F8F1E7] leading-snug">
                  {item.title}
                </h3>

                <p className="text-xs italic text-[#625347] dark:text-[#C5B7A6] line-clamp-2">
                  “{item.storyNote}”
                </p>

                {!fulfilled && item.allowGroupPod && podFunded > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="text-[#1B5E63] dark:text-[#7CD7DC] inline-flex items-center gap-1">
                        <Users className="w-3 h-3" /> {item.pods.length} Pod
                      </span>
                      <span>{podPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E59A24]/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1B5E63] to-[#E59A24]"
                        style={{ width: `${podPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-[#D4AF37]/15 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => togglePublishToPatrika(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                    item.publishedToPatrika
                      ? 'bg-[#1B5E63]/12 border-[#1B5E63]/30 text-[#1B5E63] dark:text-[#7CD7DC]'
                      : 'bg-[#625347]/10 border-[#625347]/25 text-[#625347] dark:text-[#C5B7A6]'
                  }`}
                >
                  {item.publishedToPatrika ? (
                    <>
                      <Eye className="w-3 h-3" /> Live on Patrika
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3" /> Private
                    </>
                  )}
                </button>
                <span className="text-[11px] text-[#625347] dark:text-[#C5B7A6]">
                  {item.sourceStore}
                </span>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* Creator Dialog */}
      <NativeDialog
        open={creatorOpen}
        onClose={() => setCreatorOpen(false)}
        titleId="manifest-creator-title"
        title="Add a Dream"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3.5">
          <div className="flex gap-2">
            <input
              type="url"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="Product URL (optional)"
              className="flex-1 px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => applySmartAutoFill(formUrl || 'https://amazon.in/espresso')}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-[#E59A24]/15 text-[#9C610C] dark:text-[#F6B93B] cursor-pointer"
            >
              Auto-Fill
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              autoFocus
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Item Title *"
              className="col-span-2 px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
            <input
              type="number"
              required
              min={101}
              value={formPrice}
              onChange={(e) => setFormPrice(e.target.value)}
              placeholder="Price ₹"
              className="px-3 py-2 rounded-xl text-sm font-bold bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={formChapter}
              onChange={(e) => setFormChapter(e.target.value as LifeChapter)}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            >
              {LIFE_CHAPTERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id}
                </option>
              ))}
            </select>
            <select
              value={formPriority}
              onChange={(e) => setFormPriority(e.target.value as PriorityTag)}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            >
              <option value="Must-Have">Must-Have</option>
              <option value="Dream Upgrade">Dream Upgrade</option>
              <option value="Group Wish">Group Wish</option>
            </select>
          </div>

          <textarea
            required
            rows={2}
            value={formStoryNote}
            onChange={(e) => setFormStoryNote(e.target.value)}
            placeholder="Why we manifested this *"
            className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
          />

          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formPublished}
                onChange={(e) => setFormPublished(e.target.checked)}
                className="accent-[#1B5E63]"
              />
              Publish to Patrika
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formAllowPod}
                onChange={(e) => setFormAllowPod(e.target.checked)}
                className="accent-[#E59A24]"
              />
              Allow Co-Blessing Pods
            </label>
          </div>

          {formError && <p className="text-xs font-semibold text-[#C83E2B]">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreatorOpen(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Save Dream
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};
