import { Bounds } from './bounds.js';

// Bacteria object
export class Bacteria {
  constructor() {
    this.coords = []; // coordinates of the bacteria
    this.expandedCoords = [];
    this.xCoords = []; // X values of the coordinate
    this.yCoords = []; // y values of the coordinate
    this.img = null; // img to store bacteria
    this.boundary = [];
    this.bounds = new Bounds(); // box to bound bacteria
    this.label = null;
    this.partImg = null;
    this.bgMean = null;
    this.partImgShape = [28, 28];
  }

  addCoord(x, y, expanding = false) {
    // add to my lists
    this.coords.push([x, y]);
    this.xCoords.push(x);
    this.yCoords.push(y);

    this.expandedCoords.push([x, y]);
    // update bounds
    this.bounds.add([x, y]);
  }

  resetBoundary() {
    const result = [];
    for (const [i, j] of this.expandedCoords) {
      if (this.isBoundary(i, j, this.expandedCoords)) {
        result.push([i, j]);
      }
    }
    this.boundary = result;
    return result;
  }

  getPixelMean() {
    return this.pixelMean;
  }

  outOfBounds(x, y) {
    return x < 0 || y < 0;
  }

  getNeighbors(x, y) {
    const neighbors = [];
    for (const [i, j] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      for (const a of [1, -1]) {
        const xx = x + i * a;
        const yy = y + j * a;
        if (!this.outOfBounds(xx, yy)) {
          neighbors.push([xx, yy]);
        }
      }
    }
    return neighbors;
  }

  expandBacteria(ntimes, img) {
    this.resetBoundary();
    for (let _ = 0; _ < ntimes; _++) {
      const boundaryCopy = this.boundary.map(c => [...c]);
      const newBoundary = [];
      
      for (const [x, y] of boundaryCopy) {
        for (const [xx, yy] of this.getNeighbors(x, y)) {
          if (xx >= img.rows || yy >= img.cols) {
            continue;
          }
          const coordStr = JSON.stringify([xx, yy]);
          const isInExpanded = this.expandedCoords.some(
            c => JSON.stringify(c) === coordStr
          );
          if (!isInExpanded) {
            this.expandedCoords.push([xx, yy]);
            newBoundary.push([xx, yy]);
            this.bounds.add([xx, yy]);
          }
        }
      }
      
      this.boundary = newBoundary;
    }
  }

  retrievePixels(img) {
    const shape = this.bounds.suggestShape();
    this.img = new cv.Mat.zeros(shape[0], shape[1], cv.CV_8UC3);
    this.pixels = [];

    for (const [x, y] of this.expandedCoords) {
      const imgX = x - this.bounds.top;
      const imgY = y - this.bounds.left;
      const pixel = img.ucharPtr(x, y);
      const targetPixel = this.img.ucharPtr(imgX, imgY);
      targetPixel[0] = pixel[0];
      targetPixel[1] = pixel[1];
      targetPixel[2] = pixel[2];
    }
  }

  padImg(desiredShape) {
    const [height, width] = this.imgShape();
    const [desiredHeight, desiredWidth] = desiredShape;
    if (desiredWidth < width || desiredHeight < height) {
      console.warn(
        `Cannot perform padding with desired shape smaller or equal to ${this.imgShape()}`
      );
      return -1;
    }
    const hdiff = Math.abs(desiredHeight - height);
    const wdiff = Math.abs(desiredWidth - width);
    const top = Math.floor(hdiff / 2);
    const bottom = Math.ceil((hdiff + 1) / 2);
    const left = Math.floor(wdiff / 2);
    const right = Math.ceil((wdiff + 1) / 2);
    
    this.img = cv.copyMakeBorder(
      this.img,
      top,
      bottom,
      left,
      right,
      cv.BORDER_CONSTANT,
      new cv.Scalar(0, 0, 0, 0)
    );
    return 1;
  }

  getPartialImg(img) {
    const [xc, yc] = this.getCenter();
    const [xSize, ySize] = this.partImgShape;
    const t = Math.max(xc - Math.floor(xSize / 2), 0);
    const l = Math.max(yc - Math.floor(ySize / 2), 0);
    const b = Math.min(xc + Math.ceil(xSize / 2), img.rows);
    const r = Math.min(yc + Math.ceil(ySize / 2), img.cols);
    
    const rect = new cv.Rect(l, t, r - l + 1, b - t + 1);
    this.partImg = img.roi(rect);
    return this.partImg;
  }

