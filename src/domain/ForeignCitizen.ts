import { Questionnaire } from './Questionnaire.js';

/**
 * Пользователь системы — иностранный гражданин (ЛР 2 / ЛР 5: ИностранныйГражданин).
 */
export class ForeignCitizen {
  private questionnaire: Questionnaire | null = null;

  /** Зафиксировать ассоциацию «Заполняет» с анкетой (ЛР 4 / ЛР 5: установитьАнкету). */
  public setQuestionnaire(questionnaire: Questionnaire): void {
    this.questionnaire = questionnaire;
  }
}
