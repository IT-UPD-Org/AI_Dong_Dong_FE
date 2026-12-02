/** A server-filtered page and the total number of matching records. */
export interface PageResponse<T> {
  items: T[];
  total: number;
}
