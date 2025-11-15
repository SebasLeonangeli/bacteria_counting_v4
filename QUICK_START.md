# Quick Start Guide

## Installation

```bash
# Install dependencies
npm install @tensorflow/tfjs @tensorflow/tfjs-react-native
npm install react-native-fs
npm install opencv-js

# For iOS
cd ios && pod install && cd ..
```

## Basic Usage

### 1. Initialize OpenCV

```javascript
import cv from 'opencv-js';

// Wait for OpenCV to be ready
await cv.ready;
console.log('OpenCV.js ready!');
```

### 2. Process an Image

```javascript
import { BacteriaGenerator } from './extract_feature';
import { MAX_DIAMETER, SIZE } from './hyperparameters';

// Create generator
const generator = new BacteriaGenerator(SIZE, MAX_DIAMETER, false, true);

// Load your image (implement loadImageFromUri)
const img = await loadImageFromUri('path/to/image.jpg');

// Generate bacteria
const result = await generator.generateBacts(
  img,
  0, // label
  'image.jpg',
  'debug',
  (current, total, name) => {
    console.log(`Processing ${name}: ${current}/${total}`);
  }
);

console.log(`Found ${result.bacts.length} bacteria`);
```

### 3. Use the CNN Model

```javascript
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';
import { LeNet5 } from './cnn';

// Initialize TensorFlow.js
await tf.ready;

// Create or load model
const model = new LeNet5([3, 28, 28], 2);
model.compile('adam', 'sparseCategoricalCrossentropy', ['accuracy']);

// Or load a pre-trained model
// const model = await tf.loadLayersModel('path/to/model.json');

// Make prediction
const input = tf.tensor4d(imageData, [1, 28, 28, 3]);
const prediction = model.predict(input);
const result = await prediction.data();
console.log('Prediction:', result);
```

## File Structure

```
your-project/
├── hyperparameters.js      # Configuration constants
├── frontier.js             # BFS frontier implementation
├── bounds.js               # Bounding box class
├── bacteria.js             # Bacteria object
├── extract_feature.js      # Main feature extraction
├── cnn.js                  # Neural network models
├── generate_data.js        # Data generation pipeline
└── REACT_NATIVE_SETUP.md   # Detailed setup guide
```

## Key Functions

### Feature Extraction
- `BacteriaGenerator.generateBacts()` - Extract bacteria from image
- `findAllBact()` - Find all bacteria in thresholded image
- `drawBacteria()` - Draw bacteria on image

### Data Generation
- `generateData()` - Process images and generate training data
- `getImg()` - Get normalized bacteria image

### Models
- `LeNet5` - LeNet5 CNN model
- `ResNetMNIST` - ResNet model (simplified)

## Important Reminders

1. **Memory Management**: Always delete OpenCV Mat objects
   ```javascript
   const mat = new cv.Mat();
   // ... use mat ...
   mat.delete();
   ```

2. **Tensor Disposal**: Dispose TensorFlow.js tensors
   ```javascript
   const tensor = tf.tensor([1, 2, 3]);
   // ... use tensor ...
   tensor.dispose();
   ```

3. **Image Loading**: Implement `loadImageFromUri()` based on your needs
   - See `REACT_NATIVE_SETUP.md` for examples
   - Consider using native modules for better performance

4. **Model Conversion**: Convert PyTorch models to TensorFlow.js
   - See `cnn_conversion_notes.md` for instructions

## Common Issues

### OpenCV not loading
- Make sure `await cv.ready` completes
- Check OpenCV.js is properly bundled

### Memory errors
- Dispose Mat objects and tensors
- Process images in smaller batches

### Model loading fails
- Verify model format (TensorFlow.js)
- Check file paths are correct
- Ensure model architecture matches code

## Next Steps

1. Implement image loading (`loadImageFromUri`)
2. Convert your PyTorch model (see `cnn_conversion_notes.md`)
3. Test with sample images
4. Optimize for production

For more details, see:
- `REACT_NATIVE_SETUP.md` - Complete setup guide
- `CONVERSION_SUMMARY.md` - Conversion details
- `cnn_conversion_notes.md` - Model conversion guide

