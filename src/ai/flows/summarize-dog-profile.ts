
'use server';

/**
 * @fileOverview An AI agent for summarizing a single dog's profile.
 *
 * - summarizeDogProfile - A function that provides an AI-powered summary and care tips for a dog.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeDogProfileInputSchema = z.object({
  name: z.string(),
  breed: z.string(),
  age: z.number(),
  isVaccinated: z.boolean(),
  vaccinationCount: z.number(),
});

const SummarizeDogProfileOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      'A friendly, one-paragraph summary of the dog. Start with the name, mention the breed and age. Example: "Max is a wonderful 3-year-old Aspin..."'
    ),
  healthStatus: z
    .string()
    .describe(
      'A short, one-sentence statement about the dog\'s health, focusing on vaccination. Example: "He is up-to-date with his vaccinations, which is great for his health."'
    ),
  careTips: z
    .string()
    .describe(
      'A bulleted list of 2-3 general care tips relevant to the dog\'s breed and age. For Aspins, give general advice. For specific breeds, mention something unique to them. Each tip MUST be a separate bullet point starting with a hyphen. Example: "- Regular walks are great for Aspins to stay active.\n- Keep his diet consistent to maintain a healthy weight."'
    ),
});

export type SummarizeDogProfileInput = z.infer<typeof SummarizeDogProfileInputSchema>;
export type SummarizeDogProfileOutput = z.infer<typeof SummarizeDogProfileOutputSchema>;

export async function summarizeDogProfile(
  input: SummarizeDogProfileInput
): Promise<SummarizeDogProfileOutput> {
  try {
    const result = await summarizeDogProfileFlow(input);
    return result;
  } catch (error) {
    console.error("summarizeDogProfile failed:", error);
    // Return a graceful fallback response
    return {
      summary: `Could not generate an AI summary for ${input.name} at this time.`,
      healthStatus: "The AI model may be temporarily unavailable.",
      careTips: "- Please try again later."
    };
  }
}

const PROMPT = `
You are a friendly and knowledgeable Veterinary Assistant AI.
Your task is to create a profile summary for a dog owner about their pet.
Analyze the provided data and generate a summary, a health status sentence, and a few care tips.
The output MUST be a valid JSON object with the keys "summary", "healthStatus", and "careTips".

**Instructions:**

1.  **Summary:** Write a single, warm paragraph. Start with the dog's name, then mention its age and breed.
2.  **Health Status:** Write one sentence about its vaccination status. If vaccinated, praise the owner. If not, state it neutrally.
3.  **Care Tips:** Provide 2-3 bullet points of general advice.
    *   If the breed is "Aspin" or a general mixed breed, give general dog care tips (exercise, diet, grooming).
    *   If a specific breed is mentioned (e.g., "Shih Tzu", "Labrador Retriever"), provide one tip specific to that breed's known needs (e.g., grooming for Shih Tzus, exercise for Labradors).
    *   Each tip must be a new bullet point starting with a hyphen (-).

Here is the data for the dog:
- Name: {{name}}
- Breed: {{breed}}
- Age: {{age}}
- Vaccinated: {{isVaccinated}}
- Number of Vaccination Records: {{vaccinationCount}}
`;

const summarizeDogProfileFlow = ai.defineFlow(
  {
    name: 'summarizeDogProfileFlow',
    inputSchema: SummarizeDogProfileInputSchema,
    outputSchema: SummarizeDogProfileOutputSchema,
  },
  async input => {
    const prompt = ai.definePrompt({
      name: 'summarizeDogProfilePrompt',
      input: { schema: SummarizeDogProfileInputSchema },
      output: { schema: SummarizeDogProfileOutputSchema },
      prompt: PROMPT,
    });

    const {output} = await prompt(input);
    return output!;
  }
);
