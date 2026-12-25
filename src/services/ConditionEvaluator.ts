import { Questionnaire } from '../domain/Questionnaire.js';

type TokenType =
  | 'LPAREN'
  | 'RPAREN'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'EQ'
  | 'NEQ'
  | 'GT'
  | 'GTE'
  | 'LT'
  | 'LTE'
  | 'STRING'
  | 'NUMBER'
  | 'BOOLEAN'
  | 'IDENT'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  position: number;
}

type EvalValue = string | number | boolean | Date;

/**
 * Сервис динамической проверки строковых условий включения пунктов дорожной карты
 * на данных анкеты (ЛР 4 / ЛР 5: ВычислительУсловий).
 *
 * Реализован как безопасный рекурсивный парсер выражений (без eval) с динамическим
 * чтением свойств анкеты через рефлексивный вызов её геттеров (Reflect).
 */
export class ConditionEvaluator {
  /** ЛР 4 / ЛР 5: проверить(условие: Строка, анкета: Анкета) : Логическое. */
  public evaluate(condition: string, questionnaire: Questionnaire): boolean {
    if (condition.trim().length === 0) {
      throw new Error('Условие включения не может быть пустым.');
    }

    const tokens = this.tokenize(condition);
    let cursor = 0;

    const peek = (): Token => tokens[cursor]!;
    const consume = (expected?: TokenType): Token => {
      const token = peek();
      if (expected !== undefined && token.type !== expected) {
        throw new Error(
          `Ожидался токен ${expected}, получено ${token.type} (позиция ${token.position}).`,
        );
      }
      cursor += 1;
      return token;
    };

    const parseOr = (): EvalValue => {
      let left = parseAnd();
      while (peek().type === 'OR') {
        consume('OR');
        const right = parseAnd();
        left = this.expectBoolean(left, '||') || this.expectBoolean(right, '||');
      }
      return left;
    };

    const parseAnd = (): EvalValue => {
      let left = parseUnary();
      while (peek().type === 'AND') {
        consume('AND');
        const right = parseUnary();
        left = this.expectBoolean(left, '&&') && this.expectBoolean(right, '&&');
      }
      return left;
    };

    const parseUnary = (): EvalValue => {
      if (peek().type === 'NOT') {
        consume('NOT');
        const operand = parseUnary();
        return !this.expectBoolean(operand, '!');
      }
      return parseComparison();
    };

    const parseComparison = (): EvalValue => {
      const left = parsePrimary();
      const op = peek().type;
      if (
        op === 'EQ' ||
        op === 'NEQ' ||
        op === 'GT' ||
        op === 'GTE' ||
        op === 'LT' ||
        op === 'LTE'
      ) {
        consume(op);
        const right = parsePrimary();
        return this.compare(left, right, op);
      }
      return left;
    };

    const parsePrimary = (): EvalValue => {
      const token = peek();
      if (token.type === 'LPAREN') {
        consume('LPAREN');
        const value = parseOr();
        consume('RPAREN');
        return value;
      }
      if (token.type === 'STRING') {
        consume('STRING');
        return token.value;
      }
      if (token.type === 'NUMBER') {
        consume('NUMBER');
        return Number(token.value);
      }
      if (token.type === 'BOOLEAN') {
        consume('BOOLEAN');
        return token.value === 'true';
      }
      if (token.type === 'IDENT') {
        consume('IDENT');
        return this.readQuestionnaireField(questionnaire, token.value);
      }
      throw new Error(
        `Неожиданный токен ${token.type} «${token.value}» (позиция ${token.position}).`,
      );
    };

    const result = parseOr();
    if (peek().type !== 'EOF') {
      const extra = peek();
      throw new Error(
        `Лишний токен «${extra.value}» в конце условия (позиция ${extra.position}).`,
      );
    }

    return this.expectBoolean(result, 'результат условия');
  }

  private tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let i = 0;

    while (i < input.length) {
      const ch = input[i]!;
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }

      if (ch === '(') {
        tokens.push({ type: 'LPAREN', value: ch, position: i });
        i += 1;
        continue;
      }
      if (ch === ')') {
        tokens.push({ type: 'RPAREN', value: ch, position: i });
        i += 1;
        continue;
      }

      const twoChar = input.slice(i, i + 2);
      if (twoChar === '&&') {
        tokens.push({ type: 'AND', value: twoChar, position: i });
        i += 2;
        continue;
      }
      if (twoChar === '||') {
        tokens.push({ type: 'OR', value: twoChar, position: i });
        i += 2;
        continue;
      }
      if (twoChar === '==') {
        tokens.push({ type: 'EQ', value: twoChar, position: i });
        i += 2;
        continue;
      }
      if (twoChar === '!=') {
        tokens.push({ type: 'NEQ', value: twoChar, position: i });
        i += 2;
        continue;
      }
      if (twoChar === '>=') {
        tokens.push({ type: 'GTE', value: twoChar, position: i });
        i += 2;
        continue;
      }
      if (twoChar === '<=') {
        tokens.push({ type: 'LTE', value: twoChar, position: i });
        i += 2;
        continue;
      }

