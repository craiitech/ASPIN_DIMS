
'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AspinDimsLogo } from '@/components/icons';
import Image from 'next/image';
import { PawPrint, AlertTriangle, Menu, Users, Activity, MessageSquareHeart, QrCode, Search, Video, Camera, Lightbulb, Loader2, Dog as DogIcon, ShieldQuestion, ShieldCheck, BookOpen, HeartHandshake, FileText, LifeBuoy } from 'lucide-react';
import { useFirebase, useUser } from '@/firebase';
import { collection, getCountFromServer, query, where, getDocs } from 'firebase/firestore';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { FeedbackDialog } from '@/components/feedback-dialog';
import { DogProfileModal } from '@/components/dog-profile-modal';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

function FuturisticStatCard({ title, value, icon: Icon, isLoading }: { title: string, value: number | null, icon: React.ElementType, isLoading: boolean }) {
    return (
        <Card className="text-center group overflow-hidden bg-black/30 backdrop-blur-sm border-white/20">
            <CardContent className="p-6">
                <div className="mx-auto mb-4 h-16 w-16 rounded-full flex items-center justify-center bg-primary/10 border-2 border-primary/30 group-hover:border-primary/70 group-hover:scale-110 transition-transform duration-300">
                    <Icon className="h-8 w-8 text-primary group-hover:animate-pulse" />
                </div>
                 {isLoading ? (
                    <Skeleton className="h-9 w-20 mx-auto bg-white/20" />
                ) : (
                    <h4 className="text-4xl font-bold tracking-tighter text-white" style={{ textShadow: '2px 2px 8px rgba(0,0,0,0.7)' }}>{value ?? 0}</h4>
                )}
                <p className="text-sm text-white/80 mt-1" style={{ textShadow: '1px 1px 4px rgba(0,0,0,0.7)' }}>{title}</p>
            </CardContent>
        </Card>
    );
}

type LandingPageStats = {
  dogCount: number | null;
  ownerCount: number | null;
  incidentCount: number | null;
};

