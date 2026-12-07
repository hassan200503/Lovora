/**
 * Metro config for the pnpm monorepo.
 *
 * Expo detects monorepos on its own, but the workspace packages
 * (`@lovora/api-client`, `@lovora/ui-tokens`) are resolved through symlinks
 * into the root store, so we make the watch root and resolution paths
 * explicit rather than relying on defaults that differ between platforms.
 */
const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

module.exports = config;
