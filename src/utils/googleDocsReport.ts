/**
 * Google Docs Report Generator Utility for QK Farm Management
 * Uses Google Docs REST API to create and format printable farm reports.
 */

import { Animal, HarvestYield, AnimalHarvest, MedicalRecord, GrazingRotation } from '../types/farm';
import { reportError } from './errorReporting';

async function fetchGoogleDocs(
  url: string,
  options: RequestInit,
  operation: string
): Promise<Response> {
  try {
    const response = await fetch(url, options);
    if (!response.ok) {
      reportError(
        new Error('Google Docs API request failed'),
        'third_party',
        operation,
        String(response.status)
      );
    }
    return response;
  } catch (error) {
    reportError(error, 'third_party', operation);
    throw error;
  }
}

export interface ReportOptions {
  title: string;
  type: 'executive' | 'livestock' | 'medical' | 'harvest' | 'grazing';
  animals: Animal[];
  harvests: HarvestYield[];
  animalHarvests: AnimalHarvest[];
  medicals: MedicalRecord[];
  rotations: GrazingRotation[];
}

export interface GeneratedDocResult {
  documentId: string;
  docUrl: string;
  printUrl: string;
  title: string;
}

/**
 * Creates a new formatted Google Doc report for the farm
 */
export async function createGoogleDocReport(
  accessToken: string,
  options: ReportOptions
): Promise<GeneratedDocResult> {
  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const docTitle = `QK Farm Management - ${options.title} (${new Date().toLocaleDateString()})`;

  // 1. Create blank document via Google Docs API
  const createRes = await fetchGoogleDocs('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: docTitle,
    }),
  }, 'google-doc-create');

  if (!createRes.ok) {
    const errData = await createRes.json().catch(() => ({}));
    throw new Error(
      errData.error?.message || `Failed to create Google Doc: ${createRes.statusText}`
    );
  }

  const docData = await createRes.json();
  const documentId = docData.documentId;

  // 2. Build report body text
  const contentText = buildReportTextContent(options, dateStr);

  // 3. Send batchUpdate to insert text
  const updateRes = await fetchGoogleDocs(
    `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: contentText,
            },
          },
        ],
      }),
    },
    'google-doc-update'
  );

  if (!updateRes.ok) {
    console.warn('Batch update text insertion notice.');
  }

  const docUrl = `https://docs.google.com/document/d/${documentId}/edit`;
  const printUrl = `https://docs.google.com/document/d/${documentId}/print`;

  return {
    documentId,
    docUrl,
    printUrl,
    title: docTitle,
  };
}

/**
 * Generates structured, clean text layout for the document body
 */