  bgImg(bias = 5) {
    const gray = new cv.Mat();
    cv.cvtColor(this.partImg, gray, cv.COLOR_BGR2GRAY);
    
    const flat = gray.data;
    const median = this.median(Array.from(flat));
    const threshold = median - bias;
    
    const pimg = new cv.Mat();
    cv.threshold(gray, pimg, threshold, 255, cv.THRESH_BINARY);
    
    const mask = new cv.Mat();
    pimg.convertTo(mask, cv.CV_8U);
    
    const bgImg = new cv.Mat();
    cv.bitwise_and(this.partImg, this.partImg, bgImg, mask);
    
    gray.delete();
    pimg.delete();
    mask.delete();
    
    return bgImg;
  }

  median(arr) {
    const sorted = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  getBgMean() {
    if (this.bgMean === null) {
      const bImg = this.bgImg();
      
      const pixelSum = [0, 0, 0];
      const count = [0, 0, 0];
      
      for (let i = 0; i < bImg.rows; i++) {
        for (let j = 0; j < bImg.cols; j++) {
          const pixel = bImg.ucharPtr(i, j);
          if (pixel[0] !== 0 || pixel[1] !== 0 || pixel[2] !== 0) {
            pixelSum[0] += pixel[0];
            pixelSum[1] += pixel[1];
            pixelSum[2] += pixel[2];
            count[0]++;
            count[1]++;
            count[2]++;
          }
        }
      }
      
      this.bgMean = [
        count[0] > 0 ? pixelSum[0] / count[0] : 0,
        count[1] > 0 ? pixelSum[1] / count[1] : 0,
        count[2] > 0 ? pixelSum[2] / count[2] : 0,
      ];
      
      bImg.delete();
    }
    return this.bgMean;
  }

  getBgStd() {
    if (this.bgMean === null) {
      this.getBgMean();
    }
    // Similar implementation for std if needed
    return this.bgMean;
  }

  // This image is mostly used as a feature to feed LeNet5
  bgNormalized() {
    return [this.img, this.getBgMean()];
  }

  imgMean(img) {
    const gray = new cv.Mat();
    cv.cvtColor(img, gray, cv.COLOR_BGR2GRAY);
    const flat = Array.from(gray.data);
    const nonZero = flat.filter(v => v !== 0);
    gray.delete();
    return nonZero.length > 0
      ? nonZero.reduce((a, b) => a + b, 0) / nonZero.length
      : 0;
  }

  imgStd(img) {
    const gray = new cv.Mat();
    cv.cvtColor(img, gray, cv.COLOR_BGR2GRAY);
    const flat = Array.from(gray.data);
    const nonZero = flat.filter(v => v !== 0);
    const mean = this.imgMean(img);
    const variance =
      nonZero.length > 0
        ? nonZero.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) /
          nonZero.length
        : 0;
    gray.delete();
    return Math.sqrt(variance);
  }

  size() {
    return this.xCoords.length;
  }

  imgShape() {
    if (this.img !== null) {
      return [this.img.rows, this.img.cols];
    } else {
      return this.bounds.suggestShape();
    }
  }

  getFeature() {
    return this.img;
  }

  isBoundary(x, y, coords = null) {
    if (coords === null) {
      coords = this.coords;
    }
    for (const [xx, yy] of this.getNeighbors(x, y)) {
      const coordStr = JSON.stringify([xx, yy]);
      const isInCoords = coords.some(c => JSON.stringify(c) === coordStr);
      if (!isInCoords) {
        return true;
      }
    }
    return false;
  }

  dist(pt1, pt2) {
    return Math.sqrt(
      Math.pow(pt1[0] - pt2[0], 2) + Math.pow(pt1[1] - pt2[1], 2)
    );
  }

  getEndPts() {
    let maxD = 0;
    const initPt = this.coords[0];
    let maxPt = initPt;
    for (const pt of this.coords) {
      const d = this.dist(pt, initPt);
      if (d > maxD) {
        maxPt = pt;
        maxD = d;
      }
    }

    maxD = 0;
    const newInitPt = maxPt;
    for (const pt of this.coords) {
      const d = this.dist(pt, newInitPt);
      if (d > maxD) {
        maxPt = pt;
        maxD = d;
      }
    }
    return [newInitPt, maxPt];
  }

  getCenter() {
    const [pt1, pt2] = this.getEndPts();
    return [
      Math.floor((pt1[0] + pt2[0]) / 2),
      Math.floor((pt1[1] + pt2[1]) / 2),
    ];
  }

  estDiameter() {
    const [pt1, pt2] = this.getEndPts();
    return this.dist(pt1, pt2);
  }
}

