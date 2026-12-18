export interface ClockServiceParams {
  /** Source of the current instant; tests pass a fixed one. */
  getNow?: () => Date;
}
