import {test,expect} from '@playwright/test';
const names=['NOVA waves','Aurora ribbons','Neon bars','Spectrum ring'];
test('four spectrum styles follow real audio, pause and persist selection',async({page})=>{
 await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 for(const name of names){
  await page.getByRole('button',{name,exact:true}).click();
  const svg=page.locator('.spectrum-panel svg.nova-wave'),path=svg.locator('[data-wave=primary]');
  const idle=await path.getAttribute('d');expect(idle).toBeTruthy();
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await expect.poll(async()=>Number(await svg.getAttribute('data-energy'))).toBeGreaterThan(.01);
  await expect.poll(()=>path.getAttribute('d')).not.toBe(idle);
  await page.waitForTimeout(650);
  await page.screenshot({path:`output/screenshots/spectrum-${name.split(' ')[0].toLowerCase()}.png`});
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await expect(path).toHaveAttribute('d',idle!,{timeout:6000});
 }
 await page.reload();await page.locator('[data-ready=true]').waitFor();
 await expect(page.getByRole('button',{name:'Spectrum ring',exact:true})).toHaveAttribute('aria-pressed','true');
});
test('whole glass disc swipes without a spectrum; ring taps still seek',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 const stage=page.getByRole('group',{name:'Cover carousel'}),window=page.locator('.disc-current .cover-window');
 const first=await page.locator('.now-title h1').innerText();
 const swipe=async(direction:1|-1,glass=false)=>{
  const box=(await (glass?page.locator('.disc-current .glass-disc'):window).boundingBox())!;
  const x=box.x+box.width*(glass ? .86 : .5),y=box.y+box.height*.5;
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x-direction*box.width*.7,y,{steps:10});
  await expect(stage).toHaveAttribute('data-moving','true');
  expect(await page.locator('.disc-slides').evaluate(node=>Math.abs(new DOMMatrix(getComputedStyle(node).transform).m41))).toBeGreaterThan(20);
  await page.mouse.up();
 };
 await expect(page.locator('.now-playing .disc-spectrum')).toHaveCount(0);
 await expect(page.locator('.now-playing .visualizer-picker')).toHaveCount(0);
 await swipe(1,true);await expect(page.locator('.now-title h1')).not.toHaveText(first);
 await expect(page.locator('.disc-current .glass-disc')).toHaveAttribute('data-playing','true');
 await page.waitForTimeout(280);await swipe(-1);await expect(page.locator('.now-title h1')).toHaveText(first);
 await page.waitForTimeout(280);
 // A small gesture springs back without selecting another track.
 const box=(await window.boundingBox())!;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.55,box.y+box.height*.5);await page.mouse.up();
 await expect(page.locator('.now-title h1')).toHaveText(first);
 await expect(stage).toHaveAttribute('data-moving','false');
 const disc=(await page.locator('.disc-current .glass-disc').boundingBox())!;
 await page.mouse.click(disc.x+disc.width*.91,disc.y+disc.height*.5);
 await expect.poll(async()=>Number(await page.getByRole('slider',{name:'Seek by time'}).inputValue())).toBeGreaterThan(2);
 await expect(stage).toHaveAttribute('data-moving','false');
 await page.screenshot({path:'output/screenshots/plain-disc-carousel.png'});
 await page.getByRole('button',{name:'Next cover',exact:true}).click();await expect(page.locator('.now-title h1')).not.toHaveText(first);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await expect(stage).toBeVisible();
 await page.getByRole('button',{name:'Home',exact:true}).click();
 for(const name of names)await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 await expect.poll(async()=>Number(await page.locator('.spectrum-panel .nova-wave').getAttribute('data-energy'))).toBeGreaterThan(.01);
});
test('touch swipe changes the cover and touch cancellation preserves the selection',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('[data-ready=true]').waitFor();
 const first=await page.locator('.now-title h1').innerText();
 const box=(await page.locator('.disc-current .glass-disc').boundingBox())!;
 const cdp=await page.context().newCDPSession(page);
 const x=box.x+box.width*.85,y=box.y+box.height/2;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=7;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-box.width*.1*i,y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect(page.locator('.now-title h1')).not.toHaveText(first);
 await page.waitForTimeout(270);
 const selected=await page.locator('.now-title h1').innerText();
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+40,y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await expect(page.locator('.now-title h1')).toHaveText(selected);
 await expect.poll(()=>page.locator('.disc-slides').evaluate(node=>Math.round(new DOMMatrix(getComputedStyle(node).transform).m41))).toBe(0);
});
