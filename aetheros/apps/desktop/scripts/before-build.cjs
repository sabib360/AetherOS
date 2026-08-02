/**
 * before-build.cjs — electron-builder beforeBuild hook.
 *
 * Returns false to tell electron-builder to skip the node_modules
 * collector/install step. This avoids workspace dependency graph
 * explosions (the monorepo root hoists all node_modules) and keeps
 * packaging deterministic across environments.
 *
 * NATIVE DEPENDENCIES (node-pty):
 * The workspace dedup hoists node-pty into the root node_modules/,
 * which electron-builder cannot reach when `files:` is explicitly set.
 * We ship a minimal copy under resources/native-deps/ via extraResources
 * + scripts/stage-native-deps.cjs. The main process (main.cjs) falls
 * back to require()-ing from process.resourcesPath when the hoisted-root
 * require fails. See scripts/stage-native-deps.cjs for details.
 *
 * BUNDLED PYTHON BACKEND:
 * The Python interpreter + all pip dependencies are bundled into the
 * installer via scripts/bundle-python.cjs during `npm run build`.
 * At runtime, findBundledPython() resolves from
 * process.resourcesPath/python/ (the bundled Python) and
 * process.resourcesPath/backend/ (the backend source).
 * See electron/main.cjs resolveAetherosBackend() for the full
 * resolution ladder.
 */
module.exports = async function beforeBuild() {
  return false
}
