
'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { DogProfile, IncidentReport, UserProfile, VaccinationRequest } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Hourglass, ShieldCheck, AlertTriangle, Syringe, ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bar, BarChart as RechartsBarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from "recharts";
import { ChartContainer, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartConfig } from '@/components/ui/chart';
import { Badge } from '@/components/ui/badge';


interface TacticalDashboardProps {
    unvalidatedDogs: DogProfile[];
    openIncidents: IncidentReport[];
    vaccinationRequests: VaccinationRequest[];
    dogs: DogProfile[];
    owners: UserProfile[];
    isLoading: boolean;
}

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

export default function TacticalDashboard({ unvalidatedDogs, openIncidents, vaccinationRequests, dogs, owners, isLoading }: TacticalDashboardProps) {
    const router = useRouter();

    const unvalidatedDogsWithOwnerNames = useMemo(() => {
        return unvalidatedDogs.map(dog => {
            const owner = owners.find(o => o.id === dog.ownerId);
            return { ...dog, ownerName: owner?.name || 'Unknown Owner' };
        });
    }, [unvalidatedDogs, owners]);

    const unvaccinatedDogs = useMemo(() => {
        const ownerMap = new Map(owners.map(owner => [owner.id, owner.name]));
        return dogs
            .filter(dog => !dog.isVaccinated)
            .map(dog => ({
                ...dog,
                ownerName: ownerMap.get(dog.ownerId) || 'Unknown Owner'
            }));
    }, [dogs, owners]);
    
    const workloadData = useMemo(() => {
        return [
            { name: 'For Validation', count: unvalidatedDogs.length, fill: "hsl(var(--chart-1))" },
            { name: 'Open Incidents', count: openIncidents.length, fill: "hsl(var(--chart-2))" },
            { name: 'Vax Requests', count: vaccinationRequests.filter(r => r.status === 'Pending').length, fill: "hsl(var(--chart-3))" },
        ];
    }, [unvalidatedDogs, openIncidents, vaccinationRequests]);

    const openIncidentsByType = useMemo(() => {
        const counts: { [key: string]: number } = {};
        openIncidents.forEach(incident => {
            counts[incident.incidentType] = (counts[incident.incidentType] || 0) + 1;
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [openIncidents]);

    const chartConfig = useMemo(() => {
        const config: ChartConfig = {};
        openIncidentsByType.forEach((item, index) => {
            config[item.name] = {
                label: item.name,
                color: COLORS[index % COLORS.length]
            };
        });
        return config;
    }, [openIncidentsByType]);

    const handleVerifyDog = (dogId: string) => {
        router.push(`/reports?tab=dogs&subtab=for_validation&action=verify&dogId=${dogId}`);
    };

    const handleReviewIncident = (incidentId: string) => {
        router.push(`/reports?tab=incidents&subtab=for_verification&action=review&incidentId=${incidentId}`);
    };

    const handleManageVaccination = (requestId: string) => {
        router.push(`/reports?tab=vaccination_requests&action=manage&requestId=${requestId}`);
    };

    if (isLoading) {
        return (
            <div className="grid grid-cols-1 gap-4 md:gap-8 mt-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
                     <Card><CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader><CardContent><Skeleton className="h-64 w-full" /></CardContent></Card>
                     <Card><CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader><CardContent><Skeleton className="h-64 w-full" /></CardContent></Card>
                </div>
                <Card><CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader><CardContent><Skeleton className="h-48 w-full" /></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader><CardContent><Skeleton className="h-48 w-full" /></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader><CardContent><Skeleton className="h-48 w-full" /></CardContent></Card>
            </div>
        )
    }

    return (
        <div className="grid grid-cols-1 gap-4 md:gap-8 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
                <Card>
                    <CardHeader>
                        <CardTitle>Workload Overview</CardTitle>
                        <CardDescription>A snapshot of your immediate operational queues.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer config={{}} className="h-64 w-full">
                            <RechartsBarChart data={workloadData} layout="vertical" margin={{ left: 10 }}>
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tickMargin={10} width={110} />
                                <Tooltip cursor={{ fill: 'hsl(var(--accent))' }} content={<ChartTooltipContent />} />
                                <Bar dataKey="count" radius={5} />
                            </RechartsBarChart>
                        </ChartContainer>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <CardTitle>Open Incidents by Type</CardTitle>
                        <CardDescription>Breakdown of all unresolved incidents.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer config={chartConfig} className="h-64 w-full">
                           <ResponsiveContainer>
                             <PieChart>
                               <Pie data={openIncidentsByType} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                                  {openIncidentsByType.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip content={<ChartTooltipContent />} />
                               <ChartLegend content={<ChartLegendContent />} />
                             </PieChart>
                           </ResponsiveContainer>
                        </ChartContainer>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Hourglass className="h-5 w-5 text-amber-500" /> Dog Validation Queue</CardTitle>
                    <CardDescription>These dog profiles are waiting for admin approval to be fully registered.</CardDescription>
                </CardHeader>
                <CardContent>
                     {/* Mobile View */}
                    <div className="grid gap-4 md:hidden">
                        {unvalidatedDogsWithOwnerNames.map(dog => (
                            <Card key={dog.id}>
                                <CardHeader>
                                    <CardTitle>{dog.name}</CardTitle>
                                    <CardDescription>Owner: {dog.ownerName}</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm text-muted-foreground">Submitted: {dog.createdAt?.toDate ? format(dog.createdAt.toDate(), 'PPP') : 'N/A'}</p>
                                </CardContent>
                                <CardFooter>
                                    <Button size="sm" onClick={() => handleVerifyDog(dog.id)} className="w-full">
                                        <ShieldCheck className="mr-2 h-4 w-4" /> Verify
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                         {unvalidatedDogsWithOwnerNames.length === 0 && <p className="text-center text-muted-foreground py-8">No dogs are awaiting validation.</p>}
                    </div>

                    {/* Desktop View */}
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Dog's Name</TableHead>
                                    <TableHead>Owner</TableHead>
                                    <TableHead>Date Submitted</TableHead>
                                    <TableHead className="text-right">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {unvalidatedDogsWithOwnerNames.length > 0 ? (
                                    unvalidatedDogsWithOwnerNames.map(dog => (
                                        <TableRow key={dog.id}>
                                            <TableCell className="font-medium">{dog.name}</TableCell>
                                            <TableCell>{dog.ownerName}</TableCell>
                                            <TableCell>{dog.createdAt?.toDate ? format(dog.createdAt.toDate(), 'PPP') : 'N/A'}</TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" onClick={() => handleVerifyDog(dog.id)}>
                                                    <ShieldCheck className="mr-2 h-4 w-4" /> Verify
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={4} className="h-24 text-center">No dogs are awaiting validation.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-red-500" /> Open Incident Queue</CardTitle>
                    <CardDescription>These incidents require review and action from an administrator.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-4 md:hidden">
                        {openIncidents.map(incident => (
                            <Card key={incident.id}>
                                <CardHeader>
                                    <CardTitle className="flex justify-between items-start">
                                        <span>{incident.incidentType}</span>
                                        <Badge variant="outline">{incident.status}</Badge>
                                    </CardTitle>
                                    <CardDescription>{incident.reportDate}</CardDescription>
                                </CardHeader>
                                <CardContent><p className="font-medium">{incident.location}</p></CardContent>
                                <CardFooter>
                                    <Button size="sm" variant="secondary" onClick={() => handleReviewIncident(incident.id)} className="w-full">
                                        Review Incident
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                        {openIncidents.length === 0 && <p className="text-center text-muted-foreground py-8">No open incidents to review.</p>}
                    </div>
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Location</TableHead>
                                    <TableHead>Date Reported</TableHead>
                                    <TableHead className="text-right">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {openIncidents.length > 0 ? (
                                    openIncidents.map(incident => (
                                        <TableRow key={incident.id}>
                                            <TableCell className="font-medium">{incident.incidentType}</TableCell>
                                            <TableCell>{incident.location}</TableCell>
                                            <TableCell>{incident.reportDate}</TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="secondary" onClick={() => handleReviewIncident(incident.id)}>
                                                    Review Incident
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={4} className="h-24 text-center">No open incidents to review.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Syringe className="h-5 w-5 text-blue-500" /> Pending Vaccination Requests</CardTitle>
                    <CardDescription>Dog owners have requested vaccination services for their pets.</CardDescription>
                </CardHeader>
                <CardContent>
                     <div className="grid gap-4 md:hidden">
                        {vaccinationRequests.filter(r => r.status === 'Pending').map(req => (
                            <Card key={req.id}>
                                <CardHeader>
                                    <CardTitle>{req.ownerName}</CardTitle>
                                    <CardDescription>{req.ownerContact}</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <p className="font-semibold">Dogs:</p>
                                    <p className="text-sm text-muted-foreground">{req.dogs.map(d => d.dogName).join(', ')}</p>
                                </CardContent>
                                <CardFooter>
                                     <Button size="sm" variant="default" onClick={() => handleManageVaccination(req.id)} className="w-full">
                                        Manage Request
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                        {vaccinationRequests.filter(r => r.status === 'Pending').length === 0 && <p className="text-center text-muted-foreground py-8">No pending vaccination requests.</p>}
                     </div>
                     <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Owner</TableHead>
                                    <TableHead>Dogs</TableHead>
                                    <TableHead>Date Requested</TableHead>
                                    <TableHead className="text-right">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {vaccinationRequests.length > 0 ? (
                                    vaccinationRequests.filter(r => r.status === 'Pending').map(req => (
                                        <TableRow key={req.id}>
                                            <TableCell className="font-medium">{req.ownerName}</TableCell>
                                            <TableCell>{req.dogs.map(d => d.dogName).join(', ')}</TableCell>
                                            <TableCell>{req.requestDate?.toDate ? format(req.requestDate.toDate(), 'PPP') : 'N/A'}</TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="default" onClick={() => handleManageVaccination(req.id)}>
                                                    Manage Request
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={4} className="h-24 text-center">No pending vaccination requests.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                     </div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Syringe className="h-5 w-5 text-destructive"/> Unvaccinated Dogs</CardTitle>
                    <CardDescription>This is a list of all registered dogs that do not have a vaccination record. This can be used for outreach campaigns.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ScrollArea className="h-72">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Dog</TableHead>
                                    <TableHead>Owner</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {unvaccinatedDogs.length > 0 ? (
                                    unvaccinatedDogs.map(dog => (
                                        <TableRow key={dog.id}>
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <Image src={dog.mainPhotoUrl} alt={`Photo of ${dog.name}`} width={40} height={40} className="rounded-full object-cover aspect-square" />
                                                    <span className="font-medium">{dog.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>{dog.ownerName}</TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={2} className="h-24 text-center text-muted-foreground">
                                            All dogs have been vaccinated. Great job!
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
    );
}
