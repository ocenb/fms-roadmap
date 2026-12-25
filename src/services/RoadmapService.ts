import { ForeignCitizen } from '../domain/ForeignCitizen.js';
import { Roadmap } from '../domain/Roadmap.js';
import { ItemDescriptionRepository } from '../persistence/ItemDescriptionRepository.js';
import { QuestionnaireRepository } from '../persistence/QuestionnaireRepository.js';
import { ConditionEvaluator } from './ConditionEvaluator.js';

export class QuestionnaireNotFoundError extends Error {
  public constructor() {
    super('Анкета ещё не заполнена. Сначала заполните и сохраните анкету.');
    this.name = 'QuestionnaireNotFoundError';
  }
}

/**
 * Сервис формирования персональной дорожной карты (ЛР 4 / ЛР 5: СервисДорожнойКарты).
 */
export class RoadmapService {
  private readonly questionnaireRepository: QuestionnaireRepository;
  private readonly itemDescriptionRepository: ItemDescriptionRepository;
  private readonly conditionEvaluator: ConditionEvaluator;
  private readonly citizen: ForeignCitizen;

  public constructor(
    questionnaireRepository: QuestionnaireRepository,
    itemDescriptionRepository: ItemDescriptionRepository,
    conditionEvaluator: ConditionEvaluator,
    citizen: ForeignCitizen,
  ) {
    this.questionnaireRepository = questionnaireRepository;
    this.itemDescriptionRepository = itemDescriptionRepository;
    this.conditionEvaluator = conditionEvaluator;
    this.citizen = citizen;
  }

  /**
   * Сформировать актуальную дорожную карту на лету (ЛР 4 Диаграмма 2 / ЛР 5: получитьДорожнуюКарту).
   */
  public getRoadmap(): Roadmap {
    const questionnaire = this.questionnaireRepository.findByCitizen(this.citizen);
    if (questionnaire === null) {
      throw new QuestionnaireNotFoundError();
    }

    const descriptions = this.itemDescriptionRepository.getAll();
    const roadmap = new Roadmap();

    for (let i = 0; i < descriptions.length; i += 1) {
      const description = descriptions[i]!;
      const condition = description.getInclusionCondition();
      const matches = this.conditionEvaluator.evaluate(condition, questionnaire);

      if (matches) {
        const deadlineDate = description.calculateDeadlineDate(
          questionnaire.getEntryDate(),
        );
        roadmap.addItem(description, deadlineDate);
      }
    }

    roadmap.sortItems();
    return roadmap;
  }
}
