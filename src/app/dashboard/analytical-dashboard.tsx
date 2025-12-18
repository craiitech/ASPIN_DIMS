
'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DogProfile, UserProfile, IncidentReport } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartContainer, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartConfig } from '@/components/ui/chart';
import { Bar, BarChart as RechartsBarChart, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, ResponsiveContainer, LabelList } from "recharts";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MapPin } from 'lucide-react';

const MapDisplay = dynamic(() => import('@/components/ui/map-display'), {
  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full" />,
});

interface AnalyticalDashboardProps {
    dogs: (DogProfile & { age: number })[];
    owners: UserProfile[];
    incidents: IncidentReport[];
    isLoading: boolean;
}

type LocationStats = {
    [key: string]: { // Combined key: "City, Barangay"
        owners: number;
        dogs: number;
    }
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#AF19FF', '#FF19A3'];


export default function AnalyticalDashboard({ dogs, owners, incidents, isLoading }: AnalyticalDashboardProps) {

    const ageSegmentation = useMemo(() => {
        const segments = { 'Puppy (0-1)': 0, 'Adult (2-7)': 0, 'Senior (8+)': 0, 'Unknown': 0 };
        dogs.forEach(dog => {
            if (dog.age <= 1) segments['Puppy (0-1)']++;
            else if (dog.age >= 2 && dog.age <= 7) segments['Adult (2-7)']++;
            else if (dog.age >= 8) segments['Senior (8+)']++;
            else segments['Unknown']++;
        });
        return Object.entries(segments).map(([name, count]) => ({ name, count }));
    }, [dogs]);
    
    const breedDistribution = useMemo(() => {
        const breedCounts: { [key: string]: number } = {};
        dogs.forEach(dog => {
            breedCounts[dog.breed] = (breedCounts[dog.breed] || 0) + 1;
        });
        return Object.entries(breedCounts)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 10); // Top 10 breeds
    }, [dogs]);
    
    const breedChartConfig = useMemo(() => {
        const config: ChartConfig = {};
        breedDistribution.forEach((breed, index) => {
            config[breed.name] = {
                label: breed.name,
                color: COLORS[index % COLORS.length]
            }
        });
        return config;
    }, [breedDistribution]);


    const incidentStatusData = useMemo(() => {
        const statusCounts: { [key: string]: number } = {};
        incidents.forEach(incident => {
            statusCounts[incident.status] = (statusCounts[incident.status] || 0) + 1;
        });
        return Object.entries(statusCounts).map(([name, count]) => ({ name, count }));
    }, [incidents]);

    const incidentTypeData = useMemo(() => {
        const typeCounts: { [key: string]: number } = {};
        incidents.forEach(incident => {
            typeCounts[incident.incidentType] = (typeCounts[incident.incidentType] || 0) + 1;
        });
        return Object.entries(typeCounts).map(([name, value]) => ({ name, value }));
    }, [incidents]);
    
    const incidentTypeChartConfig = useMemo(() => {
        const config: ChartConfig = {};
        incidentTypeData.forEach((type, index) => {
            config[type.name] = {
                label: type.name,
                color: COLORS[index % COLORS.length]
            }
        });
        return config;
    }, [incidentTypeData]);

    const locationStats: LocationStats | null = useMemo(() => {
        const stats: LocationStats = {};

        owners.forEach(owner => {
            const city = owner.city || 'Unknown City';
            const barangay = owner.barangay || 'Unknown Barangay';
            const locationKey = `${city}, ${barangay}`;
            
            if (!stats[locationKey]) {
                stats[locationKey] = { owners: 0, dogs: 0 };
            }
            stats[locationKey].owners++;
        });

        dogs.forEach(dog => {
            const owner = owners.find(o => o.id === dog.ownerId);
            if (owner) {
                const city = owner.city || 'Unknown City';
                const barangay = owner.barangay || 'Unknown Barangay';
                const locationKey = `${city}, ${barangay}`;

                if (stats[locationKey]) {
                    stats[locationKey].dogs++;
                } else {
                     stats[locationKey] = { owners: 0, dogs: 1 };
                }
            }
        });

        return stats;
    }, [owners, dogs]);

    const chartConfig = {
      count: { label: "Count", color: "hsl(var(--primary))" },
    };
    
    // Default position for the map, e.g., center of Odiongan
    const defaultMapPosition: [number, number] = [12.4046, 122.0019];

    return (
        <div className="grid grid-cols-1 gap-4 md:gap-8 mt-4">
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
                <Card>
                    <CardHeader>
                        <CardTitle>Dog Age Segmentation</CardTitle>
                        <CardDescription>Distribution of registered dogs by age group.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <Skeleton className="w-full h-[300px]" />
                        ) : (
                            <ChartContainer config={chartConfig} className="h-[300px] w-full">
                                <RechartsBarChart data={ageSegmentation} layout="vertical" margin={{ left: 10 }}>
                                    <CartesianGrid horizontal={false} />
                                    <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tickMargin={10} style={{ fontSize: '0.8rem' }} />
                                    <XAxis dataKey="count" type="number" />
                                    <Tooltip cursor={{fill: 'hsl(var(--accent))'}} content={<ChartTooltipContent />} />
                                    <Bar dataKey="count" fill="var(--color-count)" radius={5}>
                                       <LabelList dataKey="count" position="right" offset={8} className="fill-foreground" fontSize={12} />
                                    </Bar>
                                </RechartsBarChart>
                            </ChartContainer>
                        )}
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <CardTitle>Breed Distribution (Top 10)</CardTitle>
                        <CardDescription>Most common breeds in the platform.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <Skeleton className="w-full h-[300px]" />
                        ) : (
                             <ChartContainer config={breedChartConfig} className="h-[300px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={breedDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100}>
                                            {breedDistribution.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip content={<ChartTooltipContent />} />
                                        <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </ChartContainer>
                        )}
                    </CardContent>
                </Card>
             </div>
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
                 <Card>
                    <CardHeader>
                        <CardTitle>Incident Status Analysis</CardTitle>
                        <CardDescription>Breakdown of all reported incidents by their current status.</CardDescription>
                    </CardHeader>
                    <CardContent>
                         {isLoading ? (
                            <div className="h-[300px]"><Skeleton className="w-full h-full" /></div>
                        ) : (
                        <ChartContainer config={chartConfig} className="min-h-[300px] w-full">
                            <RechartsBarChart accessibilityLayer data={incidentStatusData} layout="horizontal" margin={{ left: 10, right: 10 }}>
                                <CartesianGrid vertical={false} />
                                <XAxis dataKey="name" type="category" tickLine={false} axisLine={false} tickMargin={10} style={{ fontSize: '0.75rem' }} />
                                <YAxis dataKey="count" type="number" />
                                <Tooltip cursor={{fill: 'hsl(var(--accent))'}} content={<ChartTooltipContent />} />
                                <Bar dataKey="count" fill="var(--color-count)" radius={5}>
                                  <LabelList dataKey="count" position="top" offset={8} className="fill-foreground" fontSize={12} />
                                </Bar>
                            </RechartsBarChart>
                        </ChartContainer>
                         )}
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <CardTitle>Incident Type Breakdown</CardTitle>
                        <CardDescription>Proportion of different incident types reported.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <Skeleton className="w-full h-[300px]" />
                        ) : (
                             <ChartContainer config={incidentTypeChartConfig} className="h-[300px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={incidentTypeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100}>
                                            {incidentTypeData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip content={<ChartTooltipContent />} />
                                        <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </ChartContainer>
                        )}
                    </CardContent>
                </Card>
             </div>
             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <MapPin className="h-6 w-6 text-primary" />
                        <span>Population by Location</span>
                    </CardTitle>
                    <CardDescription>Number of owners and dogs registered per barangay.</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="rounded-lg overflow-hidden border">
                         <MapDisplay position={defaultMapPosition} markers={locationStats} />
                    </div>
                    {isLoading ? (
                        <div className="space-y-4 p-4">
                            <Skeleton className="h-8 w-full" /> <Skeleton className="h-8 w-full" /> <Skeleton className="h-8 w-full" />
                        </div>
                    ) : locationStats && Object.keys(locationStats).length > 0 ? (
                        <ScrollArea className="h-[300px]">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>City, Barangay</TableHead>
                                        <TableHead className="text-right">Owners</TableHead>
                                        <TableHead className="text-right">Dogs</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {Object.entries(locationStats)
                                        .sort(([, a], [, b]) => b.owners - a.owners)
                                        .map(([location, stats]) => (
                                        <TableRow key={location}>
                                            <TableCell className="font-medium">{location}</TableCell>
                                            <TableCell className="text-right">{stats.owners}</TableCell>
                                            <TableCell className="text-right">{stats.dogs}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    ) : (
                        <div className="text-center py-10 text-muted-foreground">
                            <p>No location data available yet.</p>
                            <p className="text-xs">Users need to update their profiles with their city and barangay.</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}

    