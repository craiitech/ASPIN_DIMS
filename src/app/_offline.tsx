
'use client';

import { WifiOff } from 'lucide-react';
import Link from 'next/link';

export default function OfflinePage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-gray-100 dark:bg-gray-900">
      <div className="rounded-lg bg-white p-8 text-center shadow-lg dark:bg-gray-800">
        <WifiOff className="mx-auto h-16 w-16 text-gray-400" />
        <h1 className="mt-4 text-2xl font-bold text-gray-800 dark:text-white">You are Offline</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">
          It looks like you've lost your connection. This page hasn't been cached yet, but other pages you've visited should be available.
        </p>
        <Link href="/" className="mt-6 inline-block rounded-md bg-blue-600 px-6 py-2 font-semibold text-white no-underline hover:bg-blue-700">
            Go to Home
        </Link>
      </div>
    </div>
  );
}
