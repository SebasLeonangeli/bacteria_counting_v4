# PyTorch to TensorFlow.js Model Conversion Notes

## Overview
The original `cnn.py` uses PyTorch models (ResNet18 and LeNet5). To use these in React Native, you need to convert them to TensorFlow.js format.

## Conversion Options

### Option 1: Convert PyTorch Model to TensorFlow.js
1. **Export PyTorch model to ONNX:**
   ```python
   import torch
   import torch.onnx
   
   # Load your trained model
   model = LeNet5(input_shape=(3, 28, 28), num_classes=2)
   model.load_state_dict(torch.load('your_model.pth'))
   model.eval()
   
   # Export to ONNX
   dummy_input = torch.randn(1, 3, 28, 28)
   torch.onnx.export(model, dummy_input, "model.onnx")
   ```

2. **Convert ONNX to TensorFlow.js:**
   - Use `onnx-tf` to convert ONNX to TensorFlow
   - Then use `tensorflowjs_converter` to convert to TensorFlow.js format
   
   ```bash
   # Install converters
   pip install onnx-tf tensorflowjs
   
   # Convert ONNX to TensorFlow
   onnx-tf convert -i model.onnx -o model_tf
   
   # Convert TensorFlow to TensorFlow.js
   tensorflowjs_converter --input_format=tf_saved_model --output_format=tfjs_graph_model model_tf model_tfjs
   ```

### Option 2: Retrain in TensorFlow.js
Since the models are relatively simple, you could retrain them directly in TensorFlow.js using the converted data generation pipeline.

### Option 3: Use ONNX Runtime for React Native
Alternatively, you can use ONNX Runtime for React Native:
- Install: `npm install onnxruntime-react-native`
- Load the ONNX model directly without converting to TensorFlow.js

## Loading Models in React Native

### TensorFlow.js:
```javascript
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';

// Load model
const model = await tf.loadLayersModel('path/to/model.json');
```

### ONNX Runtime:
```javascript
import { InferenceSession } from 'onnxruntime-react-native';

const session = await InferenceSession.create('path/to/model.onnx');
```

## Important Notes

1. **Input Format:** PyTorch uses NCHW (batch, channels, height, width) while TensorFlow.js uses NHWC (batch, height, width, channels). Make sure to transpose your data accordingly.

2. **Model Weights:** The converted model weights need to be accessible in your React Native app. You can:
   - Bundle them with the app
   - Load them from a remote server
   - Use React Native's file system to load from device storage

3. **Performance:** TensorFlow.js models run on the device CPU/GPU. For better performance, consider:
   - Using WebGL backend
   - Optimizing model size
   - Using quantization

4. **Memory Management:** Remember to dispose of tensors after use:
   ```javascript
   const prediction = await model.predict(input);
   // Use prediction
   input.dispose();
   prediction.dispose();
   ```

