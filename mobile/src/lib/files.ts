import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

function safeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 120) || "download";
}

function mimeFromName(name: string): string {
  if (/\.png$/i.test(name)) return "image/png";
  if (/\.jpe?g$/i.test(name)) return "image/jpeg";
  if (/\.pdf$/i.test(name)) return "application/pdf";
  return "application/octet-stream";
}

async function shareFile(name: string, mimeType: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) throw new Error("Sharing is not available on this device.");
  const file = new File(Paths.cache, safeName(name));
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function shareArrayBuffer(name: string, data: ArrayBuffer, mimeType?: string): Promise<void> {
  const file = new File(Paths.cache, safeName(name));
  file.create({ overwrite: true });
  await file.write(data);
  await shareFile(name, mimeType ?? mimeFromName(name));
}

export async function shareDataUri(name: string, dataUri: string): Promise<void> {
  const separatorIndex = dataUri.indexOf(",");
  if (!dataUri.startsWith("data:") || separatorIndex === -1) {
    throw new Error("The QR code could not be prepared for sharing.");
  }
  const base64 = dataUri.slice(separatorIndex + 1);
  const file = new File(Paths.cache, safeName(name));
  file.create({ overwrite: true });
  await file.write(base64, { encoding: "base64" });
  await shareFile(name, mimeFromName(name));
}
