"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { listSupportedBackends } = require("onnxruntime-node");

const packageRoot = path.dirname(path.dirname(require.resolve("onnxruntime-node")));
const packageJson = require(path.join(packageRoot, "package.json"));
const backends = listSupportedBackends();
if (!backends.some((backend) => backend.name === "cpu")) {
  throw new Error(`ONNX Runtime CPU backend is unavailable: ${JSON.stringify(backends)}`);
}

const platformDirectory = path.join(packageRoot, "bin", "napi-v3", process.platform, process.arch);
const cpuBinaryName = {
  win32: "onnxruntime.dll",
  linux: `libonnxruntime.so.${packageJson.version}`,
  darwin: `libonnxruntime.${packageJson.version}.dylib`,
}[process.platform];

if (!cpuBinaryName) {
  throw new Error(`Unsupported ONNX Runtime platform: ${process.platform}/${process.arch}`);
}

const cpuBinary = path.join(platformDirectory, cpuBinaryName);
if (!fs.existsSync(cpuBinary)) {
  throw new Error(`ONNX Runtime CPU binary is missing: ${cpuBinary}`);
}

console.log(
  `ONNX Runtime ${packageJson.version} CPU backend is available (${backends
    .map((backend) => backend.name)
    .join(", ")}); binary: ${cpuBinary}`,
);
