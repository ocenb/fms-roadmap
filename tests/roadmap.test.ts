import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  QuestionnaireController,
  ValidationError,
} from '../src/controllers/QuestionnaireController.js';
import { RoadmapController } from '../src/controllers/RoadmapController.js';
import { EntryPurpose } from '../src/domain/EntryPurpose.js';
import { ForeignCitizen } from '../src/domain/ForeignCitizen.js';
import { ItemDescription } from '../src/domain/ItemDescription.js';
import { Questionnaire } from '../src/domain/Questionnaire.js';
import { Roadmap } from '../src/domain/Roadmap.js';
import { ItemDescriptionRepository } from '../src/persistence/ItemDescriptionRepository.js';
import { QuestionnaireRepository } from '../src/persistence/QuestionnaireRepository.js';
import { ConditionEvaluator } from '../src/services/ConditionEvaluator.js';
import { QuestionnaireService } from '../src/services/QuestionnaireService.js';
import {
  QuestionnaireNotFoundError,
  RoadmapService,
} from '../src/services/RoadmapService.js';
import { createAppServer } from '../src/web/server.js';

const DEFAULT_RULES_PATH = resolve(process.cwd(), 'data', 'item-descriptions.json');
const PUBLIC_DIR = resolve(process.cwd(), 'public');

function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function createWiredApp(rulesPath = DEFAULT_RULES_PATH) {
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
  const questionnaireController = new QuestionnaireController(
    questionnaireService,
  );
  const roadmapController = new RoadmapController(roadmapService);

  return {
    citizen,
    questionnaireRepository,
    itemDescriptionRepository,
    conditionEvaluator,
    questionnaireService,
    roadmapService,
    questionnaireController,
    roadmapController,
  };
}

describe('Domain layer', () => {
  it('ItemDescription calculates calendar deadline across month/leap-year boundaries', () => {
    const desc30 = new ItemDescription('A', 'B', 30, 'true');
    assert.equal(iso(desc30.calculateDeadlineDate(utcDate(2024, 2, 1))), '2024-03-02');
    assert.equal(iso(desc30.calculateDeadlineDate(utcDate(2026, 2, 1))), '2026-03-03');
  });

  it('Roadmap enforces uniqueness per ItemDescription and sorts ascending by deadlineDate', () => {
    const d1 = new ItemDescription('Поздний пункт', 'Сделать 1', 90, 'true');
    const d2 = new ItemDescription('Ранний пункт', 'Сделать 2', 30, 'true');
    const roadmap = new Roadmap();

    roadmap.addItem(d1, utcDate(2026, 6, 1));
    roadmap.addItem(d1, utcDate(2026, 6, 1)); // duplicate description ignored
    roadmap.addItem(d2, utcDate(2026, 4, 1));
    roadmap.sortItems();

    const items = roadmap.getItems();
    assert.equal(items.length, 2);
    assert.equal(items[0]!.getWhatToReceive(), 'Ранний пункт');
    assert.equal(items[1]!.getWhatToReceive(), 'Поздний пункт');
  });
});

describe('ConditionEvaluator', () => {
  const evaluator = new ConditionEvaluator();

  it('evaluates boolean logic with parentheses, comparisons, negation and reflection', () => {
    const q = new Questionnaire(utcDate(2026, 5, 10), EntryPurpose.OTHER, 120, false);

    assert.equal(
      evaluator.evaluate("entryPurpose == 'OTHER' && stayDurationDays > 90", q),
      true,
    );
    assert.equal(
      evaluator.evaluate(
        "(entryPurpose == 'LABOR' || stayDurationDays >= 120) && !hasPreviousProcedures",
        q,
      ),
      true,
    );
    assert.equal(
      evaluator.evaluate("entryDate >= '2026-05-01' && entryDate < '2026-06-01'", q),
      true,
    );
    assert.equal(
      evaluator.evaluate("entryPurpose != 'OTHER' || hasPreviousProcedures == true", q),
      false,
    );
  });

  it('rejects unknown questionnaire fields and malformed conditions', () => {
    const q = new Questionnaire(utcDate(2026, 5, 10), EntryPurpose.LABOR, 60, false);
    assert.throws(
      () => evaluator.evaluate("unknownField == 'X'", q),
      /Неизвестное поле анкеты/,
    );
    assert.throws(() => evaluator.evaluate('', q), /не может быть пустым/);
    assert.throws(
      () => evaluator.evaluate("entryPurpose == 'LABOR' &&", q),
      /Неожиданный токен/,
    );
  });
});

