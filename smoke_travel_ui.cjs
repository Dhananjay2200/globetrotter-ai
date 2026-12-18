const {chromium}=require(process.env.PW_ENTRY || 'playwright'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 const page=await browser.newPage({viewport:{width:1366,height:760}});
 page.setDefaultTimeout(4000);
 const errors=[];
 let articleRequests=0, logoutCalls=0;
 page.on('pageerror',err=>{errors.push(err.message);console.log('Page error',err.message)});
 await page.addInitScript(()=>{localStorage.setItem('globetrotter_admin_token','fixture');localStorage.setItem('globetrotter_admin_login_at',Date.now().toString())});
 await page.route('**/*',async route=>{
 const u=new URL(route.request().url()),p=u.pathname;
 if(p.includes('/api/'))console.log(p); if(u.hostname!=='tourism.test'&&!p.includes('/api/'))return route.abort();
 if(p.startsWith('/api/')){
 let json={};
 if(p.endsWith('/reader/me')) json={name:'Travel Reader',email:'reader@example.com'};
 if(p.endsWith('/reader/logout') && route.request().method()==='POST') logoutCalls++;
 if(p.endsWith('/source-requests')) json={requests:[
   {id:1,article_id:1000,article_title:'Guide with sources',stored_sources:[{label:'Tourism',value:'https://example.org/guide'}]},
   {id:2,article_title:'No citations',stored_sources:[]}
 ]};
 const guide={article_id:1,title:'Kutch',destination:'Kutch',country:'India',region:'South Asia',slug:'kutch',category:'Culture',summary:'Crafts'};
 if(p.endsWith('/feed')) json={posts:[guide,{...guide,article_id:2,slug:'kyoto',title:'Kyoto',country:'Japan',destination:'Kyoto',region:'East Asia',category:'Nature'}]};
 if(p.endsWith('/publish/post/kutch')) {articleRequests++; if(articleRequests>1) await new Promise(resolve=>setTimeout(resolve,550));}
 if(p.endsWith('/publish/post/kutch')) json={...guide,body_markdown:'Explore Kutch'};
 if(p.endsWith('/image-usage'))json={total:0,items:[],missing:[],missing_articles:[],reused:0,duplicates:0};
 if(p.endsWith('/languages')) json={gu:'Gujarati',hi:'Hindi'};
 if(p.endsWith('/translations/gu'))json={}; if(p.endsWith('/login'))json={token:'fixture',status:'success'};
 if(p.endsWith('verify'))json={valid:true,username:'fixture',role:'Owner'};
 if(p.includes('/articles')||p.includes('/jobs'))json=[];
 if(p.endsWith('/translation/hi'))return route.fulfill({status:429,json:{detail:'Translation allowance reached.'}});
 if(p.endsWith('/translation/gu'))json=u.searchParams.has('preview')?{title:'Translated Kutch'}:{title:'Translated Kutch',content:'Translated guide text'};
 if(p.endsWith('/articles'))json=[{...guide,id:1,status:'published'}];
 if(p.endsWith('/images/discover/1')){await new Promise(resolve=>setTimeout(resolve,500));json=[{image_url:'https://tourism.test/photo.jpg'}];}
 if(p.endsWith('/hero/1'))json={id:1,until:new Date().toISOString()};
 if(p.endsWith('/server-usage'))json={cpu:{percent:11},ram:{percent:22},disk:{percent:33},sampledAt:new Date().toISOString()};
 if(p.includes('/travel/admin/metrics'))json={hourlyPublish:[],passFailReasons:[],alerts:[],recent:[],repeated:{Titles:0},serverHealth:{ramUsedGb:1,ramTotalGb:2,cpuPct:17,diskPct:19}};
 if(p.includes('/travel/admin/categories'))json={next:{name:'Nature'},rows:[{id:'a',name:'Nature',showInMenu:true,subtopics:['Islands'],target:10,nextSubtopic:'Islands'}],publishedToday:0,target:10};
 if(p.includes('/travel/admin/media'))json=[{id:1,title:'Kutch travel'}];
 if(p.includes('metadata'))json={tourism_categories:['Nature','Culture'],global_regions:['East Asia','South Asia']};
 if(p.includes('/automation/status'))json={is_running:false,daily_target:10,articles_generated_today:0};
 return route.fulfill({json});
 }
 const file='frontend/dist'+(p==='/admin'||p==='/'?'/index.html':p);
 return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
 });
 await page.goto('https://tourism.test/admin');
 await page.waitForTimeout(900);
 for(const [mode,expected] of [['dark','#0C171F'],['light','#FFF6E9']]){
   const desk=page.locator('.tourism-admin[data-theme='+mode+']');
   if(await desk.evaluate(el=>getComputedStyle(el).getPropertyValue('--wg-void').trim().toUpperCase())!==expected) throw Error('Admin theme '+mode);
   await page.locator('button[aria-label$="account menu"]').click();
   await page.getByText(/Switch to .* Mode/).click();
 }
 if(await page.locator('input[type=password]').count()){
 await page.locator('input[type=text]').first().fill('test');
 await page.locator('input[type=password]').fill('fixture');
 await page.locator('button[type=submit]').first().click();
 await page.waitForTimeout(600);
 }
 console.log((await page.locator('body').innerText()).slice(0,250));
 await page.getByRole('navigation').getByText('Articles',{exact:true}).click();
 await page.getByTitle('Replace image').click();
 await page.getByLabel('Finding cover').waitFor();
 await page.getByTitle('Pin to hero').click();
 await page.getByTitle('Pinned to hero (click to unpin)').waitFor();
 await page.getByLabel('Finding cover').waitFor({state:'hidden'});
 console.log('Article actions OK');
 await page.getByRole('navigation').getByText('Source Requests',{exact:true}).click();
 await page.getByText('No citations',{exact:true}).click();
 const send=page.getByRole('button',{name:'Send Sources by Email',exact:true});
 if(!await send.isDisabled()) throw Error('Empty source email allowed');
 await page.getByText('WT-1000 - Guide with sources',{exact:true}).click();
 if(!await send.isEnabled() || !(await page.locator('textarea[rows="8"]').inputValue()).includes('https://example.org/guide')) throw Error('Missing research link');
 console.log('Source email draft passed');
 for(const text of ['Categories','Pipeline','Media','Analytics','Generate','Users']){
 await page.getByText(text,{exact:false}).first().click();
 await page.waitForTimeout(300);
 console.log(text,(await page.locator('body').innerText()).slice(140,230));
 }
 await page.goto('https://tourism.test/');
 await page.locator('.travel-hero h1').waitFor();
 if(await page.locator('.travel-hero .read-guide').first().evaluate(el=>getComputedStyle(el).backgroundColor)!=='rgb(242, 107, 58)') throw Error('Sunset CTA missing');
 for(const width of [1366,390,320]){
   await page.setViewportSize({width,height:800});
   const footer=page.locator('.wt-footer');
   await footer.locator('form input').waitFor();
   if(await footer.evaluate(el=>Array.from(el.querySelectorAll('nav,form,form input,button,a')).some(node=>{
     const box=node.getBoundingClientRect();
     return box.left<0 || box.right>window.innerWidth;
   }))) throw Error('Footer overflow at '+width);
   if(await page.locator('.travel-header nav').count()) throw Error('Header tabs still present');
   await page.waitForTimeout(250);
   const dimensions=await page.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);
   console.log('Viewport',dimensions);
   if(dimensions[0]>dimensions[1]) errors.push('Overflow '+width);
 }
 const combo = name => page.getByRole('combobox',{name,exact:true});
 const category = combo('Category');
 await category.click();
 if(await category.evaluate(el=>getComputedStyle(el).outlineStyle!=='none')) throw Error('Click outline');
 await category.press('ArrowDown');
 await category.press('Enter');
 await page.locator('.travel-hero h1').filter({hasText:'Kyoto'}).waitFor();
 await category.click();
 await page.getByRole('option',{name:'All categories'}).click();
 await combo('Region').click();
 await page.getByRole('option',{name:'East Asia'}).click();
 await page.locator('.travel-hero h1').filter({hasText:'Kyoto'}).waitFor();
 await page.locator('.travel-header').getByRole('button',{name:'World Tourism home'}).click();
 await page.getByRole('button',{name:'Search',exact:true}).first().click();
 await page.getByLabel('Search guides').fill('Kyoto');
 await page.locator('.travel-hero h1').filter({hasText:'Kyoto'}).waitFor();
 await page.getByRole('button',{name:'Clear filters'}).click();
 await page.getByRole('button',{name:'Search',exact:true}).first().click();
 await combo('Guide language').click();
 await page.getByRole('option',{name:'Gujarati'}).click();
 await page.getByText('Translated Kutch').first().waitFor();
 if(await page.locator('.read-guide').innerText()==='Read guide')throw Error('English label');
 console.log('Uncached preview displayed');
 await page.locator('.read-guide').click();
 await page.getByText('Translated guide text').first().waitFor();
 console.log('Translated article displayed');
 if(articleRequests!==1) errors.push('Unexpected article request count '+articleRequests);
 await page.locator('header.travel-header').getByRole('button',{name:'World Tourism home'}).click();
 await page.getByRole('button',{name:'Toggle theme'}).click();
 await page.locator('html[data-theme=light]').waitFor();
 if(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--wt-page').trim().toLowerCase())!=='#fff6e9') throw Error('Sand background missing');
 await page.getByRole('button',{name:'All stories',exact:true}).click();
 await page.waitForURL('**/#stories');
 await category.click();
 await page.getByRole('listbox').waitFor();
 await category.press('Escape');
 await page.getByRole('listbox').waitFor({state:'hidden'});
 console.log('Theme, menus and archive OK');
 const home=page.locator('header.travel-header').getByRole('button',{name:'World Tourism home'});
 await home.click();
 await page.locator('.read-guide').click();
 await page.waitForURL('**/#post/kutch');
 await home.click();
 await page.waitForTimeout(800);
 await page.locator('.travel-hero h1').waitFor();
 console.log('Late response ignored');
 await combo('Guide language').click();
 await page.getByRole('option',{name:'Hindi'}).click();
 await page.getByText(/Translation allowance reached/).first().waitFor();
 await combo('Guide language').click();
 await page.getByRole('option',{name:'English'}).click();
 await page.locator('.read-guide').filter({hasText:'Read guide'}).waitFor();
 console.log('Quota error and English fallback passed');
 for(const width of [1366,320]){
   await page.setViewportSize({width,height:750});
   await page.reload();
   const profile=page.getByRole('button',{name:'Profile',exact:true});
   await profile.click();
   await page.getByText('Travel Reader',{exact:true}).first().waitFor();
   await page.keyboard.press('Escape');
   await profile.click();
   const before=logoutCalls;
   await page.getByRole('button',{name:'Logout',exact:true}).click();
   await page.locator('.account[aria-label="Sign in"]').waitFor();
   if(logoutCalls!==before+1) throw Error('Missing logout POST');
   console.log('Profile logout passed',width);
 }
 if(errors.length){console.log(errors);process.exitCode=1;}
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});