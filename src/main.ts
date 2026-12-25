import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QuestionnaireController } from './controllers/QuestionnaireController.js';
import { RoadmapController } from './controllers/RoadmapController.js';
import { ForeignCitizen } from './domain/ForeignCitizen.js';
import { ItemDescriptionRepository } from './persistence/ItemDescriptionRepository.js';
import { QuestionnaireRepository } from './persistence/QuestionnaireRepository.js';
import { ConditionEvaluator } from './services/ConditionEvaluator.js';
import { QuestionnaireService } from './services/QuestionnaireService.js';
import { RoadmapService } from './services/RoadmapService.js';
import { createAppServer } from './web/server.js';

const currentDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(currentDir, '..');
const rulesPath =
  process.env.ITEM_DESCRIPTIONS_PATH ??
  resolve(projectRoot, 'data', 'item-descriptions.json');
const publicDir = resolve(projectRoot, 'public');
const port = Number(process.env.PORT ?? '3000');

// Сборка зависимостей строго по диаграмме классов проектирования (ЛР 5)
const citizen = new ForeignCitizen();
const questionnaireRepository = new QuestionnaireRepository();
const itemDescriptionRepository = new ItemDescriptionRepository(rulesPath);
const conditionEvaluator = new ConditionEvaluator();

const questionnaireService = new QuestionnaireService(
  questionnaireRepository,
  citizen,
);
const roadmapService = new RoadmapService(
  questionnaireRepository,
  itemDescriptionRepository,
  conditionEvaluator,
  citizen,
);

const questionnaireController = new QuestionnaireController(questionnaireService);
const roadmapController = new RoadmapController(roadmapService);

const server = createAppServer(
  questionnaireController,
  roadmapController,
  publicDir,
);

server.listen(port, '127.0.0.1', () => {
  console.log(`Сервер запущен: http://127.0.0.1:${port}`);
  console.log(`Файл правил (читается на лету): ${rulesPath}`);
});