describe('Use cases & controllers (Topic 2)', () => {
  it('Rule 2.1: labor purpose + no previous procedures => +30 calendar days', () => {
    const { questionnaireController, roadmapController } = createWiredApp();
    questionnaireController.saveQuestionnaire(
      utcDate(2026, 12, 1),
      EntryPurpose.LABOR,
      60,
      false,
    );

    const roadmap = roadmapController.getRoadmap();
    const items = roadmap.getItems();
    assert.equal(items.length, 1);
    assert.equal(
      items[0]!.getWhatToReceive(),
      'Результат дактилоскопии и фотографирования',
    );
    assert.match(items[0]!.getWhatToDo(), /обращение за патентом/i);
    assert.equal(iso(items[0]!.getDeadlineDate()), '2026-12-31');
  });

  it('Rule 2.2: other purpose + stay > 90 days => +90 calendar days', () => {
    const { questionnaireController, roadmapController } = createWiredApp();
    questionnaireController.saveQuestionnaire(
      utcDate(2026, 1, 10),
      EntryPurpose.OTHER,
      91,
      false,
    );

    const items = roadmapController.getRoadmap().getItems();
    assert.equal(items.length, 1);
    assert.equal(iso(items[0]!.getDeadlineDate()), '2026-04-10');
  });

  it('Alternative 2a: returns empty roadmap when no condition matches', () => {
    const { questionnaireController, roadmapController } = createWiredApp();

    // Boundary: OTHER with exactly 90 days (not > 90)
    questionnaireController.saveQuestionnaire(
      utcDate(2026, 3, 1),
      EntryPurpose.OTHER,
      90,
      false,
    );
    assert.equal(roadmapController.getRoadmap().getItems().length, 0);

    // LABOR with previous procedures already completed
    questionnaireController.saveQuestionnaire(
      utcDate(2026, 3, 1),
      EntryPurpose.LABOR,
      180,
      true,
    );
    assert.equal(roadmapController.getRoadmap().getItems().length, 0);
  });

  it('Updates existing Questionnaire instance instead of creating a duplicate', () => {
    const { questionnaireController } = createWiredApp();
    questionnaireController.saveQuestionnaire(
      utcDate(2026, 4, 1),
      EntryPurpose.OTHER,
      30,
      false,
    );
    const firstInstance = questionnaireController.requestQuestionnaire();
    assert.ok(firstInstance !== null);

    questionnaireController.saveQuestionnaire(
      utcDate(2026, 5, 1),
      EntryPurpose.LABOR,
      100,
      true,
    );
    const secondInstance = questionnaireController.requestQuestionnaire();
    assert.strictEqual(secondInstance, firstInstance);
    assert.equal(iso(secondInstance!.getEntryDate()), '2026-05-01');
    assert.equal(secondInstance!.getEntryPurpose(), EntryPurpose.LABOR);
    assert.equal(secondInstance!.getStayDurationDays(), 100);
    assert.equal(secondInstance!.getHasPreviousProcedures(), true);
  });

  it('Alternative 4a: rejects invalid input and preserves previous valid questionnaire', () => {
    const { questionnaireController } = createWiredApp();
    questionnaireController.saveQuestionnaire(
      utcDate(2026, 6, 15),
      EntryPurpose.LABOR,
      45,
      false,
    );

    assert.throws(
      () => questionnaireController.saveQuestionnaire(null, null, 0, false),
      (err: unknown) => {
        assert.ok(err instanceof ValidationError);
        assert.equal(err.errors.length, 3);
        return true;
      },
    );
    assert.throws(
      () =>
        questionnaireController.saveQuestionnaire(
          utcDate(1500, 1, 1),
          EntryPurpose.LABOR,
          30,
          false,
        ),
      ValidationError,
    );
    assert.throws(
      () =>
        questionnaireController.saveQuestionnaire(
          utcDate(2200, 1, 1),
          EntryPurpose.LABOR,
          30,
          false,
        ),
      ValidationError,
    );
    assert.throws(
      () =>
        questionnaireController.saveQuestionnaire(
          utcDate(2026, 6, 15),
          EntryPurpose.LABOR,
          12.5,
          false,
        ),
      ValidationError,
    );

    // Existing valid questionnaire was not overwritten
    const preserved = questionnaireController.requestQuestionnaire();
    assert.equal(iso(preserved!.getEntryDate()), '2026-06-15');
    assert.equal(preserved!.getStayDurationDays(), 45);
  });

  it('Allows future entry dates and returns expired past deadlines as-is', () => {
    const { questionnaireController, roadmapController } = createWiredApp();

    // Future entry date (e.g. bought ticket in advance)
    questionnaireController.saveQuestionnaire(
      utcDate(2028, 7, 1),
      EntryPurpose.LABOR,
      30,
      false,
    );
    assert.equal(
      iso(roadmapController.getRoadmap().getItems()[0]!.getDeadlineDate()),
      '2028-07-31',
    );

    // Past entry date (already expired deadline is returned as-is)
    questionnaireController.saveQuestionnaire(
      utcDate(2020, 1, 1),
      EntryPurpose.LABOR,
      30,
      false,
    );
    assert.equal(
      iso(roadmapController.getRoadmap().getItems()[0]!.getDeadlineDate()),
      '2020-01-31',
    );
  });

  it('Throws QuestionnaireNotFoundError if roadmap is requested before saving questionnaire', () => {
    const { roadmapController } = createWiredApp();
    assert.throws(() => roadmapController.getRoadmap(), QuestionnaireNotFoundError);
  });

  it('Isolates questionnaires per ForeignCitizen inside QuestionnaireRepository', () => {
    const repo = new QuestionnaireRepository();
    const c1 = new ForeignCitizen();
    const c2 = new ForeignCitizen();
    const q1 = new Questionnaire(utcDate(2026, 1, 1), EntryPurpose.LABOR, 30, false);
    const q2 = new Questionnaire(utcDate(2026, 2, 1), EntryPurpose.OTHER, 120, true);

    repo.save(c1, q1);
    repo.save(c2, q2);

    assert.strictEqual(repo.findByCitizen(c1), q1);
    assert.strictEqual(repo.findByCitizen(c2), q2);
  });

  it('Picks up modified and added JSON rules dynamically without recompilation', () => {
    const tmpDir = mkdtempSync(join(tmpdir(), 'fms-roadmap-test-'));
    const rulesFile = join(tmpDir, 'rules.json');
    try {
      writeFileSync(
        rulesFile,
        JSON.stringify([
          {
            whatToReceive: 'Дактилоскопия',
            whatToDo: 'Обратиться в МВД',
            deadlineDays: 30,
            inclusionCondition: "entryPurpose == 'LABOR' && !hasPreviousProcedures",
          },
        ]),
        'utf-8',
      );

      const { questionnaireController, roadmapController } =
        createWiredApp(rulesFile);
      questionnaireController.saveQuestionnaire(
        utcDate(2026, 10, 1),
        EntryPurpose.LABOR,
        120,
        false,
      );

      let items = roadmapController.getRoadmap().getItems();
      assert.equal(items.length, 1);
      assert.equal(iso(items[0]!.getDeadlineDate()), '2026-10-31');

      // Change deadline 30 -> 45 and add a second earlier rule without restarting/recompiling
      writeFileSync(
        rulesFile,
        JSON.stringify([
          {
            whatToReceive: 'Дактилоскопия',
            whatToDo: 'Обновлённая формулировка',
            deadlineDays: 45,
            inclusionCondition: "entryPurpose == 'LABOR' && !hasPreviousProcedures",
          },
          {
            whatToReceive: 'Медосвидетельствование',
            whatToDo: 'Пройти комиссию',
            deadlineDays: 10,
            inclusionCondition: "entryPurpose == 'LABOR' || stayDurationDays > 90",
          },
        ]),
        'utf-8',
      );

      items = roadmapController.getRoadmap().getItems();
      assert.equal(items.length, 2);
      // Sorted ascending: 10 days before 45 days
      assert.equal(items[0]!.getWhatToReceive(), 'Медосвидетельствование');
      assert.equal(iso(items[0]!.getDeadlineDate()), '2026-10-11');
      assert.equal(items[1]!.getWhatToDo(), 'Обновлённая формулировка');
      assert.equal(iso(items[1]!.getDeadlineDate()), '2026-11-15');
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('HTTP adapter end-to-end', () => {
  it('serves HTML UI and handles questionnaire & roadmap API lifecycle', async () => {
    const { questionnaireController, roadmapController } = createWiredApp();
    const server = createAppServer(
      questionnaireController,
      roadmapController,
      PUBLIC_DIR,
    );

    await new Promise<void>((resolveListen) =>
      server.listen(0, '127.0.0.1', () => resolveListen()),
    );

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;

      const htmlRes = await fetch(`${base}/`);
      assert.equal(htmlRes.status, 200);
      assert.match(await htmlRes.text(), /Заполнение анкеты/);

      // Roadmap before questionnaire -> 409
      const preRoadmap = await fetch(`${base}/api/roadmap`);
      assert.equal(preRoadmap.status, 409);

      // Invalid questionnaire -> 400 with errors
      const badPost = await fetch(`${base}/api/questionnaire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryDate: '1500-01-01',
          entryPurpose: '',
          stayDurationDays: '-5',
          hasPreviousProcedures: false,
        }),
      });
      assert.equal(badPost.status, 400);
      const badJson = (await badPost.json()) as { errors: string[] };
      assert.equal(badJson.errors.length, 3);

      // Valid questionnaire (Rule 2.1) -> 200
      const okPost = await fetch(`${base}/api/questionnaire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryDate: '2026-12-01',
          entryPurpose: 'LABOR',
          stayDurationDays: '60',
          hasPreviousProcedures: false,
        }),
      });
      assert.equal(okPost.status, 200);

      // GET questionnaire returns saved values
      const getQ = await fetch(`${base}/api/questionnaire`);
      assert.equal(getQ.status, 200);
      const qJson = (await getQ.json()) as {
        questionnaire: { entryDate: string; entryPurpose: string; stayDurationDays: number };
      };
      assert.equal(qJson.questionnaire.entryDate, '2026-12-01');
      assert.equal(qJson.questionnaire.entryPurpose, 'LABOR');
      assert.equal(qJson.questionnaire.stayDurationDays, 60);

      // GET roadmap returns 1 item with deadline 2026-12-31 (pure { items } contract)
      const getR = await fetch(`${base}/api/roadmap`);
      assert.equal(getR.status, 200);
      const rJson = (await getR.json()) as {
        items: Array<{ deadlineDate: string; whatToReceive: string }>;
      };
      assert.deepEqual(Object.keys(rJson), ['items']);
      assert.equal(rJson.items.length, 1);
      assert.equal(rJson.items[0]!.deadlineDate, '2026-12-31');

      // Empty roadmap (2a) returns HTTP 200 with pure { items: [] }
      await fetch(`${base}/api/questionnaire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryDate: '2026-12-01',
          entryPurpose: 'OTHER',
          stayDurationDays: '90',
          hasPreviousProcedures: false,
        }),
      });
      const emptyR = await fetch(`${base}/api/roadmap`);
      assert.equal(emptyR.status, 200);
      assert.deepEqual(await emptyR.json(), { items: [] });
    } finally {
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  });
});
