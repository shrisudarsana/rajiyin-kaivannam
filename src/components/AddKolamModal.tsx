import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, ImagePlus, Layers, X } from 'lucide-react';
import { supabaseConfigStatus } from '../lib/supabaseClient';
import { KolamDiamondMark } from './KolamMotif';

interface AddKolamModalProps {
  open: boolean;
  onClose: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const AddKolamModal: React.FC<AddKolamModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-kolam-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          onClick={onClose}
        >
          <motion.div
            className="archive-modal"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.32, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="archive-modal-close"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={20} strokeWidth={1.6} />
            </button>

            <div className="archive-modal-header">
              <div className="section-kicker">
                <KolamDiamondMark size={13} className="hero-kicker-icon" />
                <span className="ui-label">Archival Expansion</span>
              </div>
              <p className="archive-modal-tamil tamil-text">புதிய கோலம் சேர்க்க</p>
              <h3 id="add-kolam-title" className="archive-modal-title">
                Add to the Museum
              </h3>
              <p className="archive-modal-desc">
                This opening edition preserves the first six original kolam photographs.
                Private uploading and season cataloguing will be connected in a future phase —
                without altering the serenity of the gallery.
              </p>
            </div>

            <div className="archive-modal-roadmap">
              <div className="roadmap-item">
                <span className="roadmap-icon" aria-hidden="true">
                  <ImagePlus size={17} strokeWidth={1.6} />
                </span>
                <div>
                  <h4>Original Photographs</h4>
                  <p>Upload full-resolution kolams untouched and uncropped.</p>
                </div>
              </div>

              <div className="roadmap-item">
                <span className="roadmap-icon" aria-hidden="true">
                  <Calendar size={17} strokeWidth={1.6} />
                </span>
                <div>
                  <h4>Margazhi Season Year</h4>
                  <p>Assign authentic years to populate the horizontal timeline.</p>
                </div>
              </div>

              <div className="roadmap-item">
                <span className="roadmap-icon" aria-hidden="true">
                  <Layers size={17} strokeWidth={1.6} />
                </span>
                <div>
                  <h4>Collections &amp; Notes</h4>
                  <p>Organise creations by motif and preserve family memories.</p>
                </div>
              </div>
            </div>

            <div className="archive-modal-footer">
              <span className="coming-soon-badge ui-label">
                {supabaseConfigStatus.configured
                  ? 'Supabase Configured · Admin Tools Next'
                  : 'Supabase Awaiting Credentials'}
              </span>
              <button type="button" className="btn-primary" onClick={onClose}>
                Return to Gallery
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
