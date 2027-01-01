import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.landefuse2d.app',
  appName: 'LAN Defuse 2D',
  webDir: 'public',
  server: {
    androidScheme: 'http'
  },
  android: {
    allowMixedContent: true
  },
  plugins: {
    CapacitorNodeJS: {
      nodeDir: 'nodejs',
      startMode: 'auto'
    }
  }
};

export default config;
