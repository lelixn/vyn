"use strict";

const { listSupportedBackends } = require("onnxruntime-node");

const backends = listSupportedBackends();
if (!backends.some((backend) => backend.name === "cpu")) {
  throw new Error(`ONNX Runtime CPU backend is unavailable: ${JSON.stringify(backends)}`);
}

console.log(`ONNX Runtime CPU backend is available (${backends.map((backend) => backend.name).join(", ")}).`);
