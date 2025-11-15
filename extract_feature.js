// Note: This file requires OpenCV.js to be loaded
// In React Native, you can use: npm install opencv-js or @techstark/opencv-js
// Make sure to initialize OpenCV before using these functions

import { Frontier } from './frontier.js';
import { Bacteria } from './bacteria.js';
import { MAX_DIAMETER, SIZE, C } from './hyperparameters.js';

// Utilities

// get 8 symmetries of an image
export function getSymmetries(img) {
  const symmetries = [];
  for (let i = 0; i < 4; i++) {
    let y = rotate90(img, i);
    for (const flip of [false, true]) {
      if (flip) {
        y = flipLR(y);
      }
      symmetries.push(y);
    }
  }
  return symmetries;
}

function rotate90(img, times) {
  let result = img.clone();
  for (let i = 0; i < times; i++) {
    const rotated = new cv.Mat();
    cv.rotate(result, rotated, cv.ROTATE_90_CLOCKWISE);
    result.delete();
    result = rotated;
  }
  return result;
}

function flipLR(img) {
  const flipped = new cv.Mat();
  cv.flip(img, flipped, 1);
  return flipped;
}

export function getFeatureImg(arrOfImgs, arrOfBackgrounds) {
  const results = [];
  for (let i = 0; i < arrOfImgs.length; i++) {
    const img = arrOfImgs[i];
    const bg = arrOfBackgrounds[i];
    
    // Extract RGB channels
    const channels = new cv.MatVector();
    cv.split(img, channels);
    const rImg = channels.get(2);
    const gImg = channels.get(1);
    const bImg = channels.get(0);
    
    // Calculate mean for non-zero pixels
    const rMean = meanNonZero(rImg);
    const gMean = meanNonZero(gImg);
    const bMean = meanNonZero(bImg);
    const bactColor = [rMean, gMean, bMean];
    
    const scale = [0, 0, 0];
    for (let j = 0; j < 3; j++) {
      const val = bactColor[j] - bg[j];
      if (Math.abs(val) >= 1e-4) {
        scale[j] = 1 / val;
      }
    }
    
    // Normalize image
    const normalizedImg = new cv.Mat();
    cv.subtract(img, new cv.Mat(img.rows, img.cols, cv.CV_8UC3, new cv.Scalar(bg[0], bg[1], bg[2], 0)), normalizedImg);
    
    // Set zero pixels to zero
    const mask = new cv.Mat();
    cv.inRange(img, new cv.Scalar(0, 0, 0, 0), new cv.Scalar(0, 0, 0, 0), mask);
    normalizedImg.setTo(new cv.Scalar(0, 0, 0, 0), mask);
    
    results.push(normalizedImg);
    
    channels.delete();
    rImg.delete();
    gImg.delete();
    bImg.delete();
    mask.delete();
  }
  return results;
}

function meanNonZero(mat) {
  const data = Array.from(mat.data);
  const nonZero = data.filter(v => v !== 0);
  return nonZero.length > 0
    ? nonZero.reduce((a, b) => a + b, 0) / nonZero.length
    : 0;
}

// largest box to include both shapes
export function maxBox(shape1, shape2) {
  return [
    Math.max(shape1[0], shape2[0]),
    Math.max(shape1[1], shape2[1]),
  ];
}

// Put elements in src to tar
export function copyPixel(src, tar) {
  for (let i = 0; i < src.length; i++) {
    tar[i] = Math.floor(src[i]);
  }
}

export function outOfBound(img, x) {
  return x < 0 || x >= img.rows;
}

// add a point to frontier and avoid duplicate points
export function addToFrontier(frontier, successors) {
  for (const successor of successors) {
    if (!frontier.contains(successor)) {
      frontier.add(successor);
    }
  }
}

// To prepare a function that returns non-zero unvisited neighbors of a position on the image
export function successorInit(img) {
  return function getSuccessor(x, y, visited) {
    const successors = [];
    for (const [i, j] of [[1, 0], [0, 1]]) {
      for (const d of [1, -1]) {
        const xx = x + i * d;
        const yy = y + j * d;
        if (
          xx < 0 ||
          xx >= img.rows ||
          yy < 0 ||
          yy >= img.cols ||
          img.ucharPtr(xx, yy)[0] === 0 ||
          visited[xx][yy]
        ) {
          continue;
        } else {
          successors.push([xx, yy]);
        }
      }
    }
    return successors;
  };
}

