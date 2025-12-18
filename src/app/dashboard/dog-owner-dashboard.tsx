
'use client';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Dog,
  PlusCircle,
  Users,
  Eye,
  Search,
  LogOut,
  BarChart,
  CheckCircle2,
  Bell,
  BrainCircuit,
  Loader2,
  Hourglass,
  ShieldCheck,
  ShieldX,
  Syringe,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { collection, query, where, getCountFromServer, getDocs, orderBy, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import Image from 'next/image';

import { AppLayout } from '@/components/app-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { DogProfile, IncidentReport, UserProfile, Notification, VaccinationRequest } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useRouter } from 'next/navigation';
import { logActivity } from '@/lib/activity-logger';
import { ScrollArea } from '@/components/ui/scroll-area';
import { summarizeDogOwnerData } from '@/ai/flows/summarize-dog-owner-data';
import { useToast } from '@/hooks/use-toast';
import { addNotification } from '@/lib/notifications';

interface DogOwnerDashboardProps {
    user: any;
    userProfile: UserProfile | null;
}

export default function DogOwnerDashboard({ user, userProfile }: DogOwnerDashboardProps) {
  const { firestore } = useFirebase();
  const router = useRouter();
  const { toast } = useToast();

  const [dogSummary, setDogSummary] = useState<{ summary: string, recommendations: string } | null>(null);
  const [isLoadingDogSummary, setIsLoadingDogSummary] = useState(true);
  const [isRequestingVaccination, setIsRequestingVaccination] = useState(false);

  const userDogsQuery = useMemoFirebase(
    () =>
      user
        ? query(collection(firestore, 'dogProfiles'), where('ownerId', '==', user.uid))
        : null,
    [firestore, user]
  );
  const { data: userDogs, isLoading: isLoadingUserDogs } =
    useCollection<DogProfile>(userDogsQuery);

  const vaccinationRequestsQuery = useMemoFirebase(
    () =>
        user
            ? query(
                collection(firestore, 'vaccinationRequests'),
                where('ownerId', '==', user.uid),
                where('status', 'in', ['Pending', 'Scheduled'])
              )
            : null,
    [firestore, user]
  );
  const { data: existingRequests, isLoading: isLoadingRequests, refetch: refetchRequests } = useCollection<VaccinationRequest>(vaccinationRequestsQuery);

  const activeRequest = useMemo(() => (existingRequests && existingRequests.length > 0) ? existingRequests[0] : null, [existingRequests]);


  const { validatedDogs, unvalidatedDogs, unvaccinatedDogs } = useMemo(() => {
    if (!userDogs) return { validatedDogs: [], unvalidatedDogs: [], unvaccinatedDogs: [] };
    const validated = userDogs.filter(dog => dog.petRegistrationNumber);
    const unvalidated = userDogs.filter(dog => !dog.petRegistrationNumber);
    const unvaccinated = userDogs.filter(dog => !dog.isVaccinated);
    return { validatedDogs: validated, unvalidatedDogs: unvalidated, unvaccinatedDogs: unvaccinated };
  }, [userDogs]);


  useEffect(() => {
    if (!isLoadingUserDogs) {
      if (userDogs && userDogs.length > 0) {
          setIsLoadingDogSummary(true);
          const dogsDataForAI = userDogs.map(dog => ({
              name: dog.name,
              isVaccinated: dog.isVaccinated ?? false,
          }));

          summarizeDogOwnerData({ dogs: dogsDataForAI })
              .then(result => {
                  setDogSummary(result);
              })
              .catch(error => {
                  console.error("Failed to generate dog owner summary:", error);
                  setDogSummary({
                      summary: "- Could not generate AI summary at this time.",
                      recommendations: "- The AI model may be temporarily unavailable.\n- Please try again later."
                  });
              })
              .finally(() => {
                  setIsLoadingDogSummary(false);
              });
      } else {
          setIsLoadingDogSummary(false);
          setDogSummary(null);
      }
    }
  }, [userDogs, isLoadingUserDogs]);

  const handleLogout = () => {
      logActivity('Clicked "Logout" button on dashboard', 'info');
      router.push('/logout');
  };

  const handleQuickActionClick = (action: string) => {
    logActivity(`Clicked quick action: "${action}"`, 'info');
  }

  const handleVaccinationRequest = async () => {
      if (!firestore || !userProfile || !user || unvaccinatedDogs.length === 0 || activeRequest) return;
      
      setIsRequestingVaccination(true);
      logActivity('Owner requesting vaccination for unvaccinated dogs', 'info');

       try {
            // Final server-side check to prevent race conditions
            const q = query(
                collection(firestore, 'vaccinationRequests'),
                where('ownerId', '==', user.uid),
                where('status', 'in', ['Pending', 'Scheduled'])
            );
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                toast({
                    variant: 'destructive',
                    title: 'Active Request Found',
                    description: 'You already have an active vaccination request.',
                });
                refetchRequests(); // Refresh the UI state
                setIsRequestingVaccination(false);
                return;
            }

          const requestPayload = {
              ownerId: userProfile.id,
              ownerName: userProfile.name,
              ownerContact: userProfile.phoneNumber,
              dogs: unvaccinatedDogs.map(d => ({ dogId: d.id, dogName: d.name })),
              requestDate: serverTimestamp(),
              status: 'Pending' as const,
          };

          const docRef = await addDoc(collection(firestore, 'vaccinationRequests'), requestPayload);
          await addNotification(firestore, {
              recipientId: 'admins',
              senderId: userProfile.id,
              type: 'vaccination_request',
              message: `${userProfile.name} has requested vaccination for ${unvaccinatedDogs.length} dog(s).`,
              link: '/reports?tab=vaccination_requests'
          });
          
          toast({
              title: 'Request Submitted',
              description: 'Your vaccination request has been sent to the administrators.',
          });
          logActivity('Vaccination request submitted successfully', 'success');
          refetchRequests();

      } catch (error) {
          console.error("Failed to submit vaccination request:", error);
           logActivity('Vaccination request submission failed', 'failure');
           toast({
               variant: 'destructive',
               title: 'Submission Failed',
               description: 'Could not submit your request. Please try again later.'
           });
           errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: 'vaccinationRequests',
                operation: 'create',
                requestResourceData: {},
           }));
      } finally {
          setIsRequestingVaccination(false);
      }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8 bg-muted/40">
      <div className="flex items-center justify-between">
        <h1 className="text-xl md:text-3xl font-bold tracking-tight">
          Welcome Back, {userProfile?.name || 'User'}!
        </h1>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-4">
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BrainCircuit className="h-6 w-6 text-primary" />
                <span>Your Pet Hub: Summary & Recommendations</span>
              </CardTitle>
              <CardDescription>An AI-powered summary of your dog profiles and actionable recommendations.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingUserDogs || isLoadingDogSummary ? (
                <div className="space-y-4">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-[90%]" />
                  <div className="pt-4 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              ) : dogSummary ? (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Summary</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                      {dogSummary.summary && dogSummary.summary.split('\n').map((item, index) => (
                        item.trim().replace(/^- /, '') && <li key={index}>{item.trim().replace(/^- /, '')}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Recommendations</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                      {dogSummary.recommendations && dogSummary.recommendations.split('\n').map((item, index) => (
                        item.trim().replace(/^- /, '') && <li key={index}>{item.trim().replace(/^- /, '')}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>Register a dog to see your personalized summary and recommendations.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>
                Start a new task with one click.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              <Button asChild onClick={() => handleQuickActionClick('Register New Dog')}>
                <Link href="/dogs/new">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Register
                </Link>
              </Button>
              <Button asChild variant="secondary" onClick={() => handleQuickActionClick('Report an Incident')}>
                <Link href="/report-incident">
                  <AlertTriangle className="mr-2 h-4 w-4" />
                  Report
                </Link>
              </Button>
            </CardContent>
          </Card>
          {unvaccinatedDogs.length > 0 && (
            <Card className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800">
              <CardHeader>
                <CardTitle className="text-blue-900 dark:text-blue-200 flex items-center gap-2">
                  <Syringe className="h-6 w-6" />
                  Vaccination Service
                </CardTitle>
              </CardHeader>
              <CardContent>
                {activeRequest ? (
                    <div>
                         <p className="text-sm text-blue-800 dark:text-blue-300 mb-2">
                            Your request is currently <span className="font-bold">{activeRequest.status}</span>.
                         </p>
                         <p className="text-xs text-blue-700 dark:text-blue-400">
                             Submitted {activeRequest.requestDate && formatDistanceToNow(activeRequest.requestDate.toDate(), { addSuffix: true })}. An admin will contact you soon.
                         </p>
                    </div>
                ) : (
                    <>
                        <p className="text-sm text-blue-800 dark:text-blue-300 mb-4">You have {unvaccinatedDogs.length} dog(s) that need vaccination. You can request a free vaccination schedule from our administrators.</p>
                        <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" onClick={handleVaccinationRequest} disabled={isRequestingVaccination || isLoadingRequests}>
                          {isRequestingVaccination ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Syringe className="mr-2 h-4 w-4" />}
                          {isRequestingVaccination ? 'Submitting...' : 'Request Free Vaccination'}
                        </Button>
                    </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>My Dogs</CardTitle>
          <CardDescription>A list of all your registered dogs. Click on a profile to see more details.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingUserDogs ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : userDogs && userDogs.length > 0 ? (
            <>
              {/* Mobile View: Vertical List */}
              <div className="grid grid-cols-1 gap-4 md:hidden">
                {userDogs.map((dog) => (
                  <Card key={dog.id} className="h-full flex flex-col">
                    <CardHeader className="p-0">
                      <div className="relative aspect-video">
                        <Image src={dog.mainPhotoUrl} alt={`Photo of ${dog.name}`} layout="fill" objectFit="cover" className="rounded-t-lg" />
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 flex-grow">
                      <h3 className="text-lg font-bold">{dog.name}</h3>
                      <p className="text-sm text-muted-foreground">{dog.breed}</p>
                      <div className="mt-2 space-y-2">
                        {dog.petRegistrationNumber ? (
                          <Badge variant="default"><ShieldCheck className="mr-2 h-4 w-4" />Verified</Badge>
                        ) : (
                          <Badge variant="outline"><Hourglass className="mr-2 h-4 w-4" />Pending</Badge>
                        )}
                        {dog.isVaccinated ? (
                          <Badge variant="secondary"><CheckCircle2 className="mr-2 h-4 w-4" />Vaccinated</Badge>
                        ) : (
                          <Badge variant="destructive"><ShieldX className="mr-2 h-4 w-4" />Not Vaccinated</Badge>
                        )}
                      </div>
                    </CardContent>
                    <CardFooter className="p-4">
                      <Button asChild className="w-full">
                        <Link href={`/dogs/${dog.id}`}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Profile
                        </Link>
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
              {/* Desktop View: Carousel */}
              <div className="hidden md:block">
                <Carousel
                  opts={{
                    align: "start",
                    loop: false,
                  }}
                  className="w-full"
                >
                  <CarouselContent>
                    {userDogs.map((dog) => (
                      <CarouselItem key={dog.id} className="md:basis-1/2 lg:basis-1/3">
                        <Card className="h-full flex flex-col">
                          <CardHeader className="p-0">
                            <div className="relative aspect-video">
                              <Image src={dog.mainPhotoUrl} alt={`Photo of ${dog.name}`} layout="fill" objectFit="cover" className="rounded-t-lg w-full h-full" />
                            </div>
                          </CardHeader>
                          <CardContent className="p-4 flex-grow">
                            <h3 className="text-lg font-bold">{dog.name}</h3>
                            <p className="text-sm text-muted-foreground">{dog.breed}</p>
                            <div className="mt-2 space-y-2">
                              {dog.petRegistrationNumber ? (
                                <Badge variant="default"><ShieldCheck className="mr-2 h-4 w-4" />Verified</Badge>
                              ) : (
                                <Badge variant="outline"><Hourglass className="mr-2 h-4 w-4" />Pending</Badge>
                              )}
                              {dog.isVaccinated ? (
                                <Badge variant="secondary"><CheckCircle2 className="mr-2 h-4 w-4" />Vaccinated</Badge>
                              ) : (
                                <Badge variant="destructive"><ShieldX className="mr-2 h-4 w-4" />Not Vaccinated</Badge>
                              )}
                            </div>
                          </CardContent>
                          <CardFooter className="p-4">
                            <Button asChild className="w-full">
                              <Link href={`/dogs/${dog.id}`}>
                                <Eye className="mr-2 h-4 w-4" />
                                View Profile
                              </Link>
                            </Button>
                          </CardFooter>
                        </Card>
                      </CarouselItem>
                    ))}
                  </CarouselContent>
                  <CarouselPrevious className="ml-12" />
                  <CarouselNext className="mr-12" />
                </Carousel>
              </div>
            </>
          ) : (
            <div className="text-center py-16 text-muted-foreground border-2 border-dashed rounded-lg">
              <Dog className="mx-auto h-12 w-12" />
              <h3 className="mt-4 text-lg font-semibold">No Dogs Registered Yet</h3>
              <p className="mt-2 text-sm">Start by adding your first dog to the platform.</p>
              <Button asChild className="mt-4">
                <Link href="/dogs/new">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Register Your First Dog
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
