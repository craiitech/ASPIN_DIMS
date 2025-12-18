
'use client';

import { collection, query, where } from 'firebase/firestore';
import { useMemo } from 'react';
import { AppLayout } from '@/components/app-layout';
import { useCollection, useFirebase, useUser, useMemoFirebase } from '@/firebase';
import { IncidentReport } from '@/lib/definitions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

function MyIncidentsTable({ incidents }: { incidents: IncidentReport[] }) {
    // Sort incidents by date, most recent first
    const sortedIncidents = useMemo(() => {
        return [...incidents].sort((a, b) => new Date(b.reportDate).getTime() - new Date(a.reportDate).getTime());
    }, [incidents]);

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Incident Type</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Report Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Dog Involved</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {sortedIncidents.length > 0 ? (
                    sortedIncidents.map(incident => (
                        <TableRow key={incident.id}>
                            <TableCell>{incident.incidentType}</TableCell>
                            <TableCell className="font-medium">{incident.location}</TableCell>
                            <TableCell>{incident.reportDate}</TableCell>
                            <TableCell><Badge variant="outline">{incident.status}</Badge></TableCell>
                            <TableCell>{incident.dog?.name ?? 'N/A'}</TableCell>
                        </TableRow>
                    ))
                ) : (
                    <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                             <div className="flex flex-col items-center justify-center gap-2">
                                <FileText className="h-8 w-8 text-muted-foreground" />
                                <p>You have not reported any incidents yet.</p>
                                <Button asChild size="sm" className="mt-2">
                                    <Link href="/report-incident">Report Your First Incident</Link>
                                </Button>
                            </div>
                        </TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
    );
}

export default function MyIncidentsPage() {
    const { firestore } = useFirebase();
    const { user, isUserLoading } = useUser();

    const reportedIncidentsQuery = useMemoFirebase(() => {
        if (user) {
            return query(
                collection(firestore, 'incidentReports'),
                where('reporterId', '==', user.uid)
            );
        }
        return null;
    }, [firestore, user]);

    const { data: reportedIncidents, isLoading: isLoadingReportedIncidents } = useCollection<IncidentReport>(reportedIncidentsQuery);

    const isLoading = isUserLoading || isLoadingReportedIncidents;

    return (
        <AppLayout>
            <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
                <Card>
                    <CardHeader>
                        <CardTitle>My Reported Incidents</CardTitle>
                        <CardDescription>A list of all the incidents you've submitted and their current status.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <div className="space-y-4">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <Skeleton key={i} className="h-12 w-full" />
                                ))}
                            </div>
                        ) : (
                            <MyIncidentsTable incidents={reportedIncidents || []} />
                        )}
                    </CardContent>
                </Card>
            </main>
        </AppLayout>
    );
}
