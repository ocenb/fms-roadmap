# Дорожная карта иностранного гражданина (ФМС · ЛР 6)

Программная реализация на TypeScript системы-советчика по теме **«Раздел 2. Дактилоскопия и фотографирование»**, выполненная строго 1-в-1 по моделям ЛР 1–5.

## Соответствие диаграмме классов проектирования (ЛР 5)

| Слой | Класс / enum в ЛР 5 | Класс / enum в TypeScript | Файл | Основные методы |
| --- | --- | --- | --- | --- |
| **Контроллеры** | `КонтроллерАнкет` | `QuestionnaireController` | `src/controllers/QuestionnaireController.ts` | `requestQuestionnaire()`, `saveQuestionnaire(...)`, `- validateData(...)` |
| **Контроллеры** | `КонтроллерДорожнойКарты` | `RoadmapController` | `src/controllers/RoadmapController.ts` | `getRoadmap()` |
| **Сервисы** | `СервисАнкет` | `QuestionnaireService` | `src/services/QuestionnaireService.ts` | `requestQuestionnaire()`, `saveQuestionnaire(...)` |
| **Сервисы** | `СервисДорожнойКарты` | `RoadmapService` | `src/services/RoadmapService.ts` | `getRoadmap()` |
| **Сервисы** | `ВычислительУсловий` | `ConditionEvaluator` | `src/services/ConditionEvaluator.ts` | `evaluate(condition, questionnaire)` |
| **Персистентность** | `РепозиторийАнкет` | `QuestionnaireRepository` | `src/persistence/QuestionnaireRepository.ts` | `findByCitizen(citizen)`, `save(citizen, questionnaire)` |
| **Персистентность** | `РепозиторийОписанийПунктов` | `ItemDescriptionRepository` | `src/persistence/ItemDescriptionRepository.ts` | `getAll()` |
| **Домен** | `ИностранныйГражданин` | `ForeignCitizen` | `src/domain/ForeignCitizen.ts` | `setQuestionnaire(questionnaire)` |
| **Домен** | `Анкета` | `Questionnaire` | `src/domain/Questionnaire.ts` | `update(...)`, `getEntryDate()`, `getEntryPurpose()`, `getStayDurationDays()`, `getHasPreviousProcedures()` |
| **Домен** | `ЦельВъезда` *(enum)* | `EntryPurpose` | `src/domain/EntryPurpose.ts` | `LABOR`, `OTHER` |
| **Домен** | `ДорожнаяКарта` | `Roadmap` | `src/domain/Roadmap.ts` | `addItem(description, deadlineDate)`, `sortItems()`, `getItems()` |
| **Домен** | `ОписаниеПункта` | `ItemDescription` | `src/domain/ItemDescription.ts` | `getWhatToReceive()`, `getWhatToDo()`, `getInclusionCondition()`, `calculateDeadlineDate(entryDate)` |
| **Домен** | `ЭлементДорожнойКарты` | `RoadmapItem` | `src/domain/RoadmapItem.ts` | `getWhatToReceive()`, `getWhatToDo()`, `getDeadlineDate()` |

## Ключевые архитектурные решения

- **Без хардкода бизнес-правил в коде:** описания пунктов хранятся во внешнем файле `data/item-descriptions.json` и перечитываются репозиторием `ItemDescriptionRepository.getAll()` на каждый запрос.
- **Динамическая проверка условий (`ConditionEvaluator`):** безопасный рекурсивный парсер строковых выражений (`&&`, `||`, `!`, скобки, `==`, `!=`, `>`, `>=`, `<`, `<=`) без `eval`, читающий значения полей `Questionnaire` динамически через `Reflect` и его геттеры.
- **Дорожная карта не сохраняется в репозитории:** `RoadmapService.getRoadmap()` каждый раз формирует актуальный объект `Roadmap` на лету; создание `RoadmapItem` инкапсулировано в `Roadmap.addItem(...)` (GRASP Creator + уникальность в пределах карты), а расчёт даты и сортировка — в `ItemDescription` и `Roadmap` (GRASP Information Expert).
- **Ноль сторонних runtime-зависимостей:** локальный веб-интерфейс работает на встроенном `node:http` (`src/web/server.ts`, `public/index.html`) и реализует строго два прецедента из ЛР 1.

## Запуск и проверка

Требуется Node.js 20+.

```bash
npm install
npm run build
npm start
```

После запуска откройте в браузере `http://127.0.0.1:3000`.

### Запуск тестов

```bash
npm test
```

### Демонстрация изменения правил без перекомпиляции

1. Соберите и запустите скомпилированный проект (`npm run build && npm start`).
2. Сохраните анкету в браузере и нажмите «Получить дорожную карту».
3. Не останавливая сервер и не запуская `npm run build`, измените в `data/item-descriptions.json` срок `deadlineDays` (например, `30` → `45`), текст рекомендации или `inclusionCondition` (либо добавьте новый пункт).
4. Снова нажмите «Получить дорожную карту» — изменения применятся мгновенно.
