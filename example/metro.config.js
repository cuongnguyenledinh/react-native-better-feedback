// Bundles the library straight from ../src, with this app's single copy of
// react / react-native (never the library's own dev dependencies).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const root = path.resolve(__dirname, '..');
const escape = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const config = getDefaultConfig(__dirname);
config.watchFolders = [root];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
config.resolver.blockList = [
  new RegExp(`^${escape(path.join(root, 'node_modules'))}/.*`),
  new RegExp(`^${escape(path.join(root, 'lib'))}/.*`),
];
config.resolver.extraNodeModules = {
  'react-native-better-feedback': path.join(root, 'src'),
};

module.exports = config;
