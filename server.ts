import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);

app.use(express.json());

// Initialize Gemini client on server-side
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Endpoint: Parse voice command using Gemini 3.8 Flash
app.post('/api/gemini/parse-voice', async (req, res) => {
  try {
    const { transcript, animals, fields, pastures, livestockGroups } = req.body;
    if (!transcript || typeof transcript !== 'string') {
      return res.status(400).json({ error: 'transcript is required' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'GEMINI_API_KEY not configured on server' });
    }

    const today = new Date().toISOString().split('T')[0];

    const prompt = `You are the AI farm assistant for QK Farm Management, processing voice commands triggered by "Hey Google" or field dictation.

Transcript: "${transcript}"

Current Farm Context:
- Today's Date: ${today}
- Known Animals: ${(animals || []).slice(0, 30).map((a: any) => `${a.tagNumber} (${a.name || 'unnamed'}, ${a.breed} ${a.species}, pasture: ${a.pasture || 'none'})`).join('; ')}
- Known Pastures/Paddocks: ${(pastures || []).map((p: any) => `${p.name} (id: ${p.id}, ${p.acres} acres)`).join('; ')}
- Known Livestock Groups: ${(livestockGroups || []).map((g: any) => `${g.name} (id: ${g.id}, ${g.species}, ${g.headCount} head)`).join('; ')}
- Known Crop Fields: ${(fields || []).map((f: any) => `${f.name} (id: ${f.id})`).join('; ')}

Determine the user's intent and return a structured JSON response:
Action types:
1. 'add_grazing': Moving, rotating, or assigning a livestock group to a pasture.
   Data fields: pastureId, pastureName, groupId, groupName, species, headCount, startDate (YYYY-MM-DD), endDate (YYYY-MM-DD), status ('Active' or 'Scheduled'), entryForageHeightInches (number), exitForageHeightInches (number), notes.
2. 'add_wool': Shearing an animal, recording fleece weight, color, quality.
   Data fields: animalTag, animalName, weightLbs (number), color, quality, storageLocation, pricePerLb (number), totalValue (number), date (YYYY-MM-DD), harvestType, notes.
3. 'add_animal': Registering a new animal.
   Data fields: tagNumber, name, breed, species ('Cattle'|'Sheep'|'Goat'|'Swine'|'Equine'), sex ('Female'|'Male'|'Steer'|'Wether'|'Barrow'), dateOfBirth (YYYY-MM-DD), status ('Active'), pasture, currentWeightLbs, notes.
4. 'add_crop_harvest': Harvesting a crop from a field.
   Data fields: cropName, fieldName, harvestedAcres, totalYield, yieldUnit ('Tons'|'Bushels'|'Bales'|'Lbs'), date (YYYY-MM-DD), notes.
5. 'add_medical': Medication, vaccine, deworming, treatment.
   Data fields: animalTag, title, type ('Vaccination'|'Medication'|'Deworming'|'Routine Checkup'), dosage, administeredBy, withdrawalDays (number), withdrawalEndDate (YYYY-MM-DD), date (YYYY-MM-DD), notes.
6. 'add_weight': Recording scale weight for an animal.
   Data fields: animalTag, weightLbs (number), date (YYYY-MM-DD).
7. 'add_breeding': Breeding or AI event.
   Data fields: damTag, sireTag, breedingDate (YYYY-MM-DD), method, confirmedPregnant (boolean).
8. 'assistant_query': Informational question about herd, pasture rest, inventory, or advice.
   Data fields: answer (detailed explanation).

Provide:
- actionType: string (one of the above)
- title: concise title
- summary: human-readable summary of the action
- spokenResponse: natural, polite response to speak back like Google Assistant (e.g. "Got it. Scheduled rotation of Main Angus Herd to North Ridge Pasture for 10 days.")
- confidence: number between 0.0 and 1.0
- data: object with extracted fields`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            actionType: { type: Type.STRING },
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            spokenResponse: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            data: { type: Type.OBJECT }
          },
          required: ['actionType', 'title', 'summary', 'spokenResponse', 'confidence', 'data']
        }
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json(parsed);
  } catch (err: any) {
    console.error('Gemini parse error:', err);
    return res.status(500).json({ error: err.message || 'Gemini processing failed' });
  }
});

// Endpoint: Gemini Farm Health & Advisory Assistant
app.post('/api/gemini/assistant', async (req, res) => {
  try {
    const { question, context } = req.body;
    if (!question) {
      return res.status(400).json({ error: 'question is required' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'GEMINI_API_KEY not configured on server' });
    }

    const prompt = `You are the Google Gemini intelligent farm manager advisor for QK Farm Management.
Question: "${question}"
Farm Context Summary: ${JSON.stringify(context || {})}

Provide a concise, practical, expert agricultural response suitable for audio playback and screen display. Focus on animal welfare, rotational grazing principles, pasture rest, and withdrawal safety.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    });

    return res.json({ answer: response.text });
  } catch (err: any) {
    console.error('Gemini assistant error:', err);
    return res.status(500).json({ error: err.message || 'Assistant failed' });
  }
});

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString()
  });
});

// Mount Vite in development or static in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`QK Farm Management server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
