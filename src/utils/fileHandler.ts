import Papa from 'papaparse';
import * as XLSX from '@e965/xlsx';

/**
 * Parses a CSV or TSV file into an array of objects.
 * @param file - The File object from an input element.
 * @param isTSV - Boolean indicating if the file is TSV.
 * @returns A promise that resolves to the parsed data.
 */
export const parseCSV = (file: File, isTSV: boolean = false): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    const delimiter = isTSV ? '\t' : ',';
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      delimiter: delimiter,
      complete: (results) => {
        resolve(results.data);
      },
      error: (error) => {
        reject(new Error(`CSV Parsing Error: ${error.message}`));
      },
    });
  });
};

/**
 * Parses an Excel (.xlsx, .xls) file into an array of objects.
 * @param file - The File object from an input element.
 * @returns A promise that resolves to the parsed data.
 */
export const parseExcel = (file: File): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json(worksheet);
        resolve(json);
      } catch (err) {
        reject(new Error(`Excel Parsing Error: ${err}`));
      }
    };
    reader.onerror = (err) => reject(new Error(`File Reading Error: ${err}`));
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Unified handler to detect file type and parse accordingly.
 * @param file - The File object from an input element.
 * @returns A promise that resolves to the parsed data.
 */
export const handleFileUpload = async (file: File): Promise<any[]> => {
  const fileName = file.name.toLowerCase();
  
  if (fileName.endsWith('.csv')) {
    return await parseCSV(file, false);
  } else if (fileName.endsWith('.tsv')) {
    return await parseCSV(file, true);
  } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
    return await parseExcel(file);
  } else {
    throw new Error('Unsupported file format. Please upload .csv, .tsv, or .xlsx files.');
  }
};