export function findBacteria(x, y, visited, img) {
  if (img.ucharPtr(x, y)[0] === 0 || visited[x][y]) {
    visited[x][y] = true;
    return null;
  }
  const frontier = new Frontier();
  frontier.add([x, y]);
  const bact = new Bacteria();
  const getSucc = successorInit(img);
  while (!frontier.isEmpty()) {
    // pop a node
    const node = frontier.pop();

    // use node to update rect
    const [xx, yy] = node;
    bact.addCoord(xx, yy);

    visited[xx][yy] = true;

    // get successors and push to frontier
    addToFrontier(frontier, getSucc(xx, yy, visited));
  }
  return bact;
}

// pass thresholded img to make this work
export function findAllBact(
  threshImg,
  origImg,
  label,
  maxDiameter = Infinity,
  expansionSize = 3,
  size = [0, Infinity],
  maxShape = null,
  imageName = 'current image',
  onProgress = null
) {
  const visited = Array(threshImg.rows)
    .fill(null)
    .map(() => Array(threshImg.cols).fill(false));

  const bacts = [];

  for (let i = 0; i < threshImg.rows; i++) {
    if (onProgress) {
      onProgress(i, threshImg.rows, imageName);
    }
    for (let j = 0; j < threshImg.cols; j++) {
      const bact = findBacteria(i, j, visited, threshImg);
      visited[i][j] = true;
      if (
        bact === null ||
        bact.size() < size[0] ||
        bact.size() > size[1]
      ) {
        continue;
      }
      if (bact.estDiameter() >= maxDiameter) {
        continue;
      }
      const bactShape = bact.bounds.suggestShape();
      if (
        maxShape !== null &&
        (bactShape[0] > maxShape[0] || bactShape[1] > maxShape[1])
      ) {
        continue;
      }
      bact.expandBacteria(expansionSize, threshImg);

      bact.retrievePixels(origImg);
      bact.getPartialImg(origImg);
      bact.getBgMean();
      bact.label = label;
      bacts.push(bact);
    }
  }

  return bacts;
}

export function coverUpperLeft(
  img,
  isThreshold,
  xCoverRange = 600,
  yCoverRange = 450
) {
  const color = isThreshold
    ? new cv.Scalar(0, 0, 0, 0)
    : new cv.Scalar(0, 0, 0, 0);
  const vertices = new cv.MatVector();
  const points = cv.matFromArray(3, 1, cv.CV_32SC2, [
    0,
    0,
    xCoverRange,
    0,
    0,
    yCoverRange,
  ]);
  vertices.push_back(points);
  cv.fillPoly(img, vertices, color);
  vertices.delete();
  points.delete();
  return img;
}

export function coverUpperRight(
  img,
  isThreshold,
  xCoverRange = 120,
  yCoverRange = 30
) {
  const color = isThreshold
    ? new cv.Scalar(0, 0, 0, 0)
    : new cv.Scalar(0, 0, 0, 0);
  const vertices = new cv.MatVector();
  const points = cv.matFromArray(3, 1, cv.CV_32SC2, [
    img.cols - xCoverRange - 1,
    0,
    img.cols - 1,
    yCoverRange,
    img.cols - 1,
    0,
  ]);
  vertices.push_back(points);
  cv.fillPoly(img, vertices, color);
  vertices.delete();
  points.delete();
  return img;
}

export function roi(img, isThreshold = false) {
  coverUpperLeft(img, isThreshold);
  coverUpperRight(img, isThreshold);
  return img;
}

