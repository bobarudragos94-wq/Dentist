import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { query, queryOne } from '../lib/db';
import { uploadFile, deleteFile } from '../lib/storage';

export const handler = createAuthHandler({
  GET: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const patientId = event.queryStringParameters?.patient_id;

    if (!patientId) return json(400, { success: false, error: 'patient_id required' });

    const attachments = await query(
      'SELECT * FROM attachments WHERE dentist_id = $1 AND patient_id = $2 ORDER BY created_at DESC',
      [dentistId, patientId]
    );

    return json(200, { success: true, data: attachments });
  },
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');

    if (!body.patient_id || !body.file_name || !body.file_data) {
      return json(400, { success: false, error: 'patient_id, file_name, and file_data (base64) required' });
    }

    const buffer = Buffer.from(body.file_data, 'base64');
    const contentType = body.file_type || 'application/octet-stream';

    const { key, url } = await uploadFile(buffer, body.file_name, contentType, dentistId);

    const attachment = await queryOne(
      `INSERT INTO attachments (dentist_id, patient_id, appointment_id, file_name, file_type, file_size, storage_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [dentistId, body.patient_id, body.appointment_id || null, body.file_name, contentType, buffer.length, key]
    );

    return json(201, { success: true, data: { ...attachment, url } });
  },
  DELETE: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const body = JSON.parse(event.body || '{}');
    if (!body.id) return json(400, { success: false, error: 'Attachment ID required' });

    const attachment = await queryOne(
      'SELECT * FROM attachments WHERE id = $1 AND dentist_id = $2',
      [body.id, dentistId]
    );
    if (!attachment) return json(404, { success: false, error: 'Attachment not found' });

    await deleteFile(attachment.storage_key);
    await queryOne('DELETE FROM attachments WHERE id = $1', [body.id]);

    return json(200, { success: true, message: 'Attachment deleted' });
  },
});
