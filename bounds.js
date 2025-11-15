// Bounds class to bound each bacteria by a box
export class Bounds {
  constructor() {
    this.init = false;
    this.left = -1;
    this.right = -1;
    this.top = -1;
    this.bottom = -1;
  }

  add(coord) {
    // coord in form [x, y]
    const [x, y] = coord;

    // Init part
    if (!this.init) {
      this.left = y;
      this.right = y;
      this.top = x;
      this.bottom = x;
      this.init = true;
    } else {
      // Update boundaries
      this.left = Math.min(this.left, y);
      this.right = Math.max(this.right, y);
      this.top = Math.min(this.top, x);
      this.bottom = Math.max(this.bottom, x);
    }
  }

  // shape of the bound
  suggestShape() {
    return [this.bottom - this.top + 1, this.right - this.left + 1];
  }

  // return informations needed for the bound
  info() {
    return [this.left, this.right, this.top, this.bottom];
  }

  // Convert to string (easier to print)
  toString() {
    return `left: ${this.left} right: ${this.right} top: ${this.top} bottom: ${this.bottom}`;
  }
}

