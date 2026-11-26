import { useCallback, useState } from "react";

import { shareArrayBuffer } from "@/lib/files";
import { downloadBinary } from "@/lib/api";

export function useFileDownload() {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const downloadFile = useCallback(async (path: string, name: string, id: string) => {
    setDownloadingId(id);
    try {
      const data = await downloadBinary(path);
      await shareArrayBuffer(name, data);
    } finally {
      setDownloadingId(null);
    }
  }, []);

  return { downloadFile, downloadingId };
}
