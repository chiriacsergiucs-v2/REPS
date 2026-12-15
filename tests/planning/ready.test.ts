// D-515 (Task 93): readyTasks. A task whose needed tasks are all dropped is not ready; done plus dropped is ready; a task
// with no needed tasks is ready. Plus the other conditions of the list: closed tasks, open questions, milestone, order.
import { describe, expect, test } from 'vitest';
import { readyTasks } from '../../scripts/planning/ready.mjs';

type Status = 'todo' | 'doing' | 'done' | 'dropped';
const task = (number: number, status: Status, tasks: number[] = [], questions: number[] = [], milestone = 'mvp') => ({
  number,
  status,
  milestone,
  needs: { tasks, questions, legal: [] as string[] },
});
const store = (tasks: ReturnType<typeof task>[], questions: Array<{ number: number; status: string }> = []) => ({
  tasks,
  questions,
});
const numbers = (list: Array<{ number: number }>) => list.map((t) => t.number);

describe('D-515 readyTasks', () => {
  test('a task with no needed tasks is ready', () => {
    expect(numbers(readyTasks(store([task(1, 'todo')])))).toEqual([1]);
  });

  test('a task whose needed tasks are all dropped is not ready', () => {
    const s = store([task(1, 'dropped'), task(2, 'dropped'), task(3, 'todo', [1, 2])]);
    expect(numbers(readyTasks(s))).toEqual([]);
  });

  test('done plus dropped is ready', () => {
    const s = store([task(1, 'done'), task(2, 'dropped'), task(3, 'todo', [1, 2])]);
    expect(numbers(readyTasks(s))).toEqual([3]);
  });

  test('all needed tasks done is ready; one still open is not', () => {
    expect(numbers(readyTasks(store([task(1, 'done'), task(2, 'todo', [1])])))).toEqual([2]);
    expect(numbers(readyTasks(store([task(1, 'todo'), task(2, 'doing'), task(3, 'todo', [1, 2])])))).toEqual([1, 2]);
  });

  test('a done or dropped task is never listed; a missing needed task blocks', () => {
    expect(numbers(readyTasks(store([task(1, 'done'), task(2, 'dropped')])))).toEqual([]);
    expect(numbers(readyTasks(store([task(1, 'todo', [99])])))).toEqual([]);
  });

  test('every needed question must be answered', () => {
    const questions = [
      { number: 1, status: 'answered' },
      { number: 2, status: 'open' },
    ];
    expect(numbers(readyTasks(store([task(1, 'todo', [], [1])], questions)))).toEqual([1]);
    expect(numbers(readyTasks(store([task(1, 'todo', [], [1, 2])], questions)))).toEqual([]);
    expect(numbers(readyTasks(store([task(1, 'todo', [], [3])], questions)))).toEqual([]);
  });

  test('the milestone filters and the list is in task-number order', () => {
    const s = store([task(5, 'todo'), task(2, 'todo', [], [], 'pilot'), task(3, 'todo')]);
    expect(numbers(readyTasks(s))).toEqual([2, 3, 5]);
    expect(numbers(readyTasks(s, 'pilot'))).toEqual([2]);
    expect(numbers(readyTasks(s, 'v1'))).toEqual([]);
  });
});
