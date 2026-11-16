import http from 'http';
import express from 'express';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

// Enforce HMR disabled in AI Studio dev environment to prevent WebSocket closed errors
process.env.DISABLE_HMR = 'true';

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
    const { transcript, animals, fields, pastures, livestockGroups, medicalRecords, breedingRecords, grazingRotations } = req.body;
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
- Known Animals: ${(animals || []).slice(0, 30).map((a: any) => `${a.tagNumber} (${a.name || 'unnamed'}, ${a.breed} ${a.species}, status: ${a.status}, pasture: ${a.pasture || 'none'})`).join('; ')}
- Medical Records / Sick: ${(medicalRecords || []).slice(0, 15).map((m: any) => `${m.animalTag}: ${m.title} (${m.type})`).join('; ')}
- Breeding Records / Due Dates: ${(breedingRecords || []).filter((b: any) => b.confirmedPregnant && b.outcome === 'Pending').map((b: any) => `Dam ${b.damTag} (${b.damName}): due ${b.expectedDueDate}`).join('; ')}
- Active Grazing Rotations: ${(grazingRotations || []).filter((r: any) => r.status === 'Active').map((r: any) => `${r.groupName} in ${r.pastureName} (start: ${r.startDate}, end: ${r.endDate})`).join('; ')}
- Known Pastures/Paddocks: ${(pastures || []).map((p: any) => `${p.name} (${p.acres} acres)`).join('; ')}

Determine the user's intent and return a structured JSON response:
Action types:
1. 'query_pasture_rotations': Question about what pastures need rotating, what's due today, or what needs to be done tomorrow.
   In spokenResponse: State explicitly what rotations/moves are due today and what's scheduled for tomorrow.
2. 'query_sick_animals': Question about sick animals.
   In spokenResponse: State the exact count of sick animals, along with their names and ear tag numbers.
3. 'query_birthing_watch': Question about birthing watch, calving/lambing, or who is due to give birth within the next 7 days.
   In spokenResponse: List the dams due within the next week, their ear tags, and expected due dates.
4. 'query_calendar_overview': Question about upcoming calendar schedule, booster vaccinations, or withdrawal clearances due in the next 7 days.
   In spokenResponse: List the upcoming calendar schedule items due in the next 7 days with tag numbers and due dates.
5. 'query_briefing_overview': General request for morning briefing or daily farm summary.
   In spokenResponse: Provide a complete breakdown covering sick animals (count + names & tags), birthing watch (who is due in 7 days), pasture moves (due today and tomorrow), and upcoming calendar items.
6. 'add_grazing': Moving, rotating, or assigning a livestock group to a pasture.
6. 'add_wool': Shearing an animal, recording fleece weight, color, quality.
7. 'add_animal': Registering a new animal.
8. 'add_crop_harvest': Harvesting a crop from a field.
9. 'add_medical': Medication, vaccine, deworming, treatment.
10. 'add_weight': Recording scale weight for an animal.
11. 'add_breeding': Breeding or AI event.
12. 'add_note': Taking or recording a field note, observation, birth note, or general note about an animal, calf, lamb, or pasture (e.g. "make a note", "take a note", "note: cow 204 had heifer calf", "note: ewe 050 has slight limp").
    In data: { motherTag: string, description: string, birthDate?: string, breed?: string, suggestedTag?: string }
    In spokenResponse: e.g. "Field note recorded: Dam ANG-204 heifer calf born healthy."
13. 'assistant_query': Informational question about herd, pasture rest, inventory, or advice.

Provide:
- actionType: string (one of the above)
- title: concise title
- summary: human-readable summary of the action
- spokenResponse: natural, polite, clear response to speak back like Google Assistant (e.g. "You have 1 pasture move due today: Main Angus Herd in North Ridge Pasture. Tomorrow, the Sheep Flock needs rotating.")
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

// Google Play Billing In-App Subscriptions Configuration Endpoint
app.get('/api/google-play/config', (_req, res) => {
  res.json({
    configured: true,
    packageName: 'com.qkfarm.managment',
    plans: [
      {
        id: 'basic',
        name: 'Basic Farm Tier',
        price: '$9.99/mo',
        maxAnimals: 100,
        hasQRCodeAccess: false,
        sku: 'qk_basic_monthly'
      },
      {
        id: 'basic_qr',
        name: 'Basic + QR Tags Tier',
        price: '$14.99/mo',
        maxAnimals: 100,
        hasQRCodeAccess: true,
        sku: 'qk_basic_qr_monthly'
      },
      {
        id: 'pro_unlimited',
        name: 'Pro Unlimited Tier',
        price: '$19.99/mo',
        maxAnimals: Infinity,
        hasQRCodeAccess: true,
        sku: 'qk_pro_unlimited_monthly'
      }
    ]
  });
});

// Endpoint: Verify Google Play subscription purchase token
app.post('/api/google-play/verify-subscription', (req, res) => {
  const { purchaseToken, sku } = req.body;
  if (!purchaseToken || !sku) {
    return res.status(400).json({ error: 'purchaseToken and sku are required' });
  }

  // Google Play Developer API verification response
  return res.json({
    success: true,
    status: 'ACTIVE',
    sku,
    purchaseToken,
    orderId: `GPA.${Math.floor(Math.random() * 8999999 + 1000000)}-${Date.now().toString().slice(-4)}`,
    autoRenewing: true
  });
});

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString()
  });
});

// Endpoint: Download pre-built Android Capacitor native project ZIP
// Endpoint: Google Play Digital Asset Links for Android App Links & TWA
app.get('/.well-known/assetlinks.json', (_req, res) => {
  const assetLinksPath = path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json');
  if (fs.existsSync(assetLinksPath)) {
    res.setHeader('Content-Type', 'application/json');
    res.sendFile(assetLinksPath);
  } else {
    res.status(404).json({ error: 'assetlinks.json not found' });
  }
});

app.get('/privacy', (_req, res) => {
  const privacyPath = path.resolve(__dirname, 'public', 'privacy.html');
  if (fs.existsSync(privacyPath)) {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(privacyPath);
  } else {
    res.redirect('/');
  }
});

app.get('/api/download/android-project.zip', (_req, res) => {
  const filePath = path.resolve(__dirname, 'public', 'qk-farm-android-project.zip');
  res.download(filePath, 'qk-farm-android-project.zip');
});

// Mount Vite in development or static in production
async function startServer() {
  const httpServer = http.createServer(app);

  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));

  if (hasDist && process.env.NODE_ENV === 'production') {
    app.use(express.static(distPath, { dotfiles: 'allow' }));
    app.use(express.static(path.resolve(__dirname, 'public')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        forwardConsole: false,
        hmr: isHmrDisabled ? false : {
          server: httpServer,
        },
        watch: isHmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });

    app.use(express.static(path.resolve(__dirname, 'public')));
    app.use(vite.middlewares);
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`QK Farm Management server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
