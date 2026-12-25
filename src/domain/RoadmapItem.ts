import { ItemDescription } from './ItemDescription.js';

/**
 * Персональный пункт дорожной карты для отображения гражданину
 * (ЛР 2 / ЛР 5: ЭлементДорожнойКарты).
 */
export class RoadmapItem {
  private readonly description: ItemDescription;
  private readonly whatToReceive: string;
  private readonly whatToDo: string;
  private readonly deadlineDate: Date;

  public constructor(description: ItemDescription, deadlineDate: Date) {
    this.description = description;
    this.whatToReceive = description.getWhatToReceive();
    this.whatToDo = description.getWhatToDo();
    this.deadlineDate = new Date(deadlineDate.getTime());
  }

  /** ЛР 5: получитьЧтоНужноПолучить(). */
  public getWhatToReceive(): string {
    return this.whatToReceive;
  }

  /** ЛР 5: получитьЧтоНужноСделать(). */
  public getWhatToDo(): string {
    return this.whatToDo;
  }

  /** ЛР 5: получитьКрайнююДату(). */
  public getDeadlineDate(): Date {
    return new Date(this.deadlineDate.getTime());
  }
}
