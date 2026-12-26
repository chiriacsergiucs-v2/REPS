// The extra fake data ports of run-mocks.ts, apart so that its `@reps/domain-food` factory can load them. Not a test file.
type Port = Record<string, jest.Mock>;
export const mockPorts = {
  foodRecipes: {} as Port,
  foodPlans: {} as Port,
  foodPlanDiary: {} as Port,
  foodGrocery: {} as Port,
  foodPrep: {} as Port,
  foodBudget: {} as Port,
};
const offline = async () => ({ ok: false, error: { kind: 'offline' } });
const fake = (store: Port) =>
  new Proxy({}, { get: (_target, name: string) => (store[name] ??= jest.fn(offline)) }) as never;
export const fakes = () => Object.fromEntries(Object.entries(mockPorts).map(([name, store]) => [name, fake(store)]));
