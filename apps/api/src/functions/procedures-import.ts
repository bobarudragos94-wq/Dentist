import { createAuthHandler, json, AuthenticatedEvent } from '../middleware/handler';
import { queryOne } from '../lib/db';
import { parseCsv, parseCsvRow, CsvImportResult } from '@dentist/shared';

export const handler = createAuthHandler({
  POST: async (event) => {
    const { dentistId } = event as AuthenticatedEvent;
    const csvContent = event.body || '';

    if (!csvContent.trim()) {
      return json(400, { success: false, error: 'CSV content is empty' });
    }

    const { headers, rows } = parseCsv(csvContent);
    const requiredHeaders = ['name', 'duration_minutes', 'price_ron'];
    const missing = requiredHeaders.filter(h => !headers.includes(h));
    if (missing.length > 0) {
      return json(400, { success: false, error: `Missing headers: ${missing.join(', ')}` });
    }

    const result: CsvImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const parsed = parseCsvRow(rows[i]);
      if (parsed.error) {
        result.skipped++;
        result.errors.push({ row: i + 2, reason: parsed.error });
        continue;
      }

      const { name, duration_minutes, price_ron } = parsed.data!;

      const existing = await queryOne(
        'SELECT id FROM procedures WHERE dentist_id = $1 AND LOWER(name) = LOWER($2)',
        [dentistId, name]
      );

      if (existing) {
        await queryOne(
          'UPDATE procedures SET duration_minutes = $1, price_ron = $2, updated_at = NOW() WHERE id = $3 RETURNING id',
          [duration_minutes, price_ron, existing.id]
        );
        result.updated++;
      } else {
        await queryOne(
          'INSERT INTO procedures (dentist_id, name, duration_minutes, price_ron) VALUES ($1, $2, $3, $4) RETURNING id',
          [dentistId, name, duration_minutes, price_ron]
        );
        result.created++;
      }
    }

    return json(200, { success: true, data: result });
  },
});
