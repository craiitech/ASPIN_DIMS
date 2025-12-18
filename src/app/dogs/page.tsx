
'use client';
import Link from 'next/link';
import Image from 'next/image';
import { PlusCircle, CheckCircle, ShieldAlert, Dog, Heart, Hourglass } from 'lucide-react';
import { collection, query, where } from 'firebase/firestore';
import { useState, useMemo } from 'react';

import { AppLayout } from '@/components/app-layout';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { DogProfile } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { DogProfileModal } from '@/components/dog-profile-modal';
import { cn } from '@/lib/utils';
import { logActivity } from '@/lib/activity-logger';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function DogCard({ dog, onSelect }: { dog: DogProfile, onSelect: (dogId: string) => void }) {
  const isVerified = !!dog.petRegistrationNumber;

  return (
      <Card key={dog.id} className="overflow-hidden group flex flex-col">
        <div className="relative aspect-[4/3] cursor-pointer" onClick={() => onSelect(dog.id)}>
            <Image
              alt={`Photo of ${dog.name}`}
              className={cn(
                "h-full w-full object-cover transition-transform duration-300 group-hover:scale-105",
                dog.isDeceased && "grayscale"
              )}
              data-ai-hint={dog.photoHint || ''}
              fill
              src={dog.mainPhotoUrl}
            />
             <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent"></div>
              {dog.isDeceased && (
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white">
                    <Heart className="h-12 w-12" />
                    <p className="mt-2 font-semibold">In Loving Memory</p>
                </div>
            )}
        </div>
         <CardHeader className="p-4 flex-grow">
          <CardTitle className="text-xl">{dog.name}</CardTitle>
          <CardDescription>{dog.breed}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0">
           {dog.isDeceased ? (
                <Badge variant="secondary">
                    <Heart className="mr-2 h-4 w-4" /> In Memory
                </Badge>
           ) : isVerified ? (
              dog.isVaccinated ? (
                <Badge variant="default" className="bg-green-600 hover:bg-green-700">
                  <CheckCircle className="mr-2 h-4 w-4" /> Vaccinated
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <ShieldAlert className="mr-2 h-4 w-4" /> Not Vaccinated
                </Badge>
              )
           ) : (
              <Badge variant="outline" className="text-amber-600 border-amber-500">
                <Hourglass className="mr-2 h-4 w-4" /> Pending Validation
              </Badge>
           )}
        </CardContent>
        <CardFooter className="p-4 pt-0">
          <Button onClick={() => onSelect(dog.id)} className="w-full" variant="outline">
            View Profile
          </Button>
        </CardFooter>
      </Card>
  )
}

export default function DogsPage() {
  const { firestore, user } = useFirebase();
  const [selectedDogId, setSelectedDogId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const dogsQuery = useMemoFirebase(
    () =>
      user
        ? query(collection(firestore, 'dogProfiles'), where('ownerId', '==', user.uid))
        : null,
    [firestore, user]
  );
  const { data: dogs, isLoading } = useCollection<DogProfile>(dogsQuery);
  
  const handleViewProfileClick = (dogId: string) => {
    logActivity(`Viewed dog profile modal for dog: ${dogId}`, 'info');
    setSelectedDogId(dogId);
    setIsModalOpen(true);
  };
  
  const { validatedProfiles, pendingProfiles } = useMemo(() => {
    if (!dogs) return { validatedProfiles: [], pendingProfiles: [] };

    const sortedDogs = [...dogs].sort((a, b) => (a.isDeceased ? 1 : 0) - (b.isDeceased ? 1 : 0));
    
    const validated = sortedDogs.filter(dog => dog.petRegistrationNumber);
    const pending = sortedDogs.filter(dog => !dog.petRegistrationNumber);

    return { validatedProfiles: validated, pendingProfiles: pending };
  }, [dogs]);

  return (
    <AppLayout>
      <DogProfileModal dogId={selectedDogId} open={isModalOpen} onOpenChange={setIsModalOpen} />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <div className="flex items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Dog Profiles</h1>
            <p className="text-muted-foreground">
              Manage and view your registered dogs.
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" asChild>
              <Link href="/dogs/new">
                <PlusCircle className="h-4 w-4 mr-2" />
                Add Dog
              </Link>
            </Button>
          </div>
        </div>

        <Tabs defaultValue="validated" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="validated">Validated Profiles ({validatedProfiles.length})</TabsTrigger>
                <TabsTrigger value="pending">Pending Validation ({pendingProfiles.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="validated">
                 <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 mt-4">
                    {isLoading ? (
                        Array.from({ length: 4 }).map((_, i) => (
                        <Card key={i} className="overflow-hidden">
                            <Skeleton className="aspect-[4/3] w-full" />
                            <CardContent className="p-4"><Skeleton className="h-6 w-3/4 mb-2" /><Skeleton className="h-4 w-1/2" /></CardContent>
                            <CardFooter className="p-4 pt-0"><Skeleton className="h-10 w-full" /></CardFooter>
                        </Card>
                        ))
                    ) : validatedProfiles.length > 0 ? (
                        validatedProfiles.map(dog => (
                            <DogCard key={dog.id} dog={dog} onSelect={handleViewProfileClick} />
                        ))
                    ) : (
                        <div className="col-span-full text-center py-16 bg-muted rounded-lg border border-dashed">
                            <Dog className="mx-auto h-12 w-12 text-muted-foreground" />
                            <h3 className="mt-4 text-lg font-semibold">No Validated Dogs Yet</h3>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Dogs you register will appear here after an admin approves them.
                            </p>
                        </div>
                    )}
                 </div>
            </TabsContent>
            <TabsContent value="pending">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 mt-4">
                    {isLoading ? (
                         Array.from({ length: 2 }).map((_, i) => (
                          <Card key={i} className="overflow-hidden">
                              <Skeleton className="aspect-[4/3] w-full" />
                              <CardContent className="p-4"><Skeleton className="h-6 w-3/4 mb-2" /><Skeleton className="h-4 w-1/2" /></CardContent>
                              <CardFooter className="p-4 pt-0"><Skeleton className="h-10 w-full" /></CardFooter>
                          </Card>
                          ))
                    ) : pendingProfiles.length > 0 ? (
                        pendingProfiles.map(dog => (
                            <DogCard key={dog.id} dog={dog} onSelect={handleViewProfileClick} />
                        ))
                    ) : (
                        <div className="col-span-full text-center py-16 bg-muted rounded-lg border border-dashed">
                            <Dog className="mx-auto h-12 w-12 text-muted-foreground" />
                            <h3 className="mt-4 text-lg font-semibold">No Dogs Awaiting Validation</h3>
                            <p className="mt-2 text-sm text-muted-foreground">
                                All your registered dogs have been validated. Great job!
                            </p>
                            <Button asChild className="mt-4">
                                <Link href="/dogs/new">
                                    <PlusCircle className="h-4 w-4 mr-2" />
                                    Register a New Dog
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>
            </TabsContent>
        </Tabs>
      </main>
    </AppLayout>
  );
}
