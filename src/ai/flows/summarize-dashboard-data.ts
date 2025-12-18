
'use server';
/**
 * @fileOverview An AI agent for summarizing admin dashboard data.
 *
 * - summarizeDashboardData - A function that summarizes the key metrics from the admin dashboard.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const WeeklyStatsSchema = z.object({
    newDogs: z.number(),
    newOwners: z.number(),
    newIncidents: z.number(),
});

const DashboardDataSchema = z.object({
    totalDogs: z.number(),
    totalOwners: z.number(),
    totalIncidents: z.number(),
    registrationData: z.array(z.object({
        date: z.string(),
        dogs: z.number(),
        users: z.number(),
    })),
    incidentTypeData: z.array(z.object({
        type: z.string(),
        count: z.number(),
    })),
    previousWeekData: WeeklyStatsSchema,
    currentWeekData: WeeklyStatsSchema,
});

const DashboardSummaryOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      'A concise, bulleted list of 2-3 key takeaways and insights based on the dashboard data, focusing on week-over-week performance. Each takeaway MUST be a separate bullet point.'
    ),
  suggestions: z
    .string()
    .describe(
        'A bulleted list of 2-3 actionable suggestions for the admin based on the analysis. Each suggestion MUST be a separate bullet point.'
    ),
});

export type DashboardData = z.infer<typeof DashboardDataSchema>;
export type DashboardSummaryOutput = z.infer<typeof DashboardSummaryOutputSchema>;


export async function summarizeDashboardData(
  input: DashboardData
): Promise<DashboardSummaryOutput> {
  return summarizeDashboardFlow(input);
}


const PROMPT = `
You are an expert Data Analyst AI for ASPIN, a dog registration and incident management system.
Your task is to generate a "Weekly Performance Analysis" and "Suggestions for Decision Support" for the platform administrator.
Analyze the provided JSON data, focusing on comparing the "currentWeekData" to the "previousWeekData" to identify trends.
The output MUST be a valid JSON object with "summary" and "suggestions" keys. Each must contain a string with bullet points starting with a hyphen (-).

**1. Weekly Performance Analysis (summary)**
Generate 2-4 bullet points for this section. For each point, calculate the week-over-week percentage change.
-   **New Dog Registrations:** Compare current vs. previous week. State the number and percentage change (e.g., "New dog registrations are up by 25% (10 this week vs. 8 last week).").
-   **New Owner Sign-ups:** Compare current vs. previous week. State the number and percentage change.
-   **New Incident Reports:** Compare current vs. previous week. State the number and percentage change. Note if an increase/decrease is good or bad (e.g., "Incident reports decreased by 15%, a positive trend.").
-   **Monthly Outlook:** Based on the weekly trend, provide a brief forecast (e.g., "At this rate, monthly growth is projected to be strong.").

**2. Suggestions for Decision Support (suggestions)**
Generate 2-3 actionable and specific suggestions based on ALL available data (totals, trends, incident types).
-   If registration growth is slowing, suggest a community outreach or social media campaign.
-   If 'Lost' incidents are the highest type AND increasing, suggest a campaign about securing QR tags on collars.
-   If total dogs far exceeds total owners, suggest investigating for duplicate owner accounts.
-   If 'Accident' reports are high, suggest identifying hotspots and coordinating with local officials.
-   Provide general advice, like encouraging admins to clear the 'Open' incident queue.

**Here is the data:**
-   Total Registered Dogs: {{totalDogs}}
-   Total Dog Owners: {{totalOwners}}
-   Total Incidents: {{totalIncidents}}
-   Incident Breakdown by Type: {{{json incidentTypeData}}}
-   Previous Week's New Activity: {{{json previousWeekData}}}
-   This Week's New Activity: {{{json currentWeekData}}}
`;


const summarizeDashboardFlow = ai.defineFlow(
  {
    name: 'summarizeDashboardFlow',
    inputSchema: DashboardDataSchema,
    outputSchema: DashboardSummaryOutputSchema,
  },
  async input => {
    
    const prompt = ai.definePrompt({
        name: 'summarizeDashboardPrompt',
        input: { schema: DashboardDataSchema },
        output: { schema: DashboardSummaryOutputSchema },
        prompt: PROMPT,
    });

    const {output} = await prompt(input);
    return output!;
  }
);
