import { useSearchParams } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import { Plus, Download, RefreshCw, Loader2, ArrowUpRight, ArrowDownRight, Activity, Percent, Trash2, ArrowUpDown, ArrowDown, ArrowUp } from 'lucide-react';
import { Trade } from '../types';
import FilterBar from '../components/trade/FilterBar';
import TradeRow from '../components/trade/TradeRow';
import TradeCard from '../components/trade/TradeCard';
import TradeFormModal from '../components/trade/TradeFormModal';
import TradeCalendarView from '../components/trade/TradeCalendarView';
import DailyTradeAccordion from '../components/trade/DailyTradeAccordion';
import { Button } from '../components/ui/Button';
import { useTradeStore } from '../stores/tradeStore';
import { useBrokerStore } from '../stores/brokerStore';
import { formatCurrency, computeStats } from '../lib/analytics';
import { notify } from '../lib/notify';
import { inPeriod, periodBounds, tradeDate, type TradePeriod } from '../lib/tradePeriod';
import { getLocalYYYYMMDD } from '../lib/dateUtils';
import StatCard from '../components/dashboard/StatCard';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/cn';
import { useTradeStrategies } from '../hooks/useTradeStrategies';
import { useUrlState } from '../hooks/useUrlState';

function csvCell(value: string | number | null | undefined): string {
  if (typeof value === 'number') return String(value);
  const text = value ?? '';
  const safeText = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return /[",\r\n]/.test(safeText) ? '"' + safeText.replaceAll('"', '""') + '"' : safeText;
}

export default function Trades() {
  const { trades, dailySummaries, loading, fetchTrades, addTrade, updateTrade, deleteTrade } = useTradeStore();
  
  const { params: urlState, setParam: setUrlParam } = useUrlState({
    search: '',
    market: 'All',
    status: 'All',
    date: 'all',
    view: 'table',
  });

  const searchQuery = String(urlState.search || '');
  const setSearchQuery = (val: string) => setUrlParam('search', val);

  const marketFilter = String(urlState.market || 'All');
  const setMarketFilter = (val: string) => setUrlParam('market', val);

  const statusFilter = String(urlState.status || 'All');
  const setStatusFilter = (val: string) => setUrlParam('status', val);

  const dateFilter = String(urlState.date || 'all');
  const setDateFilter = (val: string) => setUrlParam('date', val);

  const viewMode = (String(urlState.view || 'table')) as 'table' | 'calendar';
  const setViewMode = (val: 'table' | 'calendar') => setUrlParam('view', val);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [actionParams, setActionParams] = useSearchParams();
  useEffect(() => {
    if (actionParams.get('new') !== '1') return;
    setTradeToEdit(null);
    setIsFormOpen(true);
    const next = new URLSearchParams(actionParams);
    next.delete('new');
    setActionParams(next, { replace: true });
  }, [actionParams, setActionParams]);
  const [tradeToEdit, setTradeToEdit] = useState<Trade | null>(null);

  const [selectedTrades, setSelectedTrades] = useState<Set<string>>(new Set());
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });

  const { isSyncing, lastSyncedAt, lastSyncError, syncingBrokers } = useBrokerStore();
  const syncAll = useBrokerStore(state => state.syncAll);

  const hasFetchedRef = React.useRef(false);
  useEffect(() => {
    if (!hasFetchedRef.current && trades.length === 0 && !loading) {
      hasFetchedRef.current = true;
      fetchTrades();
    }
  }, [trades.length, loading, fetchTrades]);

  const handleSync = async () => {
    if (isSyncing) return;
    await syncAll();
  };

  const syncingBrokerNames = Object.entries(syncingBrokers)
    .filter(([, active]) => active)
    .map(([broker]) => broker);

  const getLastSyncedText = () => {
    if (!lastSyncedAt) return null;
    const diffMs = Date.now() - new Date(lastSyncedAt).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'just now';
    if (mins === 1) return '1 min ago';
    if (mins < 60) return `${mins} mins ago`;
    const hrs = Math.floor(mins / 60);
    return hrs === 1 ? '1 hr ago' : `${hrs} hrs ago`;
  };

  const catalog = useTradeStrategies(true);
  const names = new Map(catalog.data?.map(strategy => [strategy.id, strategy.name]));
  const bounds = periodBounds(dateFilter as TradePeriod);
  const filteredTrades = trades
    .map(trade => trade.strategyId ? { ...trade, strategyName: names.get(trade.strategyId) ?? trade.strategyName } : trade)
    .filter(trade => {
      const matchesSearch = trade.symbol.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            trade.strategyName?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMarket = marketFilter === 'All' || trade.market === marketFilter;
      const matchesStatus = statusFilter === 'All' || trade.status === statusFilter;

      const matchesDate = inPeriod(tradeDate(trade), bounds);

      return matchesSearch && matchesMarket && matchesStatus && matchesDate;
    })
    .sort((a, b) => {
      let valA: any = a[sortConfig.key as keyof Trade] ?? 0;
      let valB: any = b[sortConfig.key as keyof Trade] ?? 0;

      if (sortConfig.key === 'date') {
        valA = a.isCarryForward && a.exitTime ? new Date(a.exitTime).getTime() : new Date(a.date).getTime();
        valB = b.isCarryForward && b.exitTime ? new Date(b.exitTime).getTime() : new Date(b.date).getTime();
      } else if (sortConfig.key === 'symbol' || sortConfig.key === 'status' || sortConfig.key === 'strategyName' || sortConfig.key === 'direction' || sortConfig.key === 'market') {
        valA = (a[sortConfig.key as keyof Trade] as string)?.toLowerCase() || '';
        valB = (b[sortConfig.key as keyof Trade] as string)?.toLowerCase() || '';
      } else if (sortConfig.key === 'entryPrice' || sortConfig.key === 'exitPrice' || sortConfig.key === 'netPnl' || sortConfig.key === 'disciplineScore') {
        valA = Number(a[sortConfig.key as keyof Trade] ?? 0);
        valB = Number(b[sortConfig.key as keyof Trade] ?? 0);
      }

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

  // Calculate Metrics for Header using standard analytics utility
  const stats = computeStats(filteredTrades);
  const totalTrades = stats.totalTrades;
  const netPnl = stats.totalPnl;
  const winRate = stats.winRate;
  const winningTrades = filteredTrades.filter(t => t.status === 'WIN').length;

  const exportCsvData = (dataToExport: Trade[]) => {
    if (dataToExport.length === 0) return;
    const headers = ['Date', 'Symbol', 'Market', 'Direction', 'Status', 'Entry', 'Exit', 'Net P&L', 'Discipline Score', 'Strategy'];
    const rows = dataToExport.map(t => [
      getLocalYYYYMMDD(new Date(t.date)),
      t.symbol, t.market, t.direction, t.status,
      t.entryPrice,
      t.exitPrice,
      t.netPnl,
      t.disciplineScore,
      t.strategyName || 'Untagged',
    ]);
    const csvContent = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `riskrule_export_${getLocalYYYYMMDD()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleExportCsv = () => {
    exportCsvData(filteredTrades);
  };

  const handleExportSelected = () => {
    const dataToExport = trades.filter(t => selectedTrades.has(t.id));
    exportCsvData(dataToExport);
  };

  const handleDeleteSelected = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedTrades.size} selected trades?`)) return;
    const deleted = new Set<string>();
    let failed = 0;
    for (const id of selectedTrades) {
      try {
        await deleteTrade(id);
        deleted.add(id);
      } catch {
        failed++;
      }
    }
    setSelectedTrades(previous => new Set([...previous].filter(id => !deleted.has(id))));
    if (failed) {
      notify.error(`Deleted ${deleted.size} trades. Could not delete ${failed}. Try again.`);
    } else {
      notify.success('Selected trades deleted successfully.');
    }
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const getSortIcon = (key: string) => {
    if (sortConfig.key !== key) return <ArrowUpDown className="w-3 h-3 ml-1 inline opacity-0 group-hover:opacity-100 transition-opacity" />;
    return sortConfig.direction === 'asc' 
      ? <ArrowUp className="w-3 h-3 ml-1 inline text-primary" />
      : <ArrowDown className="w-3 h-3 ml-1 inline text-primary" />;
  };

  const getGroupDate = (trade: Trade): string => {
    if (trade.isCarryForward && trade.exitTime) {
      return getLocalYYYYMMDD(new Date(trade.exitTime));
    }
    return getLocalYYYYMMDD(new Date(trade.date));
  };

  const formatGroupDateFull = (dateKey: string): string => {
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  };

  const groupedDateKeys = Array.from(new Set(filteredTrades.map(t => getGroupDate(t))))
    .sort((a, b) => b.localeCompare(a));

  return (
    <>
      <div className="space-y-6 pt-4 pb-20 max-w-[1400px] mx-auto relative">
        
        {/* Workspace Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-primary tracking-tight">Trades</h1>
            <p className="text-sm text-secondary mt-1">Review entries and exits, match trades to setups, or log a new trade.</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            {lastSyncError && !isSyncing && (
              <span className="text-[10px] uppercase tracking-widest font-bold text-danger bg-danger/10 px-3 py-1.5 rounded-lg border border-danger/20">
                Sync Error
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={handleSync} disabled={isSyncing} className="shadow-sm font-semibold border-border-subtle hover:bg-surface-2">
              <RefreshCw className={cn("w-4 h-4 mr-2", isSyncing && "animate-spin")} />
              {isSyncing ? 'Syncing...' : 'Sync Data'}
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCsv} className="shadow-sm font-semibold border-border-subtle hover:bg-surface-2">
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
            <div className="w-px h-6 bg-border-subtle mx-1 hidden sm:block" />
            <Button variant="primary" size="sm" onClick={() => { setTradeToEdit(null); setIsFormOpen(true); }} className="shadow-sm font-bold shadow-accent/20">
              <Plus className="w-4 h-4 mr-2" />
              Log Trade
            </Button>
          </div>
        </div>

        {/* Floating Action Bar */}
        <AnimatePresence>
          {selectedTrades.size > 0 && (
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 bg-surface px-6 py-3 rounded-full border border-border shadow-xl shadow-black/10 dark:shadow-black/40"
            >
              <span className="text-sm font-semibold text-primary">{selectedTrades.size} selected</span>
              <div className="w-px h-4 bg-border" />
              <Button variant="secondary" size="sm" onClick={handleExportSelected} className="h-8">
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
              <Button variant="danger" size="sm" onClick={handleDeleteSelected} className="h-8 bg-danger/10 text-danger hover:bg-danger/20 border-danger/20">
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Selected
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Analytics Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard
            label="Filtered Net P&L"
            value={formatCurrency(netPnl)}
            subLabel="Total across active filters"
            icon={netPnl >= 0 ? ArrowUpRight : ArrowDownRight}
            colorType="pnl"
            rawValue={netPnl}
          />
          <StatCard
            label="Win Rate"
            value={`${winRate.toFixed(1)}%`}
            subLabel={`${winningTrades} wins out of ${totalTrades} trades`}
            icon={Percent}
            colorType="winrate"
            rawValue={winRate}
          />
          <StatCard
            label="Total Executions"
            value={totalTrades.toString()}
            subLabel="Matching current filters"
            icon={Activity}
            colorType="default"
            rawValue={totalTrades}
          />
        </div>

        {/* Status Banners */}
        {isSyncing && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 p-4 rounded-xl bg-accent/10 border border-accent/20">
            <Loader2 className="w-5 h-5 text-accent animate-spin" />
            <span className="text-sm font-bold text-accent">
              Syncing trades{syncingBrokerNames.length > 0 ? ` from ${syncingBrokerNames.join(', ')}` : ''}…
            </span>
          </motion.div>
        )}

        {/* Filters */}
        <FilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          marketFilter={marketFilter}
          onMarketChange={setMarketFilter}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          dateFilter={dateFilter}
          onDateChange={setDateFilter}
        />

        {/* Desktop View Toggle */}
        <div className="hidden md:flex justify-end mb-4">
          <div className="flex items-center gap-1 p-1 bg-surface-1/50 rounded-full border border-border-subtle shadow-sm">
            <button 
              onClick={() => setViewMode('table')}
              className={cn("px-4 py-1.5 text-xs font-bold rounded-full transition-colors", viewMode === 'table' ? "bg-surface-2 text-primary shadow-sm border border-border-subtle" : "text-tertiary hover:text-secondary hover:bg-surface-1")}
            >
              Table View
            </button>
            <button 
              onClick={() => setViewMode('calendar')}
              className={cn("px-4 py-1.5 text-xs font-bold rounded-full transition-colors", viewMode === 'calendar' ? "bg-surface-2 text-primary shadow-sm border border-border-subtle" : "text-tertiary hover:text-secondary hover:bg-surface-1")}
            >
              Calendar View
            </button>
          </div>
        </div>

        {/* Calendar View */}
        {viewMode === 'calendar' && (
          <div className="hidden md:block">
            <TradeCalendarView 
              trades={filteredTrades} 
              onDayClick={(dateStr) => {
                // Assuming dateStr is in YYYY-MM-DD
                // To filter to a specific day, we would need to add support for exact date string matching.
                // For now, we will simply switch to table view. A custom date filter can be added.
                setViewMode('table');
              }} 
            />
          </div>
        )}

        {/* Desktop Table View */}
        <div className={cn("hidden md:block space-y-4 relative", viewMode === 'calendar' && "md:hidden")}>
          {loading && filteredTrades.length === 0 ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="v3-skeleton h-5 w-36" />
                    <div className="v3-skeleton h-5 w-24" />
                  </div>
                  <div className="space-y-2 pt-2">
                    <div className="v3-skeleton h-10 w-full rounded-lg" />
                    <div className="v3-skeleton h-10 w-full rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredTrades.length === 0 ? (
            <div className="card hover:bg-transparent">
              <div className="flex flex-col items-center justify-center py-12">
                <div className="w-16 h-16 rounded-2xl bg-surface-1 border border-border flex items-center justify-center mb-4 text-tertiary">
                  <Activity className="w-8 h-8 opacity-50" />
                </div>
                <h3 className="text-lg font-bold text-primary mb-2 tracking-tight">
                  No trades found
                </h3>
                <p className="text-sm text-secondary max-w-sm mx-auto text-center">
                  No executions match your current workspace filters. Adjust your search criteria.
                </p>
              </div>
            </div>
          ) : (
            groupedDateKeys.map((dateKey, index) => {
              const dayTrades = filteredTrades.filter(t => getGroupDate(t) === dateKey);
              const allDaySelected = dayTrades.every(t => selectedTrades.has(t.id));
              const isFirst = index === 0;

              return (
                <DailyTradeAccordion
                  key={dateKey}
                  dateKey={dateKey}
                  summary={dailySummaries[dateKey]}
                  trades={dayTrades}
                  isInitiallyExpanded={isFirst}
                  sortConfig={sortConfig}
                  onSort={handleSort}
                  allSelected={allDaySelected && dayTrades.length > 0}
                  onSelectAll={(checked) => {
                    const next = new Set(selectedTrades);
                    if (checked) {
                      dayTrades.forEach(t => next.add(t.id));
                    } else {
                      dayTrades.forEach(t => next.delete(t.id));
                    }
                    setSelectedTrades(next);
                  }}
                >
                  {dayTrades.map(trade => (
                    <TradeRow
                      key={trade.id}
                      trade={trade}
                      onEdit={(t) => { setTradeToEdit(t); setIsFormOpen(true); }}
                      strategies={catalog.data}
                      onUpdateTrade={updateTrade}
                      isSelected={selectedTrades.has(trade.id)}
                      onToggleSelect={() => {
                        const next = new Set(selectedTrades);
                        if (next.has(trade.id)) next.delete(trade.id);
                        else next.add(trade.id);
                        setSelectedTrades(next);
                      }}
                    />
                  ))}
                </DailyTradeAccordion>
              );
            })
          )}
          {/* Table Footer / Pagination */}
          <div className="flex items-center justify-center p-4">
            <span className="text-xs font-semibold text-tertiary">
              Showing all {filteredTrades.length} executions
            </span>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="block md:hidden space-y-2">
           {filteredTrades.length === 0 ? (
             <div className="flex flex-col items-center justify-center py-16 px-4 text-center card rounded-2xl border-dashed">
               <div className="w-16 h-16 rounded-2xl bg-surface-1 border border-border flex items-center justify-center mb-4 text-tertiary">
                 {loading ? <Loader2 className="w-8 h-8 animate-spin" /> : <Activity className="w-8 h-8 opacity-50" />}
               </div>
               <h3 className="text-lg font-bold text-primary mb-2 tracking-tight">
                 {loading ? 'Loading Executions...' : 'No trades found'}
               </h3>
               <p className="text-sm text-secondary max-w-sm mx-auto">
                 {loading 
                   ? 'Please wait while we sync your data.' 
                   : 'No executions match your current workspace filters.'}
               </p>
             </div>
           ) : (
             groupedDateKeys.map(dateKey => {
                const dayTrades = filteredTrades.filter(t => getGroupDate(t) === dateKey);
                return (
                  <div key={dateKey} className="mb-6">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-tertiary mb-3 pl-2">
                      {formatGroupDateFull(dateKey)}
                    </h3>
                    <div className="space-y-3">
                      {dayTrades.map(trade => (
                        <TradeCard 
                          key={trade.id} 
                          trade={trade} 
                          onEdit={(t) => { setTradeToEdit(t); setIsFormOpen(true); }}
                          onDelete={async (id) => {
                            if(confirm('Delete this trade?')) {
                              try {
                                await deleteTrade(id);
                                notify.success('Trade deleted');
                              } catch {
                                notify.error('Could not delete the trade. Try again.');
                              }
                            }
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )
             })
           )}
        </div>

      </div>

      {/* Trade Form Modal (Edit or Add) */}
      <TradeFormModal
        isOpen={isFormOpen}
        initialData={tradeToEdit}
        onClose={() => { setIsFormOpen(false); setTradeToEdit(null); }}
        onSave={async data => {
          if (tradeToEdit) {
            await updateTrade(tradeToEdit.id, data);
            notify.success('Trade updated successfully.');
          } else {
            await addTrade(data);
            notify.success('Trade logged successfully.');
          }
        }}
      />
    </>
  );
}
