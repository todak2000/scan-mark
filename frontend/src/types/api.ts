export interface ApiErrorPayload {
  error_code: string;
  message: string;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface SuccessMessage {
  message: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
