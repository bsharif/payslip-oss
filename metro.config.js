const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// expo-sqlite on web loads a WASM build through a worker.
config.resolver.assetExts.push("wasm");

module.exports = config;