export function drawBacteria(img, bact, color = [0, 255, 0], mode = 'draw') {
  if (mode === 'draw') {
    for (const [x, y] of bact.coords) {
      if (bact.isBoundary(x, y)) {
        for (const [xx, yy] of bact.getNeighbors(x, y)) {
          if (xx < 0 || yy < 0 || xx >= img.rows || yy >= img.cols) {
            continue;
          }
          const coordStr = JSON.stringify([xx, yy]);
          const isInCoords = bact.coords.some(
            c => JSON.stringify(c) === coordStr
          );
          if (!isInCoords) {
            const pixel = img.ucharPtr(xx, yy);
            pixel[0] = color[0];
            pixel[1] = color[1];
            pixel[2] = color[2];
          }
        }
      }
    }
  } else if (mode === 'rectangle') {
    const gap = 2;
    const pt1 = new cv.Point(
      Math.max(bact.bounds.left - gap, 0),
      Math.max(bact.bounds.top - gap, 0)
    );
    const pt2 = new cv.Point(
      Math.min(bact.bounds.right + 2, img.cols),
      Math.min(bact.bounds.bottom + 2, img.rows)
    );
    cv.rectangle(
      img,
      pt1,
      pt2,
      new cv.Scalar(color[0], color[1], color[2], 0),
      1
    );
  } else if (mode === 'feature') {
    for (const [x, y] of bact.expandedCoords) {
      if (bact.isBoundary(x, y, bact.expandedCoords)) {
        for (const [xx, yy] of bact.getNeighbors(x, y)) {
          if (xx < 0 || yy < 0 || xx >= img.rows || yy >= img.cols) {
            continue;
          }
          const coordStr = JSON.stringify([xx, yy]);
          const isInExpanded = bact.expandedCoords.some(
            c => JSON.stringify(c) === coordStr
          );
          if (!isInExpanded) {
            const pixel = img.ucharPtr(xx, yy);
            pixel[0] = color[0];
            pixel[1] = color[1];
            pixel[2] = color[2];
          }
        }
      }
    }
  }

  return img;
}

export function invertImg(img) {
  const newImg = new cv.Mat.ones(img.rows, img.cols, cv.CV_8U);
  cv.subtract(
    new cv.Mat.ones(img.rows, img.cols, cv.CV_8U, new cv.Scalar(255, 0, 0, 0)),
    img,
    newImg
  );
  return newImg;
}

export class BacteriaGenerator {
  constructor(sizeBounds, maxDiameter, debug, coverCorners) {
    this.sizeBounds = sizeBounds;
    this.maxDiameter = maxDiameter;
    this.debug = debug;
    this.coverCorners = coverCorners;
  }

  preprocessV2(origImg, C = C) {
    const gray = new cv.Mat();
    cv.cvtColor(origImg, gray, cv.COLOR_BGR2GRAY);
    const smoothedImage = gray;

    const gradX = new cv.Mat();
    const gradY = new cv.Mat();
    cv.Sobel(smoothedImage, gradX, cv.CV_32F, 1, 0, 1);
    cv.Sobel(smoothedImage, gradY, cv.CV_32F, 0, 1, 1);

    const gradXAbs = new cv.Mat();
    const gradYAbs = new cv.Mat();
    cv.convertScaleAbs(gradX, gradXAbs);
    cv.convertScaleAbs(gradY, gradYAbs);

    const gradientMagnitude = new cv.Mat();
    cv.max(gradXAbs, gradYAbs, gradientMagnitude);

    const gradImg = invertImg(gradientMagnitude);
    const result = new cv.Mat();
    cv.inRange(gradImg, new cv.Scalar(C, 0, 0, 0), new cv.Scalar(255 - C, 0, 0, 0), result);

    gray.delete();
    gradX.delete();
    gradY.delete();
    gradXAbs.delete();
    gradYAbs.delete();
    gradientMagnitude.delete();
    gradImg.delete();

    return result;
  }

