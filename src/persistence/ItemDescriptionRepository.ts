import { readFileSync } from 'node:fs';
import { ItemDescription } from '../domain/ItemDescription.js';

interface RawItemDescription {
  whatToReceive: unknown;
  whatToDo: unknown;
  deadlineDays: unknown;
  inclusionCondition: unknown;
}

/**
 * Слой персистентности для шаблонов пунктов дорожной карты
 * (ЛР 4 / ЛР 5: РепозиторийОписанийПунктов).
 *
 * Читает внешний JSON-файл при каждом вызове getAll(), чтобы изменение правил,
 * сроков или формулировок применялось без перекомпиляции и перезапуска системы.
 */
export class ItemDescriptionRepository {
  private readonly filePath: string;

  public constructor(filePath: string) {
    this.filePath = filePath;
  }

  /** ЛР 4 / ЛР 5: получитьВсе(). */
  public getAll(): ItemDescription[] {
    const rawText = readFileSync(this.filePath, 'utf-8');
    const parsed: unknown = JSON.parse(rawText);

    if (!Array.isArray(parsed)) {
      throw new Error('Файл описаний пунктов должен содержать JSON-массив.');
    }

    return parsed.map((entry: RawItemDescription, index: number) => {
      if (
        typeof entry !== 'object' ||
        entry === null ||
        typeof entry.whatToReceive !== 'string' ||
        typeof entry.whatToDo !== 'string' ||
        typeof entry.deadlineDays !== 'number' ||
        !Number.isInteger(entry.deadlineDays) ||
        entry.deadlineDays < 0 ||
        typeof entry.inclusionCondition !== 'string'
      ) {
        throw new Error(
          `Некорректное описание пункта в JSON (индекс ${index}).`,
        );
      }

      return new ItemDescription(
        entry.whatToReceive,
        entry.whatToDo,
        entry.deadlineDays,
        entry.inclusionCondition,
      );
    });
  }
}
