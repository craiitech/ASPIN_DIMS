
'use server';
/**
 * @fileOverview An AI agent for summarizing admin report data.
 *
 * - summarizeReportData - A function that summarizes a given dataset.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { SummarizeReportDataInput, SummarizeReportDataInputSchema, SummarizeReportDataOutput, SummarizeReportDataOutputSchema } from '@/lib/definitions';


export async function summarizeReportData(
  input: SummarizeReportDataInput
): Promise<SummarizeReportDataOutput> {
  return summarizeReportDataFlow(input);
}

const DOG_REPORT_PROMPT = `
You are a Data Analyst AI for ASPIN DIMS, a dog registration and incident reporting platform.
Your task is to generate a comprehensive "Decision Support Information" report based on the provided JSON data of all registered dogs.
Analyze the data and provide clear, actionable insights for the following categories ONLY. Use bullet points for lists.

1.  **Overall Summary:** A brief, high-level overview of the dog population. Mention the total number of dogs.
2.  **Registration Trends:** Analyze the 'createdAt' timestamps to identify trends. Group registrations by month and year. Describe any patterns, such as growth spikes or lulls.
3.  **Breed Distribution:** Identify the most common breeds. List the top 3-5 breeds with their counts or percentages.
4.  **Age Demographics:** Analyze the 'age' field. Provide the average age, and a breakdown of age groups (e.g., Puppies (0-1), Adults (2-7), Seniors (8+)).
5.  **Health & Safety Metrics:**
    *   **Vaccination Coverage:** Calculate the percentage of dogs with at least one vaccination record. Mention any common vaccines listed.
    *   **QR Code Status:** Calculate the percentage of dogs that have had their QR code printed ('qrCodePrinted: true'). Highlight the importance of this metric for identification.

**IMPORTANT:** Do NOT generate fields for 'userAnalysis' or 'incidentAnalysis' as the provided data is for dogs only.
`;

const OWNER_REPORT_PROMPT = `
You are a Data Analyst AI for ASPIN DIMS.
Your task is to generate a summary report based on the provided JSON data of all dog owners.
Analyze the data and provide insights into the following:

1.  **Overall Summary:** State the total number of dog owners.
2.  **User Registration Trends:** Analyze the 'createdAt' timestamps. Group registrations by month and year and describe any growth patterns.
3.  **Profile Completeness:** Analyze the provided data to determine the percentage of users who have filled out optional but important fields like 'phoneNumber' and 'address'. Explain why this is important for returning lost pets.
`;

const INCIDENT_REPORT_PROMPT = `
You are a Data Analyst AI for ASPIN DIMS.
Your task is to generate a summary report based on the provided JSON data of all incident reports.
Analyze the data and provide insights into the following:

1.  **Overall Summary:** State the total number of incidents reported.
2.  **Incident Breakdown by Type:** Provide a count and percentage for each incident type ('Lost', 'Found', 'Accident', 'Biting Incident').
3.  **Status Analysis:** Summarize the current status of incidents. How many are 'Open', 'In Progress', 'Closed', etc.?
4.  **Hotspot Locations:** Identify if there are any common locations ('location' field) where incidents are frequently reported. List the top 3 locations if any patterns exist.
`;

const VAX_REQUEST_PROMPT = `
You are a Data Analyst AI for ASPIN DIMS.
Your task is to generate a summary report based on the provided JSON data of all vaccination requests.
Analyze the data and provide insights into the following:

1.  **Overall Summary:** State the total number of requests.
2.  **Status Breakdown:** Provide a count and percentage for each status ('Pending', 'Scheduled', 'Completed', 'Cancelled').
3.  **Request Trends:** Analyze the 'requestDate' timestamps to identify any trends in when owners request vaccinations.
`;

const summarizeReportDataFlow = ai.defineFlow(
  {
    name: 'summarizeReportDataFlow',
    inputSchema: SummarizeReportDataInputSchema,
    outputSchema: SummarizeReportDataOutputSchema,
  },
  async input => {
    let instructions = '';
    switch (input.reportType) {
        case 'dogs':
            instructions = DOG_REPORT_PROMPT;
            break;
        case 'owners':
        case 'barangay_representatives':
            instructions = OWNER_REPORT_PROMPT;
            break;
        case 'incidents':
            instructions = INCIDENT_REPORT_PROMPT;
            break;
        case 'vaccination_requests':
            instructions = VAX_REQUEST_PROMPT;
            break;
        default:
            throw new Error(`Invalid report type: ${input.reportType}`);
    }

    // IMPORTANT: The prompt must be defined INSIDE the flow so it can be dynamically
    // configured with the correct instructions based on the input.
    const prompt = ai.definePrompt({
        name: 'summarizeReportDataPrompt',
        input: { schema: z.object({ data: z.string() }) },
        output: {schema: SummarizeReportDataOutputSchema},
        prompt: `
        ${instructions}

        Here is the data:
        {{{data}}}
        `,
    });

    const {output} = await prompt({ data: input.data });
    return output!;
  }
);
