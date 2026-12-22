import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = { appId: 'app.nova.player', appName: 'NOVA PLAYER', webDir: 'dist', android: {backgroundColor: '#191924'}, plugins: {SystemBars: {style: 'DARK', insetsHandling: 'css', initialViewportFitValueHint: 'cover'}} };
export default config;
