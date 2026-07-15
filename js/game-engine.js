const DIRECTIONS = new Set(["up", "down", "left", "right"]);

function createEmptyGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

function gridsEqual(a, b) {
  return a.every((row, rowIndex) => row.every((value, columnIndex) => value === b[rowIndex][columnIndex]));
}

function coordinatesForLine(direction, lineIndex, size) {
  const coordinates = [];

  for (let offset = 0; offset < size; offset += 1) {
    if (direction === "left") coordinates.push([lineIndex, offset]);
    if (direction === "right") coordinates.push([lineIndex, size - 1 - offset]);
    if (direction === "up") coordinates.push([offset, lineIndex]);
    if (direction === "down") coordinates.push([size - 1 - offset, lineIndex]);
  }

  return coordinates;
}

function collapseLine(values, size) {
  const occupied = values.filter((value) => value !== 0);
  const collapsed = [];
  const mergedIndices = [];
  let scoreGain = 0;

  for (let index = 0; index < occupied.length; index += 1) {
    const value = occupied[index];
    const nextValue = occupied[index + 1];

    if (value === nextValue) {
      const mergedValue = value * 2;
      collapsed.push(mergedValue);
      mergedIndices.push(collapsed.length - 1);
      scoreGain += mergedValue;
      index += 1;
    } else {
      collapsed.push(value);
    }
  }

  while (collapsed.length < size) collapsed.push(0);

  return { values: collapsed, mergedIndices, scoreGain };
}

export function moveGrid(grid, direction) {
  if (!DIRECTIONS.has(direction)) {
    throw new Error(`Unsupported move direction: ${direction}`);
  }

  const size = grid.length;
  const nextGrid = createEmptyGrid(size);
  const mergedCells = [];
  let scoreGain = 0;

  for (let lineIndex = 0; lineIndex < size; lineIndex += 1) {
    const coordinates = coordinatesForLine(direction, lineIndex, size);
    const values = coordinates.map(([row, column]) => grid[row][column]);
    const collapsed = collapseLine(values, size);

    scoreGain += collapsed.scoreGain;

    coordinates.forEach(([row, column], valueIndex) => {
      nextGrid[row][column] = collapsed.values[valueIndex];
    });

    collapsed.mergedIndices.forEach((valueIndex) => {
      const [row, column] = coordinates[valueIndex];
      mergedCells.push({ row, column });
    });
  }

  return {
    grid: nextGrid,
    mergedCells,
    moved: !gridsEqual(grid, nextGrid),
    scoreGain,
  };
}

export function hasAvailableMove(grid) {
  const size = grid.length;

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const value = grid[row][column];

      if (value === 0) return true;
      if (column + 1 < size && value === grid[row][column + 1]) return true;
      if (row + 1 < size && value === grid[row + 1][column]) return true;
    }
  }

  return false;
}

export class Game2048 {
  constructor({ size = 4, target = 2048, rng = Math.random } = {}) {
    this.size = size;
    this.target = target;
    this.rng = rng;
    this.start();
  }

  start() {
    this.grid = createEmptyGrid(this.size);
    this.score = 0;
    this.won = false;
    this.keepPlaying = false;
    this.over = false;
    this.undoState = null;
    this.spawnedCell = null;
    this.mergedCells = [];
    this.lastScoreGain = 0;
    this.addRandomTile();
    this.addRandomTile();
    return this.snapshot();
  }

  move(direction) {
    const result = moveGrid(this.grid, direction);
    this.lastScoreGain = 0;
    this.mergedCells = [];
    this.spawnedCell = null;

    if (!result.moved) {
      this.over = !hasAvailableMove(this.grid);
      return { ...this.snapshot(), moved: false };
    }

    this.undoState = this.captureState();
    this.grid = result.grid;
    this.score += result.scoreGain;
    this.lastScoreGain = result.scoreGain;
    this.mergedCells = result.mergedCells;
    this.won = this.won || this.grid.some((row) => row.some((value) => value >= this.target));
    this.spawnedCell = this.addRandomTile();
    this.over = !hasAvailableMove(this.grid);

    return { ...this.snapshot(), moved: true };
  }

  undo() {
    if (!this.undoState) return false;

    const previous = this.undoState;
    this.grid = cloneGrid(previous.grid);
    this.score = previous.score;
    this.won = previous.won;
    this.keepPlaying = previous.keepPlaying;
    this.over = previous.over;
    this.undoState = null;
    this.spawnedCell = null;
    this.mergedCells = [];
    this.lastScoreGain = 0;
    return true;
  }

  continueAfterWin() {
    this.keepPlaying = true;
  }

  canUndo() {
    return Boolean(this.undoState);
  }

  captureState() {
    return {
      grid: cloneGrid(this.grid),
      score: this.score,
      won: this.won,
      keepPlaying: this.keepPlaying,
      over: this.over,
    };
  }

  addRandomTile() {
    const emptyCells = [];

    for (let row = 0; row < this.size; row += 1) {
      for (let column = 0; column < this.size; column += 1) {
        if (this.grid[row][column] === 0) emptyCells.push({ row, column });
      }
    }

    if (emptyCells.length === 0) return null;

    const randomIndex = Math.min(emptyCells.length - 1, Math.floor(this.rng() * emptyCells.length));
    const cell = emptyCells[randomIndex];
    const value = this.rng() < 0.9 ? 2 : 4;
    this.grid[cell.row][cell.column] = value;

    return { ...cell, value };
  }

  snapshot() {
    return {
      grid: cloneGrid(this.grid),
      score: this.score,
      won: this.won,
      keepPlaying: this.keepPlaying,
      over: this.over,
      canUndo: this.canUndo(),
      spawnedCell: this.spawnedCell ? { ...this.spawnedCell } : null,
      mergedCells: this.mergedCells.map((cell) => ({ ...cell })),
      lastScoreGain: this.lastScoreGain,
    };
  }
}
