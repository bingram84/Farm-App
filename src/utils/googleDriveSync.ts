/**
 * Google Drive Integration Utility for QK Farm Management
 * Provides file listing, farm backup upload, folder creation, and export.
 */
import { reportError } from './errorReporting';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

/**
 * List files in user's Google Drive created or managed by QK Farm Management
 */
export const listDriveFiles = async (accessToken: string): Promise<DriveFileItem[]> => {
  try {
    const query = encodeURIComponent("trashed = false and name contains 'QK_Farm'");
    const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType,createdTime,modifiedTime,webViewLink,size)&pageSize=20&orderBy=modifiedTime%20desc`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Google Drive API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    return data.files || [];
  } catch (error) {
    console.error('Error listing Google Drive files:', error);
    reportError(error, 'third_party', 'google-drive-list-files');
    throw error;
  }
};

/**
 * Upload a file (JSON backup, CSV, or Text document) directly to Google Drive
 */
export const uploadFileToGoogleDrive = async (
  accessToken: string,
  fileName: string,
  fileContent: string,
  mimeType: string = 'text/plain'
): Promise<DriveFileItem> => {
  try {
    const metadata = {
      name: fileName,
      mimeType,
      description: 'Exported data from QK Farm Management',
    };

    const boundary = 'qk_farm_boundary_314159';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const multipartRequestBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      `Content-Type: ${mimeType}\r\n\r\n` +
      fileContent +
      closeDelimiter;

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartRequestBody,
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to upload to Google Drive: ${errText}`);
    }

    return await res.json();
  } catch (error) {
    console.error('Google Drive Upload Error:', error);
    reportError(error, 'third_party', 'google-drive-upload');
    throw error;
  }
};

/**
 * Delete a file from Google Drive with mandatory user confirmation
 */
export const deleteGoogleDriveFile = async (
  accessToken: string,
  fileId: string,
  fileName: string
): Promise<boolean> => {
  const confirmed = window.confirm(
    `Are you sure you want to delete '${fileName}' from your Google Drive? This action cannot be undone.`
  );
  if (!confirmed) return false;

  try {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok && res.status !== 204) {
      const errText = await res.text();
      throw new Error(`Failed to delete file from Google Drive: ${errText}`);
    }

    return true;
  } catch (error) {
    console.error('Delete Google Drive File Error:', error);
    reportError(error, 'third_party', 'google-drive-delete');
    throw error;
  }
};
