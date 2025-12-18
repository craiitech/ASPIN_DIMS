
'use server';
/**
 * @fileOverview An AI agent for summarizing software quality evaluation data.
 *
 * - summarizeEvaluationData - A function that generates a comprehensive report card based on ISO 25010 evaluation responses.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const EvaluationDataSchema = z.object({
  totalResponses: z.number(),
  overallMean: z.number(),
  overallVerbalInterpretation: z.string(),
  criteriaStats: z.array(z.object({
    name: z.string(),
    mean: z.number(),
    verbalInterpretation: z.string(),
  })),
  allFeedback: z.array(z.object({
    overallFeedback: z.string(),
    rating: z.number(),
  })).optional(),
});

const EvaluationSummaryOutputSchema = z.object({
  executiveSummary: z.string().describe(
    'A one-paragraph executive summary of the overall software quality, referencing the overall mean score and its verbal interpretation.'
  ),
  strengths: z.array(z.string()).describe(
    'A list of the top 3 highest-rated quality criteria, including their mean score and interpretation. Example: "Usability (4.50 - Very High Quality)".'
  ),
  areasForImprovement: z.array(z.string()).describe(
    'A list of the top 3 lowest-rated quality criteria, including their mean score and interpretation. Example: "Performance (3.20 - Moderate Quality)".'
  ),
  actionableInsights: z.string().describe(
    'A bulleted list of 2-4 actionable insights derived from the qualitative feedback comments. Synthesize common themes from the comments and suggest specific improvements.'
  ),
});

export type EvaluationData = z.infer<typeof EvaluationDataSchema>;
export type EvaluationSummaryOutput = z.infer<typeof EvaluationSummaryOutputSchema>;

export async function summarizeEvaluationData(
  input: EvaluationData
): Promise<EvaluationSummaryOutput> {
  return summarizeEvaluationDataFlow(input);
}


const PROMPT = `
You are an expert Software Quality Analyst AI specializing in the ISO 25010 standard.
Your task is to analyze the provided software evaluation data for the ASPIN DIMS application and generate a comprehensive "Software Quality Report Card".

The data includes overall metrics, statistics for eight specific quality criteria, and raw user comments.

**Instructions:**

1.  **Executive Summary:** Write a concise, one-paragraph summary of the application's overall software quality. Start by stating the total number of responses. Mention the overall mean score and its verbal interpretation. Conclude with a general statement about the application's performance based on the data.

2.  **Strengths:** Identify the **top 3 highest-rated** quality criteria from the 'criteriaStats' data. List them as an array of strings. For each item, format it as: "Criterion Name (Mean Score - Verbal Interpretation)".
    *Example: ["Usability (4.75 - Very High Quality)", "Reliability (4.60 - High Quality)"]*

3.  **Areas for Improvement:** Identify the **top 3 lowest-rated** quality criteria from the 'criteriaStats' data. List them in the same format as the strengths.
    *Example: ["Performance Efficiency (3.10 - Moderate Quality)", "Portability (3.50 - High Quality)"]*

4.  **Actionable Insights from Comments:** Analyze the 'allFeedback' array, which contains overall feedback comments from users. Synthesize this qualitative data into a bulleted list of 2-4 actionable suggestions. Focus on recurring themes or specific, constructive ideas. Do not just list the comments; interpret them.
    *   If users mention the app is slow, suggest performance optimization.
    *   If users find a feature confusing, suggest UI/UX improvements for that feature.
    *   If users request a new feature, note it as a potential addition.
    *   Start each bullet point with a hyphen (-).

The output MUST be a valid JSON object matching the specified schema.

**Here is the evaluation data:**
{{{json input}}}
`;


const summarizeEvaluationDataFlow = ai.defineFlow(
  {
    name: 'summarizeEvaluationDataFlow',
    inputSchema: EvaluationDataSchema,
    outputSchema: EvaluationSummaryOutputSchema,
  },
  async (input: EvaluationData) => {
    
    const prompt = ai.definePrompt({
        name: 'summarizeEvaluationPrompt',
        input: { schema: EvaluationDataSchema },
        output: { schema: EvaluationSummaryOutputSchema },
        prompt: PROMPT,
    });

    const {output} = await prompt(input);
    return output!;
  }
);
