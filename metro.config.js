// Métro : config Expo par défaut, plus les fichiers .wasm d'expo-sqlite pour l'aperçu web.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');

module.exports = config;
