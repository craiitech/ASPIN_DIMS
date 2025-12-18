'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

function Redirector() {
  const router = useRouter();

  useEffect(() => {
    // This immediately replaces the current history entry with the correct page.
    router.replace('/report-incident');
  }, [router]);

  // Render a loading state while the redirect happens.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="text-muted-foreground">Redirecting to the correct page...</p>
      </div>
    </div>
  )
}


export default function GuestIncidentReportPage() {
  return (
    // The Suspense boundary is required by Next.js for pages that use hooks like `useRouter`
    // in a way that might be triggered on the server.
    <Suspense fallback={<div>Loading...</div>}>
      <Redirector />
    </Suspense>
  );
}
