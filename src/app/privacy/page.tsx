
'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AspinDimsLogo } from '@/components/icons';
import PrivacyPolicyContent from '@/components/privacy-policy-content';


export default function PrivacyPolicyPage() {
  return (
    <div className="flex flex-col min-h-screen bg-muted p-4 md:p-8 items-center">
        <div className="mb-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <AspinDimsLogo className="h-10 w-auto" />
              <span className="text-xl">ASPIN</span>
            </Link>
        </div>
      <Card className="w-full max-w-4xl">
        <CardHeader>
          <CardTitle className="text-2xl">Privacy Policy</CardTitle>
          <CardDescription>Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</CardDescription>
        </CardHeader>
        <CardContent>
          <PrivacyPolicyContent />
           <div className="mt-6 flex justify-end">
                <Button asChild>
                    <Link href="/register">Back to Registration</Link>
                </Button>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
