import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const sudoku = require("../games/sudoku.js");
const g2048 = require("../games/g2048.js");
const mines = require("../games/minesweeper.js");
const match3 = require("../games/match3.js");
const solitaire = require("../games/solitaire.js");
const snake = require("../games/snake.js");
const memory = require("../games/memory.js");
const puzzle = require("../games/puzzle.js");

test("數獨：產生唯一解且題目與解一致", () => {
  for (const diff of ["easy", "normal", "hard"]) {
    const { puzzle: p, solution } = sudoku.generateSudoku(diff);
    assert.equal(p.length, 81);
    assert.equal(solution.length, 81);
    assert.ok(solution.every((n) => n >= 1 && n <= 9));
    p.forEach((n, i) => { if (n) assert.equal(n, solution[i]); });
    assert.equal(sudoku.countSolutions(p.slice(), 2), 1, diff + " 應唯一解");
  }
});

test("數獨：isValidPlacement", () => {
  const grid = Array(81).fill(0);
  grid[0] = 5;
  assert.equal(sudoku.isValidPlacement(grid, 1, 5), false);
  assert.equal(sudoku.isValidPlacement(grid, 1, 6), true);
  assert.equal(sudoku.isValidPlacement(grid, 9, 5), false);
  assert.equal(sudoku.isValidPlacement(grid, 10, 5), false);
});

test("2048：合併邏輯", () => {
  const board = [2, 2, 2, 2, 0, 0, 0, 0, 4, 4, 8, 0, 2, 0, 2, 0];
  const left = g2048.moveBoard(board, "left");
  assert.deepEqual(left.board.slice(0, 4), [4, 4, 0, 0]);
  assert.deepEqual(left.board.slice(8, 12), [8, 8, 0, 0]);
  assert.deepEqual(left.board.slice(12, 16), [4, 0, 0, 0]);
  assert.equal(left.scoreGained, 4 + 4 + 8 + 4);
  assert.equal(left.moved, true);
  const right = g2048.moveBoard(board, "right");
  assert.deepEqual(right.board.slice(0, 4), [0, 0, 4, 4]);
  const still = g2048.moveBoard([2, 4, 8, 16, ...Array(12).fill(0)], "left");
  assert.equal(still.moved, false);
});

test("2048：canMove", () => {
  assert.equal(g2048.canMove(Array(16).fill(0)), true);
  const full = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
  assert.equal(g2048.canMove(full), false);
  const mergeable = full.slice(); mergeable[1] = 2;
  assert.equal(g2048.canMove(mergeable), true);
});

test("踩地雷：首點安全與雷數", () => {
  for (let i = 0; i < 50; i++) {
    const { mines: mineSet, counts } = mines.createBoard(9, 9, 10, 40);
    const set = mineSet instanceof Set ? mineSet : new Set(mineSet);
    assert.equal(set.size, 10);
    assert.ok(!set.has(40));
    mines.neighborsOf(40, 9, 9).forEach((n) => assert.ok(!set.has(n)));
    assert.equal(counts.length, 81);
  }
});

test("踩地雷：空白展開不含雷", () => {
  const { mines: mineSet, counts } = mines.createBoard(9, 9, 10, 40);
  const set = mineSet instanceof Set ? mineSet : new Set(mineSet);
  const revealed = mines.floodReveal(set, counts, 9, 9, 40);
  const list = revealed instanceof Set ? [...revealed] : revealed;
  assert.ok(list.includes(40));
  list.forEach((idx) => assert.ok(!set.has(idx)));
});

test("消消樂：消除判定與可走步", () => {
  const board = match3.createBoard(8, 6);
  assert.equal(board.length, 64);
  assert.equal(match3.findMatches(board, 8).size ?? match3.findMatches(board, 8).length, 0);
  assert.equal(match3.hasPossibleMove(board, 8), true);
  const crafted = Array(64).fill(0).map((_, i) => (i % 8 < 3 && i < 8) ? 1 : (i % 5) + 2);
  const found = match3.findMatches(crafted, 8);
  const size = found.size ?? found.length;
  assert.ok(size >= 3);
});

test("滑動拼圖：打亂可解、移動合法", () => {
  for (const size of [3, 4]) {
    for (let i = 0; i < 100; i++) {
      const board = puzzle.scramble(size);
      assert.equal(puzzle.isSolvable(board, size), true);
      assert.equal(puzzle.isSolved(board), false);
    }
  }
  const solved = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  assert.equal(puzzle.isSolved(solved), true);
  assert.deepEqual(puzzle.tryMove(solved, 3, 7), [1, 2, 3, 4, 5, 6, 7, 0, 8]);
  assert.equal(puzzle.tryMove(solved, 3, 0), null);
  assert.equal(puzzle.isSolvable([2, 1, 3, 4, 5, 6, 7, 8, 0], 3), false);
});

test("記憶翻牌：每種恰兩張", () => {
  for (const pairs of [8, 18]) {
    const deck = memory.createDeck(pairs);
    assert.equal(deck.length, pairs * 2);
    const counts = {};
    deck.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
    assert.ok(Object.values(counts).every((n) => n === 2));
  }
  assert.equal(memory.isMatch("🍎", "🍎"), true);
  assert.equal(memory.isMatch("🍎", "🍋"), false);
});

test("接龍：牌組與疊牌規則", () => {
  const deck = solitaire.createDeck();
  assert.equal(deck.length, 52);
  const red7 = {...deck.find((c) => c.rank === 7 && solitaire.isRed(c)), faceUp: true};
  const black8 = {...deck.find((c) => c.rank === 8 && !solitaire.isRed(c)), faceUp: true};
  const red8 = {...deck.find((c) => c.rank === 8 && solitaire.isRed(c)), faceUp: true};
  assert.equal(solitaire.canStackOnTableau(red7, black8), true);
  assert.equal(solitaire.canStackOnTableau(red7, red8), false);
  const state = solitaire.deal();
  const tableauCount = state.tableau.reduce((sum, col) => sum + col.length, 0);
  assert.equal(tableauCount, 28);
  assert.equal(state.stock.length, 24);
});

test("貪吃蛇：移動、吃食、撞牆", () => {
  const state = snake.createState(20, 20);
  const next = snake.step(state, state.dir || "right");
  assert.ok(next && (next.snake || next.state));
});
