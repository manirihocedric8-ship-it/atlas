import React, { useState, useMemo } from 'react';
import { Activity, Search, PlusCircle, RefreshCw, User, Clock } from 'lucide-react';
import { AuditLog } from '../../types/index.ts';
import { formatDate } from '../../utils/formatters.ts';
import { useApp } from '../../context/AppContext.tsx';

interface ActionsLogTabProps {
  auditLogs: AuditLog[];
  onRefresh: () => void;
}

export const ActionsLogTab: React.FC<ActionsLogTabProps> = ({ auditLogs, onRefresh }) => {
  const { addAuditLog } = useApp();

  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [newAction, setNewAction] = useState('ADMIN_NOTE');
  const [newEntity, setNewEntity] = useState('operations');
  const [newDetails, setNewDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const entityTypes = useMemo(() => {
    const set = new Set<string>(['operations']);
    for (const log of auditLogs) {
      if (log.entity_type) set.add(log.entity_type);
    }
    return Array.from(set).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const matchEntity = entityFilter === 'all' || log.entity_type === entityFilter;
      const matchSearch =
        !q ||
        (log.action || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q) ||
        (log.user_name || '').toLowerCase().includes(q) ||
        (log.entity_type || '').toLowerCase().includes(q);
      return matchEntity && matchSearch;
    });
  }, [auditLogs, search, entityFilter]);

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDetails.trim()) return;
    setFeedback('');
    setSubmitting(true);
    const res = await addAuditLog({
      action: newAction.trim() || 'ADMIN_NOTE',
      entity_type: newEntity.trim() || 'operations',
      details: newDetails.trim()
    });
    setSubmitting(false);

    if (res.success) {
      setNewDetails('');
      setFeedback('Log entry added and synced.');
      onRefresh();
    } else {
      setFeedback(res.error || 'Failed to add log entry');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#0D1524] border border-[#1E2E48]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E5890A]/20 text-[#E5890A] flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white">Every Store Action & Activity Log</h2>
            <p className="text-xs text-slate-400">
              Complete live timeline of Gmail logins, orders, cart alerts, inquiries, product/category edits, and manual admin notes ({auditLogs.length} entries)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="px-3.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1E2E48] text-slate-200 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Logs</span>
        </button>
      </div>

      {/* Add Manual Log Entry Form */}
      <form
        onSubmit={handleAddLog}
        className="p-5 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-3 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4 text-[#E5890A]" />
            <span>Add Store Action / Operational Log</span>
          </h3>
          {feedback && <span className="text-emerald-400 font-semibold">{feedback}</span>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-3">
            <select
              value={newAction}
              onChange={(e) => setNewAction(e.target.value)}
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white font-mono"
            >
              <option value="ADMIN_NOTE">ADMIN_NOTE</option>
              <option value="DELIVERY_DISPATCH">DELIVERY_DISPATCH</option>
              <option value="STOCK_AUDIT">STOCK_AUDIT</option>
              <option value="SHOWROOM_EVENT">SHOWROOM_EVENT</option>
              <option value="PRICE_UPDATE">PRICE_UPDATE</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <input
              type="text"
              value={newEntity}
              onChange={(e) => setNewEntity(e.target.value)}
              placeholder="Area (e.g. showroom)"
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white"
            />
          </div>
          <div className="sm:col-span-5">
            <input
              type="text"
              required
              value={newDetails}
              onChange={(e) => setNewDetails(e.target.value)}
              placeholder="Describe the action or operational note..."
              className="w-full px-3 py-2 bg-[#080E1A] border border-[#233554] rounded-xl text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting || !newDetails.trim()}
              className="w-full py-2 px-3 rounded-xl bg-[#E5890A] hover:bg-[#F59E0B] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Add Log'}
            </button>
          </div>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by action, user, product, order number, or details..."
            className="w-full pl-9 pr-3 py-2 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#E5890A]"
          />
        </div>
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="px-3.5 py-2 bg-[#0D1524] border border-[#233554] rounded-xl text-xs text-white"
        >
          <option value="all">All Areas ({auditLogs.length})</option>
          {entityTypes.map((et) => (
            <option key={et} value={et}>
              {et}
            </option>
          ))}
        </select>
      </div>

      {/* Timeline List */}
      <div className="rounded-2xl bg-[#0D1524] border border-[#1E2E48] overflow-hidden">
        <div className="divide-y divide-[#19273D] max-h-[560px] overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No matching action logs found.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 hover:bg-[#111C2E] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#E5890A]/15 border border-[#E5890A]/30 text-[#E5890A] font-mono font-bold text-[10px]">
                      {log.action}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#16233B] text-slate-300 font-mono text-[10px]">
                      {log.entity_type}
                    </span>
                    <span className="text-slate-300 font-semibold flex items-center gap-1">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>{log.user_name || 'Public Visitor'}</span>
                    </span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{log.details}</p>
                </div>

                <div className="text-slate-400 font-mono text-[11px] flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  <span>{formatDate(log.created_at)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
