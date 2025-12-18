
'use server';
/**
 * @fileOverview An AI agent for summarizing a dog owner's dashboard data.
 *
 * - summarizeDogOwnerData - A function that summarizes key metrics for a dog owner.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { DogProfile } from '@/lib/definitions';

const DogOwnerDataSchema = z.object({
    dogs: z.array(z.object({
        name: z.string(),
        isVaccinated: z.boolean(),
    })),
});

const DogOwnerSummaryOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      'A concise, bulleted list summary of the owner\'s dog portfolio. Each point should be a separate sentence. Example: - You are looking after a total of 3 dogs. - 2 of your dogs are fully vaccinated.'
    ),
  recommendations: z
    .string()
    .describe(
      'A bulleted list of 2-3 actionable recommendations for the dog owner. If there are unvaccinated dogs, the top priority should be a recommendation to get them vaccinated. Other recommendations can include regular check-ups or other general advice.'
    )
});

export type DogOwnerData = z.infer<typeof DogOwnerDataSchema>;
export type DogOwnerSummaryOutput = z.infer<typeof DogOwnerSummaryOutputSchema>;


export async function summarizeDogOwnerData(
  input: DogOwnerData
): Promise<DogOwnerSummaryOutput> {
  try {
    const result = await summarizeDogOwnerFlow(input);
    return result;
  } catch (error) {
    console.error("summarizeDogOwnerData failed:", error);
    return {
      summary: "- Could not generate AI summary at this time.",
      recommendations: "- The AI model may be temporarily unavailable.\n- Please try again later."
    }
  }
}


const PROMPT = `
You are a friendly and helpful Veterinary Assistant AI for ASPIN DIMS.
Your task is to generate a "Summary & Recommendations" for a dog owner based on the dogs they have registered.
Analyze the provided data about their dogs and provide a bulleted list for the summary and a bulleted list for the recommendations.

**Instructions:**

1.  **Summary:** Write a bulleted list summarizing the key facts. Each sentence MUST be a new bullet point.
    *   Start by stating the total number of dogs.
    *   Then, state how many of them are vaccinated.
    *   Example: "- You are doing a great job looking after your 3 dogs.\n- 2 of them are fully vaccinated!"

2.  **Recommendations:** Provide 2-3 bullet points. Each recommendation MUST be a new bullet point.
    *   **Top Priority:** If one or more dogs are marked as 'isVaccinated: false', the FIRST and MOST IMPORTANT recommendation MUST be to get them vaccinated. Name the specific dog(s) that are unvaccinated.
    *   **Other Recommendations:** Suggest other general best practices like scheduling annual check-ups, ensuring QR codes are on their collars, or maintaining a balanced diet.
    *   Keep the tone supportive and helpful.

The output MUST be a valid JSON object with the keys "summary" and "recommendations". The summary and recommendations should be single strings with each bullet point on a new line starting with a hyphen.

Here is the data on the owner's dogs:
{{{json dogs}}}
`;

const summarizeDogOwnerFlow = ai.defineFlow(
  {
    name: 'summarizeDogOwnerFlow',
    inputSchema: DogOwnerDataSchema,
    outputSchema: DogOwnerSummaryOutputSchema,
  },
  async input => {
    
    const prompt = ai.definePrompt({
        name: 'summarizeDogOwnerPrompt',
        input: { schema: DogOwnerDataSchema },
        output: { schema: DogOwnerSummaryOutputSchema },
        prompt: PROMPT,
    });

    const {output} = await prompt(input);
    return output!;
  }
);
