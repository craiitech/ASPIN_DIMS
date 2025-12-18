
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
import { useFirebase, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { DogProfile, IncidentReport, UserProfile, IncidentStatus, SummarizeReportDataOutput, VaccinationRequest } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from 'next/navigation';
import { ChartContainer, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartConfig } from '@/components/ui/chart';
import { logActivity } from '@/lib/activity-logger';
import { summarizeDashboardData } from '@/ai/flows/summarize-dashboard-data';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AnalyticalDashboard from '@/app/dashboard/analytical-dashboard';
import { cn } from '@/lib/utils';
import TacticalDashboard from '@/app/dashboard/tactical-dashboard';
import StrategicDashboard from '@/app/dashboard/strategic-dashboard';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { summarizeReportData } from '@/ai/flows/summarize-report-data';

interface AdminDashboardProps {
    user: any;
    userProfile: UserProfile;
}

export const StatChange = ({ percentageChange }: { percentageChange: number | null }) => {
    if (percentageChange === null || !isFinite(percentageChange)) {
      return null;
    }
  
    const isPositive = percentageChange > 0;
    const isNegative = percentageChange < 0;
  
    return (
      <p className={cn(
        "text-xs text-muted-foreground flex items-center",
        isPositive && "text-green-500",
        isNegative && "text-red-500"
      )}>
        {isPositive && <ArrowUp className="h-4 w-4 mr-1" />}
        {isNegative && <ArrowDown className="h-4 w-4 mr-1" />}
        {percentageChange.toFixed(1)}% from last week
      </p>
    );
};

function AiSummaryReport({ summary }: { summary: SummarizeReportDataOutput | null }) {
    if (!summary) return null;
    return (
        <ScrollArea className="h-96">
            <div className="space-y-6 text-sm pr-4">
                {summary.overallSummary && (
                    <div>
                        <h4 className="font-semibold text-base mb-2">Overall Summary</h4>
                        <p className="text-muted-foreground">{summary.overallSummary}</p>
                    </div>
                )}
                {summary.registrationTrends && (
                    <div>
                        <h4 className="font-semibold text-base mb-2">Registration Trends</h4>
                        <p className="text-muted-foreground whitespace-pre-wrap">{summary.registrationTrends}</p>
                    </div>
                )}
                {summary.breedDistribution && (
                    <div>
                        <h4 className="font-semibold text-base mb-2">Breed Distribution</h4>
                        <p className="text-muted-foreground whitespace-pre-wrap">{summary.breedDistribution}</p>
                    </div>
                )}
                {summary.ageDemographics && (
                    <div>
                        <h4 className="font-semibold text-base mb-2">Age Demographics</h4>
                        <p className="text-muted-foreground whitespace-pre-wrap">{summary.ageDemographics}</p>
                    </div>
                )}
                {summary.healthAndSafety && (
                     <div>
                        <h4 className="font-semibold text-base mb-2">Health & Safety Metrics</h4>
                        <p className="text-muted-foreground whitespace-pre-wrap">{summary.healthAndSafety}</p>
                    </div>
                )}
                 {summary.incidentAnalysis && (
                     <div>
                        <h4 className="font-semibold text-base mb-2">Incident Analysis</h4>
                        <p className="text-muted-foreground whitespace-pre-wrap">{summary.incidentAnalysis}</p>
                    </div>
                )}
                 {summary.userAnalysis && (
                     <div>
                        <h4 className="font-semibold text-base mb-2">User Analysis</h4>
                        <p className="text-muted-foreground whitespace-pre-wrap">{summary.userAnalysis}</p>
                    </div>
                )}
            </div>
        </ScrollArea>
    )
}

export default function AdminDashboard({ user, userProfile }: AdminDashboardProps) {
  const { firestore } = useFirebase();
  const router = useRouter();

  const [recentIncidents, setRecentIncidents] = useState<IncidentReport[]>([]);
  const [registrationData, setRegistrationData] = useState<any[]>([]);
  
  const [dashboardSummary, setDashboardSummary] = useState<string | null>(null);
  const [dashboardSuggestions, setDashboardSuggestions] = useState<string | null>(null);
  const [weeklyChanges, setWeeklyChanges] = useState<{ dogs: number | null; owners: number | null; incidents: number | null }>({ dogs: null, owners: null, incidents: null });
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summaryReport, setSummaryReport] = useState<SummarizeReportDataOutput | null>(null);
  const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
  const [pageAlert, setPageAlert] = useState<{type: 'success' | 'error', message: string} | null>(null);

  const [activeTab, setActiveTab] = useState('informational');
  
  const isOrgInfoIncomplete = useMemo(() => {
    if (!userProfile) return false;
    return !userProfile.organizationName || !userProfile.organizationAddress || !userProfile.organizationPhoneNumber;
  }, [userProfile]);


  const ownersQuery = useMemoFirebase(() => query(collection(firestore, 'users'), where('role', '==', 'dog owner')), [firestore]);
  const { data: ownersData, isLoading: isLoadingOwners } = useCollection<UserProfile>(ownersQuery);
  
  const dogsQuery = useMemoFirebase(() => query(collection(firestore, 'dogProfiles')), [firestore]);
  const { data: dogsData, isLoading: isLoadingDogs } = useCollection<DogProfile>(dogsQuery);
  
  const incidentsQuery = useMemoFirebase(() => query(collection(firestore, 'incidentReports')), [firestore]);
  const { data: incidentsData, isLoading: isLoadingIncidents } = useCollection<IncidentReport>(incidentsQuery);

  const vaccinationRequestsQuery = useMemoFirebase(() => {
    // Only fetch vaccination requests if the user is an admin
    if (userProfile.role === 'admin') {
      return query(collection(firestore, 'vaccinationRequests'), orderBy('requestDate', 'desc'));
    }
    return null; // Return null if not an admin
  }, [firestore, userProfile.role]);
  const { data: vaccinationRequestsData, isLoading: isLoadingVaccinationRequests } = useCollection<VaccinationRequest>(vaccinationRequestsQuery);

  const isLoading = isLoadingOwners || isLoadingDogs || isLoadingIncidents || isLoadingVaccinationRequests;

  const { validatedDogs, unvalidatedDogs, openIncidents, pendingUsers } = useMemo(() => {
    const validated = dogsData?.filter(d => !!d.petRegistrationNumber) || [];
    const unvalidated = dogsData?.filter(d => !d.petRegistrationNumber) || [];
    const open = incidentsData?.filter(i => i.status === 'Open' || i.status === 'In Progress') || [];
    const pending = ownersData?.filter(o => o.status === 'pending') || [];
    return { validatedDogs: validated, unvalidatedDogs: unvalidated, openIncidents: open, pendingUsers: pending };
  }, [dogsData, incidentsData, ownersData]);
  
  const enrichedDogsData = useMemo(() => {
    return dogsData?.map(dog => ({
      ...dog,
      age: dog.dateOfBirth ? differenceInYears(new Date(), new Date(dog.dateOfBirth)) : 0
    })) || [];
  }, [dogsData]);


  const [isLoadingSummary, setIsLoadingSummary] = useState(true);

  const processTimestamp = (timestamp: any) => {
    if (!timestamp) return null;
    if (timestamp.toDate) return timestamp.toDate();
    if (typeof timestamp === 'string') return new Date(timestamp);
    if (typeof timestamp === 'number') return new Date(timestamp);
    return null;
  };
  
    useEffect(() => {
    if (isLoading) return;
    
    // Process data for charts and stats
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

    const newIncidentsLastWeek = processedIncidents.filter(i => {
        return i.reportDate && i.reportDate >= twoWeeksAgo && i.reportDate < oneWeekAgo;
    }).length;
    const newIncidentsThisWeek = processedIncidents.filter(i => {
        return i.reportDate && i.reportDate >= oneWeekAgo;
    }).length;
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


    const sortedIncidents = [...(incidentsData || [])].sort((a, b) => {
        const dateA = new Date(a.reportDate).getTime();
        const dateB = new Date(b.reportDate).getTime();
        return dateB - dateA;
    });
    setRecentIncidents(sortedIncidents.slice(0, 5));
    setIsLoadingSummary(false); // No longer auto-generating summary
}, [isLoading, dogsData, ownersData, incidentsData]);
  
  const handleGenerateSummary = async () => {
        setIsGeneratingSummary(true);
        setSummaryReport(null);
        setPageAlert(null);
        logActivity(`Admin: Generating AI summary for ${activeTab} dashboard`, 'info');

        let dataToSummarize: any[] = [];
        let reportType: 'dogs' | 'owners' | 'incidents' | 'vaccination_requests';

        switch (activeTab) {
            case 'analytical':
                dataToSummarize = dogsData || [];
                reportType = 'dogs';
                break;
             case 'tactical':
                 dataToSummarize = openIncidents || [];
                 reportType = 'incidents';
                 break;
            case 'informational':
                logActivity('Admin: Generating AI dashboard summary', 'info');
                try {
                  const today = new Date();
                  const oneWeekAgo = subDays(today, 7);
                  const twoWeeksAgo = subDays(today, 14);

                  const newDogsLastWeek = dogsData?.filter(d => d.createdAt && processTimestamp(d.createdAt)! >= twoWeeksAgo && processTimestamp(d.createdAt)! < oneWeekAgo).length || 0;
                  const newDogsThisWeek = dogsData?.filter(d => d.createdAt && processTimestamp(d.createdAt)! >= oneWeekAgo).length || 0;
                  const newOwnersLastWeek = ownersData?.filter(o => o.createdAt && processTimestamp(o.createdAt)! >= twoWeeksAgo && processTimestamp(o.createdAt)! < oneWeekAgo).length || 0;
                  const newOwnersThisWeek = ownersData?.filter(o => o.createdAt && processTimestamp(o.createdAt)! >= oneWeekAgo).length || 0;
                  const newIncidentsLastWeek = incidentsData?.filter(i => i.reportDate && processTimestamp(i.reportDate)! >= twoWeeksAgo && processTimestamp(i.reportDate)! < oneWeekAgo).length || 0;
                  const newIncidentsThisWeek = incidentsData?.filter(i => i.reportDate && processTimestamp(i.reportDate)! >= oneWeekAgo).length || 0;
                  
                  const summaryResult = await summarizeDashboardData({
                      totalDogs: dogsData?.length || 0,
                      totalOwners: ownersData?.length || 0,
                      totalIncidents: incidentsData?.length || 0,
                      registrationData: registrationData,
                      incidentTypeData: [],
                      previousWeekData: { newDogs: newDogsLastWeek, newOwners: newOwnersLastWeek, newIncidents: newIncidentsLastWeek },
                      currentWeekData: { newDogs: newDogsThisWeek, newOwners: newOwnersThisWeek, newIncidents: newIncidentsThisWeek }
                  });
                  setDashboardSummary(summaryResult.summary);
                  setDashboardSuggestions(summaryResult.suggestions);
                  setIsSummaryDialogOpen(true);
                  logActivity('Admin: AI dashboard summary generated successfully', 'success');
                } catch (aiError: any) {
                  console.error("AI summary generation failed:", aiError);
                  logActivity('Admin: AI summary generation failed', 'failure');
                  setPageAlert({type: 'error', message: 'Could not generate AI summary at this time. The AI model may be unavailable or rate-limited.'});
                }
                setIsGeneratingSummary(false);
                return;
            default:
                setPageAlert({type: 'error', message: 'AI summary is not available for this dashboard.'});
                setIsGeneratingSummary(false);
                return;
        }

        if (dataToSummarize.length === 0) {
            setPageAlert({type: 'error', message: 'Cannot generate a summary because there is no data to analyze.'});
            setIsGeneratingSummary(false);
            return;
        }

        try {
            const result = await summarizeReportData({ reportType, data: JSON.stringify(dataToSummarize) });
            setSummaryReport(result);
            setIsSummaryDialogOpen(true);
            logActivity(`Admin: Successfully generated AI summary for ${activeTab} dashboard`, 'success');
        } catch (error: any) {
            console.error("Failed to generate summary:", error);
            setPageAlert({type: 'error', message: error.message || 'The AI model may be temporarily unavailable. Please try again later.'});
             logActivity(`Admin: Failed to generate AI summary: ${error.message}`, 'failure');
        } finally {
            setIsGeneratingSummary(false);
        }
    }


  const handleLogout = () => {
    logActivity('Admin: Clicked Logout', 'info');
    router.push('/logout');
  };

  const chartConfig = {
    dogs: { label: "Dogs", color: "hsl(var(--chart-1))" },
    users: { label: "Owners", color: "hsl(var(--chart-2))" },
  } satisfies ChartConfig;

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
       <Dialog open={isSummaryDialogOpen} onOpenChange={setIsSummaryDialogOpen}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>AI Summary for {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Dashboard</DialogTitle>
                    <DialogDescription>An AI-powered analysis of the current data view.</DialogDescription>
                </DialogHeader>
                <div className="py-4">
                    {isGeneratingSummary ? (
                        <div className="space-y-4">
                            <Skeleton className="h-4 w-3/4" /> <Skeleton className="h-4 w-full" /> <Skeleton className="h-4 w-1/2" />
                        </div>
                    ) : (
                      activeTab === 'informational' ? (
                        <ScrollArea className="h-96">
                          <div className="p-1 space-y-6">
                            <div>
                              <h4 className="font-semibold text-foreground mb-2">Weekly Performance Analysis</h4>
                              <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                                {dashboardSummary && dashboardSummary.split('\n').map((item, index) => (
                                  item.trim().replace(/^- /, '') && <li key={index}>{item.trim().replace(/^- /, '')}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <h4 className="font-semibold text-foreground mb-2">Suggestions for Decision Support</h4>
                              <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                                {dashboardSuggestions && dashboardSuggestions.split('\n').map((item, index) => (
                                  item.trim().replace(/^- /, '') && <li key={index}>{item.trim().replace(/^- /, '')}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </ScrollArea>
                      ) : (
                        <AiSummaryReport summary={summaryReport} />
                      )
                    )}
                </div>
            </DialogContent>
        </Dialog>
        <div className="flex items-center">
            <h1 className="text-xl font-semibold md:text-2xl text-white">Admin Dashboard</h1>
            <div className="ml-auto flex items-center gap-2">
                <Button onClick={handleGenerateSummary} disabled={isGeneratingSummary || activeTab === 'strategic'} variant="outline" className="text-white">
                    {isGeneratingSummary ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BrainCircuit className="mr-2 h-4 w-4" />}
                    Generate AI Insights
                </Button>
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
          <AlertTitle>Action Required: Complete Your Organization's Information</AlertTitle>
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

      <div className="grid gap-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
            <TabsTrigger value="informational" className="flex items-center gap-2"><Info className="h-4 w-4"/>Informational</TabsTrigger>
            <TabsTrigger value="tactical" className="flex items-center gap-2"><Target className="h-4 w-4"/>Tactical</TabsTrigger>
            <TabsTrigger value="analytical" className="flex items-center gap-2"><FileText className="h-4 w-4"/>Analytical</TabsTrigger>
            <TabsTrigger value="strategic" className="flex items-center gap-2"><TrendingUp className="h-4 w-4"/>Strategic</TabsTrigger>
          </TabsList>

          <TabsContent value="informational">
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4 mt-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Dogs</CardTitle>
                  <Dog className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-1/4" /> : dogsData?.length ?? 0}</div>
                  <StatChange percentageChange={weeklyChanges.dogs} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Owners</CardTitle>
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
                  <p className="text-xs text-muted-foreground">Pending dog profiles</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Incidents</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{isLoading ? <Skeleton className="h-8 w-1/4" /> : incidentsData?.length ?? 0}</div>
                    <StatChange percentageChange={weeklyChanges.incidents} />
                </CardContent>
              </Card>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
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
                        <XAxis
                          dataKey="date"
                          tickLine={false}
                          axisLine={false}
                          tickMargin={8}
                          tickFormatter={(value) => value.slice(0, 3)}
                        />
                        <Tooltip content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Line type="monotone" dataKey="dogs" stroke="var(--color-dogs)" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="users" stroke="var(--color-users)" strokeWidth={2} dot={false} />
                      </RechartsLineChart>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                    <CardTitle>Pending Approvals</CardTitle>
                    <CardDescription>New users and dog profiles awaiting validation.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="flex items-center">
                            <Users className="h-5 w-5 mr-3 text-muted-foreground" />
                            <span className="font-medium">Pending Users</span>
                            <span className="ml-auto text-muted-foreground">{pendingUsers.length}</span>
                        </div>
                        <div className="flex items-center">
                            <Dog className="h-5 w-5 mr-3 text-muted-foreground" />
                            <span className="font-medium">Pending Dog Profiles</span>
                            <span className="ml-auto text-muted-foreground">{unvalidatedDogs.length}</span>
                        </div>
                        <Button asChild className="w-full mt-4">
                            <Link href="/reports?tab=owners&subtab=for_approval">Review Approvals</Link>
                        </Button>
                    </div>
                </CardContent>
            </Card>
            </div>
          </TabsContent>

          <TabsContent value="tactical">
            <TacticalDashboard
                unvalidatedDogs={unvalidatedDogs}
                openIncidents={openIncidents}
                vaccinationRequests={vaccinationRequestsData || []}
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
    </div>
  );
}
