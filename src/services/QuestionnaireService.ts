import { EntryPurpose } from '../domain/EntryPurpose.js';
import { ForeignCitizen } from '../domain/ForeignCitizen.js';
import { Questionnaire } from '../domain/Questionnaire.js';
import { QuestionnaireRepository } from '../persistence/QuestionnaireRepository.js';

/**
 * Сервис работы с анкетой иностранного гражданина (ЛР 4 / ЛР 5: СервисАнкет).
 */
export class QuestionnaireService {
  private readonly questionnaireRepository: QuestionnaireRepository;
  private readonly citizen: ForeignCitizen;

  public constructor(
    questionnaireRepository: QuestionnaireRepository,
    citizen: ForeignCitizen,
  ) {
    this.questionnaireRepository = questionnaireRepository;
    this.citizen = citizen;
  }

  /** ЛР 3 / ЛР 5: запроситьАнкету(). */
  public requestQuestionnaire(): Questionnaire | null {
    return this.questionnaireRepository.findByCitizen(this.citizen);
  }

  /**
   * Сохранить новую или обновить существующую анкету (ЛР 4 Диаграмма 1 / ЛР 5: сохранитьАнкету).
   */
  public saveQuestionnaire(
    entryDate: Date,
    entryPurpose: EntryPurpose,
    stayDurationDays: number,
    hasPreviousProcedures: boolean,
  ): void {
    const existingQuestionnaire = this.questionnaireRepository.findByCitizen(
      this.citizen,
    );

    if (existingQuestionnaire === null) {
      const newQuestionnaire = new Questionnaire(
        entryDate,
        entryPurpose,
        stayDurationDays,
        hasPreviousProcedures,
      );
      this.citizen.setQuestionnaire(newQuestionnaire);
      this.questionnaireRepository.save(this.citizen, newQuestionnaire);
    } else {
      existingQuestionnaire.update(
        entryDate,
        entryPurpose,
        stayDurationDays,
        hasPreviousProcedures,
      );
      this.questionnaireRepository.save(this.citizen, existingQuestionnaire);
    }
  }
}