  preprocessV3(origImg, C = C, debugPath = '') {
    const gray = new cv.Mat();
    cv.cvtColor(origImg, gray, cv.COLOR_BGR2GRAY);
    const smoothedImage = gray;

    const gradX = new cv.Mat();
    const gradY = new cv.Mat();
    cv.Sobel(smoothedImage, gradX, cv.CV_32F, 1, 0, 1);
    cv.Sobel(smoothedImage, gradY, cv.CV_32F, 0, 1, 1);

    const gradXAbs = new cv.Mat();
    const gradYAbs = new cv.Mat();
    cv.convertScaleAbs(gradX, gradXAbs);
    cv.convertScaleAbs(gradY, gradYAbs);

    const gradientMagnitude = new cv.Mat();
    cv.max(gradXAbs, gradYAbs, gradientMagnitude);

    const gradImg = invertImg(gradientMagnitude);
    gradImg.setTo(new cv.Scalar(0, 0, 0, 0), gradImg >= 255 - C);
    gradImg.setTo(new cv.Scalar(0, 0, 0, 0), gradImg <= C);

    const gradXVis = this.signVisualize(gradX, gradY, C).gradXVis;
    const gradYVis = this.signVisualize(gradX, gradY, C).gradYVis;
    const quadVis = this.signVisualize(gradX, gradY, C).quadVis;

    if (this.debug && debugPath) {
      // In React Native, you'd use a file system library to save images
      // cv.imwrite is not available in OpenCV.js, you'd need to convert to base64 or use React Native's file system
      console.log('Debug images would be saved here:', debugPath);
    }

    gray.delete();
    gradX.delete();
    gradY.delete();
    gradXAbs.delete();
    gradYAbs.delete();
    gradientMagnitude.delete();

    return gradImg;
  }

  preprocessV4(origImg, C = C, debugPath = '') {
    // Single sided preprocessing
    const gray = new cv.Mat();
    cv.cvtColor(origImg, gray, cv.COLOR_BGR2GRAY);
    const smoothedImage = gray;

    const gradX = new cv.Mat();
    const gradY = new cv.Mat();
    cv.Sobel(smoothedImage, gradX, cv.CV_32F, 1, 0, 1);
    cv.Sobel(smoothedImage, gradY, cv.CV_32F, 0, 1, 1);

    // Set negative values to 0
    const gradXData = new Float32Array(gradX.data);
    const gradYData = new Float32Array(gradY.data);
    for (let i = 0; i < gradXData.length; i++) {
      if (gradXData[i] < 0) gradXData[i] = 0;
      if (gradYData[i] < 0) gradYData[i] = 0;
    }
    gradX.data.set(gradXData);
    gradY.data.set(gradYData);

    const gradXAbs = new cv.Mat();
    const gradYAbs = new cv.Mat();
    cv.convertScaleAbs(gradX, gradXAbs);
    cv.convertScaleAbs(gradY, gradYAbs);

    const gradientMagnitude = new cv.Mat();
    cv.max(gradXAbs, gradYAbs, gradientMagnitude);

    const gradImg = invertImg(gradientMagnitude);
    gradImg.setTo(new cv.Scalar(0, 0, 0, 0), gradImg >= 255 - C);
    gradImg.setTo(new cv.Scalar(0, 0, 0, 0), gradImg <= C);

    if (this.debug && debugPath) {
      console.log('Debug images would be saved here:', debugPath);
    }

    gray.delete();
    gradX.delete();
    gradY.delete();
    gradXAbs.delete();
    gradYAbs.delete();
    gradientMagnitude.delete();

    return gradImg;
  }

