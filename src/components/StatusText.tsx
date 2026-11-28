import React from 'react';
import { Check, Clock, RotateCcw } from 'lucide-react';
import { ApprovalStatus, OverallStatus } from '../types/reimbursement';

export const AdminApprovalCell: React.FC<{
  status: ApprovalStatus;
  adminLabel: string;
}> = ({ status, adminLabel }) => {
  if (status === 'APPROVED') {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] whitespace-nowrap">
        <Check className="h-3.5 w-3.5 shrink-0" />
        <span>Disetujui</span>
      </div>
    );
  }
  if (status === 'REJECTED') {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] whitespace-nowrap">
        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        <span>Ditolak</span>
      </div>
    );
  }
  return (
    <div
      className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap"
      title={`Menunggu persetujuan ${adminLabel}`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0 text-[#ef8423]" />
      <span>Menunggu</span>
    </div>
  );
};

export const OverallStatusText: React.FC<{ status: OverallStatus }> = ({
  status,
}) => {
  if (status === 'Disetujui') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] whitespace-nowrap">
        <Check className="h-3.5 w-3.5 shrink-0" />
        <span>Disetujui (2/2)</span>
      </span>
    );
  }
  if (status === 'Perlu Revisi') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] whitespace-nowrap">
        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        <span>Perlu Revisi</span>
      </span>
    );
  }
  if (status === 'Disetujui 1/2') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#033367] whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0 text-[#ef8423]" />
        <span>Disetujui 1/2</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>Menunggu (0/2)</span>
    </span>
  );
};
