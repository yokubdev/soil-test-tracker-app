export function downloadFile(fileName: string, content: string, type = 'text/csv;charset=utf-8') {
  // BOM so Excel opens UTF-8 CSVs with the right characters.
  const body = type.startsWith('text/csv') ? `﻿${content}` : content;
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function fileSlug(...parts: (string | null | undefined)[]) {
  return parts
    .filter(Boolean)
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
