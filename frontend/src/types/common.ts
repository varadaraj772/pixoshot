export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  message: string;
  variant: ToastVariant;
}

export type ViewMode = 'grid' | 'list';

export type SortOrder =
  | 'date_desc'
  | 'date_asc'
  | 'resolution_desc'
  | 'resolution_asc';
