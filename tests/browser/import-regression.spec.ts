import {test,expect} from '@playwright/test';

test('one file selection imports a batch once, plays and survives reload',async({page})=>{
 await page.goto('/');
 // Import immediately, including while the initial library is being restored.
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await page.getByLabel('Choose audio files').setInputFiles(['output/audio-fixtures/fixture-mp3.mp3','output/audio-fixtures/audit-5MB.wav']);
 for(const title of ['Fixture MP3','audit-5MB'])await expect(page.getByRole('button',{name:`Play ${title}`,exact:true})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Import files',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Play audit-5MB',exact:true}).click();
 await expect(page.locator('.track-row.selected')).toHaveAttribute('data-state','playing');
 await page.reload();await page.locator('[data-ready=true]').waitFor();
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 for(const title of ['Fixture MP3','audit-5MB'])await expect(page.getByRole('button',{name:`Play ${title}`,exact:true})).toHaveCount(1);
});

test('all demos including the current track can be removed persistently',async({page})=>{
 await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 page.on('dialog',dialog=>dialog.accept());
 const options=page.getByRole('button',{name:/^Options for /});
 expect(await options.count()).toBe(8);
 for(let remaining=8;remaining>0;remaining--){
  await options.first().click();
  await page.getByRole('button',{name:'Remove from library',exact:true}).click();
  await expect(options).toHaveCount(remaining-1);
 }
 await expect(page.locator('.track-row')).toHaveCount(0);
 await page.reload();await page.locator('[data-ready=true]').waitFor();
 await page.getByRole('button',{name:'Music Library',exact:true}).click();
 await expect(page.locator('.track-row')).toHaveCount(0);
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await expect(page.locator('.toast')).toContainText('Import music');
});

test('mobile mini player leaves a visible gap above the floating bar',async({page})=>{
 await page.setViewportSize({width:334,height:739});await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 await page.getByRole('button',{name:'Home',exact:true}).click();
 const mini=await page.locator('.mini-player').boundingBox(),bar=await page.locator('.mobile-nav').boundingBox();
 expect(bar!.y-mini!.y-mini!.height).toBeGreaterThanOrEqual(12);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(334);
 await page.screenshot({path:'output/screenshots/mobile-player-gap.png'});
});
