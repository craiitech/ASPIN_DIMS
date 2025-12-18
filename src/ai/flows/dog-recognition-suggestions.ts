
'use server';

/**
 * @fileOverview Dog recognition suggestions flow.
 *
 * This flow takes an image of a dog and returns a detailed description of it.
 * It is intended to be used for identification assistance when reporting an incident.
 *
 * - suggestDogMatches - A function that handles the dog recognition process.
 * - SuggestDogMatchesInput - The input type for the suggestDogMatches function.
 * - SuggestDogMatchesOutput - The return type for the suggestDogMatches function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestDogMatchesInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      'A photo of a dog, as a data URI that must include a MIME type and use Base64 encoding. Expected format: \'data:<mimetype>;base64,<encoded_data>\'.' // prettier-ignore
    ),
});
export type SuggestDogMatchesInput = z.infer<typeof SuggestDogMatchesInputSchema>;

const SuggestDogMatchesOutputSchema = z.object({
  isDog: z.boolean().describe('Whether the image contains a dog or not.'),
  description: z
    .string()
    .describe('A detailed description of the dog in the photo, including breed, color, fur pattern, and size. If isDog is false, this should be an empty string.'),
});
export type SuggestDogMatchesOutput = z.infer<typeof SuggestDogMatchesOutputSchema>;

export async function suggestDogMatches(input: SuggestDogMatchesInput): Promise<SuggestDogMatchesOutput> {
  return suggestDogMatchesFlow(input);
}

const suggestDogMatchesPrompt = ai.definePrompt({
  name: 'suggestDogMatchesPrompt',
  input: {
    schema: SuggestDogMatchesInputSchema,
  },
  output: {schema: SuggestDogMatchesOutputSchema},
  prompt: `You are an expert Animal Recognition AI. Your task is to determine if an image contains a dog and then provide a detailed description of it.

  First, analyze the user-provided image to determine if it is a dog. Set the 'isDog' field to true or false accordingly.

  If the image is a dog, you MUST provide a detailed description of its features, including breed, color, fur pattern, and approximate size.

  If the image does not contain a dog, you MUST return 'isDog: false' and an empty string for the description.

  The output must be only the JSON object.

  USER-UPLOADED PHOTO:
  {{media url=photoDataUri}}
  `, // prettier-ignore
});

const suggestDogMatchesFlow = ai.defineFlow(
  {
    name: 'suggestDogMatchesFlow',
    inputSchema: SuggestDogMatchesInputSchema,
    outputSchema: SuggestDogMatchesOutputSchema,
  },
  async input => {
    // Call the prompt with just the user's image.
    const {output} = await suggestDogMatchesPrompt(input);
    
    // The AI now returns a description. The app can use this description
    // to perform a more targeted and secure search in the database if needed.
    return {
        isDog: output!.isDog,
        description: output!.description,
    };
  }
);
