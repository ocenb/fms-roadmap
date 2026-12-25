import { EntryPurpose } from './EntryPurpose.js';

/**
 * Сведения о пребывании иностранного гражданина в РФ (ЛР 2 / ЛР 5: Анкета).
 */
export class Questionnaire {
  private entryDate: Date;
  private entryPurpose: EntryPurpose;
  private stayDurationDays: number;
  private hasPreviousProcedures: boolean;

  public constructor(
    entryDate: Date,
    entryPurpose: EntryPurpose,
    stayDurationDays: number,
    hasPreviousProcedures: boolean,
  ) {
    this.entryDate = new Date(entryDate.getTime());
    this.entryPurpose = entryPurpose;
    this.stayDurationDays = stayDurationDays;
    this.hasPreviousProcedures = hasPreviousProcedures;
  }

  /** Обновить поля существующей анкеты (ЛР 4 / ЛР 5: обновить). */
  public update(
    entryDate: Date,
    entryPurpose: EntryPurpose,
    stayDurationDays: number,
    hasPreviousProcedures: boolean,
  ): void {
    this.entryDate = new Date(entryDate.getTime());
    this.entryPurpose = entryPurpose;
    this.stayDurationDays = stayDurationDays;
    this.hasPreviousProcedures = hasPreviousProcedures;
  }

  /** ЛР 5: получитьДатуВъезда(). */
  public getEntryDate(): Date {
    return new Date(this.entryDate.getTime());
  }

  /** ЛР 5: получитьЦельВъезда(). */
  public getEntryPurpose(): EntryPurpose {
    return this.entryPurpose;
  }

  /** ЛР 5: получитьСрокПребыванияСуток(). */
  public getStayDurationDays(): number {
    return this.stayDurationDays;
  }

  /** ЛР 5: получитьРанееПроходилПроцедуры(). */
  public getHasPreviousProcedures(): boolean {
    return this.hasPreviousProcedures;
  }
}
