// Frontier object for BFS-like operations
export class Frontier {
  constructor() {
    this.record = {};
    this.frontier = [];
  }

  add(item) {
    this.frontier.push(item);
    this.record[JSON.stringify(item)] = true;
  }

  pop() {
    if (this.frontier.length === 0) {
      return null;
    }
    const item = this.frontier[0];
    this.record[JSON.stringify(item)] = false;
    this.frontier = this.frontier.slice(1);
    return item;
  }

  contains(item) {
    const key = JSON.stringify(item);
    return (key in this.record) && this.record[key];
  }

  isEmpty() {
    return this.frontier.length === 0;
  }
}

