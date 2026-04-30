/**
 * Google Drive uploader using a service account.
 *
 * Folder structure created automatically:
 *   <ROOT>/<ClientName>/<Year>/<Month>/<Platform>/<Keyword>/
 *
 * Set GOOGLE_SERVICE_ACCOUNT_JSON and GOOGLE_DRIVE_ROOT_FOLDER_ID in .env
 * to enable Drive uploads.  If either is empty, upload is skipped silently.
 */

import fs from 'fs'
import { google } from 'googleapis'
import type { drive_v3 } from 'googleapis'

type DriveClient = drive_v3.Drive

function getDriveClient(): DriveClient | null {
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  if (!saJson) return null

  try {
    const credentials = JSON.parse(saJson)
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/drive'],
    })
    return google.drive({ version: 'v3', auth })
  } catch {
    console.error('[Drive] Failed to parse service account JSON')
    return null
  }
}

async function getOrCreateFolder(
  drive: DriveClient,
  name: string,
  parentId: string,
): Promise<string> {
  // Check if folder already exists
  const res = await drive.files.list({
    q: `name='${name}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`,
    fields: 'files(id)',
    spaces: 'drive',
  })

  if (res.data.files && res.data.files.length > 0) {
    return res.data.files[0].id!
  }

  // Create folder
  const created = await drive.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    },
    fields: 'id',
  })

  return created.data.id!
}

async function ensureFolderPath(
  drive: DriveClient,
  parts: string[],
  rootId: string,
): Promise<string> {
  let parentId = rootId
  for (const part of parts) {
    parentId = await getOrCreateFolder(drive, part, parentId)
  }
  return parentId
}

async function uploadFile(
  drive: DriveClient,
  filePath: string,
  mimeType: string,
  folderId: string,
): Promise<string> {
  const name = filePath.split('/').pop()!
  const res = await drive.files.create({
    requestBody: { name, parents: [folderId] },
    media: { mimeType, body: fs.createReadStream(filePath) },
    fields: 'id,webViewLink',
  })
  return res.data.webViewLink || res.data.id || ''
}

export interface DriveUploadResult {
  folderId: string
  screenshotUrl?: string
  annotatedUrl?: string
  csvUrl?: string
  jsonUrl?: string
  pdfUrl?: string
}

export interface DriveUploadOptions {
  clientName: string
  platform: string
  keyword: string
  screenshotPath?: string
  annotatedPath?: string
  csvPath?: string
  jsonPath?: string
  pdfPath?: string
}

export async function uploadToDrive(opts: DriveUploadOptions): Promise<DriveUploadResult | null> {
  const rootFolderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID
  if (!rootFolderId) return null

  const drive = getDriveClient()
  if (!drive) return null

  const now = new Date()
  const year = String(now.getFullYear())
  const month = String(now.getMonth() + 1).padStart(2, '0')
  // Sanitise keyword for use as folder name
  const kwFolder = opts.keyword.replace(/[/\\:*?"<>|]/g, '_').slice(0, 60)

  const folderId = await ensureFolderPath(
    drive,
    [opts.clientName, year, month, opts.platform, kwFolder],
    rootFolderId,
  )

  const result: DriveUploadResult = { folderId }

  try {
    if (opts.screenshotPath && fs.existsSync(opts.screenshotPath)) {
      result.screenshotUrl = await uploadFile(drive, opts.screenshotPath, 'image/png', folderId)
    }
    if (opts.annotatedPath && fs.existsSync(opts.annotatedPath)) {
      result.annotatedUrl = await uploadFile(drive, opts.annotatedPath, 'image/png', folderId)
    }
    if (opts.csvPath && fs.existsSync(opts.csvPath)) {
      result.csvUrl = await uploadFile(drive, opts.csvPath, 'text/csv', folderId)
    }
    if (opts.jsonPath && fs.existsSync(opts.jsonPath)) {
      result.jsonUrl = await uploadFile(drive, opts.jsonPath, 'application/json', folderId)
    }
    if (opts.pdfPath && fs.existsSync(opts.pdfPath)) {
      result.pdfUrl = await uploadFile(drive, opts.pdfPath, 'application/pdf', folderId)
    }
  } catch (err) {
    console.error('[Drive] Upload error:', err)
  }

  return result
}
