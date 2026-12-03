/**
 * Hands a text file to the user. On phones the share sheet ("Save to Files") is the reliable way out of
 * an installed PWA; elsewhere a normal download link is used. Resolves to false if the user cancelled.
 */
export async function saveTextFile(name: string, text: string, mime: string): Promise<boolean> {
  const file = new File([text], name, { type: mime })
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
      // Share failed for another reason (no user gesture left after a slow request): fall through.
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}
