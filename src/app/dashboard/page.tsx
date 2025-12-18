
'use client';
import { useFirebase, useUser, useDoc, useMemoFirebase } from '@/firebase';
import { AppLayout } from '@/app/app-layout';
import AdminDashboard from '@/app/dashboard/admin-dashboard';
import DogOwnerDashboard from '@/app/dashboard/dog-owner-dashboard';
import BarangayRepDashboard from '@/app/dashboard/barangay-rep-dashboard';
import { doc } from 'firebase/firestore';
import { UserProfile } from '@/lib/definitions';
import { logActivity } from '@/lib/activity-logger';
import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Hourglass, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { AspinDimsLogo } from '@/components/icons';

function DashboardLoadingState() {
    const { firestore } = useFirebase();
    const { isUserLoading, user } = useUser();
    
    const userProfileRef = useMemoFirebase(() => (firestore && user?.uid ? doc(firestore, 'users', user.uid) : doc(firestore, 'users', ' ')), [firestore, user]);
    const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userProfileRef);

    const servicesReady = !!firestore;
    const authReady = !isUserLoading && !!user;
    const profileReady = !isProfileLoading && !!userProfile;

    const StatusItem = ({ isDone, text }: { isDone: boolean, text: string }) => (
        <div className="flex items-center gap-3">
            {isDone ? <CheckCircle className="h-5 w-5 text-green-500" /> : <Hourglass className="h-5 w-5 text-muted-foreground animate-spin" />}
            <span className={cn("text-muted-foreground", isDone && "text-foreground font-medium")}>{text}</span>
        </div>
    );

    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 md:gap-8 md:p-8">
             <Card className="w-full max-w-md p-6">
                <CardHeader className="p-0 pb-6">
                    <CardTitle className="text-xl text-center">Loading Your Dashboard...</CardTitle>
                    <CardDescription className="text-center">Please wait while we get everything ready for you.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-start justify-center gap-4 p-0">
                    <StatusItem isDone={servicesReady} text={servicesReady ? "Database Connected!" : "Connecting to Database..."} />
                    <StatusItem isDone={authReady} text={authReady ? "User Authenticated!" : "Authenticating User..."} />
                    <StatusItem isDone={profileReady} text={profileReady ? "Profile Loaded!" : "Fetching Your Profile..."} />
                </CardContent>
            </Card>
        </div>
    )
}


export default function DashboardPage() {
    const { firestore } = useFirebase();
    const { user, isUserLoading } = useUser();
    const router = useRouter();

    const userRef = useMemoFirebase(
        () => (firestore && user ? doc(firestore, 'users', user.uid) : null),
        [firestore, user]
    );
    const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userRef);

    useEffect(() => {
        if (!isUserLoading && !user) {
            logActivity('Unauthenticated access to dashboard, redirecting to login.', 'info');
            router.push('/login');
            return;
        }
        
        if (userProfile) {
             logActivity(`Logged in as ${userProfile.role}, status: ${userProfile.status}`, 'info');
            if (userProfile.status === 'pending') {
                router.push('/pending');
                return;
            }
        }
    }, [user, isUserLoading, userProfile, router]);

    const isLoading = isUserLoading || isProfileLoading;

    if (isLoading || !userProfile) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-4">
                    <AspinDimsLogo className="h-20 w-auto" />
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="text-muted-foreground">Loading dashboard...</p>
                </div>
            </div>
        )
    }

    if (userProfile.status === 'pending') {
        // This is a fallback while the redirect is happening
        return (
             <div className="flex h-screen w-full items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="text-muted-foreground">Checking account status...</p>
                </div>
            </div>
        )
    }

    if (userProfile.role === 'admin') {
        return (
            <AppLayout>
                <AdminDashboard user={user} userProfile={userProfile} />
            </AppLayout>
        )
    }
    
    if (userProfile.role === 'dog owner') {
         return (
            <AppLayout>
                <DogOwnerDashboard user={user} userProfile={userProfile} />
            </AppLayout>
        )
    }
    
    if (userProfile.role === 'barangay representative') {
         return (
            <AppLayout>
                <BarangayRepDashboard user={user} userProfile={userProfile} />
            </AppLayout>
        )
    }

    // Fallback for when profile is loaded but role is not set, or user is null after loading
    return (
        <div className="flex h-screen w-full items-center justify-center">
            <Loader2 className="h-12 w-12 animate-spin" />
        </div>
    );
}
