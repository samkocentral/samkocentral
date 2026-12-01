// ─── CLIENT API SERVICE FOR SAMKOCENTRAL ─────────────────────────────
import { recordAuditLog } from './auditLogger';
// Interacts with /api/... endpoints backed by Firebase Firestore

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const isRead = !options?.method || options.method.toUpperCase() === 'GET';
  const timeoutMs = isRead ? 30000 : 12000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
      signal: options?.signal ?? controller.signal,
    });
    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error(errorBody.error || `Request failed with status ${res.status}`);
    }
    return res.json();
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      searchParams.append(key, String(val));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // ── Auth ──────────────────────────────────────────────
  auth: {
    login: (credentials: { email: string; password: string }) =>
      fetchJson<{ success: boolean; message: string; user: any }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      }),
  },

  // ── Status & Database Tools ───────────────────────────
  status: {
    get: () =>
      fetchJson<{
        status: string;
        firebaseClientConfigured: boolean;
        firebaseAdminConfigured: boolean;
        projectId: string | null;
        counts: Record<string, number>;
        timestamp: string;
      }>('/api/status'),
  },

  seed: {
    run: () =>
      fetchJson<{ success: boolean; counts: Record<string, number>; message: string }>(
        '/api/seed',
        {
          method: 'POST',
        }
      ),
  },

  // ── Universal Bulk Import ─────────────────────────────
  bulkImport: async (collection: string, items: any[]) => {
    const res = await fetchJson<{
      success: boolean;
      collection: string;
      count: number;
      data: any[];
      message: string;
    }>('/api/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ collection, items }),
    });
    if (res.success) {
      try {
        recordAuditLog({
          action: 'CREATE',
          actionLabel: 'Universal Bulk Import',
          category: 'ASSET_REGISTER',
          categoryLabel: 'Import & Registry',
          resource: `Bulk Import: ${collection.toUpperCase()} (${items.length} records)`,
          property: 'All Properties (Portfolio)',
          details: `Imported ${items.length} records into ${collection} register.`,
        });
      } catch {}
    }
    return res;
  },

  // ── Universal Bulk Delete ─────────────────────────────
  bulkDelete: async (collection: string, ids: string[]) => {
    const res = await fetchJson<{
      success: boolean;
      collection: string;
      count: number;
      message: string;
    }>('/api/bulk-import', {
      method: 'DELETE',
      body: JSON.stringify({ collection, ids }),
    });
    if (res.success) {
      try {
        recordAuditLog({
          action: 'DELETE',
          actionLabel: 'Universal Bulk Delete',
          category: 'ASSET_REGISTER',
          categoryLabel: 'Import & Registry',
          resource: `Bulk Delete: ${collection.toUpperCase()} (${ids.length} records)`,
          property: 'All Properties (Portfolio)',
          details: `Deleted ${ids.length} records from ${collection} register.`,
        });
      } catch {}
    }
    return res;
  },

  // ── Categories ─────────────────────────────────────────
  categories: {
    getAll: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/api/categories'),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/categories/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/categories', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(
        `/api/categories/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      ),
  },

  // ── Properties (formerly Hotels) ───────────────────────
  properties: {
    getAll: (params?: { search?: string; city?: string }) =>
      fetchJson<{ success: boolean; count: number; data: any[] }>(
        `/api/properties${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/properties/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/properties', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/properties/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(
        `/api/properties/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      ),
  },

  // ── Assets ─────────────────────────────────────────────
  assets: {
    getAll: (params?: {
      search?: string;
      property?: string;
      category?: string;
      department?: string;
      status?: string;
      type?: 'fixed' | 'non-fixed';
    }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/assets${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/assets/${encodeURIComponent(id)}`),
    create: async (data: any) => {
      const res = await fetchJson<{ success: boolean; data: any }>('/api/assets', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res.success) {
        try {
          recordAuditLog({
            action: 'CREATE',
            actionLabel: 'Asset Added',
            category: 'ASSET_REGISTER',
            categoryLabel: 'Asset Register',
            resource: data.name || data.assetName || 'Asset Item',
            property: data.property || data.hotel || 'Portfolio Asset',
            details: `Registered asset "${data.name || data.assetName || ''}" in category ${data.category || 'General'}.`,
          });
        } catch {}
      }
      return res;
    },
    update: async (id: string, data: any) => {
      const res = await fetchJson<{ success: boolean; data: any }>(
        `/api/assets/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(data),
        }
      );
      if (res.success) {
        try {
          recordAuditLog({
            action: 'UPDATE',
            actionLabel: 'Asset Updated',
            category: 'ASSET_REGISTER',
            categoryLabel: 'Asset Register',
            resource: data.name || data.assetName || `Asset ${id}`,
            property: data.property || data.hotel || 'Portfolio Asset',
            details: `Updated asset record "${data.name || data.assetName || id}".`,
          });
        } catch {}
      }
      return res;
    },
    delete: async (id: string) => {
      const res = await fetchJson<{ success: boolean; message: string }>(
        `/api/assets/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      );
      if (res.success) {
        try {
          recordAuditLog({
            action: 'DELETE',
            actionLabel: 'Asset Deleted',
            category: 'ASSET_REGISTER',
            categoryLabel: 'Asset Register',
            resource: `Asset ${id}`,
            status: 'warning',
            details: `Deleted asset ${id} from register.`,
          });
        } catch {}
      }
      return res;
    },
    bulkCreate: (items: any[]) =>
      fetchJson<{ success: boolean; count: number; data: any[]; message: string }>(
        '/api/assets/bulk',
        {
          method: 'POST',
          body: JSON.stringify({ items }),
        }
      ),
  },

  // ── Maintenance Records ────────────────────────────────
  maintenance: {
    getAll: (params?: { search?: string; property?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/maintenance${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/maintenance/${encodeURIComponent(id)}`),
    create: async (data: any) => {
      const res = await fetchJson<{ success: boolean; data: any }>('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res.success) {
        try {
          recordAuditLog({
            action: 'CREATE',
            actionLabel: 'Maintenance Service Created',
            category: 'MAINTENANCE',
            categoryLabel: 'Planned Maintenance',
            resource: data.assetName || data.title || 'Maintenance Task',
            property: data.property || 'Portfolio Property',
            details: `Scheduled maintenance servicing "${data.title || data.assetName || ''}".`,
          });
        } catch {}
      }
      return res;
    },
    update: async (id: string, data: any) => {
      const res = await fetchJson<{ success: boolean; data: any }>(
        `/api/maintenance/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(data),
        }
      );
      if (res.success) {
        try {
          recordAuditLog({
            action: 'UPDATE',
            actionLabel: 'Maintenance Schedule Updated',
            category: 'MAINTENANCE',
            categoryLabel: 'Planned Maintenance',
            resource: data.assetName || data.title || `Task ${id}`,
            property: data.property || 'Portfolio Property',
            details: `Updated servicing status to "${data.status || 'Updated'}" for ${data.title || data.assetName || id}.`,
          });
        } catch {}
      }
      return res;
    },
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(
        `/api/maintenance/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      ),
  },

  // ── Compliance ─────────────────────────────────────────
  compliance: {
    getAll: (params?: { search?: string; property?: string; category?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/compliance${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/compliance/${encodeURIComponent(id)}`),
    create: async (data: any) => {
      const res = await fetchJson<{ success: boolean; data: any }>('/api/compliance', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res.success) {
        try {
          recordAuditLog({
            action: 'CREATE',
            actionLabel: 'Compliance Document Uploaded',
            category: 'COMPLIANCE',
            categoryLabel: 'Compliance Register',
            resource: data.title || data.type || 'Statutory Certificate',
            property: data.property || 'Portfolio Property',
            details: `Uploaded statutory certificate "${data.title || data.type || ''}".`,
          });
        } catch {}
      }
      return res;
    },
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/compliance/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(
        `/api/compliance/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      ),
  },

  // ── Insurance ──────────────────────────────────────────
  insurance: {
    getAll: (params?: { search?: string; property?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/insurance${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/insurance/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/insurance', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/insurance/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/insurance/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Claims ──────────────────────────────────────────────
  claims: {
    getAll: (params?: { search?: string; property?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/claims${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/claims/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/claims', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/claims/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/claims/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Contracts ──────────────────────────────────────────
  contracts: {
    getAll: (params?: { search?: string; property?: string; category?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/contracts${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/contracts/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/contracts', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/contracts/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/contracts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Utilities ──────────────────────────────────────────
  utilities: {
    getAll: (params?: { search?: string; property?: string; type?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/utilities${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/utilities/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/utilities', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/utilities/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/utilities/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Tasks ──────────────────────────────────────────────
  tasks: {
    getAll: (params?: { search?: string; site?: string; priority?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/tasks${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/tasks/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Documents ──────────────────────────────────────────
  documents: {
    getAll: (params?: { search?: string; site?: string; category?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/documents${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/documents/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any }>('/api/documents', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/documents/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/documents/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Users ──────────────────────────────────────────────
  users: {
    getAll: (params?: { search?: string; role?: string; status?: string }) =>
      fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/api/users${buildQuery(params)}`
      ),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: any }>(`/api/users/${encodeURIComponent(id)}`),
    create: (data: any) =>
      fetchJson<{ success: boolean; data: any; message?: string; error?: string }>('/api/users', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      fetchJson<{ success: boolean; data: any }>(`/api/users/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/api/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // ── Acquisition Vault & Documents (Server-Side DB) ──────────────
  acquisition: {
    getAll: (params?: { portal?: string; folderId?: string }) =>
      fetchJson<{
        success: boolean;
        folders: any[];
        files: any[];
        allFolders: any[];
        allFiles: any[];
      }>(`/api/acquisition${buildQuery(params)}`),
    createFolder: (data: any) =>
      fetchJson<{ success: boolean; folder: any; folders: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'create_folder', ...data }),
      }),
    editFolder: (id: string, data: any) =>
      fetchJson<{ success: boolean; folder: any; folders: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'edit_folder', id, ...data }),
      }),
    moveFolder: (id: string, targetFolderId: string | null) =>
      fetchJson<{ success: boolean; folder: any; folders: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'move_folder', id, targetFolderId }),
      }),
    deleteFolder: (id: string) =>
      fetchJson<{
        success: boolean;
        deletedFolderIds: string[];
        folders: any[];
        files: any[];
      }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_folder', id }),
      }),
    uploadFile: (data: any) =>
      fetchJson<{ success: boolean; file: any; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'upload_file', ...data }),
      }),
    bulkUploadFiles: (files: any[]) =>
      fetchJson<{ success: boolean; count: number; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'bulk_upload_files', files }),
      }),
    editFile: (id: string, data: any) =>
      fetchJson<{ success: boolean; file: any; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'edit_file', id, ...data }),
      }),
    reuploadFile: (id: string, data: any) =>
      fetchJson<{ success: boolean; file: any; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'reupload_file', id, ...data }),
      }),
    moveFiles: (fileIds: string[], targetFolderId: string | null) =>
      fetchJson<{ success: boolean; movedFileIds: string[]; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'move_file', fileIds, targetFolderId }),
      }),
    deleteFiles: (fileIds: string[]) =>
      fetchJson<{ success: boolean; deletedFileIds: string[]; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_file', fileIds }),
      }),
    sync: (data: { folders?: any[]; files?: any[] }) =>
      fetchJson<{ success: boolean; folders: any[]; files: any[] }>('/api/acquisition', {
        method: 'POST',
        body: JSON.stringify({ action: 'sync', ...data }),
      }),
  },
};

export default api;
