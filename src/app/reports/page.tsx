
'use client';

import { Suspense } from "react";
import { useEffect, useMemo, useState, useRef } from 'react';
import { collection, query, doc, where, updateDoc, deleteDoc, addDoc, serverTimestamp, orderBy, getDocs, limit, getDoc, writeBatch, Firestore, Timestamp, getCountFromServer } from 'firebase/firestore';
import { useRouter, useSearchParams } from 'next/navigation';
import { format, differenceInYears, parseISO } from 'date-fns';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";

import { AppLayout } from '@/components/app-layout';
import { useCollection, useFirebase, useUser, useDoc, useMemoFirebase } from '@/firebase';
import { DogProfile, IncidentReport, UserProfile, SummarizeReportDataOutput, IncidentStatus, Feedback, VaccinationRequest, VaccinationRequestStatus, Vaccination, Evaluation } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, Users, Dog, Activity, ArrowUpDown, Search, ShieldCheck, BrainCircuit, Loader2, Download, ArrowLeft, Trash2, ChevronDown, MapPin, Building, Calendar as CalendarIcon, FileText, X, Save, CheckCircle, Circle, Star, MessageSquare, QrCode, Printer, Hourglass, Edit, Syringe, FileQuestion, RefreshCcw, UserCheck, UserX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { summarizeReportData } from '@/ai/flows/summarize-report-data';
import { summarizeIncidentReport } from '@/ai/flows/summarize-incident-report';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { DogProfileModal } from '@/components/dog-profile-modal';
import { logActivity } from '@/lib/activity-logger';
import { PrintableReport } from "@/components/printable-report";
import { getBarangayCode } from "@/lib/barangay-codes";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { PrintDialog } from "@/components/print-dialog";
import { PrintQrDialog } from "@/components/print-qr-dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList, Cell } from 'recharts';
import { summarizeEvaluationData, EvaluationSummaryOutput } from "@/ai/flows/summarize-evaluation-data";
import { PrintableOwnerDogList } from "@/components/printable-owner-dog-list";


const MapDisplay = dynamic(() => import('@/components/ui/map-display'), {
  ssr: false,
  loading: () => <Skeleton className="h-[250px] w-full" />,
});


type SortConfig<T> = {
  key: keyof T;
  direction: 'ascending' | 'descending';
} | null;

