// Some WebViews lose a File's backing store or name after an IndexedDB round trip.
// Images are bounded to 10 MB. Keep large videos and documents blob-backed.
export async function storeAttachment(file: File, image: boolean) {
  if (!image) return file;
  const bytes = await file.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength !== file.size) throw new Error('Unreadable image');
  return { bytes, type: file.type, lastModified: file.lastModified };
}

type Attachment = Awaited<ReturnType<typeof storeAttachment>> | Blob;

export function restoreAttachment(saved: Attachment | undefined, filename?: string) {
  if (!saved) return;
  if (saved instanceof Blob) {
    if (!saved.size) return;
    return saved instanceof File && saved.name ? saved :
      new File([saved], filename || 'attachment', {type: saved.type});
  }
  if (saved.bytes?.byteLength) return new File([saved.bytes], filename || 'image.jpg', {
    type: saved.type, lastModified: saved.lastModified,
  });
}
