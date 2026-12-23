import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  FolderLock,
  Folders,
  Globe,
  Loader2,
  LogOut,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  AuthState,
  checkIsAdmin,
  getAuthState,
  signOut,
  subscribeToAuthChanges,
} from '../../services/authService';
import { listAllArtworks } from '../../services/artworkService';
import { listAllCollections } from '../../services/collectionService';
import { KolamDiamondMark } from '../KolamMotif';
import { AdminCollectionsManager } from './AdminCollectionsManager';
import { AdminDraftManager } from './AdminDraftManager';
import { AdminLogin } from './AdminLogin';
import { AdminUploadForm } from './AdminUploadForm';

interface AdminPortalProps {
  onExit: () => void;
}

type AdminTab = 'upload' | 'drafts' | 'published' | 'collections';

export const AdminPortal: React.FC<AdminPortalProps> = ({ onExit }) => {
  const [authState, setAuthState] = useState<AuthState>({
    session: null,
    user: null,
    isAdmin: false,
  });
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('upload');
  const [counts, setCounts] = useState({ drafts: 0, published: 0 });
  const [collectionCount, setCollectionCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadCounts = useCallback(async () => {
    try {
      const [all, allCollections] = await Promise.all([
        listAllArtworks(),
        listAllCollections(),
      ]);
      setCounts({
        drafts: all.filter((a) => a.publication_status === 'draft').length,
        published: all.filter((a) => a.publication_status === 'published').length,
      });
      setCollectionCount(allCollections.length);
    } catch {
      // Counts will refresh inside the manager tabs cleanly.
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const state = await getAuthState();
        if (!active) return;
        setAuthState(state);
        if (state.isAdmin) {
          await loadCounts();
        }
      } finally {
        if (active) setCheckingAuth(false);
      }
    })();

    const unsubscribe = subscribeToAuthChanges(async (_event, session) => {
      if (!active) return;
      if (!session?.user) {
        setAuthState({ session: null, user: null, isAdmin: false });
        return;
      }
      const isAdmin = await checkIsAdmin(session.user.id);
      if (!active) return;
      setAuthState({ session, user: session.user, isAdmin });
      if (isAdmin) {
        loadCounts();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadCounts]);

  const handleSignOut = async () => {
    await signOut();
    setAuthState({ session: null, user: null, isAdmin: false });
    setCounts({ drafts: 0, published: 0 });
  };

  const handleDraftSaved = () => {
    setRefreshKey((k) => k + 1);
    loadCounts();
  };

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="container-wide admin-header-inner">
          <div className="admin-brand">
            <span className="admin-brand-mark" aria-hidden="true">
              <KolamDiamondMark size={18} />
            </span>
            <div>
              <p className="admin-brand-tamil tamil-text">ராஜியின் கைவண்ணம்</p>
              <span className="admin-brand-sub">Curator Studio</span>
            </div>
          </div>

          <div className="admin-header-actions">
            {authState.isAdmin && authState.user?.email && (
              <span className="admin-user-pill" title="Signed-in curator">
                <ShieldCheck size={14} strokeWidth={1.8} />
                <span>{authState.user.email}</span>
              </span>
            )}

            <button type="button" className="admin-btn-ghost" onClick={onExit}>
              <ArrowLeft size={14} />
              <span>Gallery</span>
            </button>

            {authState.isAdmin && (
              <button type="button" className="admin-btn-ghost" onClick={handleSignOut}>
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="admin-main">
        <div className="container-wide">
          {checkingAuth ? (
            <div className="admin-loading">
              <Loader2 size={28} className="admin-spinner" />
              <span className="ui-label">Checking curator session…</span>
            </div>
          ) : !authState.isAdmin ? (
            <AdminLogin
              onSuccess={(state) => {
                setAuthState(state);
                loadCounts();
              }}
              onExit={onExit}
            />
          ) : (
            <>
              <div className="admin-tabs" role="tablist" aria-label="Curator studio sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'upload'}
                  className={`admin-tab-btn ${activeTab === 'upload' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('upload')}
                >
                  <Upload size={14} />
                  <span>Upload Draft</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'drafts'}
                  className={`admin-tab-btn ${activeTab === 'drafts' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('drafts')}
                >
                  <FolderLock size={14} />
                  <span>Manage Drafts</span>
                  <span className="admin-tab-count">{counts.drafts}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'published'}
                  className={`admin-tab-btn ${activeTab === 'published' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('published')}
                >
                  <Globe size={14} />
                  <span>Published</span>
                  <span className="admin-tab-count">{counts.published}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'collections'}
                  className={`admin-tab-btn ${activeTab === 'collections' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('collections')}
                >
                  <Folders size={14} />
                  <span>Collections</span>
                  <span className="admin-tab-count">{collectionCount}</span>
                </button>
              </div>

              {activeTab === 'upload' && (
                <AdminUploadForm onDraftSaved={handleDraftSaved} />
              )}

              {activeTab === 'drafts' && (
                <AdminDraftManager
                  mode="draft"
                  refreshKey={refreshKey}
                  onCountsChange={setCounts}
                />
              )}

              {activeTab === 'published' && (
                <AdminDraftManager
                  mode="published"
                  refreshKey={refreshKey}
                  onCountsChange={setCounts}
                />
              )}

              {activeTab === 'collections' && (
                <AdminCollectionsManager onCollectionsChanged={handleDraftSaved} />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};
