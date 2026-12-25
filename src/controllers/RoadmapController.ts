import { Roadmap } from '../domain/Roadmap.js';
import { RoadmapService } from '../services/RoadmapService.js';

/**
 * Тонкий контроллер дорожной карты (GRASP Controller; ЛР 4 / ЛР 5: КонтроллерДорожнойКарты).
 */
export class RoadmapController {
  private readonly roadmapService: RoadmapService;

  public constructor(roadmapService: RoadmapService) {
    this.roadmapService = roadmapService;
  }

  /** ЛР 3 / ЛР 4 Диаграмма 2 / ЛР 5: получитьДорожнуюКарту(). */
  public getRoadmap(): Roadmap {
    return this.roadmapService.getRoadmap();
  }
}
