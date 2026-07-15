import assert from "node:assert/strict";
import test from "node:test";

import { Game2048, hasAvailableMove, moveGrid } from "../js/game-engine.js";

test("merges each pair only once when moving left", () => {
  const grid = [
    [2, 2, 2, 2],
    [4, 4, 8, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  const result = moveGrid(grid, "left");

  assert.deepEqual(result.grid[0], [4, 4, 0, 0]);
  assert.deepEqual(result.grid[1], [8, 8, 0, 0]);
  assert.equal(result.scoreGain, 16);
  assert.equal(result.moved, true);
});

test("moves and merges toward the right edge", () => {
  const grid = [
    [2, 0, 2, 4],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];

  const result = moveGrid(grid, "right");

  assert.deepEqual(result.grid[0], [0, 0, 4, 4]);
  assert.equal(result.scoreGain, 4);
});

test("handles vertical merges", () => {
  const grid = [
    [2, 4, 0, 0],
    [2, 4, 0, 0],
    [4, 8, 0, 0],
    [4, 8, 0, 0],
  ];

  const result = moveGrid(grid, "down");

  assert.deepEqual(result.grid, [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [4, 8, 0, 0],
    [8, 16, 0, 0],
  ]);
  assert.equal(result.scoreGain, 36);
});

test("detects locked and playable grids", () => {
  const locked = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ];
  const playable = locked.map((row) => [...row]);
  playable[3][3] = 4;

  assert.equal(hasAvailableMove(locked), false);
  assert.equal(hasAvailableMove(playable), true);
});

test("undo restores the exact pre-move grid and score", () => {
  const game = new Game2048({ rng: () => 0 });
  game.grid = [
    [2, 2, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  game.score = 12;

  const moved = game.move("left");
  assert.equal(moved.score, 16);
  assert.equal(moved.canUndo, true);
  assert.equal(game.undo(), true);
  assert.deepEqual(game.grid, [
    [2, 2, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  assert.equal(game.score, 12);
  assert.equal(game.undo(), false);
});

