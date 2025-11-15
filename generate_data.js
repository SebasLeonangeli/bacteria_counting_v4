// Note: This file requires React Native file system and image handling
// Install: npm install react-native-fs react-native-image-picker
// For OpenCV.js: npm install opencv-js or @techstark/opencv-js

import {
  findAllBact,
  maxBox,
  BacteriaGenerator,
} from './extract_feature.js';
import { MAX_DIAMETER, SIZE } from './hyperparameters.js';
import RNFS from 'react-native-fs';

// Helper function to load image using OpenCV
// In React Native, you'll need to convert image URI to OpenCV Mat
// 
// Implementation options:
// 1. Use react-native-image-to-base64 and decode with OpenCV
// 2. Use a native module to convert image to OpenCV Mat
// 3. Use react-native-image-picker and convert the result
//
// Example implementation (requires react-native-image-to-base64):
// import ImageToBase64 from 'react-native-image-base64';
//
// export async function loadImageFromUri(uri) {
//   try {
//     const base64 = await ImageToBase64.getBase64String(uri);
//     const base64Data = base64.replace(/^data:image\/\w+;base64,/, '');
//     const binaryString = atob(base64Data);
//     const bytes = new Uint8Array(binaryString.length);
//     for (let i = 0; i < binaryString.length; i++) {
//       bytes[i] = binaryString.charCodeAt(i);
//     }
//     
//     // Decode image with OpenCV
//     const mat = cv.imdecode(bytes, cv.IMREAD_COLOR);
//     return mat;
//   } catch (error) {
//     console.error('Error loading image:', error);
//     throw error;
//   }
// }
//
// For now, this is a placeholder that needs to be implemented
export async function loadImageFromUri(uri) {
  // TODO: Implement based on your React Native setup
  // See REACT_NATIVE_SETUP.md for more details
  throw new Error(
    'loadImageFromUri needs to be implemented. ' +
    'See REACT_NATIVE_SETUP.md for implementation examples.'
  );
}

// Helper function to save numpy array equivalent
export async function saveArray(data, filePath) {
  // Convert data to JSON or binary format
  const jsonData = JSON.stringify(data);
  await RNFS.writeFile(filePath, jsonData, 'utf8');
}

// Helper function to load numpy array equivalent
export async function loadArray(filePath) {
  const jsonData = await RNFS.readFile(filePath, 'utf8');
  return JSON.parse(jsonData);
}

// Returns a list of images
export function getImg(bact) {
  return bact.bgNormalized();
}