export default function LandingPage() {
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const router = useRouter();

  const [stats, setStats] = useState<LandingPageStats>({
    dogCount: null,
    ownerCount: null,
    incidentCount: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isFeedbackDialogOpen, setIsFeedbackDialogOpen] = useState(false);
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [scannedDogId, setScannedDogId] = useState<string | null>(null);
  const [isDogProfileModalOpen, setIsDogProfileModalOpen] = useState(false);
  const [appVersion, setAppVersion] = useState<string | undefined>(undefined);
  
  useEffect(() => {
    // This will only run on the client side
    setAppVersion(process.env.NEXT_PUBLIC_APP_VERSION);
  }, []);

  useEffect(() => {
    if (!isUserLoading && user) {
      router.push('/dashboard');
    }
  }, [user, isUserLoading, router]);

  useEffect(() => {
    if (firestore) {
      const fetchCounts = async () => {
        setIsLoading(true);
        try {
            const [dogSnapshot, ownerSnapshot, incidentSnapshot] = await Promise.all([
                getCountFromServer(collection(firestore, 'dogProfiles')).catch(() => null),
                getCountFromServer(query(collection(firestore, 'users'), where('role', '==', 'dog owner'))).catch(() => null),
                getCountFromServer(collection(firestore, 'incidentReports')).catch(() => null)
            ]);
            setStats({
                dogCount: dogSnapshot?.data().count ?? 0,
                ownerCount: ownerSnapshot?.data().count ?? 0,
                incidentCount: incidentSnapshot?.data().count ?? 0,
            });
        } catch (error) {
            console.error("Failed to fetch counts: ", error);
            setStats({
                dogCount: 0,
                ownerCount: 0,
                incidentCount: 0,
            });
        } finally {
            setIsLoading(false);
        }
      };
      fetchCounts();
    }
  }, [firestore]);
  
  if (isUserLoading || user) {
    return (
        <div className="flex h-screen w-full items-center justify-center bg-background">
            <div className="flex flex-col items-center gap-4">
                <AspinDimsLogo className="h-20 w-auto" />
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <p className="text-muted-foreground">Loading application...</p>
            </div>
        </div>
    );
  }


  return (
    <div className="relative flex flex-col min-h-screen w-full bg-black text-white">
      <Image
        src="https://images.unsplash.com/photo-1543466835-00a7907e9de1?q=80&w=2874&auto=format&fit=crop"
        alt="A happy dog"
        fill
        className="object-cover object-center z-0"
      />
      <div className="absolute inset-0 bg-black/80 z-10"></div>
       <FeedbackDialog 
        open={isFeedbackDialogOpen} 
        onOpenChange={setIsFeedbackDialogOpen} 
        userProfile={{ role: 'guest' } as any}
      />
      <Dialog open={isAboutDialogOpen} onOpenChange={setIsAboutDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle className="text-2xl">About the Project</DialogTitle>
                <DialogDescription>This platform is a product of dedicated research and development.</DialogDescription>
            </DialogHeader>
            <div className="space-y-6 text-left py-4">
                <div>
                    <h3 className="font-semibold text-foreground">Research Collaboration</h3>
                    <p className="text-muted-foreground">
                        The Research is Under the College of Computing, Multimedia Arts and Digital Innovation (CCMADI), Colleges of Arts and Sciences (CAS) and the Center for Research in AI and Information Technologies (CRAIITech) approved by the Research, Extension, Development and Innovation (REDi) of Romblon State University in 2025.
                    </p>
                </div>
                <div>
                    <h3 className="font-semibold text-foreground">Project Team</h3>
                    <ul className="list-disc pl-5 text-muted-foreground">
                        <li><span className="font-medium text-foreground/90">Project Leader:</span> Dr. Marvin Rick G. Forcado</li>
                        <li><span className="font-medium text-foreground/90">Project Members:</span> Dr. Henley Galiga & Ms. Sarah Jane F. Fallaria</li>
                    </ul>
                </div>
                <div>
                    <h3 className="font-semibold text-foreground">Development</h3>
                    <p className="text-muted-foreground">
                        Powered by Google Cloud and Firebase.
                    </p>
                </div>
            </div>
        </DialogContent>
      </Dialog>
      <DogProfileModal dogId={scannedDogId} open={isDogProfileModalOpen} onOpenChange={setIsDogProfileModalOpen} showAiSummary={true} />
      
      <header className="sticky top-0 z-20 flex items-center justify-between p-4 px-6 bg-black/30 backdrop-blur-lg border-b border-white/10">
          <Link href="/" className="flex items-center justify-center gap-2 group">
              <AspinDimsLogo className="h-10 w-auto group-hover:animate-pulse" />
              <span className="font-semibold text-xl tracking-wider group-hover:text-primary transition-colors text-white">ASPIN</span>
          </Link>
           <nav className="hidden md:flex items-center gap-4">
              <Button asChild variant="ghost" className="hover:bg-primary/20 hover:text-white">
                <Link href="/support">
                    <LifeBuoy className="mr-2 h-4 w-4" />
                    Support
                </Link>
              </Button>
              <Button asChild variant="outline">
                  <Link href="/login" className="text-sm font-medium">Login</Link>
              </Button>
              <Button asChild>
                  <Link href="/register">Register</Link>
              </Button>
          </nav>
          <Sheet>
              <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="hover:bg-white/10 md:hidden">
                      <Menu />
                  </Button>
              </SheetTrigger>
              <SheetContent side="right" className="bg-background border-l-border/50">
                  <SheetHeader>
                    <SheetTitle className="sr-only">Mobile Menu</SheetTitle>
                    <SheetDescription className="sr-only">Main navigation links for the ASPIN platform.</SheetDescription>
                  </SheetHeader>
                  <nav className="grid gap-6 text-lg font-medium mt-10">
                       <Link href="/login" className="hover:text-primary">Login</Link>
                       <Link href="/register" className="hover:text-primary">Register</Link>
                       <Link href="/report-incident" className="hover:text-primary">Report Incident</Link>
                       <Link href="/support" className="hover:text-primary">Support</Link>
                       <button onClick={() => setIsFeedbackDialogOpen(true)} className="text-left hover:text-primary">Feedback</button>
                  </nav>
              </SheetContent>
          </Sheet>
      </header>
      
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center text-center p-4">
        <div className="max-w-4xl mx-auto space-y-8">
             <h1 className="text-6xl md:text-8xl font-black tracking-tighter animate-glow-text leading-tight text-white" style={{ textShadow: '3px 3px 15px rgba(0,0,0,0.7)' }}>
                ASPIN
            </h1>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white" style={{ textShadow: '2px 2px 8px rgba(0,0,0,0.7)' }}>
                 <span className="text-primary">A</span>dvanced <span className="text-primary">S</span>ystem for <span className="text-primary">P</span>et <span className="text-primary">I</span>dentification and <span className="text-primary">N</span>otification
            </h2>
            <div className="flex flex-wrap gap-4 justify-center">
                <Button asChild size="lg" className="text-base" variant="default">
                    <Link href="/register">
                        <PawPrint className="mr-2 h-5 w-5" />
                        Register Your Dog
                    </Link>
                </Button>
                 <Button asChild size="lg" variant="default" className="text-base">
                    <Link href="/report-incident">
                        <AlertTriangle className="mr-2 h-5 w-5" />
                        Report an Incident
                    </Link>
                </Button>
                <Button size="lg" variant="default" className="text-base" asChild>
                    <Link href="/report-incident?action=scan">
                      <Search className="mr-2 h-5 w-5" />
                      Scan or Identify
                    </Link>
                </Button>
            </div>

            <div className="pt-12 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FuturisticStatCard title="Dogs Registered" value={stats.dogCount} icon={PawPrint} isLoading={isLoading} />
                <FuturisticStatCard title="Active Owners" value={stats.ownerCount} icon={Users} isLoading={isLoading} />
                <FuturisticStatCard title="Incidents Reported" value={stats.incidentCount} icon={Activity} isLoading={isLoading} />
            </div>
        </div>
      </main>

       <section className="relative z-10 w-full py-16 px-4">
            <div className="max-w-6xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
                    <Card className="bg-black/30 backdrop-blur-sm border-white/20">
                        <CardHeader className="p-6">
                            <CardTitle className="flex items-center gap-3 text-lg text-white">
                                <HeartHandshake className="h-7 w-7 text-primary" />
                                <span>Responsible Pet Ownership</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 pt-0">
                            <p className="text-white/80" style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.5)' }}>
                                Ensure your furry friend has regular vet check-ups, proper nutrition, and daily exercise. A safe, loving environment is key to a happy and healthy life for your dog.
                            </p>
                        </CardContent>
                    </Card>
                     <Card className="bg-black/30 backdrop-blur-sm border-white/20">
                        <CardHeader className="p-6">
                            <CardTitle className="flex items-center gap-3 text-lg text-white">
                                <ShieldCheck className="h-7 w-7 text-primary" />
                                <span>The Importance of Registration</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 pt-0">
                            <p className="text-white/80" style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.5)' }}>
                                Digital registration provides your dog with a permanent identity. The QR code on their tag is the fastest way to get them back home if they ever get lost.
                            </p>
                        </CardContent>
                    </Card>
                     <Card className="bg-black/30 backdrop-blur-sm border-white/20">
                        <CardHeader className="p-6">
                            <CardTitle className="flex items-center gap-3 text-lg text-white">
                                <BookOpen className="h-7 w-7 text-primary" />
                                <span>Know the Law: RA 8485</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 pt-0">
                            <p className="text-white/80" style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.5)' }}>
                                The Animal Welfare Act of the Philippines protects animals from cruelty. It's our collective duty to report abuse and ensure all animals are treated humanely.
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </section>

       <footer className="relative z-10 py-6 px-4 text-center text-sm text-white">
          <div className="flex justify-center items-center gap-4">
            <span style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.7)' }}>&copy; {new Date().getFullYear()} ASPIN. All rights reserved.</span>
            <button onClick={() => setIsAboutDialogOpen(true)} className="underline hover:text-primary" style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.7)' }}>About</button>
            <button onClick={() => setIsFeedbackDialogOpen(true)} className="underline hover:text-primary" style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.7)' }}>Feedback</button>
            <Link href="/evaluation" className="underline hover:text-primary" style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.7)' }}>Evaluation</Link>
            {appVersion && <span style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.7)' }}>v{appVersion}</span>}
          </div>
        </footer>
    </div>
  );
}
