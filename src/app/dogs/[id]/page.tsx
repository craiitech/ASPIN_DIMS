'use client';

import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import { Edit, AlertTriangle, Download, CheckCircle, PawPrint, User, Syringe, ShieldX, Heart, Loader2 } from 'lucide-react';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { useState, useEffect, useMemo } from 'react';
import { format, parseISO, differenceInYears } from "date-fns";

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { useFirebase, useUser } from '@/firebase';
import { DogProfile, UserProfile } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { logActivity } from '@/lib/activity-logger';
import { AspinDimsLogo } from '@/components/icons';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';

function maskString(str: string | undefined, visibleChars = 3): string {
  if (!str) return '';
  return str.substring(0, visibleChars) + '*'.repeat(Math.max(0, str.length - visibleChars));
}

function DogProfileSkeleton() {
    return (
        <>
        <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
           <Skeleton className="h-10 w-48" />
        </header>
         <main className="flex-1 bg-muted/40 overflow-auto p-4 md:p-8">
            <div className="max-w-5xl mx-auto grid gap-8">
                <div className="grid gap-8 md:grid-cols-3">
                    <div className="md:col-span-1 grid gap-6">
                        <Card>
                            <CardContent className="pt-6">
                                <div className="space-y-4 text-center">
                                    <Skeleton className="w-40 h-40 mx-auto rounded-full" />
                                    <div className="space-y-1">
                                        <Skeleton className="h-8 w-3/4 mx-auto" />
                                        <Skeleton className="h-5 w-1/2 mx-auto" />
                                    </div>
                                    <Skeleton className="h-10 w-full" />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                        <div className="md:col-span-2 grid gap-6">
                        <Card>
                            <CardHeader>
                                <Skeleton className="h-7 w-40" />
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-4">
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                                </div>
                            </CardContent>
                        </Card>
                            <Card>
                            <CardHeader>
                                <Skeleton className="h-7 w-48" />
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-4">
                                <Skeleton className="h-10 w-full" />
                                <Skeleton className="h-10 w-full" />
                                <div className="col-span-2">
                                    <Skeleton className="h-10 w-full" />
                                </div>
                                </div>
                            </CardContent>
                        </Card>
                            <Card>
                            <CardHeader>
                                <Skeleton className="h-7 w-52" />
                            </CardHeader>
                            <CardContent>
                                <Skeleton className="h-10 w-full" />
                            </CardContent>
                        </Card>
                        </div>
                </div>
            </div>
        </main>
        </>
    )
}

