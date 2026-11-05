/** Offers a downloaded blob to the user as a file. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers start the download asynchronously: revoking right away would cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
