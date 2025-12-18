
'use client';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Dog,
  Users,
  AlertTriangle,
  LogOut,
  LineChart,
  QrCode,
  BrainCircuit,
  Loader2,
  MapPin,
  BarChart,
  Info,
  PlusCircle,
  ShieldCheck,
  ShieldAlert,
  Hourglass,
  Syringe,
  ArrowUp,
  ArrowDown,
  Check,
  Eye,
  FileText,
  Target,
  TrendingUp,
  Settings,
} from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';
import { collection, query, where, getCountFromServer, getDocs, Timestamp, orderBy, limit } from 'firebase/firestore';
import { Bar, BarChart as RechartsBarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Line, LineChart as RechartsLineChart, Legend, PieChart, Pie, Cell } from "recharts";
import { subDays, format, differenceInYears } from 'date-fns';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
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
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { DogProfile, IncidentReport, UserProfile, IncidentStatus, SummarizeReportDataOutput, VaccinationRequest } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from 'next/navigation';
import { ChartContainer, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartConfig } from '@/components/ui/chart';
import { logActivity } from '@/lib/activity-logger';
import { summarizeDashboardData } from '@/ai/flows/summarize-dashboard-data';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AnalyticalDashboard from './analytical-dashboard';
import { cn } from '@/lib/utils';
import TacticalDashboard from './tactical-dashboard';
import StrategicDashboard from './strategic-dashboard';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { summarizeReportData } from '@/ai/flows/summarize-report-data';
import { StatChange } from './admin-dashboard';

interface BarangayRepDashboardProps {
    user: any;
    userProfile: UserProfile;
}