      if (ch === '!') {
        tokens.push({ type: 'NOT', value: ch, position: i });
        i += 1;
        continue;
      }
      if (ch === '>') {
        tokens.push({ type: 'GT', value: ch, position: i });
        i += 1;
        continue;
      }
      if (ch === '<') {
        tokens.push({ type: 'LT', value: ch, position: i });
        i += 1;
        continue;
      }

      if (ch === "'" || ch === '"') {
        const quote = ch;
        const start = i;
        i += 1;
        let value = '';
        let closed = false;
        while (i < input.length) {
          const cur = input[i]!;
          if (cur === '\\' && i + 1 < input.length) {
            value += input[i + 1]!;
            i += 2;
            continue;
          }
          if (cur === quote) {
            i += 1;
            closed = true;
            break;
          }
          value += cur;
          i += 1;
        }
        if (!closed) {
          throw new Error(`Незакрытый строковый литерал (позиция ${start}).`);
        }
        tokens.push({ type: 'STRING', value, position: start });
        continue;
      }

      if (/[0-9]/.test(ch) || (ch === '-' && i + 1 < input.length && /[0-9]/.test(input[i + 1]!))) {
        const start = i;
        if (ch === '-') {
          i += 1;
        }
        let hasDot = false;
        while (i < input.length) {
          const cur = input[i]!;
          if (/[0-9]/.test(cur)) {
            i += 1;
          } else if (cur === '.' && !hasDot) {
            hasDot = true;
            i += 1;
          } else {
            break;
          }
        }
        tokens.push({ type: 'NUMBER', value: input.slice(start, i), position: start });
        continue;
      }

      if (/[A-Za-z_]/.test(ch)) {
        const start = i;
        while (i < input.length && /[A-Za-z0-9_]/.test(input[i]!)) {
          i += 1;
        }
        const word = input.slice(start, i);
        if (word === 'true' || word === 'false') {
          tokens.push({ type: 'BOOLEAN', value: word, position: start });
        } else {
          tokens.push({ type: 'IDENT', value: word, position: start });
        }
        continue;
      }

      throw new Error(`Недопустимый символ «${ch}» в условии (позиция ${i}).`);
    }

    tokens.push({ type: 'EOF', value: '', position: input.length });
    return tokens;
  }

  private readQuestionnaireField(
    questionnaire: Questionnaire,
    fieldName: string,
  ): EvalValue {
    const getterName = `get${fieldName.charAt(0).toUpperCase()}${fieldName.slice(1)}`;
    const getter = Reflect.get(questionnaire, getterName);
    if (typeof getter !== 'function') {
      throw new Error(
        `Неизвестное поле анкеты «${fieldName}» (геттер ${getterName} не найден).`,
      );
    }

    const value: unknown = Reflect.apply(getter, questionnaire, []);
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value instanceof Date
    ) {
      return value;
    }

    throw new Error(
      `Неподдерживаемый тип значения поля «${fieldName}» в условии.`,
    );
  }

  private expectBoolean(value: EvalValue, context: string): boolean {
    if (typeof value !== 'boolean') {
      throw new Error(
        `Ожидалось логическое значение для «${context}», получено ${typeof value}.`,
      );
    }
    return value;
  }

  private compare(
    left: EvalValue,
    right: EvalValue,
    op: 'EQ' | 'NEQ' | 'GT' | 'GTE' | 'LT' | 'LTE',
  ): boolean {
    const [a, b] = this.coerceComparablePair(left, right);
    switch (op) {
      case 'EQ':
        return a === b;
      case 'NEQ':
        return a !== b;
      case 'GT':
        return this.orderValues(a, b) > 0;
      case 'GTE':
        return this.orderValues(a, b) >= 0;
      case 'LT':
        return this.orderValues(a, b) < 0;
      case 'LTE':
        return this.orderValues(a, b) <= 0;
    }
  }

  private coerceComparablePair(
    left: EvalValue,
    right: EvalValue,
  ): [string | number | boolean, string | number | boolean] {
    if (left instanceof Date && right instanceof Date) {
      return [left.getTime(), right.getTime()];
    }
    if (left instanceof Date && typeof right === 'string') {
      return [this.toIsoDate(left), right];
    }
    if (typeof left === 'string' && right instanceof Date) {
      return [left, this.toIsoDate(right)];
    }
    if (left instanceof Date || right instanceof Date) {
      throw new Error('Дату в условии можно сравнивать только с датой или строкой YYYY-MM-DD.');
    }
    return [left, right];
  }

  private orderValues(
    a: string | number | boolean,
    b: string | number | boolean,
  ): number {
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }
    if (typeof a === 'string' && typeof b === 'string') {
      return a < b ? -1 : a > b ? 1 : 0;
    }
    throw new Error(
      `Нельзя упорядочивать значения несовместимых типов (${typeof a} и ${typeof b}).`,
    );
  }

  private toIsoDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
