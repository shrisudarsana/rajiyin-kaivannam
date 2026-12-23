import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  FolderPlus,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ArtworkRow,
  CollectionRow,
  CollectionType,
  PublicationStatus,
} from '../../types/database';
import { listAllArtworks } from '../../services/artworkService';
import {
  createCollection,
  deleteCollection,
  listAllCollections,
  updateCollection,
} from '../../services/collectionService';
import { ServiceError } from '../../services/serviceErrors';

interface AdminCollectionsManagerProps {
  onCollectionsChanged: () => void;
}

const COLLECTION_TYPES: { value: CollectionType; label: string }[] = [
  { value: 'custom', label: 'Custom Collection' },
  { value: 'year', label: 'Year Collection' },
  { value: 'category', label: 'Category' },
  { value: 'special', label: 'Special' },
];

export const AdminCollectionsManager: React.FC<AdminCollectionsManagerProps> = ({
  onCollectionsChanged,
}) => {
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [artworks, setArtworks] = useState<ArtworkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: 'error' | 'success' | 'info';
    text: string;
  } | null>(null);

  // Create form state (supports any custom name — zero hardcoded years or names)
  const [newName, setNewName] = useState('');
  const [newTamilName, setNewTamilName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newType, setNewType] = useState<CollectionType>('custom');
  const [newYear, setNewYear] = useState('');
  const [newStatus, setNewStatus] = useState<PublicationStatus>('published');
  const [creating, setCreating] = useState(false);

  // Edit modal state
  const [editing, setEditing] = useState<CollectionRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editTamilName, setEditTamilName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<PublicationStatus>('published');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deleting, setDeleting] = useState<CollectionRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cols, arts] = await Promise.all([listAllCollections(), listAllArtworks()]);
      setCollections(cols);
      setArtworks(arts);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to load collections.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const getCountsForCollection = (collectionId: string) => {
    const items = artworks.filter((a) => a.collection_id === collectionId);
    return {
      total: items.length,
      published: items.filter((a) => a.publication_status === 'published').length,
      drafts: items.filter((a) => a.publication_status === 'draft').length,
    };
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!newName.trim()) {
      setBanner({ type: 'error', text: 'Please enter a collection name.' });
      return;
    }

    let parsedYear: number | null = null;
    if (newType === 'year') {
      const n = Number(newYear.trim());
      if (!Number.isInteger(n) || n < 1900 || n > 2200) {
        setBanner({
          type: 'error',
          text: 'Year collections require a valid integer year between 1900 and 2200.',
        });
        return;
      }
      parsedYear = n;
    }

    const nextOrder =
      collections.length > 0
        ? Math.max(...collections.map((c) => c.display_order)) + 10
        : 10;

    setCreating(true);
    try {
      await createCollection({
        name: newName.trim(),
        tamil_name: newTamilName.trim() || null,
        description: newDescription.trim() || null,
        collection_type: newType,
        year: parsedYear,
        display_order: nextOrder,
        publication_status: newStatus,
      });

      setNewName('');
      setNewTamilName('');
      setNewDescription('');
      setNewType('custom');
      setNewYear('');
      setNewStatus('published');
      setBanner({
        type: 'success',
        text: 'Collection created. It will appear publicly once it holds published artwork.',
      });
      await loadData();
      onCollectionsChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to create collection.',
      });
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (col: CollectionRow) => {
    setEditing(col);
    setEditName(col.name);
    setEditTamilName(col.tamil_name ?? '');
    setEditDescription(col.description ?? '');
    setEditStatus(col.publication_status);
    setBanner(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editName.trim()) {
      setBanner({ type: 'error', text: 'Collection name is required.' });
      return;
    }

    setSavingEdit(true);
    try {
      await updateCollection(editing.id, {
        name: editName.trim(),
        tamil_name: editTamilName.trim() || null,
        description: editDescription.trim() || null,
        publication_status: editStatus,
      });
      setEditing(null);
      setBanner({ type: 'success', text: 'Collection updated.' });
      await loadData();
      onCollectionsChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to update collection.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= collections.length) return;

    const current = collections[index];
    const target = collections[swapIndex];
    const currentOrder = current.display_order;
    const targetOrder =
      target.display_order === currentOrder
        ? direction === 'up'
          ? currentOrder - 1
          : currentOrder + 1
        : target.display_order;

    setBusyId(current.id);
    setBanner(null);
    try {
      await Promise.all([
        updateCollection(current.id, { display_order: targetOrder }),
        updateCollection(target.id, { display_order: currentOrder }),
      ]);
      await loadData();
      onCollectionsChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to reorder collections.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    const counts = getCountsForCollection(deleting.id);
    if (counts.total > 0) {
      setBanner({
        type: 'error',
        text: `Cannot delete "${deleting.name}" while it still contains ${counts.total} artwork(s). Move or delete those artworks first.`,
      });
      setDeleting(null);
      return;
    }

    setDeletingBusy(true);
    setBanner(null);
    try {
      await deleteCollection(deleting.id);
      const removedName = deleting.name;
      setDeleting(null);
      setBanner({ type: 'success', text: `Collection "${removedName}" deleted.` });
      await loadData();
      onCollectionsChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to delete collection.',
      });
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="admin-upload-grid">
      {/* Create Collection Form */}
      <form className="admin-card admin-form" onSubmit={handleCreate} noValidate>
        <div>
          <h2 className="admin-card-title">Create Collection</h2>
          <p className="admin-card-tamil tamil-text">புதிய தொகுப்பு உருவாக்கு</p>
          <p className="admin-field-hint">
            Create any custom collection name or year. Collections appear in public Margazhi
            Collections automatically once they hold published artwork.
          </p>
        </div>

        <div className="admin-field">
          <label htmlFor="col-name">Collection Name *</label>
          <input
            id="col-name"
            type="text"
            className="admin-input"
            placeholder="e.g. 2026, Earlier Creations, or a custom title"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            disabled={creating}
            required
          />
        </div>

        <div className="admin-field">
          <label htmlFor="col-tamil">Tamil Name (Optional)</label>
          <input
            id="col-tamil"
            type="text"
            className="admin-input tamil-text"
            placeholder="விருப்பமான தமிழ் பெயர்"
            value={newTamilName}
            onChange={(e) => setNewTamilName(e.target.value)}
            disabled={creating}
          />
        </div>

        <div className="admin-field">
          <label htmlFor="col-desc">Description (Optional)</label>
          <textarea
            id="col-desc"
            className="admin-textarea"
            placeholder="Optional description for this collection"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            disabled={creating}
          />
        </div>

        <div className="admin-form-row">
          <div className="admin-field">
            <label htmlFor="col-type">Type</label>
            <select
              id="col-type"
              className="admin-select"
              value={newType}
              onChange={(e) => setNewType(e.target.value as CollectionType)}
              disabled={creating}
            >
              {COLLECTION_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-field">
            <label htmlFor="col-status">Visibility</label>
            <select
              id="col-status"
              className="admin-select"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as PublicationStatus)}
              disabled={creating}
            >
              <option value="published">Published (when non-empty)</option>
              <option value="draft">Draft (hidden)</option>
            </select>
          </div>
        </div>

        {newType === 'year' && (
          <div className="admin-field">
            <label htmlFor="col-year">Year (Required for Year Collections) *</label>
            <input
              id="col-year"
              type="number"
              min={1900}
              max={2200}
              className="admin-input"
              placeholder="YYYY"
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
              disabled={creating}
            />
          </div>
        )}

        <div className="admin-form-actions">
          <span className="admin-field-hint">
            Automatic date-based year assignment remains active on upload.
          </span>
          <button type="submit" className="btn-primary" disabled={creating}>
            {creating ? (
              <>
                <Loader2 size={14} className="admin-spinner" />
                <span>Creating…</span>
              </>
            ) : (
              <>
                <FolderPlus size={14} />
                <span>Create Collection</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Existing Collections Management List */}
      <div className="admin-card">
        <div className="admin-section-bar" style={{ marginBottom: '1rem' }}>
          <div>
            <h2 className="admin-card-title">Existing Collections</h2>
            <p className="admin-field-hint">
              Rename, edit, reorder, or delete collections stored in Supabase.
            </p>
          </div>
          <button
            type="button"
            className="admin-btn-ghost"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'admin-spinner' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        {banner && (
          <div
            className={`admin-alert admin-alert--${banner.type}`}
            role={banner.type === 'error' ? 'alert' : 'status'}
            style={{ marginBottom: '1rem' }}
          >
            {banner.type === 'success' ? (
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {loading ? (
          <div className="admin-loading" style={{ minHeight: '180px' }}>
            <Loader2 size={24} className="admin-spinner" />
            <span className="ui-label">Loading collections…</span>
          </div>
        ) : collections.length === 0 ? (
          <p className="admin-field-hint">No collections exist yet.</p>
        ) : (
          <ul className="admin-collection-list">
            {collections.map((col, idx) => {
              const counts = getCountsForCollection(col.id);
              const isBusy = busyId === col.id;
              return (
                <li key={col.id} className="admin-collection-item">
                  <div className="admin-collection-item-main">
                    <div className="admin-collection-item-head">
                      <h3 className="admin-collection-item-title">{col.name}</h3>
                      {col.is_permanent && (
                        <span className="admin-collection-tag">
                          <Lock size={10} />
                          <span>Permanent</span>
                        </span>
                      )}
                      <span
                        className={`admin-collection-tag ${
                          col.publication_status === 'published' ? 'is-published' : ''
                        }`}
                      >
                        {col.publication_status}
                      </span>
                    </div>

                    {col.tamil_name && (
                      <p className="admin-draft-tamil tamil-text">{col.tamil_name}</p>
                    )}

                    <p className="admin-collection-item-meta">
                      Type: {col.collection_type}
                      {col.year ? ` (${col.year})` : ''} · {counts.published} published ·{' '}
                      {counts.drafts} draft{counts.drafts === 1 ? '' : 's'}
                    </p>
                  </div>

                  <div className="admin-collection-item-actions">
                    <button
                      type="button"
                      className="admin-btn-ghost"
                      style={{ padding: '0.42rem' }}
                      onClick={() => handleMove(idx, 'up')}
                      disabled={idx === 0 || isBusy}
                      aria-label={`Move ${col.name} up`}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-btn-ghost"
                      style={{ padding: '0.42rem' }}
                      onClick={() => handleMove(idx, 'down')}
                      disabled={idx === collections.length - 1 || isBusy}
                      aria-label={`Move ${col.name} down`}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="admin-btn-ghost"
                      style={{ padding: '0.42rem 0.72rem' }}
                      onClick={() => openEdit(col)}
                      disabled={isBusy}
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>
                    {!col.is_permanent && (
                      <button
                        type="button"
                        className="admin-btn-danger"
                        style={{ padding: '0.42rem 0.62rem' }}
                        onClick={() => setDeleting(col)}
                        disabled={isBusy}
                        aria-label={`Delete ${col.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Edit Collection Modal */}
      {editing && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-col-title"
          onClick={() => !savingEdit && setEditing(null)}
        >
          <div className="admin-modal-card admin-modal-card--narrow" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="archive-modal-close"
              onClick={() => setEditing(null)}
              disabled={savingEdit}
              aria-label="Close edit collection dialog"
            >
              <X size={20} />
            </button>

            <h3 id="edit-col-title" className="admin-card-title">
              Edit Collection
            </h3>
            <p className="admin-card-tamil tamil-text">தொகுப்பைத் திருத்து</p>

            <form className="admin-form" onSubmit={handleSaveEdit}>
              <div className="admin-field">
                <label htmlFor="edit-col-name">Collection Name *</label>
                <input
                  id="edit-col-name"
                  type="text"
                  className="admin-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="edit-col-tamil">Tamil Name</label>
                <input
                  id="edit-col-tamil"
                  type="text"
                  className="admin-input tamil-text"
                  value={editTamilName}
                  onChange={(e) => setEditTamilName(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="edit-col-desc">Description</label>
                <textarea
                  id="edit-col-desc"
                  className="admin-textarea"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="edit-col-status">Publication Status</label>
                <select
                  id="edit-col-status"
                  className="admin-select"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as PublicationStatus)}
                >
                  <option value="published">Published (shown when non-empty)</option>
                  <option value="draft">Draft (hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="admin-form-actions">
                <button
                  type="button"
                  className="admin-btn-ghost"
                  onClick={() => setEditing(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Collection Confirmation Modal */}
      {deleting && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-col-title"
          onClick={() => !deletingBusy && setDeleting(null)}
        >
          <div className="admin-modal-card admin-modal-card--narrow" onClick={(e) => e.stopPropagation()}>
            <h3 id="delete-col-title" className="admin-card-title">
              Delete Collection?
            </h3>
            <p className="admin-field-hint" style={{ marginBlock: '0.85rem 1.35rem', fontSize: '0.92rem' }}>
              Are you sure you want to delete <strong>&ldquo;{deleting.name}&rdquo;</strong>?
              Collections that still contain artworks cannot be deleted.
            </p>
            <div className="admin-form-actions">
              <button
                type="button"
                className="admin-btn-ghost"
                onClick={() => setDeleting(null)}
                disabled={deletingBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn-danger"
                onClick={handleConfirmDelete}
                disabled={deletingBusy}
              >
                {deletingBusy ? 'Deleting…' : 'Delete Collection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