// Main data generation function
export async function generateData(
  rawFolder = 'raw_data/',
  outputDir = 'extracted_data',
  debugDir = 'debug',
  onProgress = null
) {
  // Create directories if they don't exist
  const directories = [outputDir, debugDir];
  for (const dir of directories) {
    const dirPath = `${RNFS.DocumentDirectoryPath}/${dir}`;
    const exists = await RNFS.exists(dirPath);
    if (!exists) {
      await RNFS.mkdir(dirPath);
    }
  }

  const ecoli = 'Ecoli-positive/';
  const styphi = 'Styphi-positive/';
  const negative = 'negative/';
  const newNeg = 'new negative/';

  const testBacts = [];
  const trainBacts = [];
  let maxShape = [28, 28]; // images must be at least 28x28
  const testSplitIndex = 1;
  const bacteriaGenerator = new BacteriaGenerator(SIZE, MAX_DIAMETER, true, true);

  // Load ecoli data
  for (let i = 1; i <= 10; i++) {
    const name = `E.coli + ${i}.bmp`;
    const inputImgPath = `${rawFolder}${ecoli}${name}`;
    
    if (onProgress) {
      onProgress(`Loading ${name}...`);
    }
    
    // Load image - you'll need to implement loadImageFromUri or similar
    const img = await loadImageFromUri(inputImgPath);
    
    const result = await bacteriaGenerator.generateBacts(
      img,
      0,
      name,
      debugDir,
      (current, total, imgName) => {
        if (onProgress) {
          onProgress(`Processing ${imgName}: ${current}/${total}`);
        }
      }
    );
    
    const { bacts, maxShape: shape } = result;
    
    if (i <= testSplitIndex) {
      testBacts.push(...bacts);
    } else {
      trainBacts.push(...bacts);
    }
    maxShape = maxBox(maxShape, shape);
    
    img.delete();
  }

  // Load styphi data
  for (let i = 1; i <= 16; i++) {
    const name = `S.typhi + ${i}.bmp`;
    const inputImgPath = `${rawFolder}${styphi}${name}`;
    
    if (onProgress) {
      onProgress(`Loading ${name}...`);
    }
    
    const img = await loadImageFromUri(inputImgPath);
    
    const result = await bacteriaGenerator.generateBacts(
      img,
      0,
      name,
      debugDir,
      (current, total, imgName) => {
        if (onProgress) {
          onProgress(`Processing ${imgName}: ${current}/${total}`);
        }
      }
    );
    
    const { bacts, maxShape: shape } = result;
    
    if (i <= testSplitIndex) {
      testBacts.push(...bacts);
    } else {
      trainBacts.push(...bacts);
    }
    maxShape = maxBox(maxShape, shape);
    
    img.delete();
  }

  bacteriaGenerator.coverCorners = false;

  // Load negative data
  for (let i = 1; i <= 11; i++) {
    const name = `swab-${i}.bmp`;
    const inputImgPath = `${rawFolder}${negative}swab-${i}.bmp`;
    
    if (onProgress) {
      onProgress(`Loading ${name}...`);
    }
    
    const img = await loadImageFromUri(inputImgPath);
    
    const result = await bacteriaGenerator.generateBacts(
      img,
      1,
      name,
      debugDir,
      (current, total, imgName) => {
        if (onProgress) {
          onProgress(`Processing ${imgName}: ${current}/${total}`);
        }
      }
    );
    
    const { bacts, maxShape: shape } = result;
    
    if (i <= testSplitIndex) {
      testBacts.push(...bacts);
    } else {
      trainBacts.push(...bacts);
    }
    maxShape = maxBox(maxShape, shape);
    
    img.delete();
  }

  // Load new negative data part 1
  for (let i = 1; i <= 4; i++) {
    const name = `-${i}.bmp`;
    const inputImgPath = `${rawFolder}${newNeg}-${i}.bmp`;
    
    if (onProgress) {
      onProgress(`Loading ${name}...`);
    }
    
    const img = await loadImageFromUri(inputImgPath);
    
    const result = await bacteriaGenerator.generateBacts(
      img,
      1,
      name,
      debugDir,
      (current, total, imgName) => {
        if (onProgress) {
          onProgress(`Processing ${imgName}: ${current}/${total}`);
        }
      }
    );
    
    const { bacts, maxShape: shape } = result;
    
    if (i <= testSplitIndex) {
      testBacts.push(...bacts);
    } else {
      trainBacts.push(...bacts);
    }
    maxShape = maxBox(maxShape, shape);
    
    img.delete();
  }

  // Load new negative data part 2
  for (let i = 1; i <= 4; i++) {
    const name = `-small swab5-${i}.bmp`;
    const inputImgPath = `${rawFolder}${newNeg}-small swab5-${i}.bmp`;
    
    if (onProgress) {
      onProgress(`Loading ${name}...`);
    }
    
    const img = await loadImageFromUri(inputImgPath);
    
    const result = await bacteriaGenerator.generateBacts(
      img,
      1,
      name,
      debugDir,
      (current, total, imgName) => {
        if (onProgress) {
          onProgress(`Processing ${imgName}: ${current}/${total}`);
        }
      }
    );
    
    const { bacts, maxShape: shape } = result;
    
    if (i <= testSplitIndex) {
      testBacts.push(...bacts);
    } else {
      trainBacts.push(...bacts);
    }
    maxShape = maxBox(maxShape, shape);
    
    img.delete();
  }

  // Process training data
  const X = [];
  const y = [];
  
  if (onProgress) {
    onProgress('Saving training data...');
  }
  
  for (let i = 0; i < trainBacts.length; i++) {
    const bact = trainBacts[i];
    bact.padImg(maxShape);
    const [bactImgs, bgMean] = getImg(bact);
    
    // Convert OpenCV Mat to array format for storage
    const imgArray = matToArray(bactImgs);
    X.push(imgArray);
    y.push(bact.label);
    
    if (onProgress && i % 10 === 0) {
      onProgress(`Processing training data: ${i}/${trainBacts.length}`);
    }
  }

  await saveArray(X, `${RNFS.DocumentDirectoryPath}/${outputDir}/trainX.json`);
  await saveArray(y, `${RNFS.DocumentDirectoryPath}/${outputDir}/trainY.json`);

  // Process test data
  const testX = [];
  const testY = [];
  
  if (onProgress) {
    onProgress('Saving validation data...');
  }
  
  for (let i = 0; i < testBacts.length; i++) {
    const bact = testBacts[i];
    bact.padImg(maxShape);
    const [img, bgMean] = getImg(bact);
    
    const imgArray = matToArray(img);
    testX.push(imgArray);
    testY.push(bact.label);
    
    if (onProgress && i % 10 === 0) {
      onProgress(`Processing test data: ${i}/${testBacts.length}`);
    }
  }

  await saveArray(testX, `${RNFS.DocumentDirectoryPath}/${outputDir}/testX.json`);
  await saveArray(testY, `${RNFS.DocumentDirectoryPath}/${outputDir}/testY.json`);

  return {
    trainX: X,
    trainY: y,
    testX: testX,
    testY: testY,
    maxShape: maxShape,
  };
}

// Helper function to convert OpenCV Mat to JavaScript array
function matToArray(mat) {
  const array = [];
  for (let i = 0; i < mat.rows; i++) {
    const row = [];
    for (let j = 0; j < mat.cols; j++) {
      const pixel = mat.ucharPtr(i, j);
      row.push([pixel[0], pixel[1], pixel[2]]);
    }
    array.push(row);
  }
  return array;
}

// Helper function to convert array back to OpenCV Mat
export function arrayToMat(array) {
  const rows = array.length;
  const cols = array[0].length;
  const channels = array[0][0].length;
  const mat = new cv.Mat(rows, cols, cv.CV_8UC3);
  
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const pixel = mat.ucharPtr(i, j);
      pixel[0] = array[i][j][0];
      pixel[1] = array[i][j][1];
      pixel[2] = array[i][j][2];
    }
  }
  
  return mat;
}

