import { ApprovalStatus, OverallStatus, ReimbursementClaim } from '../types/reimbursement';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDateId(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTimeId(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function computeOverallStatus(
  statusAdmin1: ApprovalStatus,
  statusAdmin2: ApprovalStatus
): OverallStatus {
  if (statusAdmin1 === 'REJECTED' || statusAdmin2 === 'REJECTED') {
    return 'Perlu Revisi';
  }
  if (statusAdmin1 === 'APPROVED' && statusAdmin2 === 'APPROVED') {
    return 'Disetujui';
  }
  if (statusAdmin1 === 'APPROVED' || statusAdmin2 === 'APPROVED') {
    return 'Disetujui 1/2';
  }
  return 'Menunggu';
}

export function approvalLabelId(status: ApprovalStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'Disetujui';
    case 'REJECTED':
      return 'Ditolak';
    default:
      return 'Menunggu';
  }
}

export function generateClaimId(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RMB-${y}${m}${d}-${rand}`;
}

export function exportClaimsToCsv(
  claims: ReimbursementClaim[],
  admin1Name: string,
  admin2Name: string
): void {
  const headers = [
    'ID Klaim',
    'Tanggal Pengajuan',
    'Nama Karyawan',
    'Email Karyawan',
    'Tanggal Pengeluaran',
    'Kategori',
    'Nominal (IDR)',
    'Nama Bank',
    'No. Rekening',
    'Alasan Reimbursement',
    `Status Admin 1 (${admin1Name})`,
    'Catatan Admin 1',
    `Status Admin 2 (${admin2Name})`,
    'Catatan Admin 2',
    'Status Akhir',
    'Revisi Ke',
    'Link Bukti Drive',
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = claims.map((c) =>
    [
      c.id,
      c.createdAt,
      c.employeeName,
      c.employeeEmail,
      c.expenseDate,
      c.category,
      c.amount,
      c.bankName,
      c.bankAccountNumber,
      c.reason,
      c.statusAdmin1,
      c.admin1Note,
      c.statusAdmin2,
      c.admin2Note,
      c.overallStatus,
      c.revisionCount,
      c.receiptUrl,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `wm-peeps-reimbursement-${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
