
'use server';
import { config } from 'dotenv';
config();

import '@/ai/flows/dog-recognition-suggestions.ts';
import '@/ai/flows/summarize-incident-report.ts';
import '@/ai/flows/summarize-report-data.ts';
import '@/ai/flows/summarize-dashboard-data.ts';
import '@/ai/flows/summarize-dog-owner-data.ts';
import '@/ai/flows/summarize-dog-profile.ts';
import '@/ai/flows/summarize-evaluation-data.ts';
