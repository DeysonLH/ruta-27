import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.deysonlh.cumbre',
  appName: 'Cumbre',
  webDir: 'dist',
  backgroundColor: '#F3F2EE',
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_cumbre', iconColor: '#1C2B24' },
    SplashScreen: { launchAutoHide: true, launchShowDuration: 500, backgroundColor: '#1C2B24' },
  },
};
export default config;
