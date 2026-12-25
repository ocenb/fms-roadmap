import { createServer as createHttpServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  QuestionnaireController,
  ValidationError,
} from '../controllers/QuestionnaireController.js';
import { RoadmapController } from '../controllers/RoadmapController.js';
import { EntryPurpose } from '../domain/EntryPurpose.js';
import { QuestionnaireNotFoundError } from '../services/RoadmapService.js';

interface SaveQuestionnairePayload {
  entryDate?: unknown;
  entryPurpose?: unknown;
  stayDurationDays?: unknown;
  hasPreviousProcedures?: unknown;
}

function parseIsoDate(raw: unknown): Date | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  const match = /^(\d{1,6})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatIsoDate(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parsePurpose(raw: unknown): EntryPurpose | null {
  if (raw === EntryPurpose.LABOR || raw === EntryPurpose.OTHER) {
    return raw;
  }
  return null;
}

function parseStayDays(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function readJsonBody(req: IncomingMessage): Promise<SaveQuestionnairePayload> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const maxBytes = 64 * 1024;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        reject(new Error('Превышен допустимый размер тела запроса.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        const parsed: unknown = text.trim() ? JSON.parse(text) : {};
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          reject(new Error('Ожидался JSON-объект.'));
          return;
        }
        resolve(parsed as SaveQuestionnairePayload);
      } catch {
        reject(new Error('Некорректный JSON в теле запроса.'));
      }
    });

    req.on('error', reject);
  });
}

/**
 * Тонкий HTTP-адаптер на встроенном node:http, делегирующий запросы
 * контроллерам QuestionnaireController и RoadmapController.
 */
export function createAppServer(
  questionnaireController: QuestionnaireController,
  roadmapController: RoadmapController,
  publicDir: string,
): Server {
  const indexHtmlPath = join(publicDir, 'index.html');

  return createHttpServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const urlPath = (req.url ?? '/').split('?')[0] ?? '/';

    try {
      if (method === 'GET' && urlPath === '/') {
        const html = readFileSync(indexHtmlPath, 'utf-8');
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(html),
          'Cache-Control': 'no-store',
        });
        res.end(html);
        return;
      }

      if (method === 'GET' && urlPath === '/api/questionnaire') {
        const questionnaire = questionnaireController.requestQuestionnaire();
        if (questionnaire === null) {
          sendJson(res, 200, { questionnaire: null });
          return;
        }
        sendJson(res, 200, {
          questionnaire: {
            entryDate: formatIsoDate(questionnaire.getEntryDate()),
            entryPurpose: questionnaire.getEntryPurpose(),
            stayDurationDays: questionnaire.getStayDurationDays(),
            hasPreviousProcedures: questionnaire.getHasPreviousProcedures(),
          },
        });
        return;
      }

      if (method === 'POST' && urlPath === '/api/questionnaire') {
        let body: SaveQuestionnairePayload;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          sendJson(res, 400, {
            errors: [err instanceof Error ? err.message : 'Ошибка разбора запроса.'],
          });
          return;
        }

        const entryDate = parseIsoDate(body.entryDate);
        const entryPurpose = parsePurpose(body.entryPurpose);
        const stayDurationDays = parseStayDays(body.stayDurationDays);
        const hasPreviousProcedures =
          typeof body.hasPreviousProcedures === 'boolean'
            ? body.hasPreviousProcedures
            : false;

        questionnaireController.saveQuestionnaire(
          entryDate,
          entryPurpose,
          stayDurationDays,
          hasPreviousProcedures,
        );

        sendJson(res, 200, {
          message: 'Сведения анкеты успешно сохранены.',
        });
        return;
      }

      if (method === 'GET' && urlPath === '/api/roadmap') {
        const roadmap = roadmapController.getRoadmap();
        const items = roadmap.getItems().map((item) => ({
          whatToReceive: item.getWhatToReceive(),
          whatToDo: item.getWhatToDo(),
          deadlineDate: formatIsoDate(item.getDeadlineDate()),
        }));

        sendJson(res, 200, {
          items,
          notice:
            items.length === 0
              ? 'Для указанных сведений анкеты обязательные пункты дорожной карты отсутствуют.'
              : null,
        });
        return;
      }

      sendJson(res, 404, { error: 'Маршрут не найден.' });
    } catch (error) {
      if (error instanceof ValidationError) {
        sendJson(res, 400, { errors: error.errors });
        return;
      }
      if (error instanceof QuestionnaireNotFoundError) {
        sendJson(res, 409, { error: error.message });
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Внутренняя ошибка сервера.';
      sendJson(res, 500, { error: message });
    }
  });
}