export default function BarangayRepDashboard({ user, userProfile }: BarangayRepDashboardProps) {
    const { firestore } = useFirebase();
    const router = useRouter();
    const barangay = userProfile.barangay;

    const [activeTab, setActiveTab] = useState('informational');
    const [recentIncidents, setRecentIncidents] = useState<IncidentReport[]>([]);
    const [registrationData, setRegistrationData] = useState<any[]>([]);
    
    const [dashboardSummary, setDashboardSummary] = useState<string | null>(null);
    const [dashboardSuggestions, setDashboardSuggestions] = useState<string | null>(null);
    const [weeklyChanges, setWeeklyChanges] = useState<{ dogs: number | null; owners: number | null; incidents: number | null }>({ dogs: null, owners: null, incidents: null });
    const [isLoadingSummary, setIsLoadingSummary] = useState(true);

    const isOrgInfoIncomplete = useMemo(() => {
        if (!userProfile) return false;
        // For barangay reps, we might only need the barangay name to be present.
        // Assuming they inherit org details from a higher-level admin or the system.
        // If they also need to fill out org details, the logic would be the same as admin.
        // For now, let's assume they don't have separate org info to fill.
        return false;
    }, [userProfile]);

    // --- Data Fetching for Barangay ---
    const ownersInBarangayQuery = useMemoFirebase(() => {
        if (barangay) {
            return query(collection(firestore, 'users'), where('role', '==', 'dog owner'), where('barangay', '==', barangay));
        }
        return null;
    }, [firestore, barangay]);
    const { data: ownersData, isLoading: isLoadingOwners } = useCollection<UserProfile>(ownersInBarangayQuery);
    
    const ownerIdsInBarangay = useMemo(() => ownersData?.map(o => o.id) || [], [ownersData]);

    const dogsInBarangayQuery = useMemoFirebase(() => ownerIdsInBarangay.length > 0 ? query(collection(firestore, 'dogProfiles'), where('ownerId', 'in', ownerIdsInBarangay)) : null, [ownerIdsInBarangay]);
    const { data: dogsData, isLoading: isLoadingDogs } = useCollection<DogProfile>(dogsInBarangayQuery);
    
    const incidentsInBarangayQuery = useMemoFirebase(() => {
        if (barangay) {
            return query(collection(firestore, 'incidentReports'), where('barangay', '==', barangay));
        }
        return null;
    }, [firestore, barangay]);
    const { data: incidentsData, isLoading: isLoadingIncidents } = useCollection<IncidentReport>(incidentsInBarangayQuery);

    const isLoading = isLoadingOwners || isLoadingDogs || isLoadingIncidents;

    const { unvalidatedDogs, openIncidents, unvaccinatedDogsCount, validatedDogs } = useMemo(() => {
        const dogs = dogsData || [];
        const unvalidated = dogs.filter(d => !d.petRegistrationNumber);
        const validated = dogs.filter(d => !!d.petRegistrationNumber);
        const open = incidentsData?.filter(i => i.status === 'Open' || i.status === 'In Progress') || [];
        const unvaccinated = dogs.filter(d => !d.isVaccinated).length;
        return { unvalidatedDogs: unvalidated, openIncidents: open, unvaccinatedDogsCount: unvaccinated, validatedDogs: validated };
    }, [dogsData, incidentsData]);

    const enrichedDogsData = useMemo(() => {
        return dogsData?.map(dog => ({
          ...dog,
          age: dog.dateOfBirth ? differenceInYears(new Date(), new Date(dog.dateOfBirth)) : 0
        })) || [];
    }, [dogsData]);


    const processTimestamp = (timestamp: any) => {
        if (!timestamp) return null;
        if (timestamp.toDate) return timestamp.toDate();
        if (typeof timestamp === 'string') return new Date(timestamp);
        if (typeof timestamp === 'number') return new Date(timestamp);
        return null;
    };

     useEffect(() => {
        if (isLoading) return;
        
        const today = new Date();
        const oneWeekAgo = subDays(today, 7);
        const twoWeeksAgo = subDays(today, 14);

        const processData = (data: any[]) => data.map(item => ({ ...item, createdAt: processTimestamp(item.createdAt), reportDate: processTimestamp(item.reportDate) }));

        const processedDogs = processData(dogsData || []);
        const processedOwners = processData(ownersData || []);
        const processedIncidents = processData(incidentsData || []);

        const newDogsLastWeek = processedDogs.filter(d => d.createdAt && d.createdAt >= twoWeeksAgo && d.createdAt < oneWeekAgo).length;
        const newDogsThisWeek = processedDogs.filter(d => d.createdAt && d.createdAt >= oneWeekAgo).length;
        const dogChange = newDogsLastWeek > 0 ? ((newDogsThisWeek - newDogsLastWeek) / newDogsLastWeek) * 100 : newDogsThisWeek > 0 ? 100 : 0;

        const newOwnersLastWeek = processedOwners.filter(o => o.createdAt && o.createdAt >= twoWeeksAgo && o.createdAt < oneWeekAgo).length;
        const newOwnersThisWeek = processedOwners.filter(o => o.createdAt && o.createdAt >= oneWeekAgo).length;
        const ownerChange = newOwnersLastWeek > 0 ? ((newOwnersThisWeek - newOwnersLastWeek) / newOwnersLastWeek) * 100 : newOwnersThisWeek > 0 ? 100 : 0;
        
        const newIncidentsLastWeek = processedIncidents.filter(i => i.reportDate && i.reportDate >= twoWeeksAgo && i.reportDate < oneWeekAgo).length;
        const newIncidentsThisWeek = processedIncidents.filter(i => i.reportDate && i.reportDate >= oneWeekAgo).length;
        const incidentChange = newIncidentsLastWeek > 0 ? ((newIncidentsThisWeek - newIncidentsLastWeek) / newIncidentsLastWeek) * 100 : newIncidentsThisWeek > 0 ? 100 : 0;

        setWeeklyChanges({ dogs: dogChange, owners: ownerChange, incidents: incidentChange });

        const dailyData: { [key: string]: { date: string, dogs: number, users: number } } = {};
        for (let i = 6; i >= 0; i--) {
            const date = subDays(today, i);
            const dateString = format(date, 'yyyy-MM-dd');
            dailyData[dateString] = { date: format(date, 'EEE'), dogs: 0, users: 0 };
        }
        processedDogs.forEach(dog => {
            if (dog.createdAt && dog.createdAt >= subDays(today, 7)) {
                const dateString = format(dog.createdAt, 'yyyy-MM-dd');
                if (dailyData[dateString]) dailyData[dateString].dogs++;
            }
        });
        processedOwners.forEach(owner => {
            if (owner.createdAt && owner.createdAt >= subDays(today, 7)) {
                const dateString = format(owner.createdAt, 'yyyy-MM-dd');
                if (dailyData[dateString]) dailyData[dateString].users++;
            }
        });
        setRegistrationData(Object.values(dailyData));


        const sortedIncidents = [...(incidentsData || [])].sort((a, b) => new Date(b.reportDate).getTime() - new Date(a.reportDate).getTime());
        setRecentIncidents(sortedIncidents.slice(0, 5));
        setIsLoadingSummary(false); // No longer auto-generating summary
    }, [isLoading, dogsData, ownersData, incidentsData]);
    
    const chartConfig = {
      dogs: { label: "Dogs", color: "hsl(var(--chart-1))" },
      users: { label: "Owners", color: "hsl(var(--chart-2))" },
    } satisfies ChartConfig;

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
       <div className="flex items-center">
            <h1 className="text-xl font-semibold md:text-2xl text-white">Brgy. {barangay} Dashboard</h1>
            <div className="ml-auto flex items-center gap-2">
                 <Button asChild size="sm" className="h-9 gap-1">
                    <Link href="/admin/register-dog">
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">Register Dog</span>
                    </Link>
                </Button>
            </div>
        </div>

        {isOrgInfoIncomplete && (
            <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Action Required: Complete Your Information</AlertTitle>
                <div className="flex items-center justify-between">
                    <AlertDescription>
                       Your organization's details are incomplete. Please update them in the settings.
                    </AlertDescription>
                    <Button asChild>
                        <Link href="/settings">
                            <Settings className="mr-2 h-4 w-4" /> Go to Settings
                        </Link>
                    </Button>
                </div>
            </Alert>
        )}
        
         <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
            <TabsTrigger value="informational" className="flex items-center gap-2"><Info className="h-4 w-4"/>Informational</TabsTrigger>
            <TabsTrigger value="tactical" className="flex items-center gap-2"><Target className="h-4 w-4"/>Tactical</TabsTrigger>
            <TabsTrigger value="analytical" className="flex items-center gap-2"><FileText className="h-4 w-4"/>Analytical</TabsTrigger>
            <TabsTrigger value="strategic" className="flex items-center gap-2"><TrendingUp className="h-4 w-4"/>Strategic</TabsTrigger>
          </TabsList>

           <TabsContent value="informational">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Dogs in Brgy. {barangay}</CardTitle>
                        <Dog className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-1/4" /> : dogsData?.length ?? 0}</div>
                        <StatChange percentageChange={weeklyChanges.dogs} />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Owners in Brgy. {barangay}</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-1/4" /> : ownersData?.length ?? 0}</div>
                         <StatChange percentageChange={weeklyChanges.owners} />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">For Validation</CardTitle>
                        <Hourglass className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-1/4" /> : unvalidatedDogs.length ?? 0}</div>
                        <p className="text-xs text-muted-foreground">Pending profiles in your barangay</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Open Incidents</CardTitle>
                        <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-1/4" /> : openIncidents.length ?? 0}</div>
                         <StatChange percentageChange={weeklyChanges.incidents} />
                    </CardContent>
                </Card>
            </div>
             <div className="grid grid-cols-1 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>New Registrations (Last 7 Days)</CardTitle>
                </CardHeader>
                <CardContent className="pl-2">
                  {isLoading ? (
                    <Skeleton className="w-full h-[350px]" />
                  ) : (
                    <ChartContainer config={chartConfig} className="h-[250px] md:h-[350px] w-full">
                      <RechartsLineChart data={registrationData}>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border) / 0.5)" />
                        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(value) => value.slice(0, 3)} />
                        <Tooltip content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Line type="monotone" dataKey="dogs" stroke="var(--color-dogs)" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="users" stroke="var(--color-users)" strokeWidth={2} dot={false} />
                      </RechartsLineChart>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="tactical">
            <TacticalDashboard
                unvalidatedDogs={unvalidatedDogs}
                openIncidents={openIncidents}
                vaccinationRequests={[]} // Reps don't see this
                dogs={dogsData || []}
                owners={ownersData || []}
                isLoading={isLoading}
            />
          </TabsContent>

          <TabsContent value="analytical">
            <AnalyticalDashboard 
                dogs={enrichedDogsData} 
                owners={ownersData || []} 
                incidents={incidentsData || []} 
                isLoading={isLoading}
            />
          </TabsContent>

          <TabsContent value="strategic">
             <StrategicDashboard 
                dogs={dogsData || []} 
                owners={ownersData || []}
                isLoading={isLoading}
            />
          </TabsContent>
        </Tabs>
    </div>
  );
}
