import { ForeignCitizen } from '../domain/ForeignCitizen.js';
import { Questionnaire } from '../domain/Questionnaire.js';

/**
 * Слой персистентности для анкет граждан (ЛР 4 / ЛР 5: РепозиторийАнкет).
 * Хранение реализовано в памяти через Map без привязки к СУБД.
 */
export class QuestionnaireRepository {
  private readonly storage: Map<ForeignCitizen, Questionnaire> = new Map();

  /** ЛР 4 / ЛР 5: найтиПоГражданину(гражданин). */
  public findByCitizen(citizen: ForeignCitizen): Questionnaire | null {
    return this.storage.get(citizen) ?? null;
  }

  /** ЛР 4 / ЛР 5: сохранить(гражданин, анкета). */
  public save(citizen: ForeignCitizen, questionnaire: Questionnaire): void {
    this.storage.set(citizen, questionnaire);
  }
}
