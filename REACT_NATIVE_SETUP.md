# React Native Setup Guide

This guide explains how to set up and use the converted bacteria counting code in a React Native application.

## Prerequisites

1. React Native development environment set up
2. Node.js and npm/yarn installed

## Installation

### 1. Install Required Dependencies

```bash
npm install @tensorflow/tfjs @tensorflow/tfjs-react-native
npm install react-native-fs
npm install react-native-image-picker
npm install opencv-js
# or
npm install @techstark/opencv-js
```

### 2. Platform-Specific Setup

#### iOS
```bash
cd ios && pod install && cd ..
```

#### Android
No additional setup needed for basic installation.

## OpenCV.js Setup

OpenCV.js needs to be initialized before use. Add this to your app initialization:

```javascript
import cv from 'opencv-js';

// Wait for OpenCV to load
cv.onRuntimeInitialized = () => {
  console.log('OpenCV.js is ready');
  // Your app initialization code here
};
```

Or if using async/await:

```javascript
import cv from 'opencv-js';

async function initOpenCV() {
  await cv.ready;
  console.log('OpenCV.js is ready');
  // Your app initialization code here
}
```

## Image Loading

Since OpenCV.js works with HTML canvas elements in browsers, you'll need to adapt image loading for React Native. Here are some options:

### Option 1: Using react-native-image-picker

```javascript
import ImagePicker from 'react-native-image-picker';
import { Image } from 'react-native';

async function loadImageToOpenCV() {
  const result = await ImagePicker.launchImageLibrary({});
  if (result.uri) {
    // Convert image URI to OpenCV Mat
    // You may need to use a library like react-native-image-to-base64
    // or implement a native module to convert images
  }
}
```

### Option 2: Using Native Modules

Create a native module to convert React Native images to OpenCV Mat format. This is the most efficient approach.

### Option 3: Using Base64

```javascript
import RNFS from 'react-native-fs';

async function loadImageFromBase64(base64String) {
  // Decode base64 to binary
  const binaryString = atob(base64String);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  // Use OpenCV to decode image
  // Note: OpenCV.js imdecode might need adjustment for React Native
}
```

## Usage Example

```javascript
import React, { useState, useEffect } from 'react';
import { View, Button, Text } from 'react-native';
import { generateData } from './generate_data';
import { BacteriaGenerator } from './extract_feature';
import { MAX_DIAMETER, SIZE } from './hyperparameters';

export default function BacteriaCounter() {
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);

  const handleProcess = async () => {
    try {
      const data = await generateData(
        'raw_data/',
        'extracted_data',
        'debug',
        (message) => setProgress(message)
      );
      setResult(data);
    } catch (error) {
      console.error('Error processing:', error);
    }
  };

  return (
    <View>
      <Button title="Process Images" onPress={handleProcess} />
      <Text>{progress}</Text>
      {result && <Text>Processed {result.trainX.length} training samples</Text>}
    </View>
  );
}
```

## Model Loading

### TensorFlow.js Model

```javascript
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';
import { LeNet5 } from './cnn';

async function loadModel() {
  // Initialize TensorFlow.js
  await tf.ready();
  
  // Load your converted model
  const model = await tf.loadLayersModel('path/to/model.json');
  
  // Or create a new model
  const lenet5 = new LeNet5([3, 28, 28], 2);
  lenet5.compile('adam', 'sparseCategoricalCrossentropy', ['accuracy']);
  
  return model;
}
```

## File System

The code uses `react-native-fs` for file operations. Make sure to:

1. Request proper permissions on Android (READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE)
2. Use appropriate paths:
   - iOS: Use `RNFS.DocumentDirectoryPath` or `RNFS.MainBundlePath`
   - Android: Use `RNFS.DocumentDirectoryPath` or `RNFS.ExternalDirectoryPath`

## Performance Considerations

1. **Memory Management**: OpenCV Mat objects need to be manually deleted:
   ```javascript
   const mat = new cv.Mat();
   // ... use mat ...
   mat.delete(); // Always delete when done
   ```

2. **TensorFlow.js**: Dispose tensors after use:
   ```javascript
   const tensor = tf.tensor([1, 2, 3]);
   // ... use tensor ...
   tensor.dispose();
   ```

3. **Async Operations**: Image processing is CPU-intensive. Consider:
   - Using Web Workers (if available in your React Native version)
   - Processing images in batches
   - Showing progress indicators
   - Using native modules for better performance

## Troubleshooting

### OpenCV.js not loading
- Make sure OpenCV.js is properly bundled
- Check that `cv.ready` promise resolves
- Verify OpenCV.js version compatibility

### Memory issues
- Dispose of Mat objects and tensors properly
- Process images in smaller batches
- Consider reducing image resolution

### Model loading fails
- Verify model files are accessible
- Check model format (should be TensorFlow.js format)
- Ensure model architecture matches the code

## Next Steps

1. Implement proper image loading for your use case
2. Convert your trained PyTorch model to TensorFlow.js (see `cnn_conversion_notes.md`)
3. Test with sample images
4. Optimize for production (reduce model size, optimize image processing)

