export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type OverallStatus =
  | 'Menunggu'
  | 'Disetujui 1/2'
  | 'Disetujui'
  | 'Perlu Revisi';

export type UserRole = 'karyawan' | 'admin_1' | 'admin_2';

export type ResolvedSessionRole =
  | 'admin_1'
  | 'admin_2'
  | 'setup_owner'
  | 'karyawan'
  | 'unregistered';

export type ExpenseCategory =
  | 'Transportasi'
  | 'Konsumsi'
  | 'Akomodasi'
  | 'Operasional Kantor'
  | 'Perjalanan Dinas'
  | 'Lainnya';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Transportasi',
  'Konsumsi',
  'Akomodasi',
  'Operasional Kantor',
  'Perjalanan Dinas',
  'Lainnya',
];

export interface ReimbursementClaim {
  rowIndex: number; // 1-based row number in Google Sheet
  id: string;
  createdAt: string;
  updatedAt: string;
  employeeEmail: string;
  employeeName: string;
  expenseDate: string;
  category: ExpenseCategory;
  amount: number;
  reason: string;
  receiptFileId: string;
  receiptUrl: string;
  receiptName: string;
  receiptMime: string;
  statusAdmin1: ApprovalStatus; // Admin 1 (Mbak Mia)
  admin1Note: string;
  admin1ActedAt: string;
  statusAdmin2: ApprovalStatus; // Admin 2 (Mas Akbar)
  admin2Note: string;
  admin2ActedAt: string;
  overallStatus: OverallStatus;
  revisionCount: number;
  bankName: string;
  bankAccountNumber: string;
}

export interface WhitelistUser {
  rowIndex?: number;
  fullName: string;
  organization: string;
  jobPosition: string;
  jobLevel: string;
  email: string;
  branchName: string;
  role: UserRole;
  active: boolean;
}

export interface AppConfig {
  spreadsheetId: string;
  driveFolderId: string;
  companyName: string;
  admin1Email: string;
  admin1Name: string;
  admin2Email: string;
  admin2Name: string;
  appsScriptUrl: string;
  ownerEmail: string;
}

export interface WorkspaceBundle {
  config: AppConfig;
  users: WhitelistUser[];
  claims: ReimbursementClaim[];
  resolvedRole: ResolvedSessionRole;
  currentUserProfile: WhitelistUser | null;
}

export interface ClaimFormPayload {
  expenseDate: string;
  category: ExpenseCategory;
  amount: number;
  reason: string;
  bankName: string;
  bankAccountNumber: string;
  file: File | null;
}
