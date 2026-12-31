import type { TestContext } from 'node:test';

// Prisma delegates expose methods through a proxy, so node:test cannot find an own method descriptor.
export function stubPrisma<Args extends unknown[], Result>(
  context: TestContext,
  delegate: object,
  method: string,
  implementation: (...args: Args) => Result,
) {
  const original = Reflect.get(delegate, method);
  const stub = context.mock.fn(implementation);
  if (!Reflect.set(delegate, method, stub)) throw new Error(`Could not stub Prisma method ${method}`);
  context.after(() => { Reflect.set(delegate, method, original); });
  return stub;
}
