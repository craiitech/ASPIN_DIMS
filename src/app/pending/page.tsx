
'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Hourglass, LogOut } from 'lucide-react';
import { useFirebase } from '@/firebase';
import { logActivity } from '@/lib/activity-logger';
import { AspinDimsLogo } from '@/components/icons';

export default function PendingApprovalPage() {
  const { auth } = useFirebase();
  const router = useRouter();

  const handleLogout = () => {
    if (auth) {
      logActivity('User logged out from pending page', 'info');
      auth.signOut();
      router.push('/login');
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-muted p-4">
        <div className="mb-8">
            <AspinDimsLogo />
        </div>
        <Card className="w-full max-w-lg text-center">
            <CardHeader>
                <Hourglass className="mx-auto h-16 w-16 text-primary animate-pulse" />
                <CardTitle className="mt-4 text-2xl">Account Pending Approval</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                <p className="text-muted-foreground">
                    Your account has been successfully created and is currently awaiting approval from an administrator. You will be notified once your account is activated.
                </p>
                <Button onClick={handleLogout} className="w-full">
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                </Button>
            </CardContent>
        </Card>
    </div>
  );
}
