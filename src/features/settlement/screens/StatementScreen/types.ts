/** What useStatementViewModel hands to StatementView: the two names, their errors, the actions. */
export interface StatementViewModel {
  /** « Relevé de novembre ». */
  title: string;
  employeeName: string;
  employerName: string;
  /** Characters each field takes at most. */
  maxLength: number;
  /** Says how to fix the name of the employee; shown under its field. */
  employeeError?: string;
  /** Says how to fix the name of the employer; shown under its field. */
  employerError?: string;
  /** Why the last attempt failed, or null. */
  error: string | null;
  isCreating: boolean;
  onChangeEmployeeName: (name: string) => void;
  onChangeEmployerName: (name: string) => void;
  onSubmit: () => void;
}
