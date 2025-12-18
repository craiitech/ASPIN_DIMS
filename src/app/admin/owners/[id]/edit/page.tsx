'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter, useParams, notFound } from 'next/navigation';
import { Loader2, CalendarIcon, AlertCircle, CheckCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { format, parseISO } from 'date-fns';

import { AppLayout } from '@/components/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useFirebase, useUser, useMemoFirebase } from '@/firebase';
import { UserProfile } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { logActivity } from '@/lib/activity-logger';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const ownerFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  email: z.string().email(),
  role: z.enum(['dog owner', 'admin', 'barangay representative']),
  clientBirthday: z.date().optional(),
  phoneNumber: z.string().regex(/^09\d{9}$/, "Please enter a valid PH mobile number (09xxxxxxxxx).").or(z.literal('')),
  province: z.string().min(1, 'Province is required.').or(z.literal('')),
  city: z.string().min(1, 'Town/City is a required field.').or(z.literal('')),
  barangay: z.string().min(1, 'Barangay is a required field.').or(z.literal('')),
  address: z.string().min(5, 'Please enter a valid address.').or(z.literal('')),
});

type OwnerFormValues = z.infer<typeof ownerFormSchema>;

export default function AdminEditOwnerPage() {
  const router = useRouter();
  const params = useParams();
  const { id } = params;
  const { firestore } = useFirebase();
  
  const [owner, setOwner] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const ownerRef = useMemoFirebase(() => (firestore && id ? doc(firestore, 'users', id as string) : null), [firestore, id]);

  const form = useForm<OwnerFormValues>({
    resolver: zodResolver(ownerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'dog owner',
      phoneNumber: '',
      province: '',
      city: '',
      barangay: '',
      address: '',
    },
  });

  useEffect(() => {
    if (!ownerRef) return;
    
    const fetchOwner = async () => {
        setIsLoading(true);
        try {
            const docSnap = await getDoc(ownerRef);
            if (docSnap.exists()) {
                const ownerData = { id: docSnap.id, ...docSnap.data() } as UserProfile;
                setOwner(ownerData);
                form.reset({
                    name: ownerData.name || '',
                    email: ownerData.email || '',
                    role: ownerData.role || 'dog owner',
                    clientBirthday: ownerData.clientBirthday ? parseISO(ownerData.clientBirthday) : undefined,
                    phoneNumber: ownerData.phoneNumber || '',
                    province: ownerData.province || '',
                    city: ownerData.city || '',
                    barangay: ownerData.barangay || '',
                    address: ownerData.address || '',
                });
            } else {
                notFound();
            }
        } catch (e) {
            console.error("Error fetching owner:", e);
            setError("Failed to fetch owner profile.");
        } finally {
            setIsLoading(false);
        }
    };

    fetchOwner();
  }, [ownerRef, form]);


  async function onSubmit(data: OwnerFormValues) {
    if (!ownerRef) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);
    logActivity(`Admin submitting updates for owner: ${data.name}`, 'info');

    const updateData = {
        ...data,
        clientBirthday: data.clientBirthday ? format(data.clientBirthday, 'yyyy-MM-dd') : null,
    };
    
    updateDoc(ownerRef, updateData)
        .then(() => {
            logActivity(`Admin successfully updated profile for: ${data.name}`, 'success');
            setSuccess(`${data.name}'s profile has been updated.`);
            setTimeout(() => {
              router.push('/reports?tab=owners');
            }, 2000);
        })
        .catch((serverError) => {
            logActivity(`Admin failed to update profile: ${serverError.message}`, 'failure');
            setError("Update Failed: You may not have permission to edit this profile.");
        }).finally(() => {
            setIsSubmitting(false);
        });
  }
  
  if (isLoading) {
    return (
        <AppLayout>
            <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 md:gap-8 md:p-8">
               <Loader2 className="h-10 w-10 animate-spin" />
               <p>Loading owner profile for editing...</p>
            </main>
        </AppLayout>
    );
  }

  if (error && !owner) {
      return (
        <AppLayout>
             <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 md:gap-8 md:p-8">
                 <Alert variant="destructive" className="max-w-lg">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                 </Alert>
             </main>
        </AppLayout>
      )
  }


  return (
    <AppLayout>
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
            <div className="max-w-2xl mx-auto w-full">
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-8">
                   {error && (
                      <Alert variant="destructive">
                          <AlertCircle className="h-4 w-4" />
                          <AlertTitle>Update Failed</AlertTitle>
                          <AlertDescription>{error}</AlertDescription>
                      </Alert>
                  )}
                  {success && (
                    <Alert variant="default" className="bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <AlertTitle className="text-green-800 dark:text-green-300">Update Successful</AlertTitle>
                      <AlertDescription className="text-green-700 dark:text-green-400">{success}</AlertDescription>
                    </Alert>
                  )}
                  <Card>
                    <CardHeader>
                        <CardTitle>Admin Edit: {owner?.name}</CardTitle>
                        <CardDescription>
                            You are editing the profile for <span className="font-semibold">{owner?.name}</span>. Changes will be saved immediately.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                        <FormField control={form.control} name="name" render={({ field }) => ( <FormItem> <FormLabel>Full Name</FormLabel> <FormControl><Input placeholder="Juan dela Cruz" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                        <FormField control={form.control} name="email" render={({ field }) => ( <FormItem> <FormLabel>Email Address</FormLabel> <FormControl><Input placeholder="juan@example.com" {...field} disabled /></FormControl><FormDescription>Email address cannot be changed.</FormDescription> <FormMessage /> </FormItem> )} />
                        <FormField
                            control={form.control}
                            name="role"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>User Role</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a role" />
                                    </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                    <SelectItem value="dog owner">Dog Owner</SelectItem>
                                    <SelectItem value="barangay representative">Barangay Representative</SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormDescription>
                                    Assign a role to this user. Be cautious when assigning Admin roles.
                                </FormDescription>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField control={form.control} name="clientBirthday" render={({ field }) => ( <FormItem className="flex flex-col"> <FormLabel>Date of Birth</FormLabel> <Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")} > {field.value ? format(field.value, "PPP") : <span>Pick a date</span>} <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /> </Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" captionLayout="dropdown-buttons" fromYear={1950} toYear={new Date().getFullYear()} selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("1900-01-01")} initialFocus /></PopoverContent></Popover> <FormMessage /> </FormItem> )} />
                        <FormField control={form.control} name="phoneNumber" render={({ field }) => ( <FormItem> <FormLabel>Phone Number</FormLabel> <FormControl><Input placeholder="09171234567" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                        <FormField control={form.control} name="province" render={({ field }) => ( <FormItem> <FormLabel>Province</FormLabel> <FormControl><Input placeholder="e.g., Romblon" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                        <FormField control={form.control} name="city" render={({ field }) => ( <FormItem> <FormLabel>Town/City</FormLabel> <FormControl><Input placeholder="e.g., Odiongan" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                        <FormField control={form.control} name="barangay" render={({ field }) => ( <FormItem> <FormLabel>Barangay</FormLabel> <FormControl><Input placeholder="e.g., Liwanag" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                        <FormField control={form.control} name="address" render={({ field }) => ( <FormItem> <FormLabel>Street Address</FormLabel> <FormControl><Input placeholder="123 Rizal St." {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                    </CardContent>
                </Card>

                <div className="flex justify-end gap-2">
                    <Button variant="outline" type="button" onClick={() => router.back()}>Cancel</Button>
                    <Button type="submit" disabled={isSubmitting || isLoading}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save Changes
                    </Button>
                </div>
                </form>
            </Form>
            </div>
      </main>
    </AppLayout>
  );
}
