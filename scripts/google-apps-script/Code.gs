/**
 * Natalia Belkin Family Archive — Private Submission Receiver (Google Apps Script Web App)
 *
 * Deploy as Web App:
 *   - Execute as: Me (your Google account)
 *   - Who has access: Anyone
 *
 * Features:
 *   - Fast (~1-2s) reliable submission handling with zero CORS preflight issues (text/plain JSON).
 *   - Supports large multi-file uploads (up to 25 MB per file) stored in a PRIVATE Google Drive
 *     folder ("Natalia Belkin Archive — Submissions/<submissionId>/").
 *   - Sends a structured email to your own Gmail with all submission details, Drive folder/file
 *     links, and direct email attachments for smaller files (<= 8 MB total).
 *   - Automatically labels the email under "Natalia Belkin Archive" and archives it out of Inbox.
 */

const ROOT_DRIVE_FOLDER_NAME = 'Natalia Belkin Archive — Submissions';
const GMAIL_FOLDER_LABEL = 'Natalia Belkin Archive';
const EMAIL_SUBJECT = '[Natalia Belkin Archive] New Family Submission';
const MAX_SINGLE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file
const MAX_DIRECT_ATTACH_TOTAL_BYTES = 8 * 1024 * 1024; // attach directly if <= 8 MB total
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp|gif|pdf|docx?|txt|rtf|odt)$/i;

