import apiClient, { tokenStorage } from './apiClient';

/**
 * Downloads a binary report (PDF / Excel / CSV) through the authenticated API
 * client and triggers a browser save. Used by the Reports module.
 */
export const downloadReport = async (
  path: string,
  payload: Record<string, unknown>,
  method: 'post' | 'get' = 'post',
): Promise<void> => {
  const response = await apiClient.request({
    url: path,
    method,
    data: method === 'post' ? payload : undefined,
    params: method === 'get' ? payload : undefined,
    responseType: 'blob',
  });

  saveBlob(response.data as Blob, readFilename(response.headers['content-disposition'], 'report'));
};

/**
 * Downloads a protected file (GET) through the authenticated API client, so
 * the access token - and a transparent refresh - go with the request.
 */
export const downloadFile = async (path: string, fallbackName: string): Promise<void> => {
  try {
    const response = await apiClient.get(path, { responseType: 'blob' });
    saveBlob(response.data as Blob, readFilename(response.headers['content-disposition'], fallbackName));
  } catch (error) {
    // With responseType 'blob' the JSON error envelope arrives as a Blob;
    // decode it so callers can show the server's message.
    const data = (error as { response?: { data?: unknown } }).response?.data;
    if (data instanceof Blob && data.type.includes('json')) {
      try {
        (error as { response: { data: unknown } }).response.data = JSON.parse(await data.text());
      } catch {
        // leave the original error untouched
      }
    }
    throw error;
  }
};

const saveBlob = (blob: Blob, filename: string): void => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

/** Reads the filename from Content-Disposition, preferring the UTF-8 form. */
const readFilename = (header: unknown, fallback: string): string => {
  if (typeof header !== 'string') return fallback;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      // fall through to the plain form
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1] ?? fallback;
};

/** Resolves a stored upload path to an absolute, publicly reachable URL. */
export const resolveAssetUrl = (path?: string | null): string | undefined => {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';
  // Uploaded assets are served from the API origin, not under the /api prefix.
  const origin = base.startsWith('http') ? base.replace(/\/api\/?$/, '') : '';
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
};

export const hasToken = (): boolean => Boolean(tokenStorage.getAccess());
