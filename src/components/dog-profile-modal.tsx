
'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import Image from 'next/image';
import Link from 'next/link';
import { PawPrint, User, Syringe, ShieldX, Loader2, X, AlertTriangle, BrainCircuit, Hourglass } from 'lucide-react';
import { useFirebase } from '@/firebase';
import { DogProfile, UserProfile } from '@/lib/definitions';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Carousel, CarouselContent, CarouselItem } from './ui/carousel';

interface DogProfileModalProps {
  dogId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ModalSkeleton() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 space-y-4">
                <Skeleton className="w-32 h-32 rounded-full mx-auto" />
                <Skeleton className="h-6 w-3/4 mx-auto" />
                <Skeleton className="h-4 w-1/2 mx-auto" />
            </div>
            <div className="md:col-span-2 space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
            </div>
        </div>
    )
}

export function DogProfileModal({ dogId, open, onOpenChange }: DogProfileModalProps) {
  const { firestore } = useFirebase();
  const [dog, setDog] = useState<DogProfile | null>(null);
  const [owner, setOwner] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (dogId && open) {
      const fetchDogData = async () => {
        setIsLoading(true);
        setError(null);
        setDog(null);
        setOwner(null);

        try {
          const dogRef = doc(firestore, 'dogProfiles', dogId);
          const dogSnap = await getDoc(dogRef);

          if (dogSnap.exists()) {
            const dogData = { id: dogSnap.id, ...dogSnap.data() } as DogProfile;
            setDog(dogData);

            const ownerRef = doc(firestore, 'users', dogData.ownerId);
            const ownerSnap = await getDoc(ownerRef);
            if (ownerSnap.exists()) {
              setOwner(ownerSnap.data() as UserProfile);
            }
          } else {
            setError("Could not find the specified dog profile.");
          }
        } catch (e) {
          console.error("Error fetching profile for modal:", e);
          setError("An error occurred while fetching the profile.");
        } finally {
          setIsLoading(false);
        }
      };

      fetchDogData();
    }
  }, [dogId, open, firestore]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-2xl">Dog Profile</DialogTitle>
           <DialogDescription>
            A quick overview of the dog's registered information.
          </DialogDescription>
        </DialogHeader>
        <div className="flex-grow overflow-y-auto pr-6 -mr-6">
            {isLoading ? (
                <ModalSkeleton />
            ) : error ? (
                 <div className="flex flex-col items-center justify-center text-center text-muted-foreground p-8">
                    <AlertTriangle className="h-10 w-10 mb-2 text-destructive" />
                    <p className="text-lg font-semibold">Error Loading Profile</p>
                    <p className="text-sm">{error}</p>
                </div>
            ) : dog ? (
              <div className="grid gap-8 md:grid-cols-3 mt-4">
                <div className="md:col-span-1 flex flex-col items-center text-center gap-4">
                  <Carousel className="w-full max-w-[160px] mx-auto">
                      <CarouselContent>
                          {dog.photoUrls && dog.photoUrls.length > 0 ? dog.photoUrls.map((url, index) => (
                              <CarouselItem key={index}>
                                  <div className="relative w-40 h-40 rounded-full overflow-hidden ring-4 ring-primary/50">
                                      <Image
                                          src={url}
                                          alt={`Photo of ${dog.name} ${index + 1}`}
                                          fill
                                          style={{objectFit: 'cover'}}
                                      />
                                  </div>
                              </CarouselItem>
                          )) : (
                            <CarouselItem>
                                 <div className="relative w-40 h-40 rounded-full overflow-hidden ring-4 ring-primary/50">
                                      <Image
                                          src={dog.mainPhotoUrl}
                                          alt={`Photo of ${dog.name}`}
                                          fill
                                          style={{objectFit: 'cover'}}
                                      />
                                  </div>
                            </CarouselItem>
                          )}
                      </CarouselContent>
                  </Carousel>
                  <div>
                    <h2 className="text-3xl font-bold">{dog.name}</h2>
                    <p className="text-muted-foreground">{dog.breed}</p>
                  </div>
                    {dog.petRegistrationNumber ? (
                        <Button asChild variant="outline" className="w-full">
                            <Link href={`/dogs/${dog.id}`} target="_blank">View Full Public Page</Link>
                        </Button>
                    ) : (
                        <Badge variant="outline" className="text-amber-600 border-amber-500 w-full justify-center py-2">
                            <Hourglass className="mr-2 h-4 w-4" />
                            Not Yet Verified
                        </Badge>
                    )}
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
                            <div><p className="font-medium">Age</p><p className="text-muted-foreground">{dog.age} years old</p></div>
                             <div><p className="font-medium">Gender</p><p className="text-muted-foreground">{dog.gender}</p></div>
                             <div><p className="font-medium">Neutered/Spayed</p><Badge variant={dog.isNeutered ? 'default' : 'secondary'}>{dog.isNeutered ? 'Yes' : 'No'}</Badge></div>
                            <div><p className="font-medium">Vaccination</p><Badge variant={dog.isVaccinated ? 'default' : 'destructive'}>{dog.isVaccinated ? 'Vaccinated' : 'Not Vaccinated'}</Badge></div>
                        </div>
                        </CardContent>
                    </Card>

                    {owner && (
                        <Card>
                        <CardHeader>
                            <div className="flex items-center">
                            <User className="h-6 w-6 mr-3 text-primary" />
                            <CardTitle>Ownership Information</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-4 text-base">
                            <div><p className="font-medium">Owner</p><p className="text-muted-foreground">{owner.name}</p></div>
                            <div><p className="font-medium">Contact</p><p className="text-muted-foreground">{owner.phoneNumber}</p></div>
                            <div className="col-span-2"><p className="font-medium">Address</p><p className="text-muted-foreground">{owner.address}</p></div>
                            </div>
                        </CardContent>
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
                                    <TableHeader><TableRow><TableHead>Vaccine</TableHead><TableHead>Date</TableHead><TableHead>Veterinarian</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {dog.vaccinationRecords.map((vac, index) => (
                                            <TableRow key={index}><TableCell className="font-medium">{vac.vaccine}</TableCell><TableCell>{vac.date}</TableCell><TableCell>{vac.veterinarian || 'N/A'}</TableCell></TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                                    <ShieldX className="h-8 w-8 mb-2" />
                                    <p className="text-sm">No vaccination records found.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
              </div>
            ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
