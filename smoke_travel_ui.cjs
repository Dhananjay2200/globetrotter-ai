const {chromium}=require(process.env.PW_ENTRY || 'playwright'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 const page=await browser.newPage({viewport:{width:1366,height:760}});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.log('Page error',err.message)});
 await page.addInitScript(()=>{localStorage.setItem('globetrotter_admin_token','fixture');localStorage.setItem('globetrotter_admin_login_at',Date.now().toString())});
 await page.route('**/*',async route=>{
 const u=new URL(route.request().url()),p=u.pathname;
 if(p.includes('/api/'))console.log(p); if(u.hostname!=='tourism.test'&&!p.includes('/api/'))return route.abort();
 if(p.startsWith('/api/')){
 let json={};
 if(p.endsWith('/feed')) json={posts:[{article_id:1,title:'Kutch',destination:'Kutch',country:'India',slug:'kutch',category:'Culture',summary:'Crafts'}]};
 if(p.endsWith('/languages')) json={gu:'Gujarati'};
 if(p.endsWith('/translations/gu'))json={'1':{title:'Translated Kutch'}}; if(p.endsWith('/login'))json={token:'fixture',status:'success'};
 if(p.endsWith('verify'))json={valid:true,username:'fixture',role:'Owner'};
 if(p.includes('/articles')||p.includes('/jobs'))json=[];
 if(p.endsWith('/server-usage'))json={cpu:{percent:11},ram:{percent:22},disk:{percent:33},sampledAt:new Date().toISOString()};
 if(p.includes('/travel/admin/metrics'))json={hourlyPublish:[],passFailReasons:[],alerts:[],recent:[],repeated:{Titles:0},serverHealth:{ramUsedGb:1,ramTotalGb:2,cpuPct:17,diskPct:19}};
 if(p.includes('/travel/admin/categories'))json={next:{name:'Nature'},rows:[{id:'a',name:'Nature',showInMenu:true,subtopics:['Islands'],target:10,nextSubtopic:'Islands'}],publishedToday:0,target:10};
 if(p.includes('/travel/admin/media'))json=[{id:1,title:'Kutch travel'}];
 if(p.includes('metadata'))json={tourism_categories:['Nature'],global_regions:[]};
 if(p.includes('/automation/status'))json={is_running:false,daily_target:10,articles_generated_today:0};
 return route.fulfill({json});
 }
 const file='frontend/dist'+(p==='/admin'||p==='/'?'/index.html':p);
 return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
 });
 await page.goto('https://tourism.test/admin');
 await page.waitForTimeout(900);
 if(await page.locator('input[type=password]').count()){
 await page.locator('input[type=text]').first().fill('test');
 await page.locator('input[type=password]').fill('fixture');
 await page.locator('button[type=submit]').first().click();
 await page.waitForTimeout(600);
 }
 console.log((await page.locator('body').innerText()).slice(0,250));
 for(const text of ['Categories','Pipeline','Media','Analytics','Generate','Users']){
 await page.getByText(text,{exact:false}).first().click();
 await page.waitForTimeout(300);
 console.log(text,(await page.locator('body').innerText()).slice(140,230));
 }
 await page.goto('https://tourism.test/');
 await page.getByLabel('Guide language').first().selectOption('gu');
 await page.getByText('Translated Kutch').first().waitFor();
 console.log('Cached translation displayed');
 if(errors.length)process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});