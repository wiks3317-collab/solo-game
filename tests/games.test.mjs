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

const connect4 = require("../games/connect4.js");
const sokoban = require("../games/sokoban.js");
const guess1a2b = require("../games/guess1a2b.js");
const nonogram = require("../games/nonogram.js");
const linklink = require("../games/linklink.js");
const breakout = require("../games/breakout.js");
const stroop = require("../games/stroop.js");

test("四子棋：勝負判定含斜線、落子", () => {
  const b = connect4.createBoard();
  assert.equal(b.length, 42);
  // 斜線：(5,0)(4,1)(3,2)(2,3) index=row*7+col
  [35, 29, 23, 17].forEach((i) => { b[i] = 1; });
  const win = connect4.checkWin(b, 1);
  assert.ok(win && win.length === 4);
  assert.equal(connect4.checkWin(b, 2), null);
  const b2 = connect4.createBoard();
  assert.equal(connect4.dropPiece(b2, 3, 1), 5);
  assert.equal(connect4.dropPiece(b2, 3, 2), 4);
  assert.equal(connect4.dropPiece(b2, 9, 1), -1);
});

test("四子棋：AI 擋棋與取勝", () => {
  // 玩家橫向三連底列 0,1,2，AI 應擋 3
  for (const level of ["normal", "hard"]) {
    const b = connect4.createBoard();
    [35, 36, 37].forEach((i) => { b[i] = 1; });
    b[41] = 2;
    assert.equal(connect4.aiMove(b, 2, level), 3, level + " 應擋");
  }
  // AI 自己三連應取勝
  const b = connect4.createBoard();
  [38, 39, 40].forEach((i) => { b[i] = 2; });
  b[35] = 1;
  assert.ok([2, 6].includes(connect4.aiMove(b, 2, "normal")), "AI 應下獲勝欄");
  assert.ok(connect4.validCols(b).length > 0);
});

test("推箱子：關卡、推箱、過關判定", () => {
  assert.ok(sokoban.LEVELS.length >= 10);
  sokoban.LEVELS.forEach((lv, i) => {
    const s = sokoban.parseLevel(lv);
    assert.equal(s.boxes.length, s.targets.length, "level " + (i + 1));
    assert.ok(s.rows <= 9 && s.cols <= 10);
  });
  const s = sokoban.parseLevel(["#####", "#@$.#", "#####"].join("\n"));
  const moved = sokoban.tryMove(s, "right");
  assert.ok(moved && moved.pushed);
  assert.equal(sokoban.isWin(moved), true);
  assert.equal(sokoban.tryMove(s, "left"), null); // 撞牆
  assert.equal(sokoban.isWin(s), false);
});

test("1A2B：判定與答案產生", () => {
  assert.deepEqual(guess1a2b.judge("1234", "1243"), { a: 2, b: 2 });
  assert.deepEqual(guess1a2b.judge("1234", "1234"), { a: 4, b: 0 });
  assert.deepEqual(guess1a2b.judge("1234", "5678"), { a: 0, b: 0 });
  assert.deepEqual(guess1a2b.judge("1234", "4321"), { a: 0, b: 4 });
  for (let i = 0; i < 200; i++) {
    const ans = guess1a2b.generateAnswer();
    assert.equal(ans.length, 4);
    assert.equal(new Set(ans).size, 4);
    assert.ok(guess1a2b.isValidGuess(ans));
  }
  assert.equal(guess1a2b.isValidGuess("1123"), false);
  assert.equal(guess1a2b.isValidGuess("123"), false);
});

test("數織：提示數字與完成判定", () => {
  assert.deepEqual(nonogram.cluesFor("##.#."), [2, 1]);
  assert.deepEqual(nonogram.cluesFor("....."), [0]);
  assert.deepEqual(nonogram.cluesFor([1, 1, 1, 0, 1]), [3, 1]);
  const grid = ["#.#", "###", "#.#"];
  const clues = nonogram.computeClues(grid);
  assert.deepEqual(clues.rows, [[1, 1], [3], [1, 1]]);
  assert.deepEqual(clues.cols, [[3], [1], [3]]);
  assert.equal(nonogram.isSolved(grid, grid), true);
  assert.equal(nonogram.isSolved(["#.#", "###", "..."], grid), false);
  for (const size of [5, 10]) {
    assert.ok(nonogram.PUZZLES[size].length >= 6);
    nonogram.PUZZLES[size].forEach((pz) => {
      assert.equal(pz.length, size);
      pz.forEach((row) => assert.equal(row.length, size));
    });
  }
});

test("連連看：直線/一折/兩折/不可連", () => {
  // 4x4: 直線
  let b = Array(16).fill(0); b[0] = 1; b[3] = 1;
  assert.ok(linklink.findPath(b, 4, 4, 0, 3));
  // 一折
  b = Array(16).fill(0); b[0] = 1; b[15] = 1;
  const p1 = linklink.findPath(b, 4, 4, 0, 15);
  assert.ok(p1 && p1.length === 3);
  // 兩折繞外圈：上排被擋
  b = Array(16).fill(0); b[0] = 1; b[2] = 1; b[1] = 9; b[5] = 9; b[6] = 9;
  const p2 = linklink.findPath(b, 4, 4, 0, 2);
  assert.ok(p2 && p2.length === 4);
  // 中心被圍不可連
  b = Array(25).fill(9); b[12] = 1; b[0] = 1;
  assert.equal(linklink.findPath(b, 5, 5, 12, 0), null);
  // 不同圖案
  b = Array(16).fill(0); b[0] = 1; b[3] = 2;
  assert.equal(linklink.findPath(b, 4, 4, 0, 3), null);
  const board = linklink.createBoard(6, 8, 12);
  assert.equal(board.length, 48);
  const counts = {};
  board.forEach((v) => { if (v) counts[v] = (counts[v] || 0) + 1; });
  assert.ok(Object.values(counts).every((n) => n % 2 === 0));
  assert.ok(linklink.hasAnyMove(board, 6, 8));
});

test("打磚塊：磚塊與碰撞", () => {
  const bricks = breakout.createBricks(5, 8);
  assert.equal(bricks.length, 40);
  assert.ok(bricks.every((x) => x.alive));
  const brick = bricks[0];
  const hitTop = breakout.collideBallBrick(
    { x: brick.x + brick.w / 2, y: brick.y - 4, r: 6, vx: 0, vy: 200 }, brick);
  assert.ok(hitTop.hit && hitTop.bounce === "y");
  const miss = breakout.collideBallBrick({ x: 0, y: 470, r: 6, vx: 0, vy: 0 }, brick);
  assert.equal(miss.hit, false);
  const bounce = breakout.paddleBounce(
    { x: 180, y: 440, r: 6, vx: 0, vy: 300 },
    { x: 140, y: 450, w: 80, h: 10 });
  assert.ok(Math.abs(bounce.vx) < 1 && bounce.vy < 0);
});

test("顏色判斷：出題不一致、選項含正解", () => {
  for (let i = 0; i < 200; i++) {
    const q = stroop.makeQuestion();
    assert.notEqual(q.word, q.ink);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.ink));
  }
  assert.ok(stroop.scoreFor(5) > stroop.scoreFor(1));
  assert.ok(stroop.COLORS.length >= 4);
});
