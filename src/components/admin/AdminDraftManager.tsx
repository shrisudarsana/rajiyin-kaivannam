import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ArtworkRow, CollectionRow, DominantColour } from '../../types/database';
import { analyzeArtworkPhotograph } from '../../services/aiService';
import {
  deleteArtworkWithStorage,
  listAllArtworks,
  publishArtworkDraft,
  updateArtwork,
} from '../../services/artworkService';
import { listAllCollections } from '../../services/collectionService';
import { ServiceError } from '../../services/serviceErrors';
import { createDraftSignedUrl } from '../../services/uploadService';

interface AdminDraftManagerProps {
  mode: 'draft' | 'published';
  refreshKey: number;
  onCountsChange: (counts: { drafts: number; published: number }) => void;
}

const CATEGORY_OPTIONS = [
  'Floral Kolams',
  'Geometric Kolams',
  'Colourful Mandalas',
  'Traditional Rangolis',
  'Special Creations',
  'Uncategorized',
];

export const AdminDraftManager: React.FC<AdminDraftManagerProps> = ({
  mode,
  refreshKey,
  onCountsChange,
}) => {
  const [items, setItems] = useState<ArtworkRow[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: 'error' | 'success' | 'info';
    text: string;
  } | null>(null);

  // Edit modal state
  const [editing, setEditing] = useState<ArtworkRow | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTamilTitle, setEditTamilTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editMotifs, setEditMotifs] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCollectionId, setEditCollectionId] = useState('');
  const [editColours, setEditColours] = useState<DominantColour[]>([]);
  const [editAiGenerated, setEditAiGenerated] = useState(false);
  const [editAiAnalyzing, setEditAiAnalyzing] = useState(false);
  const [editAiNotice, setEditAiNotice] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Pre-publish preview modal state
  const [previewing, setPreviewing] = useState<ArtworkRow | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Delete confirmation modal state
  const [deleting, setDeleting] = useState<ArtworkRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setBanner(null);
    try {
      const [allArtworks, allCollections] = await Promise.all([
        listAllArtworks(),
        listAllCollections(),
      ]);

      const drafts = allArtworks.filter((a) => a.publication_status === 'draft');
      const published = allArtworks.filter((a) => a.publication_status === 'published');
      onCountsChange({ drafts: drafts.length, published: published.length });

      setCollections(allCollections);
      const visible = mode === 'draft' ? drafts : published;
      setItems(visible);

      // Generate short-lived signed URLs ONLY for private drafts.
      if (mode === 'draft') {
        const nextUrls: Record<string, string> = {};
        await Promise.all(
          visible.map(async (row) => {
            if (row.storage_path && row.storage_bucket === 'rajiyin-kolams-drafts') {
              try {
                nextUrls[row.id] = await createDraftSignedUrl(row.storage_path, 300);
              } catch {
                // Leave preview missing rather than falling back to any public URL.
              }
            }
          })
        );
        setSignedUrls(nextUrls);
      } else {
        setSignedUrls({});
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to load archive items.',
      });
    } finally {
      setLoading(false);
    }
  }, [mode, onCountsChange]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const getCollectionName = (collectionId: string) => {
    const match = collections.find((c) => c.id === collectionId);
    return match ? match.name : 'Collection';
  };

  const openEdit = (artwork: ArtworkRow) => {
    setEditing(artwork);
    setEditTitle(artwork.title);
    setEditTamilTitle(artwork.tamil_title ?? '');
    setEditDescription(artwork.description ?? '');
    setEditCategory(artwork.category || 'Uncategorized');
    setEditMotifs((artwork.motifs ?? []).join(', '));
    setEditDate(artwork.creation_date ?? '');
    setEditCollectionId(artwork.collection_id);
    setEditColours(Array.isArray(artwork.dominant_colours) ? artwork.dominant_colours : []);
    setEditAiGenerated(Boolean(artwork.ai_generated));
    setEditAiNotice(null);
    setBanner(null);
  };

  /**
   * Generates editable metadata for an already-uploaded draft using a
   * short-lived signed URL (60 seconds) from private `rajiyin-kolams-drafts`.
   * Never exposes signed URLs, keys, or tokens, and never alters `editDate`.
   */
  const handleGenerateEditMetadata = async () => {
    if (!editing) return;
    setEditAiAnalyzing(true);
    setEditAiNotice({
      type: 'info',
      text: 'Generating metadata with Gemini 3.5 Flash Lite using the original stored photograph…',
    });

    try {
      let analysisUrl: string | null = null;
      if (editing.storage_bucket === 'rajiyin-kolams-drafts' && editing.storage_path) {
        analysisUrl = await createDraftSignedUrl(editing.storage_path, 60);
      } else if (editing.image_url) {
        analysisUrl = editing.image_url;
      }

      if (!analysisUrl) {
        setEditAiNotice({
          type: 'error',
          text: 'No accessible stored photograph was found for this artwork.',
        });
        return;
      }

      const res = await analyzeArtworkPhotograph({ imageUrl: analysisUrl });
      if (res.status === 'not_configured') {
        setEditAiNotice({ type: 'info', text: res.message });
        return;
      }

      setEditTitle(res.data.title);
      setEditTamilTitle(res.data.tamilTitle);
      setEditDescription(res.data.description);
      setEditCategory(
        CATEGORY_OPTIONS.includes(res.data.category) ? res.data.category : 'Special Creations'
      );
      setEditMotifs(res.data.motifs.join(', '));
      setEditColours(res.data.dominantColours);
      setEditAiGenerated(true);

      // Creation date (`editDate`) is intentionally never modified by AI.
      setEditAiNotice({
        type: 'success',
        text: `Generated with ${res.provider} (${res.model}). Edit any field below before clicking Save Changes. Creation date was not altered.`,
      });
    } catch (err) {
      setEditAiNotice({
        type: 'error',
        text:
          err instanceof ServiceError
            ? err.message
            : 'Could not generate metadata right now. You can edit all fields manually.',
      });
    } finally {
      setEditAiAnalyzing(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editTitle.trim()) {
      setBanner({ type: 'error', text: 'Artwork title is required.' });
      return;
    }

    const dominantColours = editColours
      .filter((c) => c.name.trim() && c.hex.trim())
      .map((c) => ({ name: c.name.trim(), hex: c.hex.trim().toUpperCase() }));

    setSavingEdit(true);
    try {
      const normalizedNewDate = editDate.trim() || null;
      const dateChanged = normalizedNewDate !== (editing.creation_date ?? null);

      await updateArtwork(editing.id, {
        title: editTitle.trim(),
        tamil_title: editTamilTitle.trim() || null,
        description: editDescription.trim(),
        category: editCategory,
        motifs: editMotifs
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
        dominant_colours: dominantColours,
        ai_generated: editAiGenerated,
        // If date changed, let automatic year/Earlier Creations assignment run.
        // If date is unchanged, allow explicit reassignment to any collection.
        ...(dateChanged
          ? { creation_date: normalizedNewDate }
          : { collection_id: editCollectionId }),
      });
      setEditing(null);
      setBanner({ type: 'success', text: 'Metadata updated successfully.' });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to update metadata.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (!previewing) return;
    setPublishing(true);
    setBanner(null);
    try {
      const result = await publishArtworkDraft(previewing.id);
      setPreviewing(null);
      setBanner({
        type: result.draftCleanupWarning ? 'info' : 'success',
        text: result.draftCleanupWarning
          ? result.draftCleanupWarning
          : `"${result.artwork.title}" has been published byte-identically to public storage.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to publish draft.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    setBanner(null);
    try {
      const res = await deleteArtworkWithStorage(deleting.id);
      const removedTitle = deleting.title;
      setDeleting(null);
      setBanner({
        type: res.storageCleanupWarning ? 'info' : 'success',
        text: res.storageCleanupWarning
          ? res.storageCleanupWarning
          : `"${removedTitle}" was deleted from the archive.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ServiceError ? err.message : 'Failed to delete item.',
      });
    } finally {
      setDeletingBusy(false);
    }
  };

  const renderPreviewSrc = (row: ArtworkRow): string | null => {
    if (mode === 'draft') {
      return signedUrls[row.id] ?? null;
    }
    return row.image_url;
  };

  return (
    <div>
      <div className="admin-section-bar">
        <div>
          <h2 className="admin-card-title">
            {mode === 'draft' ? 'Saved Private Drafts' : 'Published Archive'}
          </h2>
          <p className="admin-field-hint">
            {mode === 'draft'
              ? 'Unpublished photographs live strictly in private rajiyin-kolams-drafts and are previewed via short-lived signed URLs.'
              : 'Live published artworks served from the public rajiyin-kolams bucket.'}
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
          style={{ marginBottom: '1.25rem' }}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {loading ? (
        <div className="admin-loading" style={{ minHeight: '280px' }}>
          <Loader2 size={26} className="admin-spinner" />
          <span className="ui-label">Loading archive…</span>
        </div>
      ) : items.length === 0 ? (
        <div className="admin-empty-state">
          <ImageIcon size={30} strokeWidth={1.4} />
          <h3>{mode === 'draft' ? 'No saved drafts yet' : 'No published uploads yet'}</h3>
          <p>
            {mode === 'draft'
              ? 'Use the Upload Draft tab to store an untouched original kolam privately.'
              : 'Published drafts from Supabase will appear here once transferred to public storage.'}
          </p>
        </div>
      ) : (
        <div className="admin-draft-grid">
          {items.map((row) => {
            const imgSrc = renderPreviewSrc(row);
            return (
              <article key={row.id} className="admin-draft-card">
                <div className="admin-draft-media">
                  {imgSrc ? (
                    <img src={imgSrc} alt={row.title} />
                  ) : (
                    <div className="admin-preview-fallback">
                      <Lock size={22} />
                      <span>Private preview unavailable</span>
                    </div>
                  )}
                  <span
                    className={`admin-draft-badge ${
                      mode === 'published' ? 'admin-draft-badge--published' : ''
                    }`}
                  >
                    {mode === 'draft' ? <Lock size={11} /> : <Globe size={11} />}
                    <span>{mode === 'draft' ? 'Private Draft' : 'Published'}</span>
                  </span>
                </div>

                <div className="admin-draft-body">
                  <h3 className="admin-draft-title">{row.title}</h3>
                  {row.tamil_title && (
                    <p className="admin-draft-tamil tamil-text">{row.tamil_title}</p>
                  )}

                  <div className="admin-draft-meta">
                    <span>{row.category}</span>
                    <span>•</span>
                    <span>{getCollectionName(row.collection_id)}</span>
                    <span>•</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} />
                      {row.creation_date ?? 'Undated'}
                    </span>
                  </div>

                  {row.description && <p className="admin-draft-desc">{row.description}</p>}

                  <div className="admin-draft-actions">
                    <button
                      type="button"
                      className="admin-btn-ghost"
                      onClick={() => openEdit(row)}
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>

                    {mode === 'draft' && (
                      <button
                        type="button"
                        className="admin-btn-peacock"
                        style={{ padding: '0.52rem 0.9rem', fontSize: '0.68rem' }}
                        onClick={() => setPreviewing(row)}
                      >
                        <Eye size={13} />
                        <span>Preview &amp; Publish</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="admin-btn-danger"
                      style={{ marginLeft: 'auto', padding: '0.52rem 0.72rem' }}
                      onClick={() => setDeleting(row)}
                      aria-label={`Delete ${row.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editing && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-artwork-title"
          onClick={() => !savingEdit && setEditing(null)}
        >
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="archive-modal-close"
              onClick={() => setEditing(null)}
              disabled={savingEdit}
              aria-label="Close edit dialog"
            >
              <X size={20} />
            </button>

            <h3 id="edit-artwork-title" className="admin-card-title">
              Edit Artwork Metadata
            </h3>
            <p className="admin-card-tamil tamil-text">விவரங்களைத் திருத்து</p>

            <div className="admin-ai-box" style={{ marginTop: 0, marginBottom: '1.25rem' }}>
              <div className="admin-ai-header">
                <span className="admin-ai-title">
                  <Sparkles size={14} strokeWidth={1.8} />
                  <span>AI Metadata Assistant</span>
                </span>
                <button
                  type="button"
                  className="admin-btn-peacock"
                  style={{ padding: '0.52rem 0.95rem', fontSize: '0.68rem' }}
                  onClick={handleGenerateEditMetadata}
                  disabled={editAiAnalyzing || savingEdit}
                >
                  {editAiAnalyzing ? (
                    <>
                      <Loader2 size={13} className="admin-spinner" />
                      <span>Analysing…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} />
                      <span>Generate Metadata with AI</span>
                    </>
                  )}
                </button>
              </div>
              {editAiNotice && (
                <div className={`admin-alert admin-alert--${editAiNotice.type}`}>
                  {editAiNotice.type === 'success' ? (
                    <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : (
                    <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  )}
                  <span>{editAiNotice.text}</span>
                </div>
              )}
            </div>

            <form className="admin-form" onSubmit={handleSaveEdit}>
              <div className="admin-field">
                <label htmlFor="edit-title">English Title *</label>
                <input
                  id="edit-title"
                  type="text"
                  className="admin-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="edit-tamil">Tamil Title</label>
                <input
                  id="edit-tamil"
                  type="text"
                  className="admin-input tamil-text"
                  value={editTamilTitle}
                  onChange={(e) => setEditTamilTitle(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="edit-desc">Description</label>
                <textarea
                  id="edit-desc"
                  className="admin-textarea"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-field">
                  <label htmlFor="edit-cat">Category</label>
                  <select
                    id="edit-cat"
                    className="admin-select"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-field">
                  <label htmlFor="edit-date">Exact Creation Date</label>
                  <input
                    id="edit-date"
                    type="date"
                    className="admin-input"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="admin-field">
                <label htmlFor="edit-collection">Assigned Collection</label>
                <select
                  id="edit-collection"
                  className="admin-select"
                  value={editCollectionId}
                  onChange={(e) => setEditCollectionId(e.target.value)}
                  disabled={
                    (editDate.trim() || null) !== (editing.creation_date ?? null)
                  }
                >
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                      {col.publication_status !== 'published'
                        ? ` (${col.publication_status})`
                        : ''}
                    </option>
                  ))}
                </select>
                {(editDate.trim() || null) !== (editing.creation_date ?? null) && (
                  <p className="admin-field-hint">
                    Date changed — automatic year / Earlier Creations assignment will apply on save.
                  </p>
                )}
              </div>

              <div className="admin-field">
                <label htmlFor="edit-motifs">Motifs (Comma Separated)</label>
                <input
                  id="edit-motifs"
                  type="text"
                  className="admin-input"
                  value={editMotifs}
                  onChange={(e) => setEditMotifs(e.target.value)}
                />
              </div>

              <div className="admin-field">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <label>Observed Dominant Colours</label>
                  <button
                    type="button"
                    className="admin-btn-ghost"
                    onClick={() =>
                      setEditColours((prev) => [...prev, { name: '', hex: '#702C38' }])
                    }
                    disabled={savingEdit || editAiAnalyzing}
                    style={{ padding: '0.32rem 0.65rem', fontSize: '0.64rem' }}
                  >
                    <Plus size={12} />
                    <span>Add Colour</span>
                  </button>
                </div>

                {editColours.length === 0 ? (
                  <p className="admin-field-hint">
                    No colours recorded yet. Generate with AI or add pigments manually.
                  </p>
                ) : (
                  <div className="admin-colour-editor">
                    {editColours.map((col, idx) => (
                      <div key={idx} className="admin-colour-row admin-colour-row--hex">
                        <input
                          type="color"
                          className="admin-colour-picker"
                          value={/^#[0-9a-fA-F]{6}$/.test(col.hex) ? col.hex : '#702C38'}
                          onChange={(e) =>
                            setEditColours((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, hex: e.target.value.toUpperCase() } : item
                              )
                            )
                          }
                          aria-label={`Edit colour swatch ${idx + 1}`}
                        />
                        <input
                          type="text"
                          className="admin-input"
                          placeholder="Colour name"
                          value={col.name}
                          onChange={(e) =>
                            setEditColours((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              )
                            )
                          }
                        />
                        <input
                          type="text"
                          className="admin-input admin-hex-input"
                          placeholder="#RRGGBB"
                          value={col.hex}
                          onChange={(e) =>
                            setEditColours((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, hex: e.target.value } : item
                              )
                            )
                          }
                          aria-label={`Edit HEX code ${idx + 1}`}
                        />
                        <button
                          type="button"
                          className="admin-btn-ghost"
                          onClick={() =>
                            setEditColours((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove edit colour ${idx + 1}`}
                          style={{ padding: '0.55rem' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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

      {/* Pre-Publish Preview Modal */}
      {previewing && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-preview-title"
          onClick={() => !publishing && setPreviewing(null)}
        >
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="archive-modal-close"
              onClick={() => setPreviewing(null)}
              disabled={publishing}
              aria-label="Close publish preview"
            >
              <X size={20} />
            </button>

            <h3 id="publish-preview-title" className="admin-card-title">
              Preview Before Publishing
            </h3>
            <p className="admin-field-hint">
              Confirming will copy the exact untouched original bytes from private{' '}
              <code>rajiyin-kolams-drafts</code> to public <code>rajiyin-kolams</code> and
              publish this artwork to its collection.
            </p>

            <div className="admin-publish-preview">
              {signedUrls[previewing.id] ? (
                <img src={signedUrls[previewing.id]} alt={previewing.title} />
              ) : (
                <div className="admin-preview-fallback">
                  <ImageIcon size={28} />
                  <span>Preview unavailable — original draft bytes remain safe.</span>
                </div>
              )}
            </div>

            <div className="admin-form" style={{ gap: '0.5rem' }}>
              <h4 className="admin-draft-title" style={{ fontSize: '1.65rem' }}>
                {previewing.title}
              </h4>
              {previewing.tamil_title && (
                <p className="admin-draft-tamil tamil-text">{previewing.tamil_title}</p>
              )}
              <div className="admin-draft-meta">
                <span>Collection: {getCollectionName(previewing.collection_id)}</span>
                <span>•</span>
                <span>Date: {previewing.creation_date ?? 'Undated (Earlier Creations)'}</span>
              </div>
              {previewing.description && (
                <p className="admin-field-hint" style={{ fontSize: '0.9rem' }}>
                  {previewing.description}
                </p>
              )}
            </div>

            <div className="admin-form-actions" style={{ marginTop: '1.25rem' }}>
              <button
                type="button"
                className="admin-btn-ghost"
                onClick={() => setPreviewing(null)}
                disabled={publishing}
              >
                Keep as Draft
              </button>
              <button
                type="button"
                className="admin-btn-peacock"
                onClick={handleConfirmPublish}
                disabled={publishing}
              >
                {publishing ? (
                  <>
                    <Loader2 size={14} className="admin-spinner" />
                    <span>Publishing…</span>
                  </>
                ) : (
                  <>
                    <Globe size={14} />
                    <span>Confirm &amp; Publish</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          onClick={() => !deletingBusy && setDeleting(null)}
        >
          <div
            className="admin-modal-card admin-modal-card--narrow"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-confirm-title" className="admin-card-title">
              Delete Artwork?
            </h3>
            <p className="admin-field-hint" style={{ marginBlock: '0.85rem 1.35rem', fontSize: '0.92rem' }}>
              Are you sure you want to permanently remove{' '}
              <strong>&ldquo;{deleting.title}&rdquo;</strong> and its stored object from{' '}
              <code>{deleting.storage_bucket}</code>? This action cannot be undone.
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
                {deletingBusy ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