function AiSummaryReport({ summary }: { summary: SummarizeReportDataOutput }) {
    if (!summary) return null;

    // Function to combine all text content for export
    const getSummaryAsText = () => {
        let text = '';
        if (summary.overallSummary) text += `Overall Summary\n${summary.overallSummary}\n\n`;
        if (summary.registrationTrends) text += `Registration Trends\n${summary.registrationTrends}\n\n`;
        if (summary.breedDistribution) text += `Breed Distribution\n${summary.breedDistribution}\n\n`;
        if (summary.ageDemographics) text += `Age Demographics\n${summary.ageDemographics}\n\n`;
        if (summary.healthAndSafety) text += `Health & Safety Metrics\n${summary.healthAndSafety}\n\n`;
        if (summary.incidentAnalysis) text += `Incident Analysis\n${summary.incidentAnalysis}\n\n`;
        if (summary.userAnalysis) text += `User Analysis\n${summary.userAnalysis}\n\n`;
        return text;
    };
    
    (window as any).getSummaryAsText = getSummaryAsText;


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

function ReportsLoadingSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-7 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    {Array.from({ length: 10 }).map((_, i) => (
                        <div key={i} className="flex items-center space-x-4">
                            <Skeleton className="h-10 w-full" />
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}

function OwnersTable({ owners, onViewOwnerDogs, onReviewUser }: { owners: UserProfile[], onViewOwnerDogs: (owner: UserProfile) => void, onReviewUser?: (owner: UserProfile) => void }) {
    const [search, setSearch] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig<UserProfile>>(null);

    const sortedAndFilteredOwners = useMemo(() => {
        let filtered = owners.filter(owner =>
            owner.name.toLowerCase().includes(search.toLowerCase()) ||
            owner.email.toLowerCase().includes(search.toLowerCase())
        );

        if (sortConfig !== null) {
            filtered.sort((a, b) => {
                const aValue = a[sortConfig.key];
                const bValue = b[sortConfig.key];

                if (aValue === undefined || aValue === null) return 1;
                if (bValue === undefined || bValue === null) return -1;
                
                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return filtered;
    }, [owners, search, sortConfig]);

    const requestSort = (key: keyof UserProfile) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
            </div>
            {/* Mobile View */}
            <div className="grid gap-4 md:hidden">
                {sortedAndFilteredOwners.map(owner => (
                    <Card key={owner.id}>
                        <CardHeader>
                            <CardTitle>{owner.name}</CardTitle>
                            <CardDescription>{owner.email}</CardDescription>
                        </CardHeader>
                        <CardContent className="text-sm space-y-2">
                             <div><strong>Phone:</strong> {owner.phoneNumber || 'N/A'}</div>
                             <div><strong>Registered:</strong> {owner.createdAt?.toDate ? format(owner.createdAt.toDate(), 'PPP') : 'N/A'}</div>
                        </CardContent>
                        <CardFooter className="flex gap-2">
                             <Button variant="secondary" size="sm" onClick={() => onViewOwnerDogs(owner)} className="flex-1">
                                <Dog className="mr-2 h-3 w-3" /> View Dogs
                            </Button>
                            {onReviewUser ? (
                                <Button onClick={() => onReviewUser(owner)} size="sm" className="flex-1">
                                    <UserCheck className="mr-2 h-3 w-3" /> Review
                                </Button>
                            ) : (
                                <Button asChild variant="outline" size="sm" className="flex-1">
                                    <Link href={`/admin/owners/${owner.id}/edit`}>
                                        <Edit className="mr-2 h-3 w-3" /> Edit
                                    </Link>
                                </Button>
                            )}
                        </CardFooter>
                    </Card>
                ))}
            </div>

            {/* Desktop View */}
            <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('name')}>
                                    Name <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                 <Button variant="ghost" onClick={() => requestSort('email')}>
                                    Email <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>Phone</TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('createdAt')}>
                                    Registered On <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedAndFilteredOwners.length > 0 ? (
                            sortedAndFilteredOwners.map(owner => (
                                <TableRow key={owner.id}>
                                    <TableCell className="font-medium">{owner.name}</TableCell>
                                    <TableCell>{owner.email}</TableCell>
                                    <TableCell>{owner.phoneNumber || 'N/A'}</TableCell>
                                    <TableCell>
                                        {owner.createdAt && owner.createdAt.toDate ? format(owner.createdAt.toDate(), 'PPP') : 'N/A'}
                                    </TableCell>
                                    <TableCell className="space-x-2">
                                        <Button variant="secondary" size="sm" onClick={() => onViewOwnerDogs(owner)}>
                                            <Dog className="mr-2 h-3 w-3" /> View Dogs
                                        </Button>
                                        {onReviewUser ? (
                                            <Button onClick={() => onReviewUser(owner)} size="sm">
                                                <UserCheck className="mr-2 h-3 w-3" /> Review
                                            </Button>
                                        ) : (
                                            <Button asChild variant="outline" size="sm">
                                                <Link href={`/admin/owners/${owner.id}/edit`}>
                                                    <Edit className="mr-2 h-3 w-3" /> Edit
                                                </Link>
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">
                                    No dog owners found.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

function BarangayRepsTable({ reps }: { reps: UserProfile[] }) {
    const [search, setSearch] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig<UserProfile>>(null);

    const sortedAndFilteredReps = useMemo(() => {
        let filtered = reps.filter(rep =>
            rep.name.toLowerCase().includes(search.toLowerCase()) ||
            rep.email.toLowerCase().includes(search.toLowerCase()) ||
            rep.barangay.toLowerCase().includes(search.toLowerCase())
        );

        if (sortConfig !== null) {
            filtered.sort((a, b) => {
                const aValue = a[sortConfig.key];
                const bValue = b[sortConfig.key];
                if (aValue < bValue) return sortConfig.direction === 'ascending' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'ascending' ? 1 : -1;
                return 0;
            });
        }
        return filtered;
    }, [reps, search, sortConfig]);

    const requestSort = (key: keyof UserProfile) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search by name, email, or barangay..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
            </div>
             {/* Mobile View */}
            <div className="grid gap-4 md:hidden">
                {sortedAndFilteredReps.map(rep => (
                    <Card key={rep.id}>
                        <CardHeader>
                            <CardTitle>{rep.name}</CardTitle>
                            <CardDescription>{rep.email}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Badge variant="outline">{rep.barangay}</Badge>
                        </CardContent>
                        <CardFooter>
                             <Button asChild variant="outline" size="sm" className="w-full">
                                <Link href={`/admin/owners/${rep.id}/edit`}>
                                    <Edit className="mr-2 h-3 w-3" /> Edit Role
                                </Link>
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
            {/* Desktop View */}
            <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead><Button variant="ghost" onClick={() => requestSort('name')}>Name <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                            <TableHead><Button variant="ghost" onClick={() => requestSort('email')}>Email <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                            <TableHead><Button variant="ghost" onClick={() => requestSort('barangay')}>Assigned Barangay <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedAndFilteredReps.length > 0 ? (
                            sortedAndFilteredReps.map(rep => (
                                <TableRow key={rep.id}>
                                    <TableCell className="font-medium">{rep.name}</TableCell>
                                    <TableCell>{rep.email}</TableCell>
                                    <TableCell><Badge variant="outline">{rep.barangay}</Badge></TableCell>
                                    <TableCell>
                                        <Button asChild variant="outline" size="sm">
                                            <Link href={`/admin/owners/${rep.id}/edit`}>
                                                <Edit className="mr-2 h-3 w-3" /> Edit Role
                                            </Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow><TableCell colSpan={4} className="h-24 text-center">No Barangay Representatives found.</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

function IncidentsTable({ incidents, title, onSelectIncident }: { incidents: IncidentReport[], title: string, onSelectIncident: (incident: IncidentReport) => void }) {
     const [search, setSearch] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig<IncidentReport>>(null);

    const sortedAndFilteredIncidents = useMemo(() => {
        let filtered = incidents.filter(incident =>
            incident.incidentType.toLowerCase().includes(search.toLowerCase()) ||
            incident.location.toLowerCase().includes(search.toLowerCase()) ||
            (incident.reporterId && incident.reporterId.toLowerCase().includes(search.toLowerCase()))
        );

        if (sortConfig !== null) {
            filtered.sort((a, b) => {
                const aValue = a[sortConfig.key];
                const bValue = b[sortConfig.key];

                if (aValue === undefined || aValue === null) return 1;
                if (bValue === undefined || bValue === null) return -1;
                
                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return filtered;
    }, [incidents, search, sortConfig]);

    const requestSort = (key: keyof IncidentReport) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="space-y-4">
             <div className="flex items-center justify-between">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search by type, location, reporter..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
                 <div className="text-sm text-muted-foreground">
                    Total: <span className="font-bold">{sortedAndFilteredIncidents.length}</span>
                </div>
            </div>
            {/* Mobile View */}
            <div className="grid gap-4 md:hidden">
                {sortedAndFilteredIncidents.map(incident => (
                    <Card key={incident.id} onClick={() => onSelectIncident(incident)} className="cursor-pointer">
                        <CardHeader>
                            <CardTitle className="flex justify-between items-start">
                                <span>{incident.incidentType}</span>
                                <Badge variant="outline">{incident.status}</Badge>
                            </CardTitle>
                            <CardDescription>{incident.reportDate}</CardDescription>
                        </CardHeader>
                        <CardContent>
                             <p className="font-medium">{incident.location}</p>
                             <p className="text-sm text-muted-foreground truncate">{incident.summary || 'No summary generated.'}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Desktop View */}
            <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('incidentType')}>
                                    Type <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('location')}>
                                    Location <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('reportDate')}>
                                    Date <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead className="w-[300px]">
                                <Button variant="ghost" onClick={() => requestSort('summary')}>
                                    Notes <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('status')}>
                                    Status <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedAndFilteredIncidents.length > 0 ? (
                            sortedAndFilteredIncidents.map(incident => (
                                <TableRow key={incident.id}>
                                    <TableCell>{incident.incidentType}</TableCell>
                                    <TableCell className="font-medium">{incident.location}</TableCell>
                                    <TableCell>{incident.reportDate}</TableCell>
                                    <TableCell>
                                        <p className="truncate w-full max-w-xs">{incident.summary || 'No summary generated.'}</p>
                                    </TableCell>
                                    <TableCell><Badge variant="outline">{incident.status}</Badge></TableCell>
                                    <TableCell>
                                        <Button onClick={() => onSelectIncident(incident)} variant="secondary" size="sm">
                                            <ShieldCheck className="mr-2 h-3 w-3"/>
                                            Verify
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center">
                                    No incidents found in this category.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

function FeedbackTable({ feedbackItems }: { feedbackItems: Feedback[] }) {
    const [sortConfig, setSortConfig] = useState<SortConfig<Feedback>>(null);

    const StarRating = ({ rating }: { rating: number }) => (
        <div className="flex items-center">
            {[...Array(5)].map((_, i) => (
                <Star
                    key={i}
                    className={`h-4 w-4 ${i < rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                />
            ))}
        </div>
    );

    const sortedFeedback = useMemo(() => {
        let sortedItems = [...feedbackItems];

        if (sortConfig !== null) {
            sortedItems.sort((a, b) => {
                const aValue = a[sortConfig.key];
                const bValue = b[sortConfig.key];

                if (aValue === undefined || aValue === null) return 1;
                if (bValue === undefined || bValue === null) return -1;

                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return sortedItems;
    }, [feedbackItems, sortConfig]);

    const requestSort = (key: keyof Feedback) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="space-y-4">
             {/* Mobile View */}
             <div className="grid gap-4 md:hidden">
                {sortedFeedback.map(item => (
                    <Card key={item.id}>
                        <CardHeader>
                            <CardTitle><StarRating rating={item.rating} /></CardTitle>
                             <CardDescription>
                                By <Badge variant="secondary" className="ml-1">{item.userRole}</Badge> on {item.submittedAt?.toDate ? format(item.submittedAt.toDate(), 'PP') : 'N/A'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-muted-foreground">{item.comment}</p>
                        </CardContent>
                    </Card>
                ))}
             </div>

            {/* Desktop View */}
            <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('rating')}>
                                    Rating <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>Comment</TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('userRole')}>
                                    User Role <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('submittedAt')}>
                                    Date <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedFeedback.length > 0 ? (
                            sortedFeedback.map(item => (
                                <TableRow key={item.id}>
                                    <TableCell><StarRating rating={item.rating} /></TableCell>
                                    <TableCell className="max-w-md whitespace-pre-wrap break-words">{item.comment}</TableCell>
                                    <TableCell><Badge variant="secondary">{item.userRole}</Badge></TableCell>
                                    <TableCell>
                                        {item.submittedAt?.toDate ? format(item.submittedAt.toDate(), 'PPP p') : 'N/A'}
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">
                                    No feedback submitted yet.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

function EvaluationTable({ evaluations, onDelete }: { evaluations: Evaluation[], onDelete: (id: string) => void }) {
    const RatingCell = ({ rating }: { rating: number }) => (
        <TableCell className="text-center">{rating}/5</TableCell>
    );

    return (
        <div className="space-y-4">
            <div className="rounded-md border">
                <ScrollArea className="h-[600px]">
                <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                        <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Respondent</TableHead>
                            <TableHead className="text-center">Usability</TableHead>
                            <TableHead className="text-center">Reliability</TableHead>
                            <TableHead className="text-center">Performance</TableHead>
                            <TableHead>Overall Feedback</TableHead>
                            <TableHead>Action</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {evaluations.length > 0 ? (
                            evaluations.map(item => (
                                <TableRow key={item.id}>
                                    <TableCell>{item.submittedAt?.toDate ? format(item.submittedAt.toDate(), 'PP') : 'N/A'}</TableCell>
                                    <TableCell>
                                        <div className="font-medium">{item.name || 'Anonymous'}</div>
                                        <div className="text-xs text-muted-foreground">
                                            {item.age && `${item.age} yrs, `}{item.sex && `${item.sex}, `}{item.isDogOwner ? 'Dog Owner' : 'Not Owner'}
                                        </div>
                                    </TableCell>
                                    <RatingCell rating={item.usability} />
                                    <RatingCell rating={item.reliability} />
                                    <RatingCell rating={item.performanceEfficiency} />
                                    <TableCell className="max-w-xs whitespace-pre-wrap break-words">{item.overallFeedback}</TableCell>
                                    <TableCell>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="destructive" size="icon"><Trash2 className="h-4 w-4"/></Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                    <AlertDialogDescription>This action cannot be undone. This will permanently delete this evaluation entry.</AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => onDelete(item.id)}>Delete</AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={7} className="h-24 text-center">
                                    No evaluation questionnaires have been submitted yet.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
                </ScrollArea>
            </div>
        </div>
    );
}



function IncidentDetailCard({ 
    incident, 
    onStatusChange, 
    onDelete, 
    onClose, 
    onVerificationSave,
    onRegenerateSummary,
    onSelectDog
}: { 
    incident: IncidentReport, 
    onStatusChange: (id: string, newStatus: IncidentStatus, reporterId: string) => void, 
    onDelete: (id: string) => Promise<void>, 
    onClose: () => void, 
    onVerificationSave: (id: string, notes: string, mode: string) => Promise<void>,
    onRegenerateSummary: (incident: IncidentReport) => Promise<void>,
    onSelectDog: (dogId: string) => void
}) {
    const { user, firestore } = useFirebase();
    const [isUpdating, setIsUpdating] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [verificationMode, setVerificationMode] = useState(incident.verificationMode || "");
    const [verificationNotes, setVerificationNotes] = useState(incident.verificationNotes || "");
    const [isSavingVerification, setIsSavingVerification] = useState(false);
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [pageAlert, setPageAlert] = useState<{type: 'success' | 'error', message: string} | null>(null);

    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [passwordForDelete, setPasswordForDelete] = useState('');
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const reporterQuery = useMemo(() => {
        if (incident.reporterId && incident.reporterId !== 'anonymous' && firestore) {
            return doc(firestore, 'users', incident.reporterId);
        }
        return null;
    }, [incident.reporterId, firestore]);
    const { data: reporterProfile } = useDoc<UserProfile>(reporterQuery);


    const mapPosition: [number, number] | null = useMemo(() => {
        if (!incident.locationCoordinates) return null;
        const [lat, lng] = incident.locationCoordinates.split(',').map(Number);
        if (!isNaN(lat) && !isNaN(lng)) {
            return [lat, lng];
        }
        return null;
    }, [incident.locationCoordinates]);

    const handleStatusChange = async (newStatus: IncidentStatus) => {
        setPageAlert(null);
        setIsUpdating(true);
        logActivity(`Admin: Changed incident ${incident.id} status to "${newStatus}"`, 'info');
        try {
            await onStatusChange(incident.id, newStatus, incident.reporterId);
            setPageAlert({type: 'success', message: `Incident status changed to "${newStatus}".`});
        } catch (error) {
            setPageAlert({type: 'error', message: "Could not update the incident status."});
        } finally {
            setIsUpdating(false);
        }
    };

    const handleDelete = async () => {
        if (!user || !user.email) {
            setDeleteError("Could not identify the current user. Please log in again.");
            return;
        }

        setIsDeleting(true);
        setDeleteError(null);
        logActivity(`Admin: Attempting to delete incident ${incident.id}`, 'info');
        
        try {
            const credential = EmailAuthProvider.credential(user.email, passwordForDelete);
            await reauthenticateWithCredential(user, credential);
            
            // Re-authentication successful, proceed with deletion
            await onDelete(incident.id);
            setIsDeleteOpen(false); 
            // onClose will be called by parent, which will unmount this component
        } catch (error: any) {
            logActivity(`Admin: Failed to re-authenticate for deletion: ${error.message}`, 'failure');
             if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                setDeleteError('Incorrect password. Please try again.');
            } else {
                setDeleteError('Re-authentication failed. Please try again later.');
            }
        } finally {
            setIsDeleting(false);
            setPasswordForDelete('');
        }
    };
    
    const handleSaveVerification = async () => {
        setPageAlert(null);
        if (!verificationMode || !verificationNotes) {
            setPageAlert({type: 'error', message: "Please select a verification mode and enter notes."});
            return;
        }
        setIsSavingVerification(true);
        logActivity(`Admin: Saving verification log for incident ${incident.id}`, 'info');
        try {
            await onVerificationSave(incident.id, verificationNotes, verificationMode);
            setPageAlert({type: 'success', message: "Verification log has been updated."});
        } catch (e) {
            setPageAlert({type: 'error', message: "Could not save the verification log."});
        } finally {
            setIsSavingVerification(false);
        }
    }
    
    const handleRegenerateClick = async () => {
        setPageAlert(null);
        setIsRegenerating(true);
        logActivity(`Admin: Regenerating summary for incident ${incident.id}`, 'info');
        try {
            await onRegenerateSummary(incident);
             setPageAlert({type: 'success', message: "AI summary has been regenerated."});
        } catch (error) {
            setPageAlert({type: 'error', message: "Failed to regenerate AI summary."});
        } finally {
            setIsRegenerating(false);
        }
    }

    const isVerificationLogged = !!incident.verificationNotes;
    const statusOptions: IncidentStatus[] = ["Open", "In Progress", "Verified", "For further verification", "Closed"];

    return (
        <Card className="mt-8 border-primary border-2 animate-in fade-in-50">
            <CardHeader className="flex flex-row items-start justify-between bg-muted/50 rounded-t-lg p-4">
                <div>
                    <CardTitle className="text-lg">Verifying Incident: {incident.id}</CardTitle>
                    <CardDescription>Review the details below and update the status.</CardDescription>
                </div>
                <Button variant="ghost" size="icon" onClick={onClose}>
                    <X className="h-5 w-5" />
                </Button>
            </CardHeader>
            <CardContent className="p-4 md:p-6">
                {pageAlert && (
                    <Alert variant={pageAlert.type === 'error' ? 'destructive' : 'default'} className={`mb-4 ${pageAlert.type === 'success' ? 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800' : ''}`}>
                        {pageAlert.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                        <AlertTitle>{pageAlert.type === 'success' ? 'Success' : 'Error'}</AlertTitle>
                        <AlertDescription>{pageAlert.message}</AlertDescription>
                    </Alert>
                )}
                <div className="grid md:grid-cols-3 gap-8 items-start">
                    <div className="md:col-span-2 space-y-6">
                         <Accordion type="multiple" defaultValue={['item-1', 'item-2', 'item-3']} className="w-full">
                            <AccordionItem value="item-1">
                                <AccordionTrigger><CardTitle className="text-xl">Incident Report: {incident.incidentType}</CardTitle></AccordionTrigger>
                                <AccordionContent>
                                    <Card className="border-0 shadow-none">
                                        <CardContent className="space-y-6 text-sm pt-4">
                                             <div className="flex items-start gap-3">
                                                <MapPin className="h-5 w-5 mt-1 text-muted-foreground" />
                                                <div>
                                                    <p className="font-semibold">Location Details</p>
                                                    <p>{incident.location}, {incident.barangay}, {incident.city}</p>
                                                </div>
                                            </div>
                                            {incident.nearestLandmark && (
                                                <div className="flex items-start gap-3">
                                                    <Building className="h-5 w-5 mt-1 text-muted-foreground" />
                                                    <div>
                                                        <p className="font-semibold">Nearest Landmark</p>
                                                        <p>{incident.nearestLandmark}</p>
                                                    </div>
                                                </div>
                                            )}
                                            <div className="flex items-start gap-3">
                                                <CalendarIcon className="h-5 w-5 mt-1 text-muted-foreground" />
                                                <div>
                                                    <p className="font-semibold">Date Reported</p>
                                                    <p>{incident.reportDate}</p>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </AccordionContent>
                            </AccordionItem>
                             <AccordionItem value="item-2">
                                <AccordionTrigger><CardTitle>Description & Photos</CardTitle></AccordionTrigger>
                                <AccordionContent className="pt-4 space-y-4">
                                    <p className="text-muted-foreground">{incident.description}</p>
                                    {incident.incidentPhotoUrls && incident.incidentPhotoUrls.length > 0 && (
                                        <Carousel className="w-full max-w-lg mx-auto">
                                            <CarouselContent>
                                                {incident.incidentPhotoUrls.map((url, index) => (
                                                    <CarouselItem key={index}>
                                                        <div className="aspect-video relative">
                                                            <Image src={url} alt={`Incident Photo ${index + 1}`} fill className="rounded-lg object-contain" />
                                                        </div>
                                                    </CarouselItem>
                                                ))}
                                            </CarouselContent>
                                            <CarouselPrevious />
                                            <CarouselNext />
                                        </Carousel>
                                    )}
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-3">
                                <AccordionTrigger><CardTitle>Verification Log</CardTitle></AccordionTrigger>
                                <AccordionContent>
                                    <Card className="border-0 shadow-none">
                                        <CardContent className="space-y-4 pt-4">
                                            <div>
                                                <Label htmlFor="verification-mode">Mode of Verification</Label>
                                                <Select value={verificationMode} onValueChange={(value) => setVerificationMode(value)}>
                                                    <SelectTrigger id="verification-mode">
                                                        <SelectValue placeholder="Select a method" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Call">Call</SelectItem>
                                                        <SelectItem value="Text">Text</SelectItem>
                                                        <SelectItem value="Messenger">Messenger</SelectItem>
                                                        <SelectItem value="Social Media">Social Media</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label htmlFor="verification-notes">Admin Verification Notes</Label>
                                                <Textarea id="verification-notes" value={verificationNotes} onChange={(e) => setVerificationNotes(e.target.value)} placeholder="e.g., Called reporter, confirmed details..." className="min-h-24"/>
                                            </div>
                                             <Button onClick={handleSaveVerification} disabled={isSavingVerification} className="w-full">
                                                {isSavingVerification ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                                Save Verification Log
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </AccordionContent>
                            </AccordionItem>
                         </Accordion>
                         {incident.summary && (
                            <Card className="bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800">
                                <CardHeader className="flex flex-row items-center justify-between">
                                    <CardTitle className="text-base text-blue-900 dark:text-blue-200">AI-Generated Summary</CardTitle>
                                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={handleRegenerateClick} disabled={isRegenerating}>
                                        {isRegenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
                                    </Button>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm text-blue-800 dark:text-blue-300">{incident.summary}</p>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center"><FileText className="h-5 w-5 mr-2 text-primary"/> Reporter Details</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div>
                                    <p className="font-semibold">Reporter Name:</p>
                                    <p className="text-muted-foreground font-mono text-xs">{reporterProfile?.name || incident.reporterId}</p>
                                </div>
                                <div>
                                    <p className="font-semibold">Reporter Contact:</p>
                                    <p className="text-muted-foreground">{incident.reporterContact}</p>
                                </div>
                                {incident.locationCoordinates && (
                                    <>
                                        <p className="font-semibold pt-2">GPS Coordinates:</p>
                                        <p className="text-muted-foreground font-mono text-xs">{incident.locationCoordinates}</p>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                         {mapPosition && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Map Location</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <MapDisplay position={mapPosition} />
                                </CardContent>
                            </Card>
                        )}
                        <Card>
                            <CardHeader>
                                <CardTitle>Dog Involved</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {incident.dogId ? (
                                    <Button onClick={() => onSelectDog(incident.dogId as string)} className="w-full">
                                        View Dog Profile
                                    </Button>
                                ) : (
                                    <p className="text-muted-foreground text-center p-4">No dog profile was linked to this report.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </CardContent>
            <CardFooter className="bg-muted/50 p-4 flex justify-end gap-2 rounded-b-lg">
                <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                    <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" disabled={isDeleting || !isVerificationLogged}>
                        {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                        Delete
                    </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                        This action cannot be undone. To confirm, please enter your password. This will permanently delete the incident report.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="password-for-delete">Password</Label>
                            <Input
                                id="password-for-delete"
                                type="password"
                                placeholder="Enter your password"
                                value={passwordForDelete}
                                onChange={(e) => setPasswordForDelete(e.target.value)}
                            />
                        </div>
                         {deleteError && (
                            <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>Deletion Failed</AlertTitle>
                                <AlertDescription>{deleteError}</AlertDescription>
                            </Alert>
                        )}
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setPasswordForDelete('')}>Cancel</AlertDialogCancel>
                        <Button
                            variant="destructive"
                            onClick={handleDelete}
                            disabled={isDeleting || !passwordForDelete}
                        >
                            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Confirm & Delete
                        </Button>
                    </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" disabled={isUpdating || !isVerificationLogged}>
                            {isUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Change Status'}
                            <ChevronDown className="h-4 w-4 ml-2" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {statusOptions.map(status => (
                            <DropdownMenuItem key={status} onSelect={() => handleStatusChange(status)} disabled={incident.status === status}>
                                {status}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </CardFooter>
        </Card>
    );
}

function VaccinationRequestsTable({ requests, onStatusChange }: { requests: VaccinationRequest[], onStatusChange: (request: VaccinationRequest, status: VaccinationRequestStatus, details?: any) => void }) {
    const [selectedRequest, setSelectedRequest] = useState<VaccinationRequest | null>(null);

    const handleUpdateClick = (request: VaccinationRequest) => {
        setSelectedRequest(request);
    };

    const handleDialogClose = () => {
        setSelectedRequest(null);
    }
    
    const getFormattedDate = (date: any): string | null => {
        if (!date) return null;
        if (date.toDate) { // Firestore Timestamp
            return format(date.toDate(), 'PP');
        }
        try { // Attempt to parse string/number
            const parsedDate = new Date(date);
            if (!isNaN(parsedDate.getTime())) {
                return format(parsedDate, 'PP');
            }
        } catch (e) {
            // fall through
        }
        return 'Invalid Date';
    }


    return (
        <>
            {/* Mobile View */}
             <div className="grid gap-4 md:hidden">
                {requests.map(req => (
                     <Card key={req.id}>
                        <CardHeader>
                            <CardTitle>{req.ownerName}</CardTitle>
                            <CardDescription>Contact: {req.ownerContact}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <p className="font-semibold">Dogs:</p>
                                <p className="text-muted-foreground">{req.dogs.map(d => d.dogName).join(', ')}</p>
                            </div>
                            <div>
                                 <p className="font-semibold">Status:</p>
                                 <Badge variant={req.status === 'Pending' ? 'destructive' : req.status === 'Completed' ? 'default' : 'secondary'}>{req.status}</Badge>
                                 {req.status === 'Scheduled' && req.scheduleDate && <p className="text-xs text-muted-foreground">{getFormattedDate(req.scheduleDate)}</p>}
                                 {req.status === 'Completed' && req.completionDate && <p className="text-xs text-muted-foreground">{getFormattedDate(req.completionDate)}</p>}
                            </div>
                        </CardContent>
                        <CardFooter>
                             <Button variant="outline" size="sm" onClick={() => handleUpdateClick(req)} className="w-full">
                                Update Status <ChevronDown className="ml-2 h-4 w-4" />
                            </Button>
                        </CardFooter>
                     </Card>
                ))}
             </div>
            {/* Desktop View */}
            <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Owner</TableHead>
                            <TableHead>Contact</TableHead>
                            <TableHead>Dogs</TableHead>
                            <TableHead>Date Requested</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {requests.length > 0 ? (
                            requests.map(req => (
                                <TableRow key={req.id}>
                                    <TableCell className="font-medium">{req.ownerName}</TableCell>
                                    <TableCell>{req.ownerContact}</TableCell>
                                    <TableCell>{req.dogs.map(d => d.dogName).join(', ')}</TableCell>
                                    <TableCell>{getFormattedDate(req.requestDate)}</TableCell>
                                    <TableCell>
                                        <Badge variant={req.status === 'Pending' ? 'destructive' : req.status === 'Completed' ? 'default' : 'secondary'}>{req.status}</Badge>
                                        {req.status === 'Scheduled' && req.scheduleDate && <p className="text-xs text-muted-foreground">{getFormattedDate(req.scheduleDate)}</p>}
                                        {req.status === 'Completed' && req.completionDate && <p className="text-xs text-muted-foreground">{getFormattedDate(req.completionDate)}</p>}
                                    </TableCell>
                                    <TableCell>
                                        <Button variant="outline" size="sm" onClick={() => handleUpdateClick(req)}>
                                            Update Status <ChevronDown className="ml-2 h-4 w-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                             <TableRow>
                                <TableCell colSpan={6} className="h-24 text-center">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                        <CheckCircle className="h-8 w-8 text-green-500" />
                                        <p className="text-muted-foreground">No pending vaccination requests.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            {selectedRequest && (
                <UpdateVaccinationStatusDialog
                    request={selectedRequest}
                    open={!!selectedRequest}
                    onOpenChange={handleDialogClose}
                    onStatusChange={onStatusChange}
                />
            )}
        </>
    );
}

function UpdateVaccinationStatusDialog({ request, open, onOpenChange, onStatusChange }: { request: VaccinationRequest, open: boolean, onOpenChange: () => void, onStatusChange: (request: VaccinationRequest, status: VaccinationRequestStatus, details?: any) => void }) {
    const [status, setStatus] = useState<VaccinationRequestStatus>(request.status);
    const [scheduleDate, setScheduleDate] = useState<Date | undefined>(
        request.scheduleDate ? (request.scheduleDate.toDate ? request.scheduleDate.toDate() : new Date(request.scheduleDate as any)) : undefined
    );
    const [completionDate, setCompletionDate] = useState<Date | undefined>(
        request.completionDate ? (request.completionDate.toDate ? request.completionDate.toDate() : new Date(request.completionDate as any)) : undefined
    );
    const [cancellationReason, setCancellationReason] = useState(request.cancellationReason || '');
    const [error, setError] = useState<string | null>(null);

    const [veterinarian, setVeterinarian] = useState('');
    const [vaccineStockNumber, setVaccineStockNumber] = useState('');
    const [vaccinationRemarks, setVaccinationRemarks] = useState('');

    const handleSave = () => {
        let details: any = {};
        setError(null);
        if (status === 'Scheduled') {
            if (!scheduleDate) { setError("Schedule date is required."); return; }
            details.scheduleDate = scheduleDate;
        }
        if (status === 'Completed') {
            if (!completionDate) { setError("Completion date is required."); return; }
            if (!veterinarian) { setError("Veterinarian/Administrator name is required."); return; }
            details.completionDate = completionDate;
            details.veterinarian = veterinarian;
            details.vaccineStockNumber = vaccineStockNumber;
            details.vaccinationRemarks = vaccinationRemarks;
        }
        if (status === 'Cancelled') {
            if (!cancellationReason) { setError("Cancellation reason is required."); return; }
            details.cancellationReason = cancellationReason;
        }
        onStatusChange(request, status, details);
        onOpenChange();
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Update Vaccination Request</DialogTitle>
                    <DialogDescription>Update the status for the request from {request.ownerName}.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                    <div className="space-y-2">
                        <Label htmlFor="status-select">Status</Label>
                        <Select value={status} onValueChange={(value: VaccinationRequestStatus) => setStatus(value)}>
                            <SelectTrigger id="status-select">
                                <SelectValue placeholder="Select a status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Scheduled">Scheduled</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                                <SelectItem value="Cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {status === 'Scheduled' && (
                        <div className="space-y-2">
                            <Label>Schedule Date</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !scheduleDate && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {scheduleDate ? format(scheduleDate, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={scheduleDate} onSelect={setScheduleDate} initialFocus /></PopoverContent>
                            </Popover>
                        </div>
                    )}
                    {status === 'Completed' && (
                       <div className="space-y-4 pt-4 border-t">
                            <div className="space-y-2">
                                <Label>Completion Date</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !completionDate && "text-muted-foreground")}>
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {completionDate ? format(completionDate, "PPP") : <span>Pick a date</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={completionDate} onSelect={setCompletionDate} initialFocus /></PopoverContent>
                                </Popover>
                            </div>
                             <div className="space-y-2">
                                <Label htmlFor="veterinarian-name">Veterinarian/Administrator</Label>
                                <Input id="veterinarian-name" value={veterinarian} onChange={(e) => setVeterinarian(e.target.value)} placeholder="e.g., Dr. Juan dela Cruz" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="stock-number">Vaccine Stock Number (Lot #)</Label>
                                <Input id="stock-number" value={vaccineStockNumber} onChange={(e) => setVaccineStockNumber(e.target.value)} placeholder="e.g., VS-12345" />
                            </div>
                             <div className="space-y-2">
                                <Label htmlFor="remarks">Vaccination Remarks</Label>
                                <Input id="remarks" value={vaccinationRemarks} onChange={(e) => setVaccinationRemarks(e.target.value)} placeholder="e.g., Annual booster" />
                            </div>
                       </div>
                    )}
                    {status === 'Cancelled' && (
                        <div className="space-y-2">
                            <Label htmlFor="cancellation-reason">Reason for Cancellation</Label>
                            <Textarea id="cancellation-reason" value={cancellationReason} onChange={(e) => setCancellationReason(e.target.value)} placeholder="e.g., Owner did not respond to contact attempts." />
                        </div>
                    )}
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onOpenChange}>Cancel</Button>
                    <Button onClick={handleSave}>Save Changes</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

function ValidationTable({ dogs, onSelectDog, onVerifyClick }: { dogs: (DogProfile & { ownerName: string })[], onSelectDog: (dogId: string) => void, onVerifyClick: (dog: DogProfile) => void }) {
    const [search, setSearch] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig<DogProfile & { ownerName: string }>>(null);

    const sortedAndFilteredDogs = useMemo(() => {
        let filtered = dogs.filter(dog =>
            dog.name.toLowerCase().includes(search.toLowerCase()) ||
            dog.ownerName.toLowerCase().includes(search.toLowerCase())
        );

        if (sortConfig !== null) {
            filtered.sort((a, b) => {
                const key = sortConfig.key;
                const aValue = a[key];
                const bValue = b[key];

                if (aValue === undefined || aValue === null) return 1;
                if (bValue === undefined || bValue === null) return -1;
                
                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return filtered;
    }, [dogs, search, sortConfig]);

    const requestSort = (key: keyof (DogProfile & { ownerName: string })) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search by name or owner..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
            </div>
            {/* Mobile View */}
            <div className="grid gap-4 md:hidden">
                {sortedAndFilteredDogs.map(dog => (
                     <Card key={dog.id}>
                         <CardHeader>
                            <CardTitle>{dog.name}</CardTitle>
                            <CardDescription>Owner: {dog.ownerName}</CardDescription>
                         </CardHeader>
                         <CardContent>
                            <p className="text-sm text-muted-foreground">Submitted: {dog.createdAt?.toDate ? format(dog.createdAt.toDate(), 'PPP') : 'N/A'}</p>
                         </CardContent>
                         <CardFooter className="flex gap-2">
                            <Button onClick={() => onSelectDog(dog.id)} variant="secondary" size="sm" className="flex-1">
                                <Dog className="mr-2 h-3 w-3"/>View
                            </Button>
                            <Button onClick={() => onVerifyClick(dog)} variant="default" size="sm" className="flex-1">
                                <ShieldCheck className="mr-2 h-3 w-3"/>Verify
                            </Button>
                         </CardFooter>
                     </Card>
                ))}
            </div>
            {/* Desktop View */}
            <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('name')}>
                                    Dog's Name <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('ownerName')}>
                                    Owner's Name <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('createdAt')}>
                                    Date Submitted <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedAndFilteredDogs.length > 0 ? (
                            sortedAndFilteredDogs.map(dog => (
                                <TableRow key={dog.id}>
                                    <TableCell className="font-medium">{dog.name}</TableCell>
                                    <TableCell>{dog.ownerName}</TableCell>
                                    <TableCell>{dog.createdAt?.toDate ? format(dog.createdAt.toDate(), 'PPP') : 'N/A'}</TableCell>
                                    <TableCell className="flex gap-2">
                                        <Button onClick={() => onSelectDog(dog.id)} variant="secondary" size="sm">
                                            <Dog className="mr-2 h-3 w-3"/>
                                            View
                                        </Button>
                                        <Button onClick={() => onVerifyClick(dog)} variant="default" size="sm">
                                            <ShieldCheck className="mr-2 h-3 w-3"/>
                                            Verify
                                        </Button>
                                        <Button asChild variant="outline" size="sm">
                                            <Link href={`/admin/register-dog/${dog.id}/edit`}>
                                                <Edit className="mr-2 h-3 w-3" /> Edit
                                            </Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center">
                                    No registrations are currently awaiting validation.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

const generatePRN = async (firestore: Firestore, barangay: string): Promise<string> => {
    if (!firestore) throw new Error("Firestore not initialized");

    const barangayCode = getBarangayCode(barangay);
    if (barangayCode === 'XX') {
        throw new Error("Could not generate PRN. Owner's barangay is not mapped to a code.");
    }
    
    const dogsCollection = collection(firestore, "dogProfiles");
    // Query for all dogs that have a petRegistrationNumber (i.e., are validated)
    const q = query(dogsCollection, where("petRegistrationNumber", "!=", null));
    const snapshot = await getCountFromServer(q);
    const totalValidatedDogs = snapshot.data().count;

    const newSequenceNumber = totalValidatedDogs + 1;
    const paddedSequence = String(newSequenceNumber).padStart(3, '0');

    return `${barangayCode}-${paddedSequence}`;
};

function DogsTable({ dogs, owners, onSelectDog, onPrintDog, onPrintQr }: { dogs: DogProfile[], owners: UserProfile[], onSelectDog: (dogId: string) => void, onPrintDog: (dog: DogProfile, owner: UserProfile) => void, onPrintQr: (dog: DogProfile) => void }) {
    const [search, setSearch] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig<DogProfile>>(null);
    
    const ownerMap = useMemo(() => {
        return new Map(owners.map(owner => [owner.id, owner]));
    }, [owners]);

    const enrichedDogs = useMemo(() => dogs.map(dog => {
        const age = dog.dateOfBirth ? differenceInYears(new Date(), new Date(dog.dateOfBirth)) : undefined;
        return {
            ...dog,
            age: age,
            ownerName: ownerMap.get(dog.ownerId)?.name || 'Unknown'
        }
    }), [dogs, ownerMap]);

    const sortedAndFilteredDogs = useMemo(() => {
        let filtered = enrichedDogs.filter(dog =>
            dog.name.toLowerCase().includes(search.toLowerCase()) ||
            dog.breed.toLowerCase().includes(search.toLowerCase()) ||
            dog.ownerName.toLowerCase().includes(search.toLowerCase()) ||
            (dog.petRegistrationNumber && dog.petRegistrationNumber.toLowerCase().includes(search.toLowerCase()))
        );

        if (sortConfig !== null) {
            filtered.sort((a, b) => {
                const key = sortConfig.key as keyof typeof a;
                const aValue = a[key];
                const bValue = b[key];

                if (aValue === undefined || aValue === null) return 1;
                if (bValue === undefined || bValue === null) return -1;
                
                if (aValue < bValue) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (aValue > bValue) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }
        return filtered;
    }, [enrichedDogs, search, sortConfig]);

    const requestSort = (key: keyof (DogProfile & { ownerName: string })) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search by PRN, name, breed, owner..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
            </div>
            {/* Mobile View */}
            <div className="grid gap-4 md:hidden">
                 {sortedAndFilteredDogs.map(dog => (
                    <Card key={dog.id}>
                        <CardHeader>
                            <CardTitle className="flex justify-between items-start">
                                <span>{dog.name}</span>
                                 <Badge variant="secondary">{dog.petRegistrationNumber}</Badge>
                            </CardTitle>
                            <CardDescription>Owner: {dog.ownerName}</CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                             <div><strong>Breed:</strong> {dog.breed}</div>
                             <div><strong>Age:</strong> {dog.age}</div>
                             <div><strong>Gender:</strong> {dog.gender}</div>
                             <div onClick={() => onPrintQr(dog)} className="cursor-pointer">
                                <strong>QR Printed:</strong> <Badge variant={dog.qrCodePrinted ? 'default' : 'outline'}>{dog.qrCodePrinted ? 'Yes' : 'No'}</Badge>
                            </div>
                        </CardContent>
                        <CardFooter className="flex gap-2">
                            <Button onClick={() => onSelectDog(dog.id)} variant="secondary" size="sm" className="flex-1">
                                <Dog className="mr-2 h-3 w-3"/>View
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => onPrintDog(dog, ownerMap.get(dog.ownerId)!)} className="flex-1">
                                <Printer className="mr-2 h-3 w-3"/>Print
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>

            {/* Desktop View */}
             <div className="rounded-md border hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('petRegistrationNumber')}>
                                    PRN <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('name')}>
                                    Name <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('breed')}>
                                    Breed <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('gender')}>
                                    Gender <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('age' as any)}>
                                    Age <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                            <TableHead>
                                 <Button variant="ghost" onClick={() => requestSort('ownerName' as any)}>
                                    Owner Name <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>
                                <Button variant="ghost" onClick={() => requestSort('qrCodePrinted')}>
                                    QR Printed <ArrowUpDown className="ml-2 h-4 w-4" />
                                </Button>
                            </TableHead>
                             <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sortedAndFilteredDogs.length > 0 ? (
                            sortedAndFilteredDogs.map(dog => (
                                <TableRow key={dog.id}>
                                    <TableCell className="font-mono">{dog.petRegistrationNumber || 'N/A'}</TableCell>
                                    <TableCell className="font-medium">{dog.name}</TableCell>
                                    <TableCell>{dog.breed}</TableCell>
                                    <TableCell>{dog.gender}</TableCell>
                                    <TableCell>{dog.age !== undefined ? dog.age : 'N/A'}</TableCell>
                                    <TableCell>{dog.ownerName}</TableCell>
                                    <TableCell>
                                        <Badge 
                                            variant={dog.qrCodePrinted ? 'default' : 'outline'}
                                            onClick={() => onPrintQr(dog)}
                                            className="cursor-pointer hover:bg-accent"
                                        >
                                            {dog.qrCodePrinted ? 'Yes' : 'No'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="flex gap-2">
                                         <Button onClick={() => onSelectDog(dog.id)} variant="secondary" size="sm">
                                            <Dog className="mr-2 h-3 w-3"/>
                                            View
                                        </Button>
                                         <Button variant="outline" size="sm" onClick={() => onPrintDog(dog, ownerMap.get(dog.ownerId)!)}>
                                            <Printer className="mr-2 h-3 w-3"/>
                                            Print
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={8} className="h-24 text-center">
                                    No dogs found.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

function ReportsPageInner() {
    const { firestore, auth } = useFirebase();
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const searchParams = useSearchParams();
    const tabParam = searchParams.get('tab') || 'incidents';
    const subtabParam = searchParams.get('subtab');

    const [activeTab, setActiveTab] = useState(tabParam);
    const [activeDogTab, setActiveDogTab] = useState(subtabParam || 'for_validation');
    const [activeOwnerTab, setActiveOwnerTab] = useState('for_approval');
    const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
    const [summaryReport, setSummaryReport] = useState<SummarizeReportDataOutput | null>(null);
    const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
    const [selectedIncident, setSelectedIncident] = useState<IncidentReport | null>(null);
    const [pageAlert, setPageAlert] = useState<{type: 'success' | 'error', message: string} | null>(null);
    const [dogModalId, setDogModalId] = useState<string | null>(null);
    const [isDogModalOpen, setIsDogModalOpen] = useState(false);
    const [aiReportCard, setAiReportCard] = useState<EvaluationSummaryOutput | null>(null);
    const [isGeneratingAiCard, setIsGeneratingAiCard] = useState(false);
    const [isOwnerDogsDialogOpen, setIsOwnerDogsDialogOpen] = useState(false);
    const [selectedOwner, setSelectedOwner] = useState<UserProfile | null>(null);
    const ownerDogsPrintRef = useRef<HTMLDivElement>(null);
    const [isApprovalDialogOpen, setIsApprovalDialogOpen] = useState(false);
    const [userForApproval, setUserForApproval] = useState<UserProfile | null>(null);

    const [printingDog, setPrintingDog] = useState<{dog: DogProfile, owner: UserProfile} | null>(null);
    const [printingQrDog, setPrintingQrDog] = useState<DogProfile | null>(null);
    
    const [dialogState, setDialogState] = useState<{
        isOpen: boolean;
        stage: 'review' | 'prn' | 'verified';
        dog: DogProfile | null;
        owner: UserProfile | null;
        proposedPRN: string;
        isLoading: boolean;
        error: string | null;
    }>({
        isOpen: false,
        stage: 'review',
        dog: null,
        owner: null,
        proposedPRN: '',
        isLoading: false,
        error: null,
    });

    const tabTitles: { [key: string]: string } = {
        owners: 'Dog Owners',
        barangay_representatives: 'Barangay Representatives',
        dogs: 'Registered Dogs',
        incidents: 'Incident Reports',
        feedback: 'User Feedback',
        vaccination_requests: 'Vaccination Requests',
        evaluation: 'Evaluation Responses',
    };

    const userProfileRef = useMemoFirebase(() => (user ? doc(firestore, `users/${user.uid}`) : null), [user, firestore]);
    const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userProfileRef);
    const isAdmin = userProfile?.role === 'admin';
    const isBarangayRep = userProfile?.role === 'barangay representative';

    // --- Data Fetching Logic ---
    const usersQuery = useMemoFirebase(() => {
        if (!userProfile) return null;
        if (isAdmin) {
            return query(collection(firestore, 'users'));
        }
        if (isBarangayRep) {
            return query(collection(firestore, 'users'), where('barangay', '==', userProfile.barangay));
        }
        return null;
    }, [firestore, userProfile, isAdmin, isBarangayRep]);
    const { data: users, isLoading: isLoadingUsers, refetch: refetchUsers } = useCollection<UserProfile>(usersQuery);
    
    const owners = useMemo(() => users?.filter(u => u.role === 'dog owner') || [], [users]);
    const approvedOwners = useMemo(() => owners.filter(o => o.status === 'approved'), [owners]);
    const pendingOwners = useMemo(() => owners.filter(o => o.status === 'pending'), [owners]);

    const barangayReps = useMemo(() => users?.filter(u => u.role === 'barangay representative') || [], [users]);
    
    const ownerIdsInScope = useMemo(() => owners?.map(o => o.id) || [], [owners]);

    const dogsQuery = useMemoFirebase(() => {
        if (!userProfile) return null;
        if (isAdmin) {
            return query(collection(firestore, 'dogProfiles'));
        }
        if (isBarangayRep && ownerIdsInScope.length > 0) {
            return query(collection(firestore, 'dogProfiles'), where('ownerId', 'in', ownerIdsInScope));
        }
        if (isBarangayRep && ownerIdsInScope.length === 0) { // Handle case with no owners in barangay
            return query(collection(firestore, 'dogProfiles'), where('ownerId', '==', 'dummy-id-to-get-empty-result'));
        }
        return null;
    }, [firestore, userProfile, isAdmin, isBarangayRep, ownerIdsInScope]);
    const { data: dogs, isLoading: isLoadingDogs, refetch: refetchDogs } = useCollection<DogProfile>(dogsQuery);

    const incidentsQuery = useMemoFirebase(() => {
        if (!userProfile) return null;
        if (isAdmin) {
            return query(collection(firestore, 'incidentReports'));
        }
        if (isBarangayRep && userProfile.barangay) {
            return query(collection(firestore, 'incidentReports'), where('barangay', '==', userProfile.barangay));
        }
        return null;
    }, [firestore, userProfile, isAdmin, isBarangayRep]);
    const { data: incidents, isLoading: isLoadingIncidents, refetch: refetchIncidents } = useCollection<IncidentReport>(incidentsQuery);
    
    const feedbackQuery = useMemoFirebase(() => {
        if (isAdmin) {
            return query(collection(firestore, 'feedback'), orderBy('submittedAt', 'desc'));
        }
        return null;
    }, [firestore, isAdmin]);
    const { data: feedbackItems, isLoading: isLoadingFeedback } = useCollection<Feedback>(feedbackQuery);

    const evaluationQuery = useMemoFirebase(() => {
        if (isAdmin) {
            return query(collection(firestore, 'evaluations'), orderBy('submittedAt', 'desc'));
        }
        return null;
    }, [firestore, isAdmin]);
    const { data: evaluationItems, isLoading: isLoadingEvaluation, refetch: refetchEvaluations } = useCollection<Evaluation>(evaluationQuery);

    const vaccinationRequestsQuery = useMemoFirebase(() => {
      if (isAdmin) {
        return query(collection(firestore, 'vaccinationRequests'), orderBy('requestDate', 'desc'));
      }
      return null;
    }, [firestore, isAdmin]);
    const { data: vaccinationRequests, isLoading: isLoadingVaccinationRequests, refetch: refetchVaccinationRequests } = useCollection<VaccinationRequest>(vaccinationRequestsQuery);


    const printableReportRef = useRef<HTMLDivElement>(null);
    const handlePrint = () => {
        if (!printableReportRef.current) return;
    
        const printWindow = window.open('', '', 'height=800,width=800');
        if (printWindow) {
            const content = printableReportRef.current.innerHTML;
            const printStyles = `
                body { font-family: sans-serif; }
                .printable-report { font-size: 10pt; color: #000; }
                .report-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #333; padding-bottom: 1rem; margin-bottom: 1.5rem; }
                .header-left { display: flex; align-items: center; gap: 1rem; }
                .org-details p { margin: 0; font-size: 0.9em; }
                .org-details h1 { font-size: 1.2em; font-weight: bold; margin: 0; }
                .header-right { text-align: right; }
                .header-right h2 { font-size: 1.5em; font-weight: bold; margin: 0; }
                table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
                th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
                th { background-color: #f2f2f2; font-weight: bold; }
                .no-data { text-align: center; padding: 2rem; font-style: italic; color: #888; }
                .report-footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 8pt; color: #aaa; border-top: 1px solid #eee; padding-top: 0.5rem; }
                @page { size: A4; margin: 20mm; }
            `;
            
            printWindow.document.write('<html><head><title>Print Report</title>');
            printWindow.document.write(`<style>${printStyles}</style>`);
            printWindow.document.write('</head><body>');
            printWindow.document.write(content);
            printWindow.document.write('</body></html>');
            printWindow.document.close();
            
            setTimeout(() => {
                printWindow.focus();
                printWindow.print();
                printWindow.close();
            }, 250);
        }
    };
    

    useEffect(() => {
        setActiveTab(tabParam);
        setSelectedIncident(null);
    }, [tabParam]);
    
    useEffect(() => {
        if(subtabParam){
            setActiveDogTab(subtabParam);
            setActiveOwnerTab(subtabParam);
        }
    }, [subtabParam]);

    useEffect(() => {
        const canView = userProfile?.role === 'admin' || userProfile?.role === 'barangay representative';
        if (!isUserLoading && !isProfileLoading && userProfile && !canView) {
            router.push('/dashboard');
        }
    }, [isUserLoading, isProfileLoading, userProfile, router]);
    
    const forVerificationIncidents = useMemo(() => incidents?.filter(i => i.status === 'Open' || i.status === 'In Progress') || [], [incidents]);
    const needsThoroughVerificationIncidents = useMemo(() => incidents?.filter(i => i.status === 'For further verification') || [], [incidents]);
    const verifiedIncidents = useMemo(() => incidents?.filter(i => i.status === 'Verified') || [], [incidents]);
    const closedIncidents = useMemo(() => incidents?.filter(i => i.status === 'Closed') || [], [incidents]);
    
    const ownerMap = useMemo(() => new Map(owners?.map(owner => [owner.id, owner])), [owners]);

    const dogsForValidation = useMemo(() => {
        const unvalidated = dogs?.filter(d => !d.petRegistrationNumber) || [];
        return unvalidated.map(dog => ({
            ...dog,
            ownerName: ownerMap.get(dog.ownerId)?.name || 'Unknown Owner'
        }));
    }, [dogs, ownerMap]);
    
    const validatedDogs = useMemo(() => dogs?.filter(d => !!d.petRegistrationNumber) || [], [dogs]);

    const handleSelectIncident = (incident: IncidentReport) => {
        logActivity(`Admin: Viewed details for incident ${incident.id}`, 'info');
        setSelectedIncident(incident);
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    };

    const handleSelectDog = (dogId: string) => {
        logActivity(`Admin: Viewed dog profile ${dogId} from reports page`, 'info');
        setDogModalId(dogId);
        setIsDogModalOpen(true);
    }
    
    const handleViewOwnerDogs = (owner: UserProfile) => {
        logActivity(`Admin: Viewing dogs for owner ${owner.name}`, 'info');
        setSelectedOwner(owner);
        setIsOwnerDogsDialogOpen(true);
    };

    const handlePrintOwnerDogs = () => {
      if (!ownerDogsPrintRef.current) return;
      const printWindow = window.open('', '', 'height=800,width=800');
      if (printWindow) {
        printWindow.document.write('<html><head><title>Dog Portfolio</title>');
        printWindow.document.write('<style>body{font-family:sans-serif}.printable-report{font-size:10pt}.report-header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #333;padding-bottom:1rem;margin-bottom:1.5rem}.header-left{display:flex;align-items:center;gap:1rem}.org-details p{margin:0;font-size:.9em}.org-details h1{font-size:1.2em;font-weight:700;margin:0}.header-right{text-align:right}.header-right h2{font-size:1.5em;font-weight:700;margin:0}table{width:100%;border-collapse:collapse;margin-top:1rem}th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background-color:#f2f2f2;font-weight:700}.no-data{text-align:center;padding:2rem;font-style:italic;color:#888}.report-footer{position:fixed;bottom:0;left:0;right:0;text-align:center;font-size:8pt;color:#aaa;border-top:1px solid #eee;padding-top:.5rem}@page{size:A4;margin:20mm}</style>');
        printWindow.document.write('</head><body>');
        printWindow.document.write(ownerDogsPrintRef.current.innerHTML);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        setTimeout(() => {
          printWindow.focus();
          printWindow.print();
          printWindow.close();
        }, 250);
      }
    };


    const handlePrintDog = (dog: DogProfile, owner: UserProfile) => {
        if (!owner) {
            setPageAlert({type: 'error', message: 'Could not print: Owner data is missing for this dog.'});
            return;
        }
        logActivity(`Admin: Opening print dialog for dog ${dog.id}`, 'info');
        setPrintingDog({ dog, owner });
    }

    const handlePrintQr = (dog: DogProfile) => {
        logActivity(`Admin: Opening QR print dialog for dog ${dog.id}`, 'info');
        setPrintingQrDog(dog);
    };

    const handleCloseDetailCard = () => {
        setSelectedIncident(null);
        refetchIncidents(); // Refetch to get the latest status
    };

    const handleStatusChange = async (incidentId: string, newStatus: IncidentStatus, reporterId: string) => {
        if (!firestore) return;
        const incidentRef = doc(firestore, 'incidentReports', incidentId);
        const updatePayload = { status: newStatus };
    
        await updateDoc(incidentRef, updatePayload)
            .then(async () => {
                 if (reporterId !== 'anonymous' && user) {
                    await addNotification(firestore, {
                        recipientId: reporterId,
                        senderId: user.uid,
                        type: 'incident_update',
                        message: `An incident you reported has been updated to "${newStatus}".`,
                        link: `/my-incidents`,
                    });
                }    
                if (selectedIncident?.id === incidentId) {
                    setSelectedIncident(prev => prev ? { ...prev, status: newStatus } : null);
                }
            })
            .catch((error) => {
                const permissionError = new FirestorePermissionError({
                    path: incidentRef.path,
                    operation: 'update',
                    requestResourceData: updatePayload,
                });
                errorEmitter.emit('permission-error', permissionError);
                throw error;
            });
    };

    const handleVaccinationRequestStatusChange = async (request: VaccinationRequest, newStatus: VaccinationRequestStatus, details: any) => {
        if (!firestore || !userProfile) return;
        logActivity(`Admin: Updating vaccination request ${request.id} to ${newStatus}`, 'info');
        
        const batch = writeBatch(firestore);

        // 1. Update the request document itself
        const requestRef = doc(firestore, 'vaccinationRequests', request.id);
        const updatePayload = { status: newStatus, ...details };
        batch.update(requestRef, updatePayload);

        // 2. If status is 'Completed', update all associated dog profiles
        if (newStatus === 'Completed') {
            const newVaccinationRecord: Vaccination = {
                vaccine: 'Anti-Rabies', // Default vaccine for this service
                date: format(details.completionDate || new Date(), 'yyyy-MM-dd'),
                veterinarian: details.veterinarian,
                vaccineStockNumber: details.vaccineStockNumber || '',
                vaccinationRemarks: details.vaccinationRemarks || `Completed via request ID: ${request.id.substring(0, 5)}`,
            };

            const dogDocsPromises = request.dogs.map(d => getDoc(doc(firestore, 'dogProfiles', d.dogId)));
            const dogDocs = await Promise.all(dogDocsPromises);

            dogDocs.forEach(dogDoc => {
                if (dogDoc.exists()) {
                    const dogData = dogDoc.data() as DogProfile;
                    const existingRecords = dogData.vaccinationRecords || [];
                    batch.update(dogDoc.ref, {
                        isVaccinated: true,
                        vaccinationRecords: [...existingRecords, newVaccinationRecord]
                    });
                }
            });
        }

        try {
            await batch.commit();
            refetchVaccinationRequests(); // refetch data
            if (newStatus === 'Completed') refetchDogs();
            setPageAlert({ type: 'success', message: `Request status updated to ${newStatus} and all associated records have been updated.` });
        } catch (error) {
            console.error("Failed to update vaccination request status:", error);
            setPageAlert({ type: 'error', message: 'Failed to update status. Please try again.' });
             errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: 'batch operation',
                operation: 'write',
            }));
        }
    };
    
    const handleDeleteIncident = async (incidentId: string) => {
        if (!firestore) return;
        const incidentRef = doc(firestore, 'incidentReports', incidentId);
        await deleteDoc(incidentRef);
        handleCloseDetailCard();
    };

    const handleDeleteEvaluation = async (evaluationId: string) => {
        if (!firestore) return;
        const evaluationRef = doc(firestore, 'evaluations', evaluationId);
        try {
            await deleteDoc(evaluationRef);
            logActivity(`Admin: Deleted evaluation ${evaluationId}`, 'success');
            setPageAlert({ type: 'success', message: 'Evaluation entry deleted.' });
            refetchEvaluations(); // Refresh the list
        } catch (error) {
            console.error("Failed to delete evaluation:", error);
            logActivity(`Admin: Failed to delete evaluation ${evaluationId}`, 'failure');
            setPageAlert({ type: 'error', message: 'Could not delete the evaluation entry.' });
        }
    };

    const handleVerificationSave = async (incidentId: string, notes: string, mode: string) => {
        if (!firestore) return;
        const incidentRef = doc(firestore, 'incidentReports', incidentId);
        
        try {
            // Get the reporter's profile to find their barangay
            const incidentSnap = await getDoc(incidentRef);
            const incidentData = incidentSnap.data() as IncidentReport;
            const reporterId = incidentData.reporterId;

            let updatePayload: any = { verificationNotes: notes, verificationMode: mode };

            // If the incident doesn't have a barangay, try to add it from the reporter's profile
            if (!incidentData.barangay && reporterId !== 'anonymous') {
                const reporterRef = doc(firestore, 'users', reporterId);
                const reporterSnap = await getDoc(reporterRef);
                if (reporterSnap.exists() && reporterSnap.data()?.barangay) {
                    updatePayload.barangay = reporterSnap.data()?.barangay;
                }
            }

            await updateDoc(incidentRef, updatePayload);
            
            // After successfully saving, trigger the AI summary regeneration
            const updatedIncidentSnap = await getDoc(incidentRef);
            if (updatedIncidentSnap.exists()) {
                await handleRegenerateSummary(updatedIncidentSnap.data() as IncidentReport);
            }
        } catch(error) {
            console.error("Verification save failed:", error);
            throw error;
        }
    }
    
    const handleRegenerateSummary = async (incident: IncidentReport) => {
        if (!firestore) return;
        const incidentRef = doc(firestore, 'incidentReports', incident.id);
        
        try {
            const summaryResult = await summarizeIncidentReport({
                ...incident,
            });
            await updateDoc(incidentRef, { summary: summaryResult.summary });

            if (selectedIncident?.id === incident.id) {
                setSelectedIncident(prev => prev ? { ...prev, summary: summaryResult.summary } : null);
            }
        } catch (error) {
            console.error("AI summary regeneration failed:", error);
            throw error;
        }
    };
    
    const handleGenerateSummary = async () => {
        setIsGeneratingSummary(true);
        setSummaryReport(null);
        setPageAlert(null);
        logActivity(`Admin: Generating AI summary for ${activeTab} report`, 'info');

        let dataToSummarize: any[] = [];
        let reportType: 'dogs' | 'owners' | 'incidents' | 'vaccination_requests' | 'barangay_representatives' = 'owners';

        switch (activeTab) {
            case 'dogs':
                dataToSummarize = validatedDogs;
                reportType = 'dogs';
                break;
            case 'owners':
                dataToSummarize = approvedOwners || [];
                reportType = 'owners';
                break;
            case 'barangay_representatives':
                dataToSummarize = barangayReps || [];
                reportType = 'owners'; // Reuse owner summary logic
                break;
            case 'incidents':
                dataToSummarize = incidents || [];
                reportType = 'incidents';
                break;
             case 'vaccination_requests':
                dataToSummarize = vaccinationRequests || [];
                reportType = 'vaccination_requests';
                break;
            case 'feedback':
            case 'evaluation':
                setPageAlert({type: 'error', message: 'AI summary is not available for this tab.'});
                setIsGeneratingSummary(false);
                return;
        }

        if (dataToSummarize.length === 0) {
            setPageAlert({type: 'error', message: 'Cannot generate a summary because there is no data in this category.'});
            setIsGeneratingSummary(false);
            return;
        }

        try {
            const result = await summarizeReportData({ reportType, data: JSON.stringify(dataToSummarize) });
            setSummaryReport(result);
            setIsSummaryDialogOpen(true);
            logActivity(`Admin: Successfully generated AI summary for ${activeTab} report`, 'success');
        } catch (error: any) {
            console.error("Failed to generate summary:", error);
            setPageAlert({type: 'error', message: error.message || 'The AI model may be temporarily unavailable. Please try again later.'});
             logActivity(`Admin: Failed to generate AI summary: ${error.message}`, 'failure');
        } finally {
            setIsGeneratingSummary(false);
        }
    }

    const handleExportSummary = () => {
        if (!summaryReport) return;
        logActivity(`Admin: Exporting AI summary for ${activeTab}`, 'info');

        const getSummaryAsText = (window as any).getSummaryAsText;
        if (typeof getSummaryAsText !== 'function') return;
        
        const textContent = getSummaryAsText();
        const blob = new Blob([textContent], { type: 'text/plain;charset=utf--8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `AI-Summary-${tabTitles[activeTab as keyof typeof tabTitles].replace(' ', '-')}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleVerifyClick = async (dog: DogProfile) => {
        setDialogState({ isOpen: true, dog, owner: null, stage: 'review', isLoading: true, error: null, proposedPRN: '' });
        
        try {
            if(!firestore) throw new Error("Database service is not available.");

            const ownerRef = doc(firestore, 'users', dog.ownerId);
            const ownerSnap = await getDoc(ownerRef);

            if (ownerSnap.exists()) {
                const ownerData = ownerSnap.data() as UserProfile;
                 if (!ownerData.barangay) {
                    throw new Error("Owner's barangay is not set. Please edit the owner's profile first.");
                 }
                setDialogState(prev => ({ ...prev, owner: ownerData, isLoading: false }));
            } else {
                 throw new Error("Owner profile could not be found.");
            }
        } catch (error: any) {
            setDialogState(prev => ({ ...prev, isLoading: false, error: error.message }));
        }
    };

    const handleGeneratePRN = async () => {
        if (!firestore || !dialogState.owner?.barangay) {
            setDialogState(prev => ({ ...prev, error: "Cannot generate PRN because owner's barangay is missing."}));
            return;
        };

        setDialogState(prev => ({ ...prev, isLoading: true, error: null }));
        try {
            const prn = await generatePRN(firestore, dialogState.owner.barangay);
            setDialogState(prev => ({ ...prev, proposedPRN: prn, isLoading: false, stage: 'prn' }));
        } catch (error: any) {
            setDialogState(prev => ({ ...prev, error: error.message, isLoading: false }));
        }
    }

    const handleConfirmVerification = async () => {
        if (dialogState.dog && dialogState.proposedPRN && firestore && userProfile) {
            setDialogState(prev => ({ ...prev, isLoading: true }));
            try {
                 logActivity(`Admin: Verifying dog registration ${dialogState.dog.id}`, 'info');
                const dogRef = doc(firestore, 'dogProfiles', dialogState.dog.id);
                const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002';
                const urlToEncode = `${appUrl}/dogs/${dialogState.dog.id}`;
                const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(urlToEncode)}`;
                
                await updateDoc(dogRef, {
                    petRegistrationNumber: dialogState.proposedPRN,
                    validatedBy: userProfile.name,
                    qrCode: qrCodeUrl
                });

                setPageAlert({ type: 'success', message: `Successfully verified dog and assigned PRN: ${dialogState.proposedPRN}` });
                logActivity(`Admin: Verification successful for dog ${dialogState.dog.id} with PRN ${dialogState.proposedPRN}`, 'success');
                refetchDogs();
                setDialogState(prev => ({ ...prev, isLoading: false, stage: 'verified' }));
            } catch (error: any) {
                 console.error("Verification failed:", error);
                 logActivity(`Admin: Verification failed for dog ${dialogState.dog.id}: ${error.message}`, 'failure');
                setDialogState(prev => ({ ...prev, isLoading: false, error: error.message || "An unexpected error occurred during verification." }));
            }
        }
    };
    
     const handleDialogClose = () => {
        setDialogState({
            isOpen: false, stage: 'review', dog: null, owner: null, proposedPRN: '', isLoading: false, error: null
        });
    };
    
    const handleReviewUser = (user: UserProfile) => {
        setUserForApproval(user);
        setIsApprovalDialogOpen(true);
    };

    const handleUpdateUserStatus = async (user: UserProfile, newStatus: 'approved' | 'rejected') => {
        if (!firestore) return;
        const userRef = doc(firestore, 'users', user.id);
        logActivity(`Admin updating user ${user.id} to status: ${newStatus}`, 'info');

        try {
            await updateDoc(userRef, { status: newStatus });
            setPageAlert({ type: 'success', message: `User ${user.name} has been ${newStatus}.` });
            refetchUsers(); // Refetch to update the lists
            setIsApprovalDialogOpen(false);
            setUserForApproval(null);
        } catch (error: any) {
            setPageAlert({ type: 'error', message: `Failed to update user status: ${error.message}` });
        }
    };

    const formatAddress = (owner: UserProfile | null): string => {
        if (!owner) return 'No owner data';
        const parts = [owner.address, owner.barangay, owner.city, owner.province].filter(Boolean);
        return parts.join(', ');
    }

    const evaluationCriteria = [
        { key: 'functionalSuitability', label: 'Functional Suitability' },
        { key: 'performanceEfficiency', label: 'Performance' },
        { key: 'compatibility', label: 'Compatibility' },
        { key: 'usability', label: 'Usability' },
        { key: 'reliability', label: 'Reliability' },
        { key: 'security', label: 'Security' },
        { key: 'maintainability', label: 'Maintainability' },
        { key: 'portability', label: 'Portability' },
    ] as const;

    const getVerbalInterpretation = (mean: number): string => {
        if (mean >= 4.21) return 'Very High Quality';
        if (mean >= 3.41) return 'High Quality';
        if (mean >= 2.61) return 'Moderate Quality';
        if (mean >= 1.81) return 'Low Quality';
        return 'Very Low Quality';
    };

    const evaluationAnalytics = useMemo(() => {
        if (!evaluationItems || evaluationItems.length === 0) {
            return {
                totalResponses: 0,
                criteriaStats: [],
                overallMean: 0,
                overallVerbalInterpretation: 'N/A',
                allFeedback: [],
            };
        }

        const totalResponses = evaluationItems.length;
        let grandTotalSum = 0;
        let validCriteriaCount = 0;

        const criteriaStats = evaluationCriteria.map(criterion => {
            const frequencies: { [key: number]: number } = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
            let sum = 0;
            let validResponses = 0;

            evaluationItems.forEach(item => {
                const rating = item[criterion.key];
                if (rating >= 1 && rating <= 5) {
                    frequencies[rating]++;
                    sum += rating;
                    validResponses++;
                }
            });

            const mean = validResponses > 0 ? sum / validResponses : 0;
            if(validResponses > 0) {
              grandTotalSum += mean;
              validCriteriaCount++;
            }

            const chartData = Object.entries(frequencies).map(([rating, count]) => ({
                rating: `★ ${rating}`,
                count: count,
            }));

            return {
                name: criterion.label,
                key: criterion.key,
                frequencies,
                mean,
                verbalInterpretation: getVerbalInterpretation(mean),
                chartData
            };
        });

        const overallMean = validCriteriaCount > 0 ? grandTotalSum / validCriteriaCount : 0;
        const allFeedback = evaluationItems.map(item => ({ overallFeedback: item.overallFeedback, rating: item.usability || 0 }));


        return {
            totalResponses,
            criteriaStats,
            overallMean,
            overallVerbalInterpretation: getVerbalInterpretation(overallMean),
            allFeedback,
        };
    }, [evaluationItems]);

    useEffect(() => {
        if (activeTab === 'evaluation' && evaluationItems && evaluationItems.length > 0) {
            setIsGeneratingAiCard(true);
            const inputForAI = {
                totalResponses: evaluationAnalytics.totalResponses,
                overallMean: evaluationAnalytics.overallMean,
                overallVerbalInterpretation: evaluationAnalytics.overallVerbalInterpretation,
                criteriaStats: evaluationAnalytics.criteriaStats.map(c => ({ name: c.name, mean: c.mean, verbalInterpretation: c.verbalInterpretation })),
                allFeedback: evaluationAnalytics.allFeedback
            };
            summarizeEvaluationData(inputForAI)
                .then(setAiReportCard)
                .catch(err => {
                    console.error("Failed to generate AI report card", err);
                    setAiReportCard(null);
                })
                .finally(() => setIsGeneratingAiCard(false));
        }
    }, [activeTab, evaluationItems, evaluationAnalytics]);


    let reportData = null;
    if (activeTab === 'dogs') reportData = validatedDogs;
    else if (activeTab === 'owners') reportData = approvedOwners;
    else if (activeTab === 'incidents') reportData = incidents;
    else if (activeTab === 'feedback' && isAdmin) reportData = feedbackItems;
    else if (activeTab === 'evaluation' && isAdmin) reportData = evaluationItems;
    else if (activeTab === 'vaccination_requests' && isAdmin) reportData = vaccinationRequests;
    else if (activeTab === 'barangay_representatives' && isAdmin) reportData = barangayReps;


    const isLoading = isUserLoading || isProfileLoading;
    const isTablesLoading = isLoadingUsers || isLoadingDogs || isLoadingIncidents || isLoadingFeedback || isLoadingVaccinationRequests || isLoadingEvaluation;

    if (isLoading) {
        return (
            <AppLayout>
                <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
                    <ReportsLoadingSkeleton />
                </main>
            </AppLayout>
        );
    }
    
    if (userProfile?.role !== 'admin' && userProfile?.role !== 'barangay representative') {
        return (
            <AppLayout>
                 <main className="flex flex-1 items-center justify-center gap-4 p-4">
                     <Alert variant="destructive" className="max-w-lg">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Access Denied</AlertTitle>
                        <AlertDescription>
                            You do not have permission to view this page. You will be redirected.
                        </AlertDescription>
                    </Alert>
                </main>
            </AppLayout>
        );
    }
    
    return (
        <div className="no-print-container">
            <div className="hidden">
                <div ref={printableReportRef}>
                    <PrintableReport
                        reportTitle={tabTitles[activeTab as keyof typeof tabTitles]}
                        data={reportData || []}
                        reportType={activeTab}
                        adminProfile={userProfile}
                    />
                </div>
                 <div ref={ownerDogsPrintRef} className="print-only">
                    {selectedOwner && (
                        <PrintableOwnerDogList
                            owner={selectedOwner}
                            dogs={dogs?.filter(d => d.ownerId === selectedOwner.id) || []}
                            adminProfile={userProfile}
                        />
                    )}
                </div>
             </div>
            <AppLayout>
                <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8 no-print" id="main-content">
                    <div className="flex items-center justify-between">
                        <h1 className="text-2xl font-bold tracking-tight text-white">Admin Reports</h1>
                         <div className="flex items-center gap-2">
                            <Button 
                                onClick={handleGenerateSummary} 
                                disabled={isTablesLoading || isGeneratingSummary || activeTab === 'feedback' || activeTab === 'evaluation'} 
                                variant="outline"
                            >
                                {isGeneratingSummary ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <BrainCircuit className="mr-2 h-4 w-4" />
                                )}
                                Generate Summary
                            </Button>
                            <Button onClick={handlePrint} disabled={isTablesLoading}>
                                <Printer className="mr-2 h-4 w-4" />
                                Print Report
                            </Button>
                        </div>
                    </div>
                     {pageAlert && (
                        <Alert variant={pageAlert.type === 'error' ? 'destructive' : 'default'} className={`mb-4 no-print ${pageAlert.type === 'success' ? 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800' : ''}`}>
                            <button onClick={() => setPageAlert(null)} className="absolute top-2 right-2 p-1 rounded-md hover:bg-black/10"><X className="h-4 w-4"/></button>
                            {pageAlert.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                            <AlertTitle>{pageAlert.type === 'success' ? 'Success' : 'Action Failed'}</AlertTitle>
                            <AlertDescription>{pageAlert.message}</AlertDescription>
                        </Alert>
                    )}
                    <Tabs value={activeTab} onValueChange={(value) => router.push(`/reports?tab=${value}`)} className="w-full">
                         <TabsList className="h-auto w-full justify-start flex-wrap md:h-10 md:grid md:max-w-6xl">
                            <TabsTrigger value="owners" className="flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                Owners ({approvedOwners?.length ?? 0})
                            </TabsTrigger>
                            {isAdmin && (
                                <TabsTrigger value="barangay_representatives" className="flex items-center gap-2">
                                    <Users className="h-4 w-4" />
                                    Reps ({barangayReps?.length ?? 0})
                                </TabsTrigger>
                            )}
                            <TabsTrigger value="dogs" className="flex items-center gap-2">
                                <Dog className="h-4 w-4" />
                                Dogs ({dogs?.length ?? 0})
                            </TabsTrigger>
                            <TabsTrigger value="incidents" className="flex items-center gap-2">
                                <Activity className="h-4 w-4" />
                                Incidents ({incidents?.length ?? 0})
                            </TabsTrigger>
                            {isAdmin && (
                                <>
                                <TabsTrigger value="vaccination_requests" className="flex items-center gap-2">
                                    <Syringe className="h-4 w-4" />
                                    Vax Requests ({vaccinationRequests?.length ?? 0})
                                </TabsTrigger>
                                <TabsTrigger value="feedback" className="flex items-center gap-2">
                                    <MessageSquare className="h-4 w-4" />
                                    Feedback ({feedbackItems?.length ?? 0})
                                </TabsTrigger>
                                <TabsTrigger value="evaluation" className="flex items-center gap-2">
                                    <FileQuestion className="h-4 w-4" />
                                    Evaluations ({evaluationItems?.length ?? 0})
                                </TabsTrigger>
                                </>
                            )}
                        </TabsList>
                        <TabsContent value="owners">
                             <Card>
                                <CardHeader>
                                    <CardTitle>All Dog Owners</CardTitle>
                                    <CardDescription>View, manage, and approve dog owner accounts.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {isTablesLoading ? <ReportsLoadingSkeleton /> : (
                                        <Tabs defaultValue={activeOwnerTab} onValueChange={(value) => router.push(`/reports?tab=owners&subtab=${value}`)} className="w-full">
                                             <TabsList className="grid w-full grid-cols-2">
                                                <TabsTrigger value="for_approval">For Approval ({pendingOwners.length})</TabsTrigger>
                                                <TabsTrigger value="all_owners">All Approved Owners ({approvedOwners.length})</TabsTrigger>
                                            </TabsList>
                                            <TabsContent value="for_approval" className="mt-4">
                                                 <Card>
                                                    <CardHeader>
                                                        <CardTitle className="flex items-center gap-2"><Hourglass className="h-5 w-5 text-amber-600"/> Registrations Awaiting Approval</CardTitle>
                                                        <CardDescription>These users have registered and are waiting for an admin to approve their account.</CardDescription>
                                                    </CardHeader>
                                                    <CardContent>
                                                        <OwnersTable owners={pendingOwners} onViewOwnerDogs={handleViewOwnerDogs} onReviewUser={handleReviewUser} />
                                                    </CardContent>
                                                 </Card>
                                            </TabsContent>
                                            <TabsContent value="all_owners" className="mt-4">
                                                <Card>
                                                    <CardHeader>
                                                        <CardTitle>All Approved Owners</CardTitle>
                                                        <CardDescription>A searchable and sortable list of all approved dog owners.</CardDescription>
                                                    </CardHeader>
                                                    <CardContent>
                                                         <OwnersTable owners={approvedOwners} onViewOwnerDogs={handleViewOwnerDogs} />
                                                    </CardContent>
                                                </Card>
                                            </TabsContent>
                                        </Tabs>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>
                         <TabsContent value="barangay_representatives">
                            <Card>
                                <CardHeader>
                                    <CardTitle>All Barangay Representatives</CardTitle>
                                    <CardDescription>A list of all users assigned as barangay representatives.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {isTablesLoading ? <ReportsLoadingSkeleton /> : <BarangayRepsTable reps={barangayReps || []} />}
                                </CardContent>
                            </Card>
                        </TabsContent>
                        <TabsContent value="dogs">
                             <Card>
                                <CardHeader>
                                    <CardTitle>All Registered Dogs</CardTitle>
                                    <CardDescription>View all dog profiles, including those pending validation.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                     {isTablesLoading ? (
                                        <ReportsLoadingSkeleton />
                                     ) : (
                                        <Tabs defaultValue={activeDogTab} onValueChange={(value) => router.push(`/reports?tab=dogs&subtab=${value}`)} className="w-full">
                                            <TabsList className="grid w-full grid-cols-2">
                                                <TabsTrigger value="for_validation">For Validation ({dogsForValidation.length})</TabsTrigger>
                                                <TabsTrigger value="validated">All Registered Dogs ({validatedDogs.length})</TabsTrigger>
                                            </TabsList>
                                            <TabsContent value="for_validation" className="mt-4">
                                                <Card>
                                                    <CardHeader>
                                                        <CardTitle className="flex items-center gap-2"><Hourglass className="h-5 w-5 text-amber-600"/> Registrations Awaiting Validation</CardTitle>
                                                        <CardDescription>These dogs were registered by their owners and need to be verified by an admin to receive a Pet Registration Number (PRN).</CardDescription>
                                                    </CardHeader>
                                                    <CardContent>
                                                        <ValidationTable 
                                                          dogs={dogsForValidation}
                                                          onSelectDog={handleSelectDog} 
                                                          onVerifyClick={handleVerifyClick} 
                                                        />
                                                    </CardContent>
                                                </Card>
                                            </TabsContent>
                                            <TabsContent value="validated" className="mt-4">
                                                 <Card>
                                                    <CardHeader>
                                                        <CardTitle>All Validated Dogs</CardTitle>
                                                        <CardDescription>A complete, searchable list of all dogs with an official Pet Registration Number.</CardDescription>
                                                    </CardHeader>
                                                    <CardContent>
                                                        <DogsTable dogs={validatedDogs} owners={approvedOwners || []} onSelectDog={handleSelectDog} onPrintDog={handlePrintDog} onPrintQr={handlePrintQr} />
                                                    </CardContent>
                                                </Card>
                                            </TabsContent>
                                        </Tabs>
                                     )}
                                </CardContent>
                            </Card>
                        </TabsContent>
                        <TabsContent value="incidents">
                            <Card>
                                <CardHeader>
                                    <CardTitle>All Incident Reports</CardTitle>
                                    <CardDescription>A complete log of all incidents, categorized by status.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {isLoadingIncidents ? (
                                        <ReportsLoadingSkeleton />
                                    ) : (
                                        <Tabs defaultValue="for_verification" className="w-full">
                                            <TabsList className="grid w-full grid-cols-4">
                                                <TabsTrigger value="for_verification">For Verification ({forVerificationIncidents.length})</TabsTrigger>
                                                <TabsTrigger value="needs_thorough_verification">Needs Thorough Verification ({needsThoroughVerificationIncidents.length})</TabsTrigger>
                                                <TabsTrigger value="verified">Verified ({verifiedIncidents.length})</TabsTrigger>
                                                <TabsTrigger value="closed">Closed / Invalid ({closedIncidents.length})</TabsTrigger>
                                            </TabsList>
                                            <TabsContent value="for_verification">
                                                <IncidentsTable incidents={forVerificationIncidents} title="Incidents For Verification" onSelectIncident={handleSelectIncident} />
                                            </TabsContent>
                                            <TabsContent value="needs_thorough_verification">
                                                <IncidentsTable incidents={needsThoroughVerificationIncidents} title="Incidents Needing Thorough Verification" onSelectIncident={handleSelectIncident} />
                                            </TabsContent>
                                            <TabsContent value="verified">
                                                <IncidentsTable incidents={verifiedIncidents} title="Verified Incidents" onSelectIncident={handleSelectIncident} />
                                            </TabsContent>
                                            <TabsContent value="closed">
                                                <IncidentsTable incidents={closedIncidents} title="Closed or Invalid Incidents" onSelectIncident={handleSelectIncident} />
                                            </TabsContent>
                                        </Tabs>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>
                        {isAdmin && (
                            <>
                                <TabsContent value="vaccination_requests">
                                    <Card>
                                        <CardHeader>
                                            <CardTitle>Vaccination Requests</CardTitle>
                                            <CardDescription>Manage incoming vaccination requests from dog owners.</CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            {isLoadingVaccinationRequests ? <ReportsLoadingSkeleton /> : <VaccinationRequestsTable requests={vaccinationRequests || []} onStatusChange={handleVaccinationRequestStatusChange} />}
                                        </CardContent>
                                    </Card>
                                </TabsContent>
                                <TabsContent value="feedback">
                                     <Card>
                                        <CardHeader>
                                            <CardTitle>User Feedback</CardTitle>
                                            <CardDescription>A review of all feedback submitted by users.</CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            {isLoadingFeedback ? <ReportsLoadingSkeleton /> : <FeedbackTable feedbackItems={feedbackItems || []} />}
                                        </CardContent>
                                    </Card>
                                </TabsContent>
                                 <TabsContent value="evaluation">
                                     <Card>
                                        <CardHeader>
                                            <CardTitle>Evaluation Responses</CardTitle>
                                            <CardDescription>Review of ISO 25010 evaluation questionnaires submitted by users, crucial for research analysis.</CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-6">
                                            {isLoadingEvaluation ? <ReportsLoadingSkeleton /> : (
                                                <>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <Card>
                                                        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Responses</CardTitle></CardHeader>
                                                        <CardContent><div className="text-2xl font-bold">{evaluationAnalytics.totalResponses}</div></CardContent>
                                                    </Card>
                                                    <Card>
                                                        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Overall Mean Rating</CardTitle></CardHeader>
                                                        <CardContent>
                                                            <div className="text-2xl font-bold">{evaluationAnalytics.overallMean.toFixed(2)} / 5</div>
                                                            <p className="text-xs text-muted-foreground">{evaluationAnalytics.overallVerbalInterpretation}</p>
                                                        </CardContent>
                                                    </Card>
                                                </div>

                                                <Card>
                                                    <CardHeader>
                                                        <CardTitle>Mean Score per Criterion</CardTitle>
                                                        <CardDescription>Comparative average scores for each ISO 25010 quality criterion.</CardDescription>
                                                    </CardHeader>
                                                    <CardContent>
                                                        <ResponsiveContainer width="100%" height={300}>
                                                            <BarChart data={evaluationAnalytics.criteriaStats}>
                                                                <CartesianGrid strokeDasharray="3 3" />
                                                                <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} interval={0} fontSize={12} />
                                                                <YAxis domain={[0, 5]} />
                                                                <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }} />
                                                                <Bar dataKey="mean" name="Mean Score" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]}>
                                                                    <LabelList dataKey="mean" position="top" formatter={(value: number) => value.toFixed(2)} />
                                                                </Bar>
                                                            </BarChart>
                                                        </ResponsiveContainer>
                                                    </CardContent>
                                                </Card>

                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                                    {evaluationAnalytics.criteriaStats.map(stat => (
                                                        <Card key={stat.key}>
                                                            <CardHeader className="pb-2">
                                                                <CardTitle className="text-base">{stat.name}</CardTitle>
                                                            </CardHeader>
                                                            <CardContent className="space-y-4">
                                                                <ResponsiveContainer width="100%" height={150}>
                                                                    <BarChart data={stat.chartData} layout="vertical" margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                                                                        <XAxis type="number" hide />
                                                                        <YAxis type="category" dataKey="rating" hide />
                                                                        <Tooltip
                                                                            contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}
                                                                            cursor={{ fill: 'hsl(var(--accent))' }}
                                                                        />
                                                                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                                                                            {stat.chartData.map((entry, index) => (
                                                                                <Cell key={`cell-${index}`} fill={`hsl(var(--primary), ${1 - (index / 5) * 0.7})`} />
                                                                            ))}
                                                                            <LabelList dataKey="count" position="right" className="fill-foreground text-xs" />
                                                                        </Bar>
                                                                    </BarChart>
                                                                </ResponsiveContainer>
                                                                 <div className="text-center">
                                                                    <p className="text-lg font-bold">{stat.mean.toFixed(2)}</p>
                                                                    <p className="text-xs text-muted-foreground">{stat.verbalInterpretation}</p>
                                                                </div>
                                                            </CardContent>
                                                        </Card>
                                                    ))}
                                                </div>

                                                <Card className="mt-6">
                                                    <CardHeader>
                                                        <CardTitle className="flex items-center gap-2">
                                                            <BrainCircuit className="h-6 w-6 text-primary" />
                                                            Comprehensive AI Report Card
                                                        </CardTitle>
                                                        <CardDescription>An AI-generated analysis of the overall evaluation results.</CardDescription>
                                                    </CardHeader>
                                                    <CardContent>
                                                        {isGeneratingAiCard ? (
                                                            <div className="space-y-4">
                                                                <Skeleton className="h-4 w-full" />
                                                                <Skeleton className="h-4 w-3/4" />
                                                                <div className="pt-4 space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /></div>
                                                            </div>
                                                        ) : aiReportCard ? (
                                                            <div className="space-y-6 text-sm">
                                                                <div>
                                                                    <h4 className="font-semibold text-foreground mb-2">Executive Summary</h4>
                                                                    <p className="text-muted-foreground">{aiReportCard.executiveSummary}</p>
                                                                </div>
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                    <div>
                                                                        <h4 className="font-semibold text-foreground mb-2">Strengths</h4>
                                                                        <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                                                            {aiReportCard.strengths.map((item, index) => <li key={`strength-${index}`}>{item}</li>)}
                                                                        </ul>
                                                                    </div>
                                                                     <div>
                                                                        <h4 className="font-semibold text-foreground mb-2">Areas for Improvement</h4>
                                                                        <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                                                            {aiReportCard.areasForImprovement.map((item, index) => <li key={`improvement-${index}`}>{item}</li>)}
                                                                        </ul>
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <h4 className="font-semibold text-foreground mb-2">Actionable Insights from Comments</h4>
                                                                     <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                                                                        {aiReportCard.actionableInsights.split('\n').map((item, index) => (
                                                                            item.trim().replace(/^- /, '') && <li key={index}>{item.trim().replace(/^- /, '')}</li>
                                                                        ))}
                                                                    </ul>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <p className="text-muted-foreground">Could not generate AI report card. Please ensure there is enough data.</p>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                                
                                                <EvaluationTable evaluations={evaluationItems || []} onDelete={handleDeleteEvaluation} />
                                                </>
                                            )}
                                        </CardContent>
                                    </Card>
                                </TabsContent>
                            </>
                        )}
                    </Tabs>

                    {activeTab === 'incidents' && selectedIncident && (
                        <IncidentDetailCard 
                            incident={selectedIncident} 
                            onStatusChange={handleStatusChange}
                            onDelete={handleDeleteIncident}
                            onClose={handleCloseDetailCard}
                            onVerificationSave={handleVerificationSave}
                            onRegenerateSummary={handleRegenerateSummary}
                            onSelectDog={handleSelectDog}
                        />
                    )}

                    <Dialog open={isSummaryDialogOpen} onOpenChange={setIsSummaryDialogOpen}>
                        <DialogContent className="max-w-2xl">
                            <DialogHeader>
                            <DialogTitle>AI Summary for {tabTitles[activeTab as keyof typeof tabTitles]}</DialogTitle>
                            <DialogDescription>
                                Here is an AI-powered analysis of the current data view.
                            </DialogDescription>
                            </DialogHeader>
                            <div className="py-4">
                                {isGeneratingSummary ? (
                                   <div className="space-y-4">
                                        <Skeleton className="h-4 w-3/4" />
                                        <Skeleton className="h-4 w-full" />
                                        <Skeleton className="h-4 w-full" />
                                        <Skeleton className="h-4 w-1/2" />
                                         <div className="pt-4 space-y-2">
                                            <Skeleton className="h-6 w-1/3" />
                                            <Skeleton className="h-16 w-full" />
                                         </div>
                                   </div>
                                ) : (
                                    <AiSummaryReport summary={summaryReport!} />
                                )}
                            </div>
                             <DialogFooter>
                                <Button onClick={handleExportSummary} disabled={isGeneratingSummary || !summaryReport}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Export as .txt
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                    
                    <AlertDialog open={isApprovalDialogOpen} onOpenChange={setIsApprovalDialogOpen}>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Review New User: {userForApproval?.name}</AlertDialogTitle>
                                <AlertDialogDescription>Review the user's details and choose to approve or reject their registration.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <div className="py-4 space-y-4 text-sm">
                                <div><p className="font-semibold">Email:</p><p className="text-muted-foreground">{userForApproval?.email}</p></div>
                                <div><p className="font-semibold">Phone:</p><p className="text-muted-foreground">{userForApproval?.phoneNumber || 'Not Provided'}</p></div>
                                <div><p className="font-semibold">Address:</p><p className="text-muted-foreground">{formatAddress(userForApproval)}</p></div>
                            </div>
                            <AlertDialogFooter>
                                <Button variant="destructive" onClick={() => userForApproval && handleUpdateUserStatus(userForApproval, 'rejected')}>
                                    <UserX className="mr-2 h-4 w-4" /> Reject
                                </Button>
                                <Button onClick={() => userForApproval && handleUpdateUserStatus(userForApproval, 'approved')}>
                                    <UserCheck className="mr-2 h-4 w-4" /> Approve
                                </Button>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

                     <Dialog open={isOwnerDogsDialogOpen} onOpenChange={setIsOwnerDogsDialogOpen}>
                        <DialogContent className="max-w-4xl">
                            <DialogHeader>
                                <DialogTitle>Dogs owned by {selectedOwner?.name}</DialogTitle>
                                <DialogDescription>A list of all dogs registered under this owner.</DialogDescription>
                            </DialogHeader>
                            <div className="py-4">
                                <ScrollArea className="h-72">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>PRN</TableHead>
                                                <TableHead>Name</TableHead>
                                                <TableHead>Breed</TableHead>
                                                <TableHead>Age</TableHead>
                                                <TableHead>Gender</TableHead>
                                                <TableHead>Vaccinated</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {dogs?.filter(d => d.ownerId === selectedOwner?.id).map(dog => (
                                                <TableRow key={dog.id}>
                                                    <TableCell className="font-mono">{dog.petRegistrationNumber || 'N/A'}</TableCell>
                                                    <TableCell>{dog.name}</TableCell>
                                                    <TableCell>{dog.breed}</TableCell>
                                                    <TableCell>{dog.age ? `${dog.age} yrs` : 'N/A'}</TableCell>
                                                    <TableCell>{dog.gender}</TableCell>
                                                    <TableCell>{dog.isVaccinated ? 'Yes' : 'No'}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </ScrollArea>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setIsOwnerDogsDialogOpen(false)}>Close</Button>
                                <Button onClick={handlePrintOwnerDogs}>
                                    <Printer className="mr-2 h-4 w-4" /> Print List
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                    
                    <AlertDialog open={dialogState.isOpen} onOpenChange={handleDialogClose}>
                        <AlertDialogContent className="max-w-2xl">
                            <AlertDialogHeader>
                                <AlertDialogTitle>Confirm Registration for {dialogState.dog?.name}</AlertDialogTitle>
                                <AlertDialogDescription>
                                {dialogState.stage === 'review' && "Review the details below. If correct, proceed to generate the Pet Registration Number (PRN)."}
                                {dialogState.stage === 'prn' && "A PRN has been suggested. Review and confirm to finalize the registration."}
                                {dialogState.stage === 'verified' && "Verification complete. You can now print the registration form."}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            {dialogState.isLoading ? (
                                <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin"/></div>
                            ) : dialogState.error ? (
                                <Alert variant="destructive">
                                    <AlertTriangle className="h-4 w-4" />
                                    <AlertTitle>Error</AlertTitle>
                                    <AlertDescription>{dialogState.error}</AlertDescription>
                                </Alert>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4">
                                    <div className="flex flex-col items-center text-center">
                                        {dialogState.dog?.mainPhotoUrl && (
                                            <Image src={dialogState.dog.mainPhotoUrl} alt={`Photo of ${dialogState.dog.name}`} width={128} height={128} className="rounded-lg object-cover aspect-square" />
                                        )}
                                    </div>
                                    <div className="md:col-span-2 text-sm space-y-4">
                                        <div><p className="font-semibold text-foreground">Dog's Name</p><p>{dialogState.dog?.name}</p></div>
                                        <div><p className="font-semibold text-foreground">Breed</p><p>{dialogState.dog?.breed}</p></div>
                                        <div><p className="font-semibold text-foreground">Owner</p><p>{dialogState.owner?.name}</p></div>
                                        <div><p className="font-semibold text-foreground">Owner's Address</p><p>{formatAddress(dialogState.owner)}</p></div>
                                        
                                        {(dialogState.stage === 'prn' || dialogState.stage === 'verified') && (
                                            <div className="space-y-2 pt-4">
                                                <Label htmlFor={`prn-input-${dialogState.dog?.id}`} className="font-semibold text-foreground">Pet Registration Number (PRN)</Label>
                                                <Input id={`prn-input-${dialogState.dog?.id}`} value={dialogState.proposedPRN} onChange={(e) => setDialogState(prev => ({...prev, proposedPRN: e.target.value}))} disabled={dialogState.stage === 'verified'} />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            <AlertDialogFooter>
                                {dialogState.stage === 'review' && (
                                    <>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <Button onClick={handleGeneratePRN} disabled={dialogState.isLoading || !!dialogState.error}>
                                            {dialogState.isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4"/>}
                                            Generate PRN
                                        </Button>
                                    </>
                                )}
                                {dialogState.stage === 'prn' && (
                                    <>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <Button onClick={handleConfirmVerification} disabled={dialogState.isLoading}>
                                            {dialogState.isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4"/>}
                                            Confirm & Verify
                                        </Button>
                                    </>
                                )}
                                {dialogState.stage === 'verified' && (
                                    <>
                                        <Button variant="outline" onClick={handleDialogClose}>Done</Button>
                                        <Button onClick={() => {
                                            if (dialogState.dog && dialogState.owner) {
                                                handlePrintDog(dialogState.dog, dialogState.owner);
                                            }
                                            handleDialogClose();
                                        }}>
                                            <Printer className="mr-2 h-4 w-4" /> Print Registration Form
                                        </Button>
                                    </>
                                )}
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

                    {printingDog && (
                        <PrintDialog 
                            open={!!printingDog}
                            onOpenChange={() => setPrintingDog(null)}
                            dog={printingDog.dog}
                            owner={printingDog.owner}
                            admin={userProfile}
                        />
                    )}

                    {printingQrDog && (
                        <PrintQrDialog
                            open={!!printingQrDog}
                            onOpenChange={() => setPrintingQrDog(null)}
                            dog={printingQrDog}
                        />
                    )}


                    <DogProfileModal dogId={dogModalId} open={isDogModalOpen} onOpenChange={setIsDogModalOpen} />
                </main>
            </AppLayout>
        </div>
    );
}

export default function ReportsPage() {
    return (
        <Suspense>
            <ReportsPageInner />
        </Suspense>
    )
}
