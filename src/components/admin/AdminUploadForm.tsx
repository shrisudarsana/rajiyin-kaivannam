import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { DominantColour } from '../../types/database';
import {
  analyzeArtworkPhotograph,
  checkAiServiceStatus,
} from '../../services/aiService';
import {
  createArtwork,
  createDraftArtworkWithUpload,
} from '../../services/artworkService';
import { extractYearFromDate } from '../../services/collectionService';
import { ServiceError } from '../../services/serviceErrors';
import {
  createDraftSignedUrl,
  deleteDraftPhotograph,
  KOLAM_DRAFTS_BUCKET,
  uploadDraftPhotograph,
  validatePhotographFile,
} from '../../services/uploadService';

interface AdminUploadFormProps {
  onDraftSaved: () => void;
}

interface StagedDraftObject {
  storagePath: string;
  originalFilename: string;
}

const CATEGORY_OPTIONS = [
  'Floral Kolams',
  'Geometric Kolams',
  'Colourful Mandalas',
  'Traditional Rangolis',
  'Special Creations',
  'Uncategorized',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminUploadForm: React.FC<AdminUploadFormProps> = ({ onDraftSaved }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Holds the private storage object if AI analysis uploaded the original draft early,
  // so saving the draft reuses it without duplicating or re-uploading bytes.
  const [stagedDraft, setStagedDraft] = useState<StagedDraftObject | null>(null);

  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Floral Kolams');
  const [motifsInput, setMotifsInput] = useState('');
  const [creationDate, setCreationDate] = useState('');
  const [colours, setColours] = useState<DominantColour[]>([]);
  const [aiGenerated, setAiGenerated] = useState(false);

  const [aiChecking, setAiChecking] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiState, setAiState] = useState<'info' | 'success' | 'error'>('info');
  const [aiNotice, setAiNotice] = useState<string | null>(
    'Select an original photograph and click "Generate Metadata with AI" to analyse it privately with Gemini 3.5 Flash Lite — or enter metadata manually anytime.'
  );

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Revoke object URLs cleanly to prevent memory leaks.
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      setPreviewFailed(false);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    setPreviewFailed(false);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const cleanupStagedDraft = async (draft: StagedDraftObject | null) => {
    if (!draft) return;
    try {
      await deleteDraftPhotograph(draft.storagePath);
    } catch {
      // Non-blocking cleanup; never expose storage paths or secrets.
    }
  };

  const handleFileSelection = async (file: File | null) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!file) return;

    try {
      validatePhotographFile(file);
      if (stagedDraft) {
        await cleanupStagedDraft(stagedDraft);
        setStagedDraft(null);
      }
      setSelectedFile(file);
    } catch (err) {
      setSelectedFile(null);
      setErrorMessage(
        err instanceof ServiceError ? err.message : 'Selected file could not be accepted.'
      );
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    void handleFileSelection(file);
  };

  const handleAddColour = () => {
    setColours((prev) => [...prev, { name: '', hex: '#702C38' }]);
  };

  const handleUpdateColour = (index: number, patch: Partial<DominantColour>) => {
    setColours((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveColour = (index: number) => {
    setColours((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleRunAiCheck = async () => {
    setAiChecking(true);
    setAiNotice(null);
    try {
      const res = await checkAiServiceStatus();
      setAiState(res.status === 'configured' ? 'success' : 'info');
      setAiNotice(res.message);
    } catch (err) {
      setAiState('error');
      setAiNotice(
        err instanceof ServiceError
          ? err.message
          : 'AI analysis service is currently unavailable. Please enter metadata manually.'
      );
    } finally {
      setAiChecking(false);
    }
  };

  /**
   * Generates editable metadata from the untouched original image using a
   * short-lived signed URL (60 seconds) pointing to private `rajiyin-kolams-drafts`.
   * Never exposes signed URLs, keys, or tokens, and never guesses creation dates.
   */
  const handleGenerateMetadataWithAi = async () => {
    setErrorMessage(null);

    if (!selectedFile) {
      setAiState('info');
      setAiNotice(
        'Please select an original kolam photograph above first, then click "Generate Metadata with AI".'
      );
      return;
    }

    setAiAnalyzing(true);
    setAiState('info');
    setAiNotice(
      stagedDraft
        ? 'Generating metadata with Gemini 3.5 Flash Lite using your private draft photograph…'
        : 'Uploading untouched original privately and analysing with Gemini 3.5 Flash Lite…'
    );

    try {
      let activeDraft = stagedDraft;
      if (!activeDraft) {
        const folder = creationDate.trim()
          ? creationDate.trim().slice(0, 4)
          : 'earlier-creations';
        const uploaded = await uploadDraftPhotograph(selectedFile, folder);
        activeDraft = {
          storagePath: uploaded.storagePath,
          originalFilename: uploaded.originalFilename,
        };
        setStagedDraft(activeDraft);
      }

      // Short-lived private signed URL (60 s) — never logged or displayed.
      const signedUrl = await createDraftSignedUrl(activeDraft.storagePath, 60);
      const res = await analyzeArtworkPhotograph({ imageUrl: signedUrl });

      if (res.status === 'not_configured') {
        setAiState('info');
        setAiNotice(res.message);
        return;
      }

      setTitle(res.data.title);
      setTamilTitle(res.data.tamilTitle);
      setDescription(res.data.description);
      if (CATEGORY_OPTIONS.includes(res.data.category)) {
        setCategory(res.data.category);
      } else {
        setCategory('Special Creations');
      }
      setMotifsInput(res.data.motifs.join(', '));
      setColours(res.data.dominantColours);
      setAiGenerated(true);

      // Creation date is intentionally NEVER set or guessed by AI.
      setAiState('success');
      setAiNotice(
        `Metadata generated with ${res.provider} (${res.model}). Review and edit every field before saving. Creation date remains unchanged.`
      );
    } catch (err) {
      setAiState('error');
      setAiNotice(
        err instanceof ServiceError
          ? err.message
          : 'Could not generate metadata right now. You can enter all fields manually.'
      );
    } finally {
      setAiAnalyzing(false);
    }
  };

  // Safe live preview of automatic collection assignment
  let collectionPreviewText =
    'Undated artwork → automatically assigned to permanent Earlier Creations collection.';
  if (creationDate.trim()) {
    try {
      const year = extractYearFromDate(creationDate);
      if (year !== null) {
        collectionPreviewText = `Creation date recorded → automatically assigned to ${year} collection (stays private as draft until an artwork in ${year} is published).`;
      }
    } catch (err) {
      collectionPreviewText =
        err instanceof ServiceError ? err.message : 'Enter a valid date or leave blank.';
    }
  }

  const resetForm = () => {
    setSelectedFile(null);
    setStagedDraft(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setTitle('');
    setTamilTitle('');
    setDescription('');
    setCategory('Floral Kolams');
    setMotifsInput('');
    setCreationDate('');
    setColours([]);
    setAiGenerated(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!selectedFile) {
      setErrorMessage('Please select an original kolam photograph first.');
      return;
    }

    if (!title.trim()) {
      setErrorMessage('Please enter an English title for this draft.');
      return;
    }

    const motifs = motifsInput
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const dominantColours = colours
      .filter((c) => c.name.trim() && c.hex.trim())
      .map((c) => ({ name: c.name.trim(), hex: c.hex.trim().toUpperCase() }));

    setSaving(true);
    try {
      let saved;
      if (stagedDraft) {
        // Reuse the exact private draft object uploaded during AI analysis (no duplicate upload).
        saved = await createArtwork({
          imageUrl: null,
          storageBucket: KOLAM_DRAFTS_BUCKET,
          storagePath: stagedDraft.storagePath,
          originalFilename: stagedDraft.originalFilename,
          title: title.trim(),
          tamilTitle: tamilTitle.trim() || null,
          description: description.trim(),
          category,
          creationDate: creationDate.trim() || null,
          dominantColours,
          motifs,
          aiGenerated,
          publicationStatus: 'draft',
        });
      } else {
        saved = await createDraftArtworkWithUpload({
          file: selectedFile,
          title: title.trim(),
          tamilTitle: tamilTitle.trim() || null,
          description: description.trim(),
          category,
          creationDate: creationDate.trim() || null,
          dominantColours,
          motifs,
          aiGenerated,
          folder: creationDate.trim() ? creationDate.trim().slice(0, 4) : 'earlier-creations',
        });
      }

      setSuccessMessage(
        `Draft "${saved.title}" saved securely to private storage (rajiyin-kolams-drafts). Review it anytime under Manage Drafts.`
      );
      resetForm();
      setAiState('info');
      setAiNotice(
        'Select an original photograph and click "Generate Metadata with AI" to analyse it privately with Gemini 3.5 Flash Lite — or enter metadata manually anytime.'
      );
      onDraftSaved();
    } catch (err) {
      setErrorMessage(
        err instanceof ServiceError
          ? err.message
          : 'Failed to save draft artwork. Any uploaded draft file was rolled back if possible.'
      );
    } finally {
      setSaving(false);
    }
  };

  const isBusy = saving || aiAnalyzing || aiChecking;

  return (
    <form className="admin-upload-grid" onSubmit={handleSubmit} noValidate>
      {/* Left Column: Untouched Photograph Selection & Preview */}
      <div className="admin-card">
        <h2 className="admin-card-title">Original Photograph</h2>
        <p className="admin-card-tamil tamil-text">அசல் கோலப் புகைப்படம்</p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif"
          className="sr-only"
          onChange={(e) => void handleFileSelection(e.target.files?.[0] ?? null)}
        />

        {!selectedFile ? (
          <div
            className={`admin-dropzone ${isDragging ? 'is-dragging' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="Select original kolam photograph"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <span className="admin-dropzone-icon" aria-hidden="true">
              <Upload size={22} strokeWidth={1.6} />
            </span>
            <h4>Select or drop an original photo</h4>
            <p>Supports JPG, JPEG, PNG, HEIC, and HEIF up to 25 MB.</p>
          </div>
        ) : (
          <div>
            <div className="admin-preview-box">
              {previewUrl && !previewFailed ? (
                <img
                  src={previewUrl}
                  alt="Original selected kolam preview"
                  onError={() => setPreviewFailed(true)}
                />
              ) : (
                <div className="admin-preview-fallback">
                  <ImageIcon size={32} strokeWidth={1.4} />
                  <p>
                    Preview unavailable in this browser (common for HEIC/HEIF files). The
                    original file bytes will still be uploaded untouched.
                  </p>
                </div>
              )}
            </div>

            <div className="admin-file-meta">
              <div>
                <p className="admin-file-name">{selectedFile.name}</p>
                <p className="admin-file-details">
                  {formatBytes(selectedFile.size)} ·{' '}
                  {selectedFile.type || 'type inferred from extension'}
                  {stagedDraft ? ' · Staged in private drafts' : ''}
                </p>
              </div>
              <button
                type="button"
                className="admin-btn-ghost"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
              >
                Choose Another
              </button>
            </div>
          </div>
        )}

        <p className="admin-preservation-note">
          <Lock size={15} strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Uploaded straight to private <strong>rajiyin-kolams-drafts</strong> with{' '}
            <code>upsert: false</code>. No cropping, compression, resizing, or AI alteration.
          </span>
        </p>

        {/* AI Metadata Assistant */}
        <div className="admin-ai-box">
          <div className="admin-ai-header">
            <span className="admin-ai-title">
              <Sparkles size={14} strokeWidth={1.8} />
              <span>AI Metadata Assistant</span>
            </span>
            <button
              type="button"
              className="admin-btn-ghost"
              onClick={handleRunAiCheck}
              disabled={isBusy}
            >
              {aiChecking ? (
                <>
                  <Loader2 size={13} className="admin-spinner" />
                  <span>Checking…</span>
                </>
              ) : (
                <span>Check AI Status</span>
              )}
            </button>
          </div>

          <button
            type="button"
            className="admin-btn-peacock admin-ai-generate-btn"
            onClick={handleGenerateMetadataWithAi}
            disabled={isBusy || !selectedFile}
          >
            {aiAnalyzing ? (
              <>
                <Loader2 size={15} className="admin-spinner" />
                <span>Analysing with Gemini…</span>
              </>
            ) : (
              <>
                <Sparkles size={15} strokeWidth={1.8} />
                <span>Generate Metadata with AI</span>
              </>
            )}
          </button>

          <p className="admin-ai-desc">
            Uses Gemini 3.5 Flash Lite via a short-lived private signed URL to suggest English &amp;
            Tamil titles, description, category, motifs, and dominant colours. Creation dates
            are never guessed.
          </p>

          {aiNotice && (
            <div className={`admin-alert admin-alert--${aiState}`}>
              {aiState === 'success' ? (
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <span>{aiNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Editable Metadata Form */}
      <div className="admin-card">
        <h2 className="admin-card-title">Draft Details</h2>
        <p className="admin-card-tamil tamil-text">படைப்பு விவரங்கள்</p>

        <div className="admin-form">
          {errorMessage && (
            <div className="admin-alert admin-alert--error" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="admin-alert admin-alert--success" role="status">
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="admin-field">
            <label htmlFor="draft-title">English Title *</label>
            <input
              id="draft-title"
              type="text"
              className="admin-input"
              placeholder="e.g. Lotus in Peacock Green"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isBusy}
              required
            />
          </div>

          <div className="admin-field">
            <label htmlFor="draft-tamil-title">Tamil Title (Optional)</label>
            <input
              id="draft-tamil-title"
              type="text"
              className="admin-input tamil-text"
              placeholder="எ.கா. தாமரை வண்ணக் கோலம்"
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
              disabled={isBusy}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="draft-description">Artistic Description</label>
            <textarea
              id="draft-description"
              className="admin-textarea"
              placeholder="Describe only what is visible — symmetry, petals, pigments, and flourishes."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isBusy}
            />
          </div>

          <div className="admin-form-row">
            <div className="admin-field">
              <label htmlFor="draft-category">Collection Category</label>
              <select
                id="draft-category"
                className="admin-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isBusy}
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-field">
              <label htmlFor="draft-date">Exact Creation Date (Optional)</label>
              <input
                id="draft-date"
                type="date"
                className="admin-input"
                value={creationDate}
                onChange={(e) => setCreationDate(e.target.value)}
                disabled={isBusy}
              />
            </div>
          </div>

          <div className="admin-collection-preview">
            <Calendar size={15} strokeWidth={1.7} style={{ flexShrink: 0 }} />
            <span>{collectionPreviewText}</span>
          </div>

          <div className="admin-field">
            <label htmlFor="draft-motifs">Visible Motifs (Comma Separated)</label>
            <input
              id="draft-motifs"
              type="text"
              className="admin-input"
              placeholder="e.g. lotus, spiral tendrils, scalloped arches"
              value={motifsInput}
              onChange={(e) => setMotifsInput(e.target.value)}
              disabled={isBusy}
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
                onClick={handleAddColour}
                disabled={isBusy}
                style={{ padding: '0.32rem 0.65rem', fontSize: '0.64rem' }}
              >
                <Plus size={12} />
                <span>Add Colour</span>
              </button>
            </div>

            {colours.length === 0 ? (
              <p className="admin-field-hint">
                No colours added yet. Generate with AI or click &ldquo;Add Colour&rdquo; to
                record observed pigments.
              </p>
            ) : (
              <div className="admin-colour-editor">
                {colours.map((col, idx) => (
                  <div key={idx} className="admin-colour-row admin-colour-row--hex">
                    <input
                      type="color"
                      className="admin-colour-picker"
                      value={/^#[0-9a-fA-F]{6}$/.test(col.hex) ? col.hex : '#702C38'}
                      onChange={(e) =>
                        handleUpdateColour(idx, { hex: e.target.value.toUpperCase() })
                      }
                      aria-label={`Colour swatch ${idx + 1}`}
                    />
                    <input
                      type="text"
                      className="admin-input"
                      placeholder="Colour name (e.g. Peacock Green)"
                      value={col.name}
                      onChange={(e) => handleUpdateColour(idx, { name: e.target.value })}
                    />
                    <input
                      type="text"
                      className="admin-input admin-hex-input"
                      placeholder="#RRGGBB"
                      value={col.hex}
                      onChange={(e) => handleUpdateColour(idx, { hex: e.target.value })}
                      aria-label={`HEX code ${idx + 1}`}
                    />
                    <button
                      type="button"
                      className="admin-btn-ghost"
                      onClick={() => handleRemoveColour(idx)}
                      aria-label={`Remove colour ${idx + 1}`}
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
            <span className="admin-field-hint">
              Saves strictly as a <strong>private draft</strong>.
            </span>
            <button type="submit" className="btn-primary" disabled={isBusy}>
              {saving ? (
                <>
                  <Loader2 size={15} className="admin-spinner" />
                  <span>Saving Draft…</span>
                </>
              ) : (
                <>
                  <Upload size={14} strokeWidth={1.8} />
                  <span>Save Private Draft</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
