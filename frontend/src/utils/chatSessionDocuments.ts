/**
 * Build UI document rows for a chat session from attached filenames + list-pdfs metadata.
 */
export function documentsFromSessionAttachments(
  sessionId: string,
  attachedNames: string[] | undefined,
  listFiles: Array<{ filename?: string; size_bytes?: number; size?: number }>,
): Array<{
  id: string
  name: string
  backendName: string
  size: number
  type: string
  isIndexed?: boolean
}> {
  const byName = new Map<string, { size_bytes?: number; size?: number }>()
  for (const f of listFiles || []) {
    const n = (f.filename || '').toString()
    if (n) byName.set(n, f)
  }
  return (attachedNames || []).map((name, i) => {
    const meta = byName.get(name)
    const size = meta?.size_bytes ?? meta?.size ?? 0
    return {
      id: `att_${sessionId}_${i}_${encodeURIComponent(name)}`,
      name,
      backendName: name,
      size,
      type: 'application/pdf',
      isIndexed: true,
    }
  })
}
