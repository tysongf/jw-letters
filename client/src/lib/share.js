// Sharing helpers.
// IMPORTANT: Social share buttons share only the link to this tool, never the user's letter or personal details.

/**
 * Returns external share URLs for the tool's public address.
 * @param {string} toolUrl
 * @param {string} shareDescription
 */
export function shareTargets(toolUrl, shareDescription) {
  const encodedUrl = encodeURIComponent(toolUrl);
  const encodedText = encodeURIComponent(shareDescription);
  return [
    { id: 'x', label: 'X', href: `https://x.com/intent/post?text=${encodedText}&url=${encodedUrl}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${shareDescription} ${toolUrl}`)}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}` },
    { id: 'email', label: 'Email', href: `mailto:?subject=${encodedText}&body=${encodeURIComponent(`${shareDescription}\n${toolUrl}`)}` },
  ];
}

/**
 * Invokes the browser's native share sheet when supported.
 * @param {string} url
 * @param {string} title
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function nativeShare(url, title, text) {
  if (!navigator.share) {
    return false;
  }
  try {
    await navigator.share({ url, title, text });
    return true;
  } catch {
    return false;
  }
}

/**
 * Copies text to the clipboard using the async Clipboard API with a textarea fallback.
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const temporaryTextarea = document.createElement('textarea');
    temporaryTextarea.value = text;
    temporaryTextarea.style.position = 'fixed';
    temporaryTextarea.style.opacity = '0';
    document.body.appendChild(temporaryTextarea);
    temporaryTextarea.select();
    const didCopy = document.execCommand('copy');
    temporaryTextarea.remove();
    return didCopy;
  }
}
