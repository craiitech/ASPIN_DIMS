
'use server';
/**
 * @fileOverview An AI agent for summarizing incident reports.
 *
 * - summarizeIncidentReport - A function that summarizes the incident report.
 * - SummarizeIncidentReportInput - The input type for the summarizeIncidentReport function.
 * - SummarizeIncidentReportOutput - The return type for the summarizeIncidentReport function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeIncidentReportInputSchema = z.object({
  incidentType: z.string().describe('The type of incident (e.g., "Lost", "Found").'),
  reportDate: z.string().describe('The date and time the report was filed.'),
  location: z.string().describe('The location of the incident.'),
  description: z.string().describe('The detailed description from the reporter.'),
  verificationNotes: z.string().optional().describe('Optional notes from an admin who verified the report.'),
});
export type SummarizeIncidentReportInput = z.infer<
  typeof SummarizeIncidentReportInputSchema
>;

const SummarizeIncidentReportOutputSchema = z.object({
  summary: z.string().describe('A comprehensive, paragraph-form summary of the incident, incorporating all available details.'),
});
export type SummarizeIncidentReportOutput = z.infer<
  typeof SummarizeIncidentReportOutputSchema
>;

export async function summarizeIncidentReport(
  input: SummarizeIncidentReportInput
): Promise<SummarizeIncidentReportOutput> {
  return summarizeIncidentReportFlow(input);
}

const prompt = ai.definePrompt({
  name: 'summarizeIncidentReportPrompt',
  input: {schema: SummarizeIncidentReportInputSchema},
  output: {schema: SummarizeIncidentReportOutputSchema},
  prompt: `You are an AI assistant tasked with creating a comprehensive summary of an incident report.
  Your summary should be a single, well-written paragraph that synthesizes all available information.

  Combine the following details into a coherent narrative:
  - Incident Type: {{incidentType}}
  - Date/Time: {{reportDate}}
  - Location: {{location}}
  - Reporter's Description: {{{description}}}
  
  {{#if verificationNotes}}
  - Admin's Verification Notes: {{{verificationNotes}}}
  
  When including verification notes, smoothly integrate them into the summary. For example, instead of saying "Admin noted...", say "Upon verification, it was confirmed that...".
  {{/if}}

  Produce a final summary in paragraph form.
  `,
});

const summarizeIncidentReportFlow = ai.defineFlow(
  {
    name: 'summarizeIncidentReportFlow',
    inputSchema: SummarizeIncidentReportInputSchema,
    outputSchema: SummarizeIncidentReportOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
