/**
 * Шаблон пункта дорожной карты — паттерн «Класс-описание» (ЛР 2 / ЛР 5: ОписаниеПункта).
 */
export class ItemDescription {
  private readonly whatToReceive: string;
  private readonly whatToDo: string;
  private readonly deadlineDays: number;
  private readonly inclusionCondition: string;

  public constructor(
    whatToReceive: string,
    whatToDo: string,
    deadlineDays: number,
    inclusionCondition: string,
  ) {
    this.whatToReceive = whatToReceive;
    this.whatToDo = whatToDo;
    this.deadlineDays = deadlineDays;
    this.inclusionCondition = inclusionCondition;
  }

  /** ЛР 5: получитьЧтоНужноПолучить(). */
  public getWhatToReceive(): string {
    return this.whatToReceive;
  }

  /** ЛР 5: получитьЧтоНужноСделать(). */
  public getWhatToDo(): string {
    return this.whatToDo;
  }

  /** ЛР 5: получитьУсловиеВключения(). */
  public getInclusionCondition(): string {
    return this.inclusionCondition;
  }

  /**
   * Вычислить крайнюю дату выполнения как календарную дату въезда + срокДней
   * (GRASP Information Expert; ЛР 4 / ЛР 5: вычислитьКрайнююДату).
   */
  public calculateDeadlineDate(entryDate: Date): Date {
    return new Date(
      Date.UTC(
        entryDate.getUTCFullYear(),
        entryDate.getUTCMonth(),
        entryDate.getUTCDate() + this.deadlineDays,
      ),
    );
  }
}
