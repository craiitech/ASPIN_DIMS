
'use client';

import { useState, useEffect } from 'react';

/**
 * A custom hook to detect the online status of the browser.
 * @returns {boolean} `true` if the browser is online, `false` otherwise.
 */
export function useOnlineStatus(): boolean {
  // Initialize state from navigator.onLine, which gives the current status.
  // This handles the initial server-side render and first client-side render.
  const [isOnline, setIsOnline] = useState(typeof window !== 'undefined' ? window.navigator.onLine : true);

  useEffect(() => {
    // This effect should only run on the client.
    if (typeof window === 'undefined') {
      return;
    }

    // Function to update state when the browser goes online.
    const handleOnline = () => {
      setIsOnline(true);
    };

    // Function to update state when the browser goes offline.
    const handleOffline = () => {
      setIsOnline(false);
    };

    // Add event listeners for the 'online' and 'offline' events.
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Cleanup function to remove the event listeners when the component unmounts.
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []); // The empty dependency array ensures this effect runs only once.

  return isOnline;
}