  fill1dRegion(
    row,
    leftConfirmCount = 2,
    maxGradDiameter = MAX_DIAMETER - 6,
    edgeShrinkLength = 1
  ) {
    const filledIndices = [];
    let localFilledIndices = [];
    let leftFound = false;
    let firstRightFound = false;
    let leftGradSign = 0;
    let lastLeftIndex = null;

    for (let j = 0; j < row.length; j++) {
      const val = row[j];
      if (!leftFound) {
        const futureVals = row.slice(j, Math.min(j + leftConfirmCount, row.length));
        const gradAddition = futureVals.reduce((sum, v) => sum + Math.sign(v), 0);
        if (Math.abs(gradAddition) >= leftConfirmCount) {
          leftFound = true;
          leftGradSign = Math.sign(val);
          firstRightFound = false;
          localFilledIndices = [j];
        }
      } else if (leftFound && !firstRightFound) {
        const gradSign = Math.sign(val);
        if (gradSign === leftGradSign) {
          localFilledIndices.push(j);
        } else if (gradSign === 0) {
          if (lastLeftIndex === null) {
            lastLeftIndex = j - 1;
          }
          if (j - lastLeftIndex >= maxGradDiameter) {
            leftFound = false;
            firstRightFound = false;
            leftGradSign = 0;
            localFilledIndices = [];
            lastLeftIndex = null;
          } else {
            localFilledIndices.push(j);
          }
        } else {
          firstRightFound = true;
          localFilledIndices.push(j);
        }
      } else if (firstRightFound) {
        const gradSign = Math.sign(val);
        if (gradSign === 0) {
          localFilledIndices = localFilledIndices.slice(
            edgeShrinkLength,
            -edgeShrinkLength
          );
          filledIndices.push(...localFilledIndices);
          leftFound = false;
          firstRightFound = false;
          lastLeftIndex = null;
          leftGradSign = 0;
          localFilledIndices = [];
        } else {
          localFilledIndices.push(j);
        }
      } else if (j === row.length - 1) {
        filledIndices.push(...localFilledIndices.slice(edgeShrinkLength));
      }
    }

    const reconstructedRow = new Array(row.length).fill(0);
    for (const idx of filledIndices) {
      reconstructedRow[idx] = 1;
    }
    return reconstructedRow;
  }

  preprocessV5(origImg, C = C, debugPath = '', imgName = '') {
    const gray = new cv.Mat();
    cv.cvtColor(origImg, gray, cv.COLOR_BGR2GRAY);
    const smoothedImage = gray;

    const gradX = new cv.Mat();
    const gradY = new cv.Mat();
    cv.Sobel(smoothedImage, gradX, cv.CV_32F, 1, 0, 1);
    cv.Sobel(smoothedImage, gradY, cv.CV_32F, 0, 1, 1);

    // Set values <= C to 0
    const gradXData = new Float32Array(gradX.data);
    const gradYData = new Float32Array(gradY.data);
    for (let i = 0; i < gradXData.length; i++) {
      if (Math.abs(gradXData[i]) <= C) gradXData[i] = 0;
      if (Math.abs(gradYData[i]) <= C) gradYData[i] = 0;
    }
    gradX.data.set(gradXData);
    gradY.data.set(gradYData);

    // Process gradX row by row
    const preprocessedGradX = gradX.clone();
    for (let i = 0; i < gradX.rows; i++) {
      const row = [];
      for (let j = 0; j < gradX.cols; j++) {
        row.push(gradX.floatPtr(i, j)[0]);
      }
      const filledRow = this.fill1dRegion(row);
      for (let j = 0; j < gradX.cols; j++) {
        preprocessedGradX.floatPtr(i, j)[0] = filledRow[j];
      }
    }

    // Process gradY column by column
    const preprocessedGradY = gradY.clone();
    for (let i = 0; i < gradY.cols; i++) {
      const col = [];
      for (let j = 0; j < gradY.rows; j++) {
        col.push(gradY.floatPtr(j, i)[0]);
      }
      const filledCol = this.fill1dRegion(col);
      for (let j = 0; j < gradY.rows; j++) {
        preprocessedGradY.floatPtr(j, i)[0] = filledCol[j];
      }
    }

    // Convert to 8-bit for bitwise operations
    const preprocessedGradX8U = new cv.Mat();
    const preprocessedGradY8U = new cv.Mat();
    preprocessedGradX.convertTo(preprocessedGradX8U, cv.CV_8U);
    preprocessedGradY.convertTo(preprocessedGradY8U, cv.CV_8U);

    const preprocessed = new cv.Mat();
    cv.bitwise_and(preprocessedGradX8U, preprocessedGradY8U, preprocessed);

    gray.delete();
    gradX.delete();
    gradY.delete();
    preprocessedGradX.delete();
    preprocessedGradY.delete();
    preprocessedGradX8U.delete();
    preprocessedGradY8U.delete();

    return preprocessed;
  }

