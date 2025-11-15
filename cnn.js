// Note: This file uses TensorFlow.js instead of PyTorch
// To use this in React Native, install: npm install @tensorflow/tfjs @tensorflow/tfjs-react-native
// You'll need to convert your trained PyTorch model to TensorFlow.js format
// See conversion notes in cnn_conversion_notes.md

import * as tf from '@tensorflow/tfjs';

// ResNetMNIST model equivalent
export class ResNetMNIST {
  constructor(numClasses = 2) {
    this.numClasses = numClasses;
    this.model = null;
    this.buildModel();
  }

  buildModel() {
    // Note: TensorFlow.js doesn't have a direct ResNet18 equivalent
    // This is a simplified version. For full ResNet18, you'd need to implement it manually
    // or use a pre-trained model converter
    this.model = tf.sequential({
      layers: [
        tf.layers.conv2d({
          inputShape: [null, null, 3],
          filters: 64,
          kernelSize: 7,
          strides: 2,
          padding: 'same',
          useBias: false,
        }),
        tf.layers.batchNormalization(),
        tf.layers.activation({ activation: 'relu' }),
        tf.layers.maxPooling2d({ poolSize: 3, strides: 2, padding: 'same' }),
        // Add more ResNet blocks here for full ResNet18
        tf.layers.globalAveragePooling2d(),
        tf.layers.dense({ units: this.numClasses }),
      ],
    });
  }

  async predict(x) {
    return this.model.predict(x);
  }

  getModel() {
    return this.model;
  }

  async loadModel(path) {
    this.model = await tf.loadLayersModel(path);
  }

  async saveModel(path) {
    await this.model.save(path);
  }
}

// LeNet5 model
export class LeNet5 {
  constructor(inputShape, numClasses) {
    this.inputShape = inputShape;
    this.numClasses = numClasses;
    this.model = null;
    this.buildModel();
  }

  buildModel() {
    this.model = tf.sequential({
      layers: [
        // Layer 1
        tf.layers.conv2d({
          inputShape: this.inputShape,
          filters: 6,
          kernelSize: 5,
          strides: 1,
          padding: 'same',
        }),
        tf.layers.batchNormalization(),
        tf.layers.activation({ activation: 'relu' }),
        tf.layers.maxPooling2d({ poolSize: 2, strides: 2 }),

        // Layer 2
        tf.layers.conv2d({
          filters: 16,
          kernelSize: 5,
          strides: 1,
          padding: 'valid',
        }),
        tf.layers.batchNormalization(),
        tf.layers.activation({ activation: 'relu' }),
        tf.layers.maxPooling2d({ poolSize: 2, strides: 2 }),

        // Flatten
        tf.layers.flatten(),

        // Fully connected layers
        tf.layers.dense({ units: 128 }),
        tf.layers.activation({ activation: 'relu' }),
        tf.layers.dense({ units: 64 }),
        tf.layers.activation({ activation: 'relu' }),
        tf.layers.dense({ units: this.numClasses }),
      ],
    });
  }

  async predict(x) {
    return this.model.predict(x);
  }

  getModel() {
    return this.model;
  }

  async loadModel(path) {
    this.model = await tf.loadLayersModel(path);
  }

  async saveModel(path) {
    await this.model.save(path);
  }

  compile(optimizer = 'adam', loss = 'sparseCategoricalCrossentropy', metrics = ['accuracy']) {
    this.model.compile({ optimizer, loss, metrics });
  }
}

// Reshape data from (N, H, W, C) to (N, C, H, W) format
// Note: TensorFlow.js uses (N, H, W, C) format by default, so this might not be needed
// But keeping it for compatibility
export function reshapeData(data) {
  // TensorFlow.js uses NHWC format, so we might need to transpose
  // If data is already in NHWC format, return as is
  // If data is in NCHW format, transpose to NHWC
  if (data.shape.length === 4) {
    const [batch, channels, height, width] = data.shape;
    // Transpose from NCHW to NHWC
    return data.transpose([0, 2, 3, 1]);
  }
  return data;
}

// Helper function to convert image data to tensor
export function imageToTensor(imageData, shape) {
  // imageData should be a Uint8Array or similar
  // shape should be [height, width, channels]
  return tf.tensor4d(imageData, [1, ...shape]);
}

// Helper function to preprocess image for model input
export function preprocessImage(img, targetShape) {
  // Resize if needed
  let processed = img;
  if (img.shape[0] !== targetShape[0] || img.shape[1] !== targetShape[1]) {
    processed = tf.image.resizeBilinear(img, [targetShape[0], targetShape[1]]);
  }
  
  // Normalize to [0, 1] if needed
  if (processed.max().dataSync()[0] > 1) {
    processed = processed.div(255.0);
  }
  
  return processed;
}

