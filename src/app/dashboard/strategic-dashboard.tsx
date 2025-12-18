
'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DogProfile, UserProfile } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartContainer, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { subMonths, format, startOfMonth } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import { Target, CheckCircle, QrCode, Syringe } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';

interface StrategicDashboardProps {
    dogs: DogProfile[];
    owners: UserProfile[];
    isLoading: boolean;
}

const processTimestamp = (timestamp: any): Date | null => {
    if (!timestamp) return null;
    if (timestamp.toDate) return timestamp.toDate(); // Firestore Timestamp
    if (typeof timestamp === 'string' || typeof timestamp === 'number') {
        const date = new Date(timestamp);
        return isNaN(date.getTime()) ? null : date;
    }
    return null;
};


export default function StrategicDashboard({ dogs, owners, isLoading }: StrategicDashboardProps) {

    const registrationTrends = useMemo(() => {
        const months: { [key: string]: { date: string, dogs: number, owners: number } } = {};
        const twelveMonthsAgo = startOfMonth(subMonths(new Date(), 11));

        for (let i = 0; i < 12; i++) {
            const date = startOfMonth(subMonths(new Date(), 11 - i));
            const monthKey = format(date, 'yyyy-MM');
            months[monthKey] = { date: format(date, 'MMM yy'), dogs: 0, owners: 0 };
        }

        dogs.forEach(dog => {
            const createdAtDate = processTimestamp(dog.createdAt);
            if (createdAtDate && createdAtDate >= twelveMonthsAgo) {
                const monthKey = format(createdAtDate, 'yyyy-MM');
                if (months[monthKey]) {
                    months[monthKey].dogs++;
                }
            }
        });

        owners.forEach(owner => {
            const createdAtDate = processTimestamp(owner.createdAt);
            if (createdAtDate && createdAtDate >= twelveMonthsAgo) {
                const monthKey = format(createdAtDate, 'yyyy-MM');
                if (months[monthKey]) {
                    months[monthKey].owners++;
                }
            }
        });
        
        return Object.values(months);
    }, [dogs, owners]);

    const communityHealthMetrics = useMemo(() => {
        const validatedDogs = dogs.filter(dog => dog.petRegistrationNumber);
        const totalValidated = validatedDogs.length;
        if (totalValidated === 0) {
            return { vaccinationCoverage: 0, neuteredCoverage: 0, qrAdoptionRate: 0 };
        }
        
        const vaccinatedCount = validatedDogs.filter(dog => dog.isVaccinated).length;
        const neuteredCount = validatedDogs.filter(dog => dog.isNeutered).length;
        const qrPrintedCount = validatedDogs.filter(dog => dog.qrCodePrinted).length;

        return {
            vaccinationCoverage: (vaccinatedCount / totalValidated) * 100,
            neuteredCoverage: (neuteredCount / totalValidated) * 100,
            qrAdoptionRate: (qrPrintedCount / totalValidated) * 100,
        };
    }, [dogs]);

     const chartConfig = {
        dogs: { label: "Dogs", color: "hsl(var(--chart-1))" },
        owners: { label: "Owners", color: "hsl(var(--chart-2))" },
    };

    if (isLoading) {
        return <div className="grid grid-cols-1 gap-4 md:gap-8 mt-4">
            <Card><CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader><CardContent><Skeleton className="h-64 w-full" /></CardContent></Card>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <Card><CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader><CardContent><Skeleton className="h-24 w-full" /></CardContent></Card>
                 <Card><CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader><CardContent><Skeleton className="h-24 w-full" /></CardContent></Card>
                 <Card><CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader><CardContent><Skeleton className="h-24 w-full" /></CardContent></Card>
            </div>
        </div>
    }

    return (
        <div className="grid grid-cols-1 gap-4 md:gap-8 mt-4">
            <Card>
                <CardHeader>
                    <CardTitle>Platform Growth Trends (Last 12 Months)</CardTitle>
                    <CardDescription>Monthly registration of new dogs and owners over the past year.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ChartContainer config={chartConfig} className="h-[250px] w-full md:h-[400px]">
                        <LineChart data={registrationTrends}>
                            <CartesianGrid vertical={false} />
                            <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
                            <YAxis />
                            <Tooltip content={<ChartTooltipContent />} />
                            <ChartLegend content={<ChartLegendContent />} />
                            <Line type="monotone" dataKey="dogs" stroke="var(--color-dogs)" strokeWidth={2} dot={{ r: 4 }} />
                            <Line type="monotone" dataKey="owners" stroke="var(--color-owners)" strokeWidth={2} dot={{ r: 4 }} />
                        </LineChart>
                    </ChartContainer>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><Target className="h-5 w-5 text-green-500"/> Vaccination Coverage</CardTitle>
                        <CardDescription>Percentage of all validated dogs that are vaccinated.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center justify-center gap-4">
                        <div className="text-5xl font-bold text-green-500">{communityHealthMetrics.vaccinationCoverage.toFixed(1)}%</div>
                        <Progress value={communityHealthMetrics.vaccinationCoverage} className="h-3" />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-blue-500"/> Neutered/Spayed Population</CardTitle>
                        <CardDescription>Percentage of validated dogs that are neutered or spayed.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center justify-center gap-4">
                        <div className="text-5xl font-bold text-blue-500">{communityHealthMetrics.neuteredCoverage.toFixed(1)}%</div>
                        <Progress value={communityHealthMetrics.neuteredCoverage} className="h-3 [&>div]:bg-blue-500" />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><QrCode className="h-5 w-5 text-purple-500"/> QR Code Adoption</CardTitle>
                        <CardDescription>Percentage of validated dogs with a printed QR code.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center justify-center gap-4">
                        <div className="text-5xl font-bold text-purple-500">{communityHealthMetrics.qrAdoptionRate.toFixed(1)}%</div>
                        <Progress value={communityHealthMetrics.qrAdoptionRate} className="h-3 [&>div]:bg-purple-500"/>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

    