function buildReportTextContent(options: ReportOptions, dateStr: string): string {
  const lines: string[] = [];

  lines.push(`================================================================`);
  lines.push(`               QK FARM MANAGEMENT - PRINTABLE REPORT             `);
  lines.push(`================================================================`);
  lines.push(`Report Type: ${options.title}`);
  lines.push(`Generated On: ${dateStr}`);
  lines.push(`Farm Name: QK Farm & Livestock Operations`);
  lines.push(`================================================================\n`);

  // Section 1: Executive Summary Metrics
  lines.push(`1. EXECUTIVE SUMMARY & HERD METRICS`);
  lines.push(`----------------------------------------------------------------`);
  lines.push(`• Total Active Livestock: ${options.animals.filter(a => a.status === 'Active').length} head`);
  lines.push(`• Medical Records Logged: ${options.medicals.length}`);
  lines.push(`• Crop Harvest Logs: ${options.harvests.length}`);
  lines.push(`• Wool/Fiber Shearing Logs: ${options.animalHarvests.length}`);
  lines.push(`----------------------------------------------------------------\n`);

  // Section 2: Livestock Roster (if applicable)
  if (options.type === 'executive' || options.type === 'livestock') {
    lines.push(`2. LIVESTOCK ROSTER & PEDIGREE INDEX`);
    lines.push(`----------------------------------------------------------------`);
    if (options.animals.length === 0) {
      lines.push(`(No animals currently recorded)`);
    } else {
      options.animals.forEach((a, idx) => {
        const damInfo = a.damTag ? ` | Dam: #${a.damTag}` : '';
        const sireInfo = a.sireTag ? ` | Sire: #${a.sireTag}` : '';
        const wInfo = a.currentWeightLbs ? ` | Wt: ${a.currentWeightLbs} lbs` : '';
        lines.push(
          `${idx + 1}. [Tag #${a.tagNumber}] ${a.name ? `"${a.name}" ` : ''}- ${a.breed} (${a.species})`
        );
        lines.push(
          `   Status: ${a.status} | Sex: ${a.sex} | Pasture: ${a.pasture || 'Main Pasture'}${wInfo}${damInfo}${sireInfo}`
        );
        if (a.notes) lines.push(`   Notes: ${a.notes}`);
        lines.push(``);
      });
    }
    lines.push(`----------------------------------------------------------------\n`);
  }

  // Section 3: Medical & Healthcare Log
  if (options.type === 'executive' || options.type === 'medical') {
    lines.push(`3. MEDICAL & HEALTHCARE RECORD LOG`);
    lines.push(`----------------------------------------------------------------`);
    if (options.medicals.length === 0) {
      lines.push(`(No medical records found)`);
    } else {
      options.medicals.forEach((m, idx) => {
        const withdraw = m.withdrawalDays
          ? ` | ${m.withdrawalDays} Day Withdrawal`
          : '';
        lines.push(
          `${idx + 1}. Date: ${m.date} | Tag: #${m.animalTag} | Type: ${m.type} - ${m.title}`
        );
        lines.push(
          `   Dosage: ${m.dosage || 'N/A'} | Administered By: ${m.administeredBy || 'Staff'}${withdraw}`
        );
        if (m.notes) lines.push(`   Notes: ${m.notes}`);
        lines.push(``);
      });
    }
    lines.push(`----------------------------------------------------------------\n`);
  }

  // Section 4: Harvest & Production Logs
  if (options.type === 'executive' || options.type === 'harvest') {
    lines.push(`4. CROP HARVEST & ANIMAL FIBER PRODUCTION LOG`);
    lines.push(`----------------------------------------------------------------`);
    lines.push(`A. Field Crop Harvests:`);
    if (options.harvests.length === 0) {
      lines.push(`   (No crop harvests recorded)`);
    } else {
      options.harvests.forEach((h, idx) => {
        lines.push(
          `   ${idx + 1}. Date: ${h.date} | Crop: ${h.cropName} | Field: ${h.fieldName}`
        );
        lines.push(
          `      Yield: ${h.totalYield} ${h.yieldUnit} | Quality Rating: ${h.qualityGrade || 'Standard'}`
        );
        if (h.notes) lines.push(`      Notes: ${h.notes}`);
      });
    }

    lines.push(`\nB. Wool & Fiber Shearing Harvests:`);
    if (options.animalHarvests.length === 0) {
      lines.push(`   (No fiber shearings recorded)`);
    } else {
      options.animalHarvests.forEach((sh, idx) => {
        lines.push(
          `   ${idx + 1}. Date: ${sh.date} | Animal Tag: #${sh.animalTag} | Type: ${sh.harvestType}`
        );
        lines.push(
          `      Weight: ${sh.weightLbs} lbs | Staple: ${sh.stapleLengthInches ? `${sh.stapleLengthInches}"` : 'N/A'} | Quality: ${sh.quality || 'Fine'}`
        );
        if (sh.notes) lines.push(`      Notes: ${sh.notes}`);
      });
    }
    lines.push(`----------------------------------------------------------------\n`);
  }

  // Section 5: Rotational Grazing
  if (options.type === 'executive' || options.type === 'grazing') {
    lines.push(`5. ROTATIONAL GRAZING & PASTURE ROTATION SCHEDULE`);
    lines.push(`----------------------------------------------------------------`);
    if (options.rotations.length === 0) {
      lines.push(`(No grazing rotations logged)`);
    } else {
      options.rotations.forEach((r, idx) => {
        lines.push(
          `${idx + 1}. Date Window: ${r.startDate} to ${r.endDate} | Pasture: ${r.pastureName} | Herd: ${r.groupName}`
        );
        lines.push(
          `   Status: ${r.status} | Head Count: ${r.headCount}`
        );
        if (r.notes) lines.push(`   Notes: ${r.notes}`);
        lines.push(``);
      });
    }
    lines.push(`----------------------------------------------------------------\n`);
  }

  lines.push(`================================================================`);
  lines.push(`End of Official QK Farm Management Report. Printed for recordkeeping.`);
  lines.push(`================================================================`);

  return lines.join('\n');
}
