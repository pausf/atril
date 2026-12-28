module.exports = {
  appId: 'dev.atril.app',
  productName: 'Atril',
  directories: { output: 'dist' },
  files: ['out/**', 'package.json'],
  asarUnpack: ['node-pty', 'transcribe-cpp', '@transcribe-cpp', 'koffi', '@koromix'].map((name) => `**/node_modules/${name}/**`),
  npmRebuild: true,
  extraResources: [{ from: 'resources', to: '.' }],
  mac: {
    target: [
      { target: 'dmg', arch: ['arm64'] },
      { target: 'zip', arch: ['arm64'] }
    ],
    icon: 'build/icon.icns',
    hardenedRuntime: true,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
    extendInfo: { NSMicrophoneUsageDescription: 'Atril uses the microphone to write down what you dictate. The sound does not leave your Mac.' },
    notarize: false,
    identity: process.env.ATRIL_SIGN_IDENTITY || '-'
  }
}
