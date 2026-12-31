import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, FileText, FolderLock, Trash2, UploadCloud } from 'lucide-react';
import { orgApi, type OrgVaultAsset } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { DashboardState } from '../../components/dashboard/DashboardParts';
import { useInstituteBatches } from '../../hooks/useInstituteBatches';

export default function OrgVault() {
  const { organization, user } = useAuthStore();
  const canUploadPlaybooks = ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER'].includes(organization?.role || '');

  const queryClient = useQueryClient();
  const batchesQuery = useInstituteBatches();
  const assetsQuery = useQuery({
    queryKey: ['institute-vault', organization?.id, user?.id, organization?.role],
    queryFn: ({ signal }) => orgApi.listVaultAssets(undefined, undefined, signal),
  });
  const assets = assetsQuery.data?.assets ?? [];
  const batches = batchesQuery.data?.batches ?? [];
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'PLAYBOOK' | 'REPORT' | 'SCREENSHOT' | 'BRANDING'>('PLAYBOOK');
  const [batchId, setBatchId] = useState('');
  const [file, setFile] = useState<File | null>(null);

  async function refreshVault() {
    await Promise.all([
      assetsQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: ['institute-overview', organization?.id] }),
    ]);
  }

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file || uploading) return;
    try {
      setUploading(true);
      await orgApi.uploadToVault({
        file,
        category,
        title: title.trim() || file.name,
        batchId: batchId || null,
      });
      toast.success('Uploaded directly to Cloudflare R2');
      setTitle('');
      setFile(null);
      await refreshVault();
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleOpen(asset: OrgVaultAsset) {
    const tab = window.open('', '_blank');
    if (!tab) {
      toast.error('Allow pop-ups to open the file.');
      return;
    }
    tab.opener = null;
    try {
      const { downloadUrl } = await orgApi.getVaultAssetUrl(asset.id);
      tab.location.replace(downloadUrl);
    } catch (err: any) {
      tab.close();
      toast.error(err.message || 'Failed to generate download link');
    }
  }

  async function handleDelete(asset: OrgVaultAsset) {
    try {
      await orgApi.deleteVaultAsset(asset.id);
      toast.success('Deleted from Cloudflare R2');
      await refreshVault();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete asset');
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-primary flex items-center gap-2">
          <FolderLock className="w-6 h-6 text-accent" /> Cloudflare R2 Institute Vault
        </h1>
        <p className="text-sm text-secondary">
          Private tenant-scoped storage for batch playbooks, PDFs, reports, and trade evidence with presigned URLs.
        </p>
      </div>

      {canUploadPlaybooks && (
        <form onSubmit={handleUpload} className="rounded-xl border border-border bg-surface-0 p-4 grid gap-3 sm:grid-cols-5 items-end">
          <div>
            <label className="block text-xs text-secondary mb-1">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="NIFTY Opening Range Playbook"
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
            />
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as any)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
              <option value="PLAYBOOK">Playbook / Course PDF</option>
              <option value="REPORT">Report</option>
              <option value="SCREENSHOT">Trade Screenshot</option>
              <option value="BRANDING">Org Branding</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">Batch Scope</label>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
              <option value="">All Organization</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">File</label>
            <input
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-secondary"
            />
          </div>
          <button
            type="submit"
            disabled={!file || uploading}
            className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4" /> {uploading ? 'Uploading...' : 'Upload to R2'}
          </button>
        </form>
      )}

      {canUploadPlaybooks && batchesQuery.isError && <DashboardState message="Could not refresh batch options." retry={() => void batchesQuery.refetch()} />}
      {assetsQuery.isError && <DashboardState message="Could not refresh study vault files." retry={() => void assetsQuery.refetch()} />}
      <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        {assetsQuery.isPending ? (
          <div role="status" className="p-6 text-sm text-secondary">Loading vault files…</div>
        ) : !assetsQuery.data ? null : assets.length === 0 ? (
          <div className="p-8 text-center text-sm text-secondary">No assets uploaded yet.</div>
        ) : (
          <div className="divide-y divide-border">
            {assets.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-accent shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-primary truncate">{a.title}</p>
                    <p className="text-xs text-tertiary">
                      {a.category} · {(a.sizeBytes / 1024).toFixed(1)} KB · {a.mimeType}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpen(a)}
                    className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Open
                  </button>
                  {(organization?.role === 'ORG_OWNER' || organization?.role === 'ORG_ADMIN' || a.uploadedById === user?.id) && (
                    <button
                      onClick={() => handleDelete(a)}
                      className="p-1.5 rounded border border-border text-danger hover:bg-danger/10"
                      aria-label="Delete asset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
