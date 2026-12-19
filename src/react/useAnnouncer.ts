import { useCallback, useState } from 'react';

/**
 * Text for a polite live region. Screen readers skip a region whose text did not change,
 * so a repeat of the same message gets an invisible suffix toggled onto it.
 */
export function useAnnouncer() {
  const [message, setMessage] = useState('');
  const announce = useCallback((text: string) => setMessage((prev) => (prev === text ? `${text}\u00a0` : text)), []);
  return [message, announce] as const;
}
