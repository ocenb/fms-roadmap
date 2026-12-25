import { EntryPurpose } from '../domain/EntryPurpose.js';
import { Questionnaire } from '../domain/Questionnaire.js';
import { QuestionnaireService } from '../services/QuestionnaireService.js';

const MIN_ENTRY_YEAR = 1900;
const MAX_ENTRY_YEAR = 2100;

export class ValidationError extends Error {
  public readonly errors: string[];

  public constructor(errors: string[]) {
    super(errors.join(' '));
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

interface ValidatedQuestionnaireInput {
  entryDate: Date;
  entryPurpose: EntryPurpose;
  stayDurationDays: number;
}

/**
 * Тонкий контроллер анкеты (GRASP Controller; ЛР 4 / ЛР 5: КонтроллерАнкет).
 */
export class QuestionnaireController {
  private readonly questionnaireService: QuestionnaireService;

  public constructor(questionnaireService: QuestionnaireService) {
    this.questionnaireService = questionnaireService;
  }

  /** ЛР 3 / ЛР 5: запроситьАнкету(). */
  public requestQuestionnaire(): Questionnaire | null {
    return this.questionnaireService.requestQuestionnaire();
  }

  /**
   * Провалидировать входные данные анкеты и делегировать сохранение сервису
   * (ЛР 4 Диаграмма 1 / ЛР 5: сохранитьАнкету).
   */
  public saveQuestionnaire(
    entryDate: Date | null,
    entryPurpose: EntryPurpose | null,
    stayDurationDays: number | null,
    hasPreviousProcedures = false,
  ): void {
    const validated = this.validateData(
      entryDate,
      entryPurpose,
      stayDurationDays,
    );
    this.questionnaireService.saveQuestionnaire(
      validated.entryDate,
      validated.entryPurpose,
      validated.stayDurationDays,
      Boolean(hasPreviousProcedures),
    );
  }

  /**
   * Проверка полноты и корректности обязательных полей анкеты
   * (ЛР 1 сценарий 4а / ЛР 4 self-call / ЛР 5: проверитьДанные).
   */
  private validateData(
    entryDate: Date | null,
    entryPurpose: EntryPurpose | null,
    stayDurationDays: number | null,
  ): ValidatedQuestionnaireInput {
    const errors: string[] = [];

    if (entryDate === null || !(entryDate instanceof Date) || Number.isNaN(entryDate.getTime())) {
      errors.push('Укажите дату въезда в РФ.');
    } else {
      const year = entryDate.getUTCFullYear();
      if (year < MIN_ENTRY_YEAR || year > MAX_ENTRY_YEAR) {
        errors.push(
          `Год даты въезда должен находиться в допустимом диапазоне ${MIN_ENTRY_YEAR}–${MAX_ENTRY_YEAR}.`,
        );
      }
    }

    const validPurposes = Object.values(EntryPurpose);
    if (entryPurpose === null || !validPurposes.includes(entryPurpose)) {
      errors.push('Выберите цель въезда в РФ (трудовая деятельность или иная цель).');
    }

    if (
      stayDurationDays === null ||
      typeof stayDurationDays !== 'number' ||
      !Number.isInteger(stayDurationDays) ||
      stayDurationDays <= 0
    ) {
      errors.push('Предполагаемый срок пребывания должен быть целым числом больше нуля.');
    }

    if (errors.length > 0) {
      throw new ValidationError(errors);
    }

    return {
      entryDate: entryDate as Date,
      entryPurpose: entryPurpose as EntryPurpose,
      stayDurationDays: stayDurationDays as number,
    };
  }
}
