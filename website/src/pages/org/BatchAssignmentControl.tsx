import { useState, type FormEvent } from 'react';
import { orgApi } from '../../lib/orgApi';

interface Props {
  memberId: string;
  memberName: string;
  selected: { id: string }[];
  options: { id: string; name: string; isActive: boolean }[];
  onSaved: () => Promise<void>;
}

export default function BatchAssignmentControl({ memberId, memberName, selected, options, onSaved }: Props) {
  const [selection, setSelection] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!selection || saving) return;
    setSaving(true);
    setError(null);
    try {
      await orgApi.replaceMemberBatches(memberId, selection);
      setSelection(null);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change batches');
    } finally {
      setSaving(false);
    }
  }

  const active = options.filter((option) => option.isActive);
  if (!selection) return (
    <button type="button" className="text-xs text-accent underline" onClick={() => {
      setError(null);
      setSelection(selected.filter((batch) => active.some((option) => option.id === batch.id)).map((batch) => batch.id));
    }}>Edit batches</button>
  );

  return (
    <form onSubmit={save} className="mt-2 space-y-2 rounded-lg border border-border bg-surface-1 p-2 text-left">
      <fieldset disabled={saving} className="space-y-1">
        <legend className="text-xs font-semibold text-primary">Batches for {memberName}</legend>
        {active.length === 0 && <p className="text-xs text-secondary">No active batches.</p>}
        {active.map((batch) => (
          <label key={batch.id} className="flex items-center gap-2 text-xs text-primary">
            <input type="checkbox" checked={selection.includes(batch.id)} onChange={(event) => {
              const checked = event.target.checked;
              setSelection((previous) => checked ? [...(previous ?? []), batch.id] : (previous ?? []).filter((id) => id !== batch.id));
            }} />
            {batch.name}
          </label>
        ))}
      </fieldset>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="text-xs font-semibold text-accent underline">Save</button>
        <button type="button" disabled={saving} className="text-xs text-secondary" onClick={() => setSelection(null)}>Cancel</button>
      </div>
    </form>
  );
}
