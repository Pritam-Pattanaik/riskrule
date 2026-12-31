import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MessageSquare,
  RefreshCw,
  Send,
  Star,
} from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { notify } from '../../lib/notify';
import { Button } from '../ui/Button';

export interface LiveTicketMessage {
  id: string;
  authorName: string;
  sender: 'customer' | 'agent';
  channel: string;
  body: string;
  createdAt: string;
}

export interface LiveSupportTicket {
  id: string;
  code: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  channel: string;
  broker: string;
  description: string;
  resolutionNote: string;
  assigneeName: string;
  slaDueAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  csatScore: number | null;
  csatComment: string;
  createdAt: string;
  updatedAt: string;
  messages: LiveTicketMessage[];
}

const STATUS_BADGE: Record<string, string> = {
  Open: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
  Assigned: 'border-accent/30 bg-accent/10 text-accent',
  'In Progress': 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400',
  'Waiting on Customer': 'border-amber-500/40 bg-amber-500/10 text-amber-400',
  Escalated: 'border-danger/40 bg-danger/10 text-danger',
  Resolved: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  Closed: 'border-border bg-surface-2 text-tertiary',
};

interface LiveSupportTicketsProps {
  tickets: LiveSupportTicket[];
  loading: boolean;
  onRefresh: () => void;
  onTicketUpdated: () => void;
}

export function LiveSupportTickets({
  tickets,
  loading,
  onRefresh,
  onTicketUpdated,
}: LiveSupportTicketsProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [csatRating, setCsatRating] = useState<number>(5);
  const [csatComment, setCsatComment] = useState('');
  const [submittingCsat, setSubmittingCsat] = useState(false);

  const handleReply = async (ticketId: string) => {
    const trimmed = replyText.trim();
    if (trimmed.length < 2 || sendingReply) return;
    setSendingReply(true);
    try {
      await api.post(`/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
        body: trimmed,
      });
      setReplyText('');
      notify.success('Reply sent to RiskRule Support.');
      onTicketUpdated();
    } catch (err: any) {
      notify.error(err?.message || 'Could not send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleCsat = async (ticketId: string) => {
    if (submittingCsat) return;
    setSubmittingCsat(true);
    try {
      await api.post(`/support/tickets/${encodeURIComponent(ticketId)}/csat`, {
        rating: csatRating,
        comment: csatComment.trim(),
      });
      setCsatComment('');
      notify.success('Thank you for rating your support experience.');
      onTicketUpdated();
    } catch (err: any) {
      notify.error(err?.message || 'Could not submit rating.');
    } finally {
      setSubmittingCsat(false);
    }
  };

  const toggleExpanded = (ticketId: string) => {
    setExpandedId((prev) => (prev === ticketId ? null : ticketId));
    setReplyText('');
    setCsatRating(5);
    setCsatComment('');
  };

  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare size={16} className="text-accent" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-primary">
            Your Support Tickets ({tickets.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-secondary hover:text-primary disabled:opacity-50"
        >
          <RefreshCw size={12} className={cn(loading && 'animate-spin')} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {tickets.length === 0 ? (
        <p className="py-4 text-center text-xs text-tertiary">
          {loading ? 'Loading your support tickets…' : 'No support tickets raised yet.'}
        </p>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => {
            const isOpen = expandedId === t.id;
            const canReply = t.status !== 'Closed';
            const canRate = ['Resolved', 'Closed'].includes(t.status) && t.csatScore == null;
            const toggleExpanded = (ticketId: string) => {
    setExpandedId((prev) => (prev === ticketId ? null : ticketId));
    setReplyText('');
    setCsatRating(5);
    setCsatComment('');
  };

  return (
              <div
                key={t.id}
                className="rounded-xl border border-border bg-surface-1/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleExpanded(t.id)}
                  className="flex w-full items-start justify-between gap-3 p-3.5 text-left"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-accent">
                        {t.code}
                      </span>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          STATUS_BADGE[t.status] || 'border-border bg-surface-2 text-secondary',
                        )}
                      >
                        {t.status}
                      </span>
                      <span className="text-[10px] text-tertiary">{t.priority}</span>
                    </div>
                    <p className="truncate text-xs font-semibold text-primary">{t.subject}</p>
                    <p className="text-[11px] text-tertiary">
                      {t.category} · Assigned: {t.assigneeName}
                    </p>
                  </div>
                  <span className="mt-1 text-tertiary">
                    {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-border p-3.5 space-y-3 text-xs">
                    <div className="rounded-lg bg-surface-2/60 p-2.5 text-secondary">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-tertiary">
                        Initial Description
                      </div>
                      <p className="whitespace-pre-wrap">{t.description}</p>
                    </div>

                    {t.resolutionNote && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-300">
                        <div className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase">
                          <CheckCircle2 size={12} /> Resolution
                        </div>
                        <p>{t.resolutionNote}</p>
                      </div>
                    )}

                    {t.messages.length > 0 && (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {t.messages.map((m) => (
                          <div
                            key={m.id}
                            className={cn(
                              'rounded-lg p-2.5',
                              m.sender === 'customer'
                                ? 'ml-4 border border-accent/25 bg-accent/10'
                                : 'mr-4 border border-border bg-surface-2',
                            )}
                          >
                            <div className="mb-1 flex items-center justify-between text-[10px] text-tertiary">
                              <strong className="text-primary">{m.authorName}</strong>
                              <span className="inline-flex items-center gap-1">
                                <Clock size={10} />
                                {new Date(m.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap text-secondary">{m.body}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {canReply && (
                      <div className="space-y-2 pt-1">
                        <textarea
                          rows={2}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a follow-up reply to our support team…"
                          maxLength={4000}
                          className="w-full rounded-lg border border-border bg-surface-1 px-3 py-2 text-xs text-primary placeholder:text-tertiary focus:border-accent focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            disabled={sendingReply || replyText.trim().length < 2}
                            onClick={() => handleReply(t.id)}
                          >
                            <Send size={12} className="mr-1.5" />
                            {sendingReply ? 'Sending…' : 'Send Reply'}
                          </Button>
                        </div>
                      </div>
                    )}

                    {t.csatScore != null && (
                      <div className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Star size={13} fill="currentColor" aria-hidden="true" />
                          Your Rating: {t.csatScore}/5
                        </span>
                        {t.csatComment && (
                          <span className="truncate pl-3 text-amber-200/80">{t.csatComment}</span>
                        )}
                      </div>
                    )}

                    {canRate && (
                      <div className="rounded-lg border border-border bg-surface-2/50 p-3 space-y-2">
                        <div className="text-[11px] font-semibold text-primary">
                          How was our support?
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setCsatRating(n)}
                              className={cn(
                                'rounded p-1 transition-colors',
                                n <= csatRating ? 'text-amber-400' : 'text-tertiary',
                              )}
                              aria-label={`Rate ${n} stars`}
                            >
                              <Star
                                size={16}
                                fill={n <= csatRating ? 'currentColor' : 'none'}
                              />
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={csatComment}
                          onChange={(e) => setCsatComment(e.target.value)}
                          placeholder="Optional feedback…"
                          className="w-full rounded-lg border border-border bg-surface-1 px-2.5 py-1.5 text-xs text-primary"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={submittingCsat}
                          onClick={() => handleCsat(t.id)}
                        >
                          {submittingCsat ? 'Submitting…' : 'Submit Rating'}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
