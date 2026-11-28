import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Search } from 'lucide-react';
import {
  OverallStatus,
  ReimbursementClaim,
  ResolvedSessionRole,
  WhitelistUser,
} from '../types/reimbursement';
import {
  exportClaimsToCsv,
  formatDateId,
  formatRupiah,
} from '../utils/formatters';
import { PaginationBar } from './PaginationBar';
import { AdminApprovalCell, OverallStatusText } from './StatusText';

interface AdminDashboardProps {
  claims: ReimbursementClaim[];
  users?: WhitelistUser[];
  role: ResolvedSessionRole;
  admin1Name: string;
  admin2Name: string;
  isLoading: boolean;
  onInspectClaim: (claim: ReimbursementClaim) => void;
}

type AdminFilter = 'ALL' | 'NEEDS_MY_ACTION' | OverallStatus;

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  claims,
  users = [],
  role,
  admin1Name,
  admin2Name,
  isLoading,
  onInspectClaim,
}) => {
  const userByEmail = useMemo(() => {
    const map = new Map<string, WhitelistUser>();
    users.forEach((u) => map.set(u.email.toLowerCase(), u));
    return map;
  }, [users]);
  const [filter, setFilter] = useState<AdminFilter>(
    role === 'admin_1' || role === 'admin_2' ? 'NEEDS_MY_ACTION' : 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const needsMyAction = (c: ReimbursementClaim) => {
    if (c.overallStatus === 'Perlu Revisi' || c.overallStatus === 'Disetujui') {
      return false;
    }
    if (role === 'admin_1') return c.statusAdmin1 === 'PENDING';
    if (role === 'admin_2') return c.statusAdmin2 === 'PENDING';
    return c.statusAdmin1 === 'PENDING' || c.statusAdmin2 === 'PENDING';
  };

  const metrics = useMemo(() => {
    const myQueue = claims.filter(needsMyAction);
    const partial = claims.filter((c) => c.overallStatus === 'Disetujui 1/2');
    const approved = claims.filter((c) => c.overallStatus === 'Disetujui');
    const approvedNominal = approved.reduce((s, c) => s + c.amount, 0);
    const revisions = claims.filter((c) => c.overallStatus === 'Perlu Revisi');
    return {
      myQueueCount: myQueue.length,
      partialCount: partial.length,
      approvedCount: approved.length,
      approvedNominal,
      revisionsCount: revisions.length,
    };
  }, [claims, role]);

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return claims.filter((c) => {
      if (filter === 'NEEDS_MY_ACTION' && !needsMyAction(c)) return false;
      if (
        filter !== 'ALL' &&
        filter !== 'NEEDS_MY_ACTION' &&
        c.overallStatus !== filter
      ) {
        return false;
      }
      if (!q) return true;
      const profile = userByEmail.get(c.employeeEmail.toLowerCase());
      return (
        c.id.toLowerCase().includes(q) ||
        c.employeeName.toLowerCase().includes(q) ||
        c.employeeEmail.toLowerCase().includes(q) ||
        c.reason.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.bankName.toLowerCase().includes(q) ||
        c.bankAccountNumber.toLowerCase().includes(q) ||
        Boolean(profile?.organization.toLowerCase().includes(q)) ||
        Boolean(profile?.jobPosition.toLowerCase().includes(q)) ||
        Boolean(profile?.jobLevel.toLowerCase().includes(q)) ||
        Boolean(profile?.branchName.toLowerCase().includes(q))
      );
    });
  }, [claims, filter, searchQuery, role, userByEmail]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredClaims.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedClaims = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredClaims.slice(start, start + pageSize);
  }, [filteredClaims, safePage, pageSize]);

  const filterButtons: Array<{ value: AdminFilter; label: string }> = [
    ...(role === 'admin_1' || role === 'admin_2'
      ? [{ value: 'NEEDS_MY_ACTION' as AdminFilter, label: 'Perlu Tindakan Saya' }]
      : []),
    { value: 'ALL', label: 'Semua Klaim' },
    { value: 'Menunggu', label: 'Menunggu (0/2)' },
    { value: 'Disetujui 1/2', label: 'Disetujui 1/2' },
    { value: 'Disetujui', label: 'Disetujui (2/2)' },
    { value: 'Perlu Revisi', label: 'Perlu Revisi' },
  ];

  return (
    <div className="space-y-6">
      {/* Admin KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className={`rounded-lg border px-5 py-4 ${
            metrics.myQueueCount > 0
              ? 'border-[#ef8423]/45 bg-[#fde7c2]/55'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-xs font-medium text-[#272422]">
            {role === 'admin_1'
              ? `Antrean ${admin1Name}`
              : role === 'admin_2'
              ? `Antrean ${admin2Name}`
              : 'Menunggu Persetujuan'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#ef8423] tabular-nums">
            {metrics.myQueueCount}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Belum Anda tinjau / approve
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">
            Menunggu Admin Kedua (1/2)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#033367] tabular-nums">
            {metrics.partialCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Sudah 1 persetujuan admin
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">
            Disetujui Penuh (2/2)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
            {formatRupiah(metrics.approvedNominal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.approvedCount} klaim siap cair
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">
            Dikembalikan untuk Revisi
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#DC2626] tabular-nums">
            {metrics.revisionsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Menunggu perbaikan karyawan
          </p>
        </div>
      </div>

      {/* Admin Table Card */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
            {filterButtons.map((btn) => (
              <button
                key={btn.value}
                type="button"
                onClick={() => setFilter(btn.value)}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  filter === btn.value
                    ? 'bg-[#033367] text-white'
                    : 'text-[#272422] hover:bg-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, posisi, cabang, ID, atau alasan..."
                className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-xs text-[#272422] focus:border-[#ef8423] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => exportClaimsToCsv(filteredClaims, admin1Name, admin2Name)}
              disabled={filteredClaims.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#033367] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((row) => (
              <div
                key={row}
                className="h-11 w-full animate-pulse rounded bg-slate-100"
              />
            ))}
          </div>
        ) : filteredClaims.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0a172e]">
              Tidak ada pengajuan pada kategori ini
            </p>
            <p className="text-xs text-slate-500">
              Coba pilih tab &ldquo;Semua Klaim&rdquo; atau ubah kata kunci pencarian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-5 py-3 whitespace-nowrap">ID & Tanggal</th>
                  <th className="px-4 py-3 whitespace-nowrap">Karyawan</th>
                  <th className="px-4 py-3 whitespace-nowrap">Kategori & Alasan</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Nominal</th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    status_admin_1 ({admin1Name})
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    status_admin_2 ({admin2Name})
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">Status Akhir</th>
                  <th className="px-5 py-3 text-right whitespace-nowrap">Tinjau</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {paginatedClaims.map((claim) => {
                  const profile = userByEmail.get(
                    claim.employeeEmail.toLowerCase()
                  );
                  const hrMeta = profile
                    ? [
                        profile.jobPosition,
                        profile.organization,
                        profile.branchName,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : '';

                  return (
                    <tr
                      key={claim.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <p className="font-mono font-semibold text-[#0a172e]">
                          {claim.id}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {formatDateId(claim.expenseDate)}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <p className="font-semibold text-[#0a172e]">
                          {profile?.fullName || claim.employeeName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {claim.employeeEmail}
                        </p>
                        {hrMeta && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {hrMeta}
                          </p>
                        )}
                      </td>
                    <td className="px-4 py-3 align-top max-w-xs">
                      <p className="font-semibold text-[#033367]">
                        {claim.category}
                      </p>
                      <p className="text-[#272422] line-clamp-2 mt-0.5">
                        {claim.reason}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <p className="font-mono font-semibold text-[#0a172e] tabular-nums">
                        {formatRupiah(claim.amount)}
                      </p>
                      {(claim.bankName || claim.bankAccountNumber) && (
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {[claim.bankName, claim.bankAccountNumber]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <AdminApprovalCell
                        status={claim.statusAdmin1}
                        adminLabel={admin1Name}
                      />
                    </td>
                    <td className="px-4 py-3 align-top">
                      <AdminApprovalCell
                        status={claim.statusAdmin2}
                        adminLabel={admin2Name}
                      />
                    </td>
                    <td className="px-4 py-3 align-top">
                      <OverallStatusText status={claim.overallStatus} />
                    </td>
                    <td className="px-5 py-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectClaim(claim)}
                        className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          needsMyAction(claim)
                            ? 'bg-[#ef8423] text-white hover:bg-[#d97318]'
                            : 'border border-slate-300 bg-white text-[#033367] hover:bg-slate-50'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>
                          {needsMyAction(claim) ? 'Tinjau & Bukti' : 'Detail'}
                        </span>
                      </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && filteredClaims.length > 0 && (
          <PaginationBar
            totalItems={filteredClaims.length}
            currentPage={safePage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </div>
    </div>
  );
};