function doGet() {
  return jsonResponse({ ok: true, service: 'natalia-belkin-archive-receiver' });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty request body' });
    }
    const payload = JSON.parse(e.postData.contents);

    // Honeypot anti-spam trap (silently accept and drop bots)
    if (payload.honey && String(payload.honey).trim() !== '') {
      return jsonResponse({ ok: true, ignored: true });
    }

    const action = payload.action || 'submit';
    if (action === 'uploadFile') {
      return handleFileUpload(payload);
    }
    if (action === 'submit') {
      return handleSubmit(payload);
    }
    return jsonResponse({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function handleFileUpload(payload) {
  const submissionId = sanitizeId(payload.submissionId);
  const rawName = String(payload.filename || 'file').trim();
  const safeName = sanitizeFilename(rawName);
  if (!ALLOWED_EXT_RE.test(safeName)) {
    return jsonResponse({ ok: false, error: 'Unsupported file type: ' + safeName });
  }
  const base64 = String(payload.dataBase64 || '');
  if (!base64) {
    return jsonResponse({ ok: false, error: 'Missing file data' });
  }
  const bytes = Utilities.base64Decode(base64);
  if (bytes.length > MAX_SINGLE_FILE_BYTES) {
    return jsonResponse({ ok: false, error: 'File exceeds 25 MB limit' });
  }

  const mimeType = String(payload.mimeType || 'application/octet-stream');
  const folder = getOrCreateSubmissionFolder(submissionId);
  const blob = Utilities.newBlob(bytes, mimeType, safeName);
  const file = folder.createFile(blob);

  // Keep files strictly private to your Google account (never public)
  file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);

  return jsonResponse({
    ok: true,
    submissionId: submissionId,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    folderId: folder.getId(),
    folderUrl: folder.getUrl(),
    name: safeName,
    size: bytes.length,
  });
}

function handleSubmit(payload) {
  const submissionId = sanitizeId(payload.submissionId);
  const contributorName = String(payload.contributor_name || '').trim().slice(0, 140);
  const contributorRelation = String(payload.contributor_relation || '').trim().slice(0, 140);
  const submissionType = String(payload.submission_type || 'note').trim().slice(0, 60);
  const targetSubject = String(payload.target_subject || '').trim().slice(0, 200);
  const targetPersonId = String(payload.target_person_id || '').trim().slice(0, 40);
  const details = String(payload.details || '').trim().slice(0, 10000);
  const sourceNotes = String(payload.source_notes || '').trim().slice(0, 3000);
  const archiveLanguage = String(payload.archive_language || 'ru').trim().slice(0, 10);
  const pageContext = String(payload.page_context || '').trim().slice(0, 200);
  const submittedAt = String(payload.submitted_at || new Date().toISOString()).slice(0, 40);

  if (!contributorName || details.length < 5) {
    return jsonResponse({ ok: false, error: 'Missing required name or details' });
  }

  const uploadedFiles = Array.isArray(payload.uploadedFiles) ? payload.uploadedFiles : [];
  const folderUrl = String(payload.folderUrl || '');
  const folderId = String(payload.folderId || '');

  // Attach smaller uploaded files directly to the email (<= 8 MB total) so Gmail CLI
  // can download them directly, while ALWAYS keeping Drive links for every file.
  const directAttachments = [];
  let attachedBytes = 0;
  const verifiedFiles = [];

  for (let i = 0; i < uploadedFiles.length; i++) {
    const f = uploadedFiles[i];
    if (!f || !f.fileId) continue;
    try {
      const driveFile = DriveApp.getFileById(String(f.fileId));
      const size = driveFile.getSize();
      const entry = {
        name: driveFile.getName(),
        size: size,
        fileId: driveFile.getId(),
        url: driveFile.getUrl(),
        attachedToEmail: false,
      };
      if (attachedBytes + size <= MAX_DIRECT_ATTACH_TOTAL_BYTES) {
        directAttachments.push(driveFile.getBlob());
        attachedBytes += size;
        entry.attachedToEmail = true;
      }
      verifiedFiles.push(entry);
    } catch (err) {
      verifiedFiles.push({
        name: String(f.name || 'file'),
        fileId: String(f.fileId),
        url: String(f.fileUrl || ''),
        error: 'Could not read file from Drive',
      });
    }
  }

  const lines = [
    'New submission received for the Natalia Belkin Family Archive.',
    '',
    'Submission ID: ' + submissionId,
    'Submitted At: ' + submittedAt,
    'Archive Language: ' + archiveLanguage,
    'Contributor Name: ' + contributorName,
    'Relationship: ' + (contributorRelation || '(not provided)'),
    'Submission Type: ' + submissionType,
    'Target Subject: ' + (targetSubject || '(none)'),
    'Target Person ID: ' + (targetPersonId || '(none)'),
    'Page Context: ' + (pageContext || '(none)'),
    '',
    '=== DETAILS ===',
    details,
    '',
    '=== SOURCE NOTES ===',
    sourceNotes || '(none)',
    '',
  ];

  if (verifiedFiles.length > 0) {
    lines.push('=== UPLOADED FILES (PRIVATE GOOGLE DRIVE) ===');
    if (folderUrl) lines.push('Drive Folder: ' + folderUrl + (folderId ? ' (ID: ' + folderId + ')' : ''));
    verifiedFiles.forEach(function (vf, idx) {
      lines.push(
        (idx + 1) + '. ' + vf.name +
        ' (' + Math.round((vf.size || 0) / 1024) + ' KB)' +
        (vf.attachedToEmail ? ' [also attached to email]' : ' [Drive only — large file]') +
        '\n   Drive File ID: ' + vf.fileId +
        '\n   Drive Link: ' + vf.url
      );
    });
    lines.push('');
  } else {
    lines.push('=== UPLOADED FILES ===', '(none)', '');
  }

  const ownerEmail = Session.getEffectiveUser().getEmail();
  const mailOptions = {
    name: 'Natalia Belkin Family Archive',
  };
  if (directAttachments.length > 0) {
    mailOptions.attachments = directAttachments;
  }

  GmailApp.sendEmail(ownerEmail, EMAIL_SUBJECT, lines.join('\n'), mailOptions);

  // Automatically file the new email under "Natalia Belkin Archive" and archive out of Inbox
  try {
    Utilities.sleep(1500);
    const label = GmailApp.getUserLabelByName(GMAIL_FOLDER_LABEL) || GmailApp.createLabel(GMAIL_FOLDER_LABEL);
    const threads = GmailApp.search('subject:"' + EMAIL_SUBJECT + '" "' + submissionId + '"', 0, 3);
    for (let t = 0; t < threads.length; t++) {
      threads[t].addLabel(label);
      threads[t].moveToArchive();
    }
  } catch (labelErr) {
    // Non-fatal: email was still delivered successfully
  }

  return jsonResponse({
    ok: true,
    submissionId: submissionId,
    filesCount: verifiedFiles.length,
  });
}

function getOrCreateSubmissionFolder(submissionId) {
  let root;
  const rootIter = DriveApp.getFoldersByName(ROOT_DRIVE_FOLDER_NAME);
  if (rootIter.hasNext()) {
    root = rootIter.next();
  } else {
    root = DriveApp.createFolder(ROOT_DRIVE_FOLDER_NAME);
    root.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  }
  const subIter = root.getFoldersByName(submissionId);
  if (subIter.hasNext()) return subIter.next();
  const sub = root.createFolder(submissionId);
  sub.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return sub;
}

function sanitizeId(raw) {
  const clean = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return clean || ('sub-' + new Date().getTime());
}

function sanitizeFilename(name) {
  const base = String(name || 'file').replace(/^.*[\\/]/, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return base || 'upload.bin';
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