function MarkAsDeceasedDialog({ dog, onUpdate }: { dog: DogProfile, onUpdate: (updateData: Partial<DogProfile>) => void }) {
    const { firestore } = useFirebase();
    const [dateDeceased, setDateDeceased] = useState<Date | undefined>(new Date());
    const [isUpdating, setIsUpdating] = useState(false);
    const [open, setOpen] = useState(false);
    const { toast } = useToast();

    const handleConfirm = async () => {
        if (!firestore || !dog.id) return;
        setIsUpdating(true);
        logActivity(`Marking dog ${dog.name} as deceased`, 'info');

        const updateData = {
            isDeceased: true,
            dateDeceased: format(dateDeceased || new Date(), 'yyyy-MM-dd'),
        };

        const dogRef = doc(firestore, 'dogProfiles', dog.id);
        try {
            await updateDoc(dogRef, updateData);
            logActivity(`Successfully marked ${dog.name} as deceased`, 'success');
            toast({
                title: 'Profile Updated',
                description: `${dog.name}'s profile has been marked as 'In loving memory'.`,
            });
            onUpdate(updateData);
            setOpen(false);
        } catch (error) {
            logActivity(`Failed to mark ${dog.name} as deceased: ${error}`, 'failure');
            toast({
                variant: 'destructive',
                title: 'Update Failed',
                description: 'Could not update the profile. Please try again.',
            });
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" className="w-full">
                    <Heart className="mr-2 h-4 w-4" /> Mark as Deceased
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>In Loving Memory of {dog.name}</AlertDialogTitle>
                    <AlertDialogDescription>
                        This action will mark the dog's profile as a memorial and cannot be undone. Please confirm to proceed.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="py-4">
                    <label className="text-sm font-medium">Date (Optional)</label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn("w-full justify-start text-left font-normal mt-2", !dateDeceased && "text-muted-foreground")}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {dateDeceased ? format(dateDeceased, "PPP") : <span>Pick a date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <Calendar
                                mode="single"
                                selected={dateDeceased}
                                onSelect={setDateDeceased}
                                disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                                initialFocus
                            />
                        </PopoverContent>
                    </Popover>
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleConfirm} disabled={isUpdating}>
                        {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Confirm
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export default function DogProfilePage() {
  const params = useParams();
  const { id: dogId } = params;
  const { firestore } = useFirebase();
  const router = useRouter();
  const [dog, setDog] = useState<DogProfile | null>(null);
  const [owner, setOwner] = useState<UserProfile | null>(null);
  const [pageIsLoading, setPageIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [qrStatusUpdated, setQrStatusUpdated] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  
  const { user: currentUser, isUserLoading } = useUser();
  
  useEffect(() => {
    // Wait until firebase services are available and we have a dogId
    if (!dogId || !firestore || isUserLoading) {
      return;
    }

    const fetchDogData = async () => {
        setPageIsLoading(true);
        try {
            const dogRef = doc(firestore, 'dogProfiles', dogId as string);
            const dogSnap = await getDoc(dogRef);

            if (dogSnap.exists()) {
                const dogData = { id: dogSnap.id, ...dogSnap.data() } as DogProfile;
                setDog(dogData);
                setQrStatusUpdated(dogData.qrCodePrinted || false);

                if (dogData.ownerId) {
                    const ownerRef = doc(firestore, 'users', dogData.ownerId);
                    const ownerSnap = await getDoc(ownerRef);
                    if (ownerSnap.exists()) {
                        setOwner(ownerSnap.data() as UserProfile);
                    }
                }
            } else {
                setError("The dog profile you are looking for does not exist.");
            }
        } catch (e: any) {
            console.error(`Failed to fetch dog profile ${dogId}:`, e);
            setError("There was an error fetching the dog's profile. It may be due to a network issue or invalid permissions.");
        } finally {
            setPageIsLoading(false);
        }
    };

    fetchDogData();
  }, [dogId, firestore, isUserLoading]);

  const isOwner = !isUserLoading && currentUser?.uid === dog?.ownerId;
  const isAdmin = !isUserLoading && currentUser?.role === 'admin';
  const showFullDetails = isOwner || isAdmin;
  
  const calculatedAge = useMemo(() => {
    if (!dog?.dateOfBirth) return 0;
    try {
        return differenceInYears(new Date(), parseISO(dog.dateOfBirth));
    } catch {
        return 0;
    }
  }, [dog?.dateOfBirth]);


  const handleProfileUpdate = (updateData: Partial<DogProfile>) => {
      setDog(prev => prev ? { ...prev, ...updateData } : null);
  };

  const handleDownloadQr = async () => {
    if (!dog?.qrCode) return;
    logActivity(`Downloading QR code for ${dog.name}`, 'info');

    if (isAdmin && firestore && dog.id && !qrStatusUpdated) {
        logActivity(`Admin downloading QR for ${dog.name}, marking as printed.`, 'info');
        setQrError(null);
        const dogRef = doc(firestore, 'dogProfiles', dog.id);
        updateDoc(dogRef, { qrCodePrinted: true })
            .then(() => {
                setQrStatusUpdated(true);
                 logActivity(`Successfully marked QR as printed for ${dog.name}`, 'success');
            })
            .catch((e) => {
                console.error("Failed to update printed status", e);
                setQrError('Could not mark as printed.');
                logActivity(`Failed to mark QR as printed: ${e.message}`, 'failure');
            });
    }

    try {
        const response = await fetch(dog.qrCode);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${dog.name}-qr-code.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        logActivity('QR code download successful', 'success');
    } catch (error) {
        logActivity(`QR code download failed: ${error}`, 'failure');
        console.error("Failed to download QR code", error);
        setQrError('Failed to download QR image.');
    }
  }

  const handleReportIncident = () => {
    logActivity(`Reporting incident for dog: ${dog?.name}`, 'info');
    router.push(`/report-incident?dogId=${dog?.id}`);
  }
  
  const homeLink = currentUser ? "/dashboard" : "/";

  if (pageIsLoading || isUserLoading) {
      return <DogProfileSkeleton />;
  }

  if (error) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-muted/40 p-4">
        <Alert variant="destructive" className="max-w-lg">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error Fetching Profile</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
           <div className="mt-4">
             <Button asChild><Link href={homeLink}>Return Home</Link></Button>
           </div>
        </Alert>
      </main>
    );
  }
  
  if (!dog) {
      return (
        <main className="flex flex-1 flex-col items-center justify-center bg-muted/40 p-4">
            <Alert variant="destructive" className="max-w-lg">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Profile Not Found</AlertTitle>
            <AlertDescription>The dog profile could not be found. It may have been removed or the link is incorrect.</AlertDescription>
            <div className="mt-4">
                <Button asChild><Link href={homeLink}>Return Home</Link></Button>
            </div>
            </Alert>
        </main>
      )
  }

  return (
    <>
       <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <AspinDimsLogo className="h-8 w-auto" />
              <span className="text-xl">ASPIN</span>
            </Link>
            <nav className="flex-1 flex justify-end">
                <Button asChild>
                    <Link href={homeLink}>{currentUser ? "Back to Dashboard" : "Back to Home"}</Link>
                </Button>
            </nav>
        </header>
      <main className="flex-1 bg-muted/40 overflow-auto p-4 md:p-8">
        <div className="max-w-5xl mx-auto grid gap-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="md:col-span-1 grid gap-6">
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-4 text-center">
                    <Carousel className="w-full max-w-xs mx-auto">
                        <CarouselContent>
                            {dog.photoUrls && dog.photoUrls.length > 0 ? dog.photoUrls.map((url, index) => (
                                <CarouselItem key={index}>
                                    <div className="relative w-40 h-40 mx-auto rounded-full overflow-hidden ring-4 ring-primary/50">
                                        <Image
                                            src={url}
                                            alt={`Photo of ${dog.name} ${index + 1}`}
                                            fill
                                            style={{objectFit: 'cover'}}
                                            className={cn(dog.isDeceased && "grayscale")}
                                        />
                                    </div>
                                </CarouselItem>
                            )) : dog.mainPhotoUrl ? (
                               <CarouselItem>
                                     <div className="relative w-40 h-40 mx-auto rounded-full overflow-hidden ring-4 ring-primary/50">
                                        <Image
                                            src={dog.mainPhotoUrl}
                                            alt={`Photo of ${dog.name}`}
                                            fill
                                            style={{objectFit: 'cover'}}
                                            className={cn(dog.isDeceased && "grayscale")}
                                        />
                                    </div>
                               </CarouselItem>
                            ) : null }
                        </CarouselContent>
                         {dog.photoUrls && dog.photoUrls.length > 1 && (
                            <>
                                <CarouselPrevious className="left-[-1rem]" />
                                <CarouselNext className="right-[-1rem]" />
                            </>
                         )}
                    </Carousel>
                    <div>
                      <h1 className="text-3xl font-bold">{dog.name}</h1>
                      <p className="text-muted-foreground">{dog.breed}</p>
                       {dog.isDeceased && dog.dateDeceased && <p className="text-sm text-muted-foreground mt-1">In loving memory ({format(parseISO(dog.dateDeceased), "yyyy-MM-dd")})</p>}
                    </div>
                     <div className="grid gap-2">
                        {!dog.isDeceased && (
                             <Button variant="secondary" onClick={handleReportIncident}>
                                <AlertTriangle className="mr-2 h-4 w-4" /> Report an Incident
                            </Button>
                        )}
                         {showFullDetails && !dog.isDeceased && (
                            <div className="grid grid-cols-2 gap-2">
                                 <Button asChild>
                                    <Link href={`/dogs/${dog.id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" /> Edit Profile
                                    </Link>
                                </Button>
                                <MarkAsDeceasedDialog dog={dog} onUpdate={handleProfileUpdate} />
                            </div>
                        )}
                        {showFullDetails && dog.qrCode && (
                          <Button onClick={handleDownloadQr} className="w-full" disabled={dog.isDeceased}>
                              <Download className="mr-2 h-4 w-4" />
                              Download QR Code
                          </Button>
                        )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="md:col-span-2 grid gap-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center">
                    <PawPrint className="h-6 w-6 mr-3 text-primary" />
                    <CardTitle>Dog Details</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 text-base">
                    <div>
                      <p className="font-medium">Name</p>
                      <p className="text-muted-foreground">{dog.name}</p>
                    </div>
                    <div>
                      <p className="font-medium">Age</p>
                      <p className="text-muted-foreground">{calculatedAge} years old</p>
                    </div>
                    <div>
                      <p className="font-medium">Breed</p>
                      <p className="text-muted-foreground">{dog.breed}</p>
                    </div>
                    <div>
                        <p className="font-medium">Gender</p>
                        <p className="text-muted-foreground">{dog.gender}</p>
                    </div>
                     <div>
                      <p className="font-medium">Vaccination Status</p>
                      <Badge variant={dog.isVaccinated ? 'default' : 'destructive'}>
                        {dog.isVaccinated ? 'Vaccinated' : 'Not Vaccinated'}
                      </Badge>
                    </div>
                     <div>
                      <p className="font-medium">Neutered/Spayed</p>
                       <Badge variant={dog.isNeutered ? 'default' : 'secondary'}>
                        {dog.isNeutered ? 'Yes' : 'No'}
                      </Badge>
                    </div>
                    {qrStatusUpdated && (
                      <div>
                        <p className="font-medium">QR Status</p>
                        <Badge variant="secondary">Printed</Badge>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {owner ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-center">
                      <User className="h-6 w-6 mr-3 text-primary" />
                      <CardTitle>Ownership Information</CardTitle>
                    </div>
                     {!showFullDetails && (
                        <CardDescription>Owner's contact information is partially hidden for privacy. Full details are visible only to the owner and administrators.</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-base">
                      <div>
                        <p className="font-medium">Owner</p>
                        <p className="text-muted-foreground">{showFullDetails ? owner.name : maskString(owner.name)}</p>
                      </div>
                      <div>
                        <p className="font-medium">Contact</p>
                        <p className="text-muted-foreground">{showFullDetails ? owner.phoneNumber : maskString(owner.phoneNumber)}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="font-medium">Address</p>
                        <p className="text-muted-foreground">{showFullDetails ? `${owner.address || ''}, ${owner.barangay}, ${owner.city}` : maskString(`${owner.address || ''}, ${owner.barangay}, ${owner.city}`)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                 <Card>
                    <CardHeader><CardTitle>Ownership Information</CardTitle></CardHeader>
                    <CardContent><p className="text-muted-foreground">Owner information is not available.</p></CardContent>
                 </Card>
              )}

              <Card>
                <CardHeader>
                  <div className="flex items-center">
                    <Syringe className="h-6 w-6 mr-3 text-primary" />
                    <CardTitle>Vaccination History</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                    {dog.vaccinationRecords && dog.vaccinationRecords.length > 0 ? (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Vaccine</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Veterinarian</TableHead>
                                    <TableHead>Stock No.</TableHead>
                                    <TableHead>Remarks</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {dog.vaccinationRecords.map((vac, index) => (
                                    <TableRow key={index}>
                                        <TableCell className="font-medium">{vac.vaccine}</TableCell>
                                        <TableCell>{vac.date}</TableCell>
                                        <TableCell>{vac.veterinarian || 'N/A'}</TableCell>
                                        <TableCell>{vac.vaccineStockNumber || 'N/A'}</TableCell>
                                        <TableCell>{vac.vaccinationRemarks || 'N/A'}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <div className="flex flex-col items-center justify-center text-center text-muted-foreground p-8">
                            <ShieldX className="h-10 w-10 mb-2" />
                            <p className="text-sm">No vaccination records found for this dog.</p>
                        </div>
                    )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
