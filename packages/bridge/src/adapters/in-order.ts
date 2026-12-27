/** Work in one conversation goes one after the other, also after something failed. Different conversations don't wait for each other. */
export class InOrder {
  private last = new Map<string, Promise<unknown>>();

  run<T>(thread: string, work: () => Promise<T>): Promise<T> {
    const before = this.last.get(thread) ?? Promise.resolve();
    const mine = before.catch(() => {}).then(work);
    this.last.set(thread, mine);
    const forget = () => {
      if (this.last.get(thread) === mine) this.last.delete(thread);
    };
    mine.then(forget, forget);
    return mine;
  }
}
