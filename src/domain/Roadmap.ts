import { ItemDescription } from './ItemDescription.js';
import { RoadmapItem } from './RoadmapItem.js';

/**
 * Персональная дорожная карта — контейнер пунктов, формируется динамически
 * (ЛР 2 / ЛР 5: ДорожнаяКарта).
 */
export class Roadmap {
  private readonly items: RoadmapItem[] = [];
  private readonly includedDescriptions: Set<ItemDescription> = new Set();

  public constructor() {}

  /**
   * Создать и добавить пункт дорожной карты на основе описания и вычисленной даты
   * (GRASP Creator + ограничение {уникально в карте}; ЛР 4 / ЛР 5: добавитьПункт).
   */
  public addItem(description: ItemDescription, deadlineDate: Date): void {
    if (this.includedDescriptions.has(description)) {
      return;
    }
    this.includedDescriptions.add(description);
    const item = new RoadmapItem(description, deadlineDate);
    this.items.push(item);
  }

  /**
   * Отсортировать пункты по возрастанию крайней даты
   * (GRASP Information Expert; ЛР 4 / ЛР 5: отсортироватьПункты).
   */
  public sortItems(): void {
    this.items.sort(
      (a, b) => a.getDeadlineDate().getTime() - b.getDeadlineDate().getTime(),
    );
  }

  /** ЛР 5: получитьЭлементы(). */
  public getItems(): RoadmapItem[] {
    return [...this.items];
  }
}
