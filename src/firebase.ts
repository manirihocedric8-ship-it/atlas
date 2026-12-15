// Firebase has been disconnected from this web application.
// The app uses Express SQLite + Supabase (with Realtime) + localStorage instead.

export enum OperationType {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  console.warn(`[Storage Notice] ${operationType} (${path || 'unknown'}):`, error);
}
