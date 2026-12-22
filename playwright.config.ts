import {defineConfig} from '@playwright/test';
const port=Number(process.env.NOVA_TEST_PORT??14726);
export default defineConfig({
 testDir:'./tests/browser',workers:1,timeout:35_000,reporter:'list',use:{baseURL:`http://127.0.0.1:${port}`,headless:true,launchOptions:{executablePath:process.env.NOVA_CHROME||undefined,args:['--autoplay-policy=no-user-gesture-required']}},
 webServer:{command:`npm run preview -- --port ${port} --strictPort`,port,reuseExistingServer:!process.env.CI},
 outputDir:'output/browser-results'
});