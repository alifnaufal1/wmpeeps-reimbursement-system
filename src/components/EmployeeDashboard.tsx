import React, { useEffect, useMemo, useState } from 'react';
import { Eye, FilePlus2, RotateCcw, Search } from 'lucide-react';
import { OverallStatus, ReimbursementClaim } from '../types/reimbursement';
import { formatDateId, formatRupiah } from '../utils/formatters';
import { PaginationBar } from './PaginationBar';
import { AdminApprovalCell, OverallStatusText } from './StatusText';

interface EmployeeDashboardProps {
  claims: ReimbursementClaim[];
  admin1Name: string;
  admin2Name: string;
  isLoading: boolean;
  onOpenNewClaim: () => void;
  onReviseClaim: (claim: ReimbursementClaim) => void;
  onInspectClaim: (claim: ReimbursementClaim) => void;
}

type FilterOption = 'ALL' | OverallStatus;

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({
  claims,
  admin1Name,
  admin2Name,
  isLoading,
  onOpenNewClaim,
  onReviseClaim,
  onInspectClaim,
}) => {
  const [statusFilter, setStatusFilter] = useState<FilterOption>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const metrics = useMemo(() => {
    const totalCount = claims.length;
    const waitingCount = claims.filter(
      (c) => c.overallStatus === 'Menunggu' || c.overallStatus === 'Disetujui 1/2'
    ).length;
    const approvedClaims = claims.filter((c) => c.overallStatus === 'Disetujui');
    const approvedNominal = approvedClaims.reduce((sum, c) => sum + c.amount, 0);
    const revisionCount = claims.filter(
      (c) => c.overallStatus === 'Perlu Revisi'
    ).length;
    return {
      totalCount,
      waitingCount,
      approvedCount: approvedClaims.length,
      approvedNominal,
      revisionCount,
    };
  }, [claims]);

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return claims.filter((c) => {
      if (statusFilter !== 'ALL' && c.overallStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.reason.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.bankName.toLowerCase().includes(q) ||
        c.bankAccountNumber.toLowerCase().includes(q)
      );
    });
  }, [claims, statusFilter, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredClaims.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedClaims = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredClaims.slice(start, start + pageSize);
  }, [filteredClaims, safePage, pageSize]);

  const filterButtons: Array<{ value: FilterOption; label: string }> = [
    { value: 'ALL', label: 'Semua' },
    { value: 'Menunggu', label: 'Menunggu' },
    { value: 'Disetujui 1/2', label: 'Disetujui 1/2' },
    { value: 'Disetujui', label: 'Disetujui' },
    { value: 'Perlu Revisi', label: 'Perlu Revisi' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total Riwayat Saya</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0a172e] tabular-nums">
            {metrics.totalCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Hanya riwayat akun Anda</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Menunggu Approval</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#ef8423] tabular-nums">
            {metrics.waitingCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Butuh {admin1Name} & {admin2Name}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Disetujui Penuh (2/2)</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
            {formatRupiah(metrics.approvedNominal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.approvedCount} pengajuan selesai
          </p>
        </div>

        <div
          className={`rounded-lg border px-5 py-4 ${
            metrics.revisionCount > 0
              ? 'border-[#ef8423]/40 bg-[#fde7c2]/55'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p className="text-xs font-medium text-[#272422]">Perlu Revisi</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#DC2626] tabular-nums">
            {metrics.revisionCount}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {metrics.revisionCount > 0
              ? 'Periksa catatan penolakan'
              : 'Tidak ada revisi tertunda'}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
            {filterButtons.map((btn) => (
              <button
                key={btn.value}
                type="button"
                onClick={() => setStatusFilter(btn.value)}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === btn.value
                    ? 'bg-[#033367] text-white'
                    : 'text-[#272422] hover:bg-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID, kategori, atau alasan..."
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-xs text-[#272422] focus:border-[#ef8423] focus:outline-none"
            />
          </div>
        </div>

        {/* Employee Reimbursement History Table */}
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-11 w-full animate-pulse rounded bg-slate-100"
              />
            ))}
          </div>
        ) : filteredClaims.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <p className="text-sm font-semibold text-[#0a172e]">
              {claims.length === 0
                ? 'Belum ada riwayat pengajuan reimbursement'
                : 'Tidak ada klaim yang cocok dengan filter'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {claims.length === 0
                ? 'Ajukan klaim pengeluaran pertama Anda dengan melampirkan foto struk atau dokumen bukti.'
                : 'Ubah kata kunci pencarian atau pilih tab status Semua untuk melihat riwayat Anda.'}
            </p>
            {claims.length === 0 && (
              <button
                type="button"
                onClick={onOpenNewClaim}
                className="inline-flex items-center gap-2 rounded-md bg-[#ef8423] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d97318]"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Ajukan Reimbursement Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-5 py-3 whitespace-nowrap">ID & Tanggal</th>
                  <th className="px-4 py-3 whitespace-nowrap">Kategori & Alasan</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Nominal</th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    Admin 1 ({admin1Name})
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    Admin 2 ({admin2Name})
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">Status Akhir</th>
                  <th className="px-5 py-3 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {paginatedClaims.map((claim) => (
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
                    <td className="px-4 py-3 align-top max-w-xs">
                      <p className="font-semibold text-[#033367]">
                        {claim.category}
                      </p>
                      <p className="text-[#272422] line-clamp-2 mt-0.5">
                        {claim.reason}
                      </p>
                      {claim.overallStatus === 'Perlu Revisi' &&
                        (claim.admin1Note || claim.admin2Note) && (
                          <p className="mt-1 text-[11px] text-[#DC2626]">
                            Catatan: {claim.admin1Note || claim.admin2Note}
                          </p>
                        )}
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
                      <div className="inline-flex items-center gap-2">
                        {claim.overallStatus === 'Perlu Revisi' && (
                          <button
                            type="button"
                            onClick={() => onReviseClaim(claim)}
                            className="inline-flex items-center gap-1 rounded bg-[#ef8423] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#d97318]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Revisi</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectClaim(claim)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#033367] hover:bg-slate-50"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Detail</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