  signVisualize(gradX, gradY, eps = 1e-6) {
    const H = gradX.rows;
    const W = gradX.cols;

    const gradXData = new Float32Array(gradX.data);
    const gradYData = new Float32Array(gradY.data);

    // Single axis visualization
    const gxVis = new cv.Mat.zeros(H, W, cv.CV_8UC3);
    const gyVis = new cv.Mat.zeros(H, W, cv.CV_8UC3);
    const quad = new cv.Mat.zeros(H, W, cv.CV_8UC3);

    for (let i = 0; i < H; i++) {
      for (let j = 0; j < W; j++) {
        const idx = i * W + j;
        const gx = gradXData[idx];
        const gy = gradYData[idx];

        // Grad X visualization
        if (gx > eps) {
          gxVis.ucharPtr(i, j)[2] = 255; // Red
        } else if (gx < -eps) {
          gxVis.ucharPtr(i, j)[0] = 255; // Blue
        } else {
          gxVis.ucharPtr(i, j)[0] = 128;
          gxVis.ucharPtr(i, j)[1] = 128;
          gxVis.ucharPtr(i, j)[2] = 128; // Gray
        }

        // Grad Y visualization
        if (gy > eps) {
          gyVis.ucharPtr(i, j)[2] = 255; // Red
        } else if (gy < -eps) {
          gyVis.ucharPtr(i, j)[0] = 255; // Blue
        } else {
          gyVis.ucharPtr(i, j)[0] = 128;
          gyVis.ucharPtr(i, j)[1] = 128;
          gyVis.ucharPtr(i, j)[2] = 128; // Gray
        }

        // Quadrant visualization
        const px = gx > eps;
        const nx = gx < -eps;
        const py = gy > eps;
        const ny = gy < -eps;
        const zer = !(px || nx || py || ny);

        if (px && py) {
          quad.ucharPtr(i, j)[0] = 0;
          quad.ucharPtr(i, j)[1] = 255;
          quad.ucharPtr(i, j)[2] = 255; // Yellow
        } else if (px && ny) {
          quad.ucharPtr(i, j)[0] = 255;
          quad.ucharPtr(i, j)[1] = 0;
          quad.ucharPtr(i, j)[2] = 255; // Magenta
        } else if (nx && py) {
          quad.ucharPtr(i, j)[0] = 255;
          quad.ucharPtr(i, j)[1] = 255;
          quad.ucharPtr(i, j)[2] = 0; // Cyan
        } else if (nx && ny) {
          quad.ucharPtr(i, j)[0] = 0;
          quad.ucharPtr(i, j)[1] = 255;
          quad.ucharPtr(i, j)[2] = 0; // Green
        } else if (zer) {
          quad.ucharPtr(i, j)[0] = 128;
          quad.ucharPtr(i, j)[1] = 128;
          quad.ucharPtr(i, j)[2] = 128; // Gray
        }
      }
    }

    return { gradXVis: gxVis, gradYVis: gyVis, quadVis: quad };
  }

  async generateBacts(
    img,
    label,
    imageName = 'current_image.bmp',
    debugPath = 'for_debug',
    onProgress = null
  ) {
    let debugImg = null;
    if (this.debug) {
      debugImg = img.clone();
    }
    const processedImg = this.preprocessV5(img, C, debugPath, imageName);
    if (this.coverCorners) {
      roi(processedImg, true);
    }
    if (this.debug) {
      console.log('Threshold image would be saved here:', debugPath);
    }
    const bacts = findAllBact(
      processedImg,
      img,
      label,
      this.maxDiameter,
      3,
      this.sizeBounds,
      null,
      imageName,
      onProgress
    );
    let bactCount = 0;
    let maxShape = [1, 1];
    const finalBacts = [];
    for (const bact of bacts) {
      if (this.debug) {
        drawBacteria(debugImg, bact, [0, 255, 0], 'draw');
        bactCount++;
      }

      finalBacts.push(bact);
      maxShape = maxBox(maxShape, bact.imgShape());
    }
    if (this.debug) {
      console.log(`Number of bacteria: ${bacts.length}`);
    }

    processedImg.delete();
    if (debugImg) {
      debugImg.delete();
    }

    return { bacts: finalBacts, maxShape };
  }
}

