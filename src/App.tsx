import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ClipboardList,
  FilePlus2,
  History,
  LogOut,
  RefreshCw,
  Settings,
  Unplug,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminSettingsView } from './components/AdminSettingsView';
import { ClaimDetailModal } from './components/ClaimDetailModal';
import { ClaimFormModal } from './components/ClaimFormModal';
import { EmployeeDashboard } from './components/EmployeeDashboard';
import { LegalView } from './components/LegalView';
import { LoginView } from './components/LoginView';
import { SetupView } from './components/SetupView';
import {
  getVerifiedIdToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/firebaseAuth';
import {
  clearStoredScriptUrl,
  getStoredScriptUrl,
  loadWorkspaceBundle,
  pingAppsScript,
  saveConfigValues,
  saveWhitelistUsers,
  setStoredScriptUrl,
  submitAdminDecision,
  submitNewClaim,
  submitRevisionClaim,
} from './services/googleWorkspace';
import {
  AppConfig,
  ClaimFormPayload,
  ReimbursementClaim,
  WhitelistUser,
  WorkspaceBundle,
} from './types/reimbursement';

type ActiveTab = 'employee_history' | 'admin_queue' | 'admin_settings';

export default function App() {
  const legalPage =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('page')
      : null;
  if (legalPage === 'privacy' || legalPage === 'terms') {
    return <LegalView page={legalPage} />;
  }
  return <MainApp />;
}

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [scriptUrl, setScriptUrl] = useState<string>(() =>
    getStoredScriptUrl()
  );
  const [bundle, setBundle] = useState<WorkspaceBundle | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('employee_history');
  const [formOpen, setFormOpen] = useState(false);
  const [editingClaim, setEditingClaim] = useState<ReimbursementClaim | null>(
    null
  );
  const [inspectingClaim, setInspectingClaim] =
    useState<ReimbursementClaim | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const refreshWorkspace = useCallback(
    async (targetUrl: string, currentUser: User) => {
      if (!targetUrl || !currentUser.email) return;

      setIsLoadingData(true);
      setDataError(null);
      try {
        const idToken = await getVerifiedIdToken();
        const loaded = await loadWorkspaceBundle(targetUrl, idToken);
        setBundle(loaded);

        if (
          loaded.resolvedRole === 'admin_1' ||
          loaded.resolvedRole === 'admin_2'
        ) {
          setActiveTab((prev) =>
            prev === 'admin_settings' ? 'admin_settings' : 'admin_queue'
          );
        } else if (loaded.resolvedRole === 'setup_owner') {
          setActiveTab('admin_settings');
        } else {
          setActiveTab('employee_history');
        }
      } catch (err) {
        setDataError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dari backend Kode.gs.'
        );
      } finally {
        setIsLoadingData(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
        const url = getStoredScriptUrl();
        if (url) {
          setScriptUrl(url);
          refreshWorkspace(url, authedUser);
        }
      },
      () => {
        setNeedsAuth(true);
        setBundle(null);
      }
    );
    return () => unsubscribe();
  }, [refreshWorkspace]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const authedUser = await googleSignIn();
      setUser(authedUser);
      setNeedsAuth(false);
      const url = getStoredScriptUrl();
      if (url) {
        setScriptUrl(url);
        await refreshWorkspace(url, authedUser);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up diizinkan.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setBundle(null);
    setNeedsAuth(true);
  };

  const handleConnectScriptUrl = async (newUrl: string) => {
    if (!user) return;
    setIsLoadingData(true);
    setDataError(null);
    try {
      await pingAppsScript(newUrl);
      setStoredScriptUrl(newUrl);
      setScriptUrl(newUrl);
      await refreshWorkspace(newUrl, user);
      showToast('Berhasil terhubung ke backend Kode.gs.');
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke URL Web App Kode.gs.'
      );
      setIsLoadingData(false);
    }
  };

  const handleDisconnectScriptUrl = () => {
    clearStoredScriptUrl();
    setScriptUrl('');
    setBundle(null);
    setDataError(null);
  };

  const handleSubmitClaim = async (
    payload: ClaimFormPayload,
    claimToRevise: ReimbursementClaim | null
  ) => {
    if (!user?.email || !bundle) return;
    setIsMutating(true);
    setDataError(null);
    try {
      const idToken = await getVerifiedIdToken();
      if (claimToRevise) {
        await submitRevisionClaim(scriptUrl, idToken, claimToRevise, payload);
        showToast(
          `Revisi ${claimToRevise.id} berhasil dikirim untuk tinjauan ulang.`
        );
      } else {
        const claimId = await submitNewClaim(scriptUrl, idToken, payload);
        showToast(`Pengajuan ${claimId} berhasil disimpan ke Spreadsheet.`);
      }
      setFormOpen(false);
      setEditingClaim(null);
      await refreshWorkspace(scriptUrl, user);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal mengirim pengajuan.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleAdminDecision = async (
    claim: ReimbursementClaim,
    _adminSlot: 'admin_1' | 'admin_2',
    decision: 'APPROVED' | 'REJECTED',
    note: string
  ) => {
    if (!user) return;
    setIsMutating(true);
    setDataError(null);
    try {
      const idToken = await getVerifiedIdToken();
      await submitAdminDecision(scriptUrl, idToken, claim.id, decision, note);
      showToast(
        decision === 'APPROVED'
          ? `Klaim ${claim.id} berhasil disetujui.`
          : `Klaim ${claim.id} dikembalikan ke karyawan untuk revisi.`
      );
      setInspectingClaim(null);
      await refreshWorkspace(scriptUrl, user);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal menyimpan keputusan admin.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveConfig = async (nextConfig: AppConfig) => {
    if (!user) return;
    setIsMutating(true);
    setDataError(null);
    try {
      const idToken = await getVerifiedIdToken();
      await saveConfigValues(scriptUrl, idToken, nextConfig);
      showToast('Konfigurasi Admin & Drive berhasil disimpan ke Spreadsheet.');
      await refreshWorkspace(scriptUrl, user);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveUsers = async (nextUsers: WhitelistUser[]) => {
    if (!user) return;
    setIsMutating(true);
    setDataError(null);
    try {
      const idToken = await getVerifiedIdToken();
      await saveWhitelistUsers(scriptUrl, idToken, nextUsers);
      showToast('Daftar email karyawan berhasil diperbarui di Spreadsheet.');
      await refreshWorkspace(scriptUrl, user);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal menyimpan daftar pengguna.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  if (needsAuth || !user) {
    return (
      <LoginView
        onLogin={handleLogin}
        isLoggingIn={isLoggingIn}
        errorMessage={authError}
        hasLinkedBackend={Boolean(scriptUrl)}
      />
    );
  }

  if (!scriptUrl || (!bundle && !isLoadingData && dataError)) {
    return (
      <SetupView
        mode="needs_script_url"
        userEmail={user.email || ''}
        userName={user.displayName || user.email || ''}
        currentScriptUrl={scriptUrl}
        isLoading={isLoadingData}
        errorMessage={dataError}
        onConnectScriptUrl={handleConnectScriptUrl}
        onRetryLoad={() => refreshWorkspace(scriptUrl, user)}
        onDisconnectScriptUrl={handleDisconnectScriptUrl}
        onLogout={handleLogout}
      />
    );
  }

  if (bundle?.resolvedRole === 'unregistered') {
    return (
      <SetupView
        mode="unregistered"
        userEmail={user.email || ''}
        userName={user.displayName || user.email || ''}
        currentScriptUrl={scriptUrl}
        isLoading={isLoadingData}
        errorMessage={dataError}
        onConnectScriptUrl={handleConnectScriptUrl}
        onRetryLoad={() => refreshWorkspace(scriptUrl, user)}
        onDisconnectScriptUrl={handleDisconnectScriptUrl}
        onLogout={handleLogout}
      />
    );
  }

  const role = bundle?.resolvedRole || 'karyawan';
  const isAdminOrOwner =
    role === 'admin_1' || role === 'admin_2' || role === 'setup_owner';
  const admin1Name = bundle?.config.admin1Name || 'Mbak Mia';
  const admin2Name = bundle?.config.admin2Name || 'Mas Akbar';

  const roleDisplayLabel =
    role === 'admin_1'
      ? `Admin 1 · ${admin1Name}`
      : role === 'admin_2'
      ? `Admin 2 · ${admin2Name}`
      : role === 'setup_owner'
      ? 'Setup Owner'
      : 'Karyawan';

  const currentBreadcrumb =
    activeTab === 'admin_queue'
      ? 'Daftar Reimbursement'
      : activeTab === 'admin_settings'
      ? 'Pengaturan, Whitelist & Kode.gs'
      : 'Riwayat Reimbursement Saya';

  return (
    <div className="min-h-screen bg-slate-50 text-[#272422] flex flex-col md:flex-row">
      {/* Left Sidebar (#0a172e Midnight Navy) */}
      <aside className="w-full md:w-[252px] shrink-0 bg-[#0a172e] text-white flex flex-col justify-between">
        <div>
          <div className="border-b border-white/10 px-6 py-5">
            <span className="font-display text-xl font-bold tracking-tight text-white">
              WM.PEEPS
            </span>
          </div>

          <nav className="p-4 space-y-1.5" aria-label="Navigasi utama">
            {isAdminOrOwner ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('admin_queue')}
                  className={`flex w-full items-center gap-3 rounded-md px-3.5 py-2.5 text-left text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'admin_queue'
                      ? 'bg-[#033367] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <ClipboardList className="h-4 w-4 shrink-0 text-[#ef8423]" />
                  <span>Daftar Reimbursement</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('admin_settings')}
                  className={`flex w-full items-center gap-3 rounded-md px-3.5 py-2.5 text-left text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'admin_settings'
                      ? 'bg-[#033367] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Settings className="h-4 w-4 shrink-0 text-[#ef8423]" />
                  <span>Pengaturan & Whitelist</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('employee_history')}
                className="flex w-full items-center gap-3 rounded-md bg-[#033367] px-3.5 py-2.5 text-left text-xs font-semibold text-white whitespace-nowrap"
              >
                <History className="h-4 w-4 shrink-0 text-[#ef8423]" />
                <span>Riwayat Reimbursement</span>
              </button>
            )}
          </nav>
        </div>

        {/* Account Footer in Sidebar */}
        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="px-2 space-y-0.5">
            <p className="truncate text-xs font-semibold text-white">
              {bundle?.currentUserProfile?.fullName ||
                user.displayName ||
                user.email}
            </p>
            <p className="truncate text-[11px] text-slate-400">{user.email}</p>
            {bundle?.currentUserProfile &&
              (bundle.currentUserProfile.jobPosition ||
                bundle.currentUserProfile.branchName) && (
                <p className="truncate text-[11px] text-slate-300">
                  {[
                    bundle.currentUserProfile.jobPosition,
                    bundle.currentUserProfile.branchName,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            <p className="text-[11px] font-medium text-[#fde7c2] pt-0.5">
              {roleDisplayLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {isAdminOrOwner && (
              <button
                type="button"
                onClick={handleDisconnectScriptUrl}
                title="Ganti URL Web App Kode.gs"
                className="inline-flex items-center justify-center rounded-md border border-white/15 px-2.5 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <Unplug className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, primary action on right */}
        <header className="border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between gap-6">
          <div className="min-w-0 flex items-center gap-2.5 text-sm">
            <span className="font-semibold text-[#033367] whitespace-nowrap">
              {roleDisplayLabel}
            </span>
            <span className="text-slate-300">/</span>
            <h1 className="truncate font-display text-base font-bold text-[#0a172e]">
              {currentBreadcrumb}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => refreshWorkspace(scriptUrl, user)}
              disabled={isLoadingData}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#033367] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingData ? 'animate-spin' : ''}`}
              />
              <span>Sinkronkan</span>
            </button>

            {role === 'karyawan' && (
              <button
                type="button"
                onClick={() => {
                  setEditingClaim(null);
                  setFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#ef8423] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d97318] whitespace-nowrap"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Ajukan Reimbursement</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {toastMessage && (
            <div
              role="status"
              className="rounded-md border border-[#ef8423]/40 bg-[#fde7c2] px-4 py-3 text-xs font-semibold text-[#272422]"
            >
              {toastMessage}
            </div>
          )}

          {dataError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#DC2626]"
            >
              {dataError}
            </div>
          )}

          {isAdminOrOwner &&
            (!bundle?.config.admin1Email || !bundle?.config.admin2Email) &&
            activeTab !== 'admin_settings' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-[#fde7c2] px-4 py-3 text-xs text-[#272422]">
                <span>
                  Email <strong>{admin1Name}</strong> dan/atau{' '}
                  <strong>{admin2Name}</strong> belum diisi di konfigurasi. Atur email
                  admin dan daftar karyawan di menu Pengaturan.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('admin_settings')}
                  className="font-bold text-[#033367] hover:underline whitespace-nowrap"
                >
                  Buka Pengaturan
                </button>
              </div>
            )}

          {/* Strictly Role-Separated Views */}
          {!isAdminOrOwner ? (
            <EmployeeDashboard
              claims={bundle?.claims || []}
              admin1Name={admin1Name}
              admin2Name={admin2Name}
              isLoading={isLoadingData && !bundle}
              onOpenNewClaim={() => {
                setEditingClaim(null);
                setFormOpen(true);
              }}
              onReviseClaim={(claim) => {
                setEditingClaim(claim);
                setFormOpen(true);
              }}
              onInspectClaim={(claim) => setInspectingClaim(claim)}
            />
          ) : activeTab === 'admin_settings' && bundle ? (
            <AdminSettingsView
              config={bundle.config}
              users={bundle.users}
              scriptUrl={scriptUrl}
              isSaving={isMutating}
              onSaveConfig={handleSaveConfig}
              onSaveUsers={handleSaveUsers}
            />
          ) : (
            <AdminDashboard
              claims={bundle?.claims || []}
              users={bundle?.users || []}
              role={role}
              admin1Name={admin1Name}
              admin2Name={admin2Name}
              isLoading={isLoadingData && !bundle}
              onInspectClaim={(claim) => setInspectingClaim(claim)}
            />
          )}
        </main>
      </div>

      {/* Employee Claim Submission / Revision Modal */}
      {!isAdminOrOwner && (
        <ClaimFormModal
          open={formOpen}
          editingClaim={editingClaim}
          admin1Name={admin1Name}
          admin2Name={admin2Name}
          isSubmitting={isMutating}
          onClose={() => {
            setFormOpen(false);
            setEditingClaim(null);
          }}
          onSubmit={handleSubmitClaim}
        />
      )}

      {/* Claim Detail & Receipt Preview Modal */}
      <ClaimDetailModal
        claim={inspectingClaim}
        scriptUrl={scriptUrl}
        role={role}
        admin1Name={admin1Name}
        admin2Name={admin2Name}
        isUpdating={isMutating}
        onClose={() => setInspectingClaim(null)}
        onAdminDecision={handleAdminDecision}
        onReviseClick={
          !isAdminOrOwner
            ? (claim) => {
                setEditingClaim(claim);
                setFormOpen(true);
              }
            : undefined
        }
      />
    </div>
  );
}
