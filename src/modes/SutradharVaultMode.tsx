import React, { useMemo, useState } from 'react';
import {
  Radar,
  BookMarked,
  EyeOff,
  CheckCircle2,
  RotateCcw,
  Search,
  FileJson,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useSankalpa } from '../context/SankalpaContext';
import { FAMILY_BRANCHES } from '../data/seedData';
import { FamilyBranch, ManifestationItem, VyavaharChannel } from '../types';
import {
  formatINR,
  getSuggestedReciprocity,
  getTotalPodFunded,
  isGuestFulfilled,
  makeAuspicious,
} from '../utils/auspicious';
import { ItemIcon } from '../components/Motifs';
import { NativeDialog } from '../components/NativeDialog';

type SutradharTab = 'vyavahar' | 'radar';

const CHANNELS: VyavaharChannel[] = [
  'Online Claim',
  'Co-Blessing Pod',
  'Smart Split',
  'Offline Radar',
  'Mandap Lifafa',
];

export const SutradharVaultMode: React.FC = () => {
  const { state, markFulfilledOffline, undoFulfilledOffline, addManualVyavahar, showToast } =
    useSankalpa();

  const [activeTab, setActiveTab] = useState<SutradharTab>('vyavahar');

  // Offline modal
  const [offlineTarget, setOfflineTarget] = useState<ManifestationItem | null>(null);
  const [offlineGifter, setOfflineGifter] = useState('');
  const [offlineBranch, setOfflineBranch] = useState<FamilyBranch>("Bride's Bua / Chacha Side");
  const [offlineValue, setOfflineValue] = useState('');
  const [offlineNote, setOfflineNote] = useState('');

  // Vyavahar filters
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<FamilyBranch | 'All'>('All');
  const [channelFilter, setChannelFilter] = useState<VyavaharChannel | 'All'>('All');

  // Manual entry dialog
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualBranch, setManualBranch] = useState<FamilyBranch>('Family Friends');
  const [manualChannel, setManualChannel] = useState<VyavaharChannel>('Mandap Lifafa');
  const [manualSummary, setManualSummary] = useState('');
  const [manualAmount, setManualAmount] = useState('5101');
  const [manualNotes, setManualNotes] = useState('');

  const publishedItems = useMemo(
    () => state.items.filter((i) => i.publishedToPatrika),
    [state.items]
  );

  const openOfflineModal = (item: ManifestationItem) => {
    setOfflineTarget(item);
    setOfflineGifter('Ramesh Uncle');
    setOfflineBranch("Bride's Bua / Chacha Side");
    setOfflineValue(String(makeAuspicious(item.price)));
    setOfflineNote('Gifted offline');
  };

  const handleConfirmOffline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offlineTarget || !offlineGifter.trim()) return;
    markFulfilledOffline({
      itemId: offlineTarget.id,
      giftedBy: offlineGifter.trim(),
      familyBranch: offlineBranch,
      estimatedValue: Math.max(101, Math.round(Number(offlineValue) || offlineTarget.price)),
      note: offlineNote.trim(),
    });
    setOfflineTarget(null);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualSummary.trim()) return;
    addManualVyavahar({
      guestName: manualName.trim(),
      familyBranch: manualBranch,
      channel: manualChannel,
      itemSummary: manualSummary.trim(),
      amount: Math.max(101, Math.round(Number(manualAmount) || 1101)),
      notes: manualNotes.trim() || undefined,
    });
    setManualOpen(false);
    setManualName('');
    setManualSummary('');
    setManualAmount('5101');
    setManualNotes('');
  };

  const filteredVyavahar = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return state.vyavahar.filter((entry) => {
      if (branchFilter !== 'All' && entry.familyBranch !== branchFilter) return false;
      if (channelFilter !== 'All' && entry.channel !== channelFilter) return false;
      if (q) {
        const hay = `${entry.guestName} ${entry.familyBranch} ${entry.itemSummary} ${entry.passCode ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.vyavahar, searchQuery, branchFilter, channelFilter]);

  const totalVyavaharAmount = useMemo(
    () => state.vyavahar.reduce((s, e) => s + e.amount, 0),
    [state.vyavahar]
  );

  const handleExportCSV = () => {
    const headers = ['Date', 'Guest', 'Branch', 'Channel', 'Gift', 'Amount', 'Reciprocity'];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = filteredVyavahar.map((e) =>
      [e.date, e.guestName, e.familyBranch, e.channel, e.itemSummary, e.amount, getSuggestedReciprocity(e.amount).label]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sankalpa-offerings.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV Exported');
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(filteredVyavahar, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sankalpa-offerings.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON Exported');
  };

  return (
    <div className="space-y-5">
      {/* Compact Header & Tabs */}
      <section className="rounded-3xl silk-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B5E63] dark:text-[#7CD7DC]">
            Admin Only • Private Family Portal
          </span>
          <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#241C16] dark:text-[#F8F1E7]">
            Offerings & Offline Radar
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/30 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('vyavahar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'vyavahar'
                ? 'bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white'
                : 'text-[#625347] dark:text-[#C5B7A6]'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            Offerings ({state.vyavahar.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('radar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeTab === 'radar'
                ? 'bg-[#1B5E63] text-white'
                : 'text-[#625347] dark:text-[#C5B7A6]'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            Offline Radar
          </button>
        </div>
      </section>

      {/* TAB: OFFERINGS / VYAVAHAR LEDGER */}
      {activeTab === 'vyavahar' && (
        <section className="space-y-4">
          {/* Compact KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl silk-card p-4">
              <div className="text-[11px] font-semibold text-[#625347] dark:text-[#C5B7A6]">
                Total Offerings
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#241C16] dark:text-[#F8F1E7] mt-0.5">
                {formatINR(totalVyavaharAmount)}
              </div>
            </div>
            <div className="rounded-2xl silk-card p-4">
              <div className="text-[11px] font-semibold text-[#625347] dark:text-[#C5B7A6]">
                Entries
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#1B5E63] dark:text-[#7CD7DC] mt-0.5">
                {state.vyavahar.length}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl silk-card p-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Offering
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                title="Export CSV"
                className="p-2 rounded-xl border border-[#D4AF37]/35 bg-[#FAF6F0] dark:bg-[#1E1916] cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#3E6B48]" />
              </button>
              <button
                type="button"
                onClick={handleExportJSON}
                title="Export JSON"
                className="p-2 rounded-xl border border-[#D4AF37]/35 bg-[#FAF6F0] dark:bg-[#1E1916] cursor-pointer"
              >
                <FileJson className="w-4 h-4 text-[#1B5E63]" />
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#625347] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest or gift..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-sm silk-card focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value as FamilyBranch | 'All')}
              className="px-3 py-2 rounded-xl text-xs font-semibold silk-card focus:outline-none"
            >
              <option value="All">All Branches</option>
              {FAMILY_BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by channel"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as VyavaharChannel | 'All')}
              className="px-3 py-2 rounded-xl text-xs font-semibold silk-card focus:outline-none"
            >
              <option value="All">All Channels</option>
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filteredVyavahar.map((entry) => {
              const rec = getSuggestedReciprocity(entry.amount);
              return (
                <div key={entry.id} className="rounded-2xl silk-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-[#241C16] dark:text-[#F8F1E7]">
                        {entry.guestName}
                      </div>
                      <div className="text-[11px] text-[#625347] dark:text-[#C5B7A6]">
                        {entry.familyBranch} • {entry.channel}
                      </div>
                    </div>
                    <span className="font-extrabold text-sm text-[#241C16] dark:text-[#F8F1E7]">
                      {formatINR(entry.amount)}
                    </span>
                  </div>
                  <div className="text-xs text-[#4E4137] dark:text-[#D5C9BA]">
                    {entry.itemSummary}
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#3E6B48]/14 text-[#2B5334] dark:text-[#98DDA6]">
                    <Sparkles className="w-3 h-3 text-[#E59A24]" />
                    {rec.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl silk-card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#D4AF37]/20 bg-[#FAF6F0]/80 dark:bg-[#1E1916]/80 text-[11px] font-bold uppercase tracking-wider text-[#625347] dark:text-[#C5B7A6]">
                  <th className="py-3 px-4">Guest</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Offering</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Reciprocity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4AF37]/15 text-sm">
                {filteredVyavahar.map((entry) => {
                  const rec = getSuggestedReciprocity(entry.amount);
                  return (
                    <tr key={entry.id} className="hover:bg-[#E59A24]/5">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#241C16] dark:text-[#F8F1E7]">
                          {entry.guestName}
                        </div>
                        <div className="text-[11px] text-[#625347] dark:text-[#C5B7A6]">
                          {entry.date}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div>{entry.familyBranch}</div>
                        <span className="text-[10px] font-bold text-[#1B5E63] dark:text-[#7CD7DC]">
                          {entry.channel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs max-w-xs">{entry.itemSummary}</td>
                      <td className="py-3 px-4 text-right font-extrabold whitespace-nowrap">
                        {formatINR(entry.amount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#3E6B48]/14 text-[#2B5334] dark:text-[#98DDA6]">
                          <Sparkles className="w-3 h-3 text-[#E59A24]" />
                          {rec.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: SECRET OFFLINE RADAR */}
      {activeTab === 'radar' && (
        <section className="space-y-4">
          <div className="rounded-xl bg-[#E59A24]/12 border border-[#E59A24]/30 px-4 py-3 text-xs flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-[#C83E2B] dark:text-[#F6B93B] shrink-0" />
            <span>
              Mark offline relative gifts here to lock them on the Guest Patrika without spoiling
              the couple’s surprise.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {publishedItems.map((item) => {
              const fulfilledOffline = Boolean(item.fulfilledOffline);
              const fulfilledOnline = Boolean(item.claimedOnlineBy);
              const podFunded = getTotalPodFunded(item);
              const fullyFulfilled = isGuestFulfilled(item);

              return (
                <div key={item.id} className="rounded-2xl silk-card p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/30 flex items-center justify-center text-[#C83E2B] dark:text-[#F6B93B] shrink-0">
                        <ItemIcon icon={item.accentIcon} className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-serif-display font-bold text-sm sm:text-base leading-snug">
                          {item.title}
                        </div>
                        <div className="text-xs font-bold text-[#625347] dark:text-[#C5B7A6]">
                          {formatINR(item.price)}
                        </div>
                      </div>
                    </div>

                    {fulfilledOffline ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1B5E63] text-white shrink-0">
                        Offline Locked
                      </span>
                    ) : fulfilledOnline ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3E6B48] text-white shrink-0">
                        <CheckCircle2 className="w-3 h-3" /> Online
                      </span>
                    ) : podFunded > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E59A24]/20 text-[#9C610C] dark:text-[#F6B93B] shrink-0">
                        Pod {Math.round((podFunded / item.price) * 100)}%
                      </span>
                    ) : null}
                  </div>

                  {fulfilledOffline && item.fulfilledOffline ? (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D4AF37]/15 text-xs">
                      <span className="font-semibold text-[#1B5E63] dark:text-[#7CD7DC] truncate">
                        Gifted by {item.fulfilledOffline.giftedBy}
                      </span>
                      <button
                        type="button"
                        onClick={() => undoFulfilledOffline(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#C83E2B] border border-[#C83E2B]/35 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" /> Release
                      </button>
                    </div>
                  ) : !fullyFulfilled ? (
                    <button
                      type="button"
                      onClick={() => openOfflineModal(item)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-[#1B5E63] text-white cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" /> Mark Fulfilled Offline
                    </button>
                  ) : (
                    <div className="text-[11px] text-[#3E6B48] dark:text-[#8CD19B] font-semibold">
                      Locked on Guest Patrika
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Offline Modal */}
      <NativeDialog
        open={Boolean(offlineTarget)}
        onClose={() => setOfflineTarget(null)}
        titleId="offline-radar-title"
        title="Mark Fulfilled Offline"
        subtitle={offlineTarget?.title}
      >
        <form onSubmit={handleConfirmOffline} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Gifted By *</label>
              <input
                type="text"
                required
                autoFocus
                value={offlineGifter}
                onChange={(e) => setOfflineGifter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Branch</label>
              <select
                value={offlineBranch}
                onChange={(e) => setOfflineBranch(e.target.value as FamilyBranch)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
              >
                {FAMILY_BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Value (₹)</label>
            <input
              type="number"
              min={101}
              required
              value={offlineValue}
              onChange={(e) => setOfflineValue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm font-bold bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOfflineTarget(null)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1B5E63] text-white cursor-pointer"
            >
              Lock & Log
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Manual Offering Modal */}
      <NativeDialog
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        titleId="manual-vyavahar-title"
        title="Add Offering"
      >
        <form onSubmit={handleManualSubmit} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              autoFocus
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Guest / Family Name *"
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
            <select
              value={manualBranch}
              onChange={(e) => setManualBranch(e.target.value as FamilyBranch)}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            >
              {FAMILY_BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            <select
              value={manualChannel}
              onChange={(e) => setManualChannel(e.target.value as VyavaharChannel)}
              className="px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            >
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min={101}
              value={manualAmount}
              onChange={(e) => setManualAmount(e.target.value)}
              placeholder="Amount ₹"
              className="px-3 py-2 rounded-xl text-sm font-bold bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
            />
          </div>

          <input
            type="text"
            required
            value={manualSummary}
            onChange={(e) => setManualSummary(e.target.value)}
            placeholder="Gift or Lifafa description *"
            className="w-full px-3 py-2 rounded-xl text-sm bg-[#FAF6F0] dark:bg-[#1E1916] border border-[#D4AF37]/35 focus:outline-none"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#C83E2B] to-[#E59A24] text-white cursor-pointer"
            >
              Save Offering
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
};
