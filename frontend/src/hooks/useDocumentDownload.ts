import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { downloadDocument, type DownloadableDocument } from '../services/api/documentService';
import { normalizeApiError } from '../services/api/apiClient';

/**
 * Authorized document download with per-row progress. Errors from the API
 * (no access, file missing, offline) are shown as they are - a failed
 * download is never reported as a success.
 */
export function useDocumentDownload() {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const download = useCallback(async (document: DownloadableDocument) => {
    setDownloadingId(document._id);
    try {
      await downloadDocument(document);
    } catch (error) {
      toast.error(normalizeApiError(error).message);
    } finally {
      setDownloadingId(null);
    }
  }, []);

  return { download, downloadingId };
}

export default useDocumentDownload;
