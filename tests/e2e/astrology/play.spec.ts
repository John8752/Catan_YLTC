import {test,expect,type Page} from "@playwright/test";
import {primaryPhoneCases} from "../viewport-cases.js";

const openReading=(page:Page)=>page.getByRole("button",{name:"打开解读",exact:true}).click();
const closeReading=(page:Page)=>page.getByRole("button",{name:"关闭",exact:true}).click();

async function enterPersonalChart(page:Page){
  await page.getByRole("button",{name:"探索我的星盘"}).click();
  await page.getByLabel("公历出生日期").fill("2000-01-01");
  await page.getByRole("button",{name:"继续",exact:true}).click();
  await city(page);
  await page.getByLabel("出生记录上的时间").fill("12:00");
  await page.getByRole("button",{name:"继续",exact:true}).click();
  await page.getByRole("button",{name:"展开我的星盘"}).click();
}
async function sample(page:Page){
  await page.goto("/astrology");
  await enterPersonalChart(page);
  await expect(page.getByRole("heading",{name:"你的本命星盘",exact:true})).toBeVisible();
  await openReading(page);
  await expect(page.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
}
async function city(page:Page,query="北京市"){
  await page.getByLabel("中国城市或区县（含港澳台）").fill(query);
  await page.getByRole("radio",{name:query,exact:true}).check();
  await page.getByRole("button",{name:"继续",exact:true}).click();
}

for(const device of [undefined,primaryPhoneCases.find(v=>v.width===393&&v.height===659)!]){
  test(`typed birth date validates and accepts corrections on ${device?.name??"desktop"}`,async({browser,baseURL})=>{
    const context=await browser.newContext({baseURL,...device?.options});
    try {
      const page=await context.newPage();
      await page.goto("/astrology");
      await page.getByRole("button",{name:"探索我的星盘"}).click();
      const field=page.getByRole("textbox",{name:"公历出生日期"});
      for(const [input,message] of [["","请输入公历"],["2/3","按年月日"],["20010229","不存在"],["19491231","1950"],["99990101","1950"]] as const){
        await field.fill(input);
        await field.press("Enter");
        await expect(page.getByRole("alert")).toContainText(message);
        await expect(field).toHaveValue(input);
      }
      for(const input of ["20000229","2000年2月29日","２０００/２/２９"]){
        await field.fill(input);
        await field.press("Enter");
        await expect(page.getByLabel("中国城市或区县（含港澳台）")).toBeVisible();
        await page.getByRole("button",{name:"上一步"}).click();
        await expect(field).toHaveValue("2000-02-29");
      }
    } finally { await context.close(); }
  });
}

test("solo entry creates no room and opens a private chart with evidence and cached topics",async({page})=>{
  let rooms=0;const readings:string[]=[];
  page.on("request",r=>{if(r.method()==="POST"&&r.url().endsWith("/api/rooms"))rooms++;if(r.url().endsWith("/api/astrology/readings"))readings.push(r.postDataJSON().task);});
  await page.goto("/");
  await page.getByRole("link",{name:"进入星间，占星单人体验"}).click();
  await expect(page.getByRole("heading",{name:/你来时，.*星辰何在？/})).toBeVisible();
  await expect(page.locator("[data-astrology-entry]").getByRole("button")).toHaveCount(1);
  await enterPersonalChart(page);
  await openReading(page);
  await expect(page.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
  await page.getByText("为什么这样解读",{exact:true}).click();
  await expect(page.getByRole("link",{name:/Faculty of Astrological Studies/})).toBeVisible();
  await closeReading(page);
  await page.getByRole("button",{name:"月亮",exact:true}).click();
  await openReading(page);
  await expect(page.getByRole("heading",{name:"听见自己更细微的需要"})).toBeVisible();
  await closeReading(page);
  await page.getByRole("button",{name:"星盘初见",exact:true}).click();
  await openReading(page);
  await expect(page.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
  expect(readings.filter(task=>task==="moon")).toHaveLength(1);expect(readings.filter(task=>task==="overview")).toHaveLength(1);expect(rooms).toBe(0);
  await closeReading(page);
  await page.screenshot({path:"output/playwright/astrology/desktop-chart.png",fullPage:true});
});

test("guest birth journey handles unknown time and starts fresh after reload",async({page})=>{
  await page.goto("/astrology");
  await page.getByRole("button",{name:"探索我的星盘"}).click();
  await page.getByLabel("公历出生日期").fill("2000-01-01");
  await page.getByRole("button",{name:"继续",exact:true}).click();
  await city(page);
  await page.getByRole("radio",{name:"不知道",exact:true}).check();
  await page.getByRole("button",{name:"继续",exact:true}).click();
  const generated=page.waitForResponse(r=>r.url().endsWith("/api/astrology/charts")&&r.status()===201);
  await page.getByRole("button",{name:"展开我的星盘"}).click();
  const session=await (await generated).json();
  expect(session.chart.angles).toEqual([]);
  expect(session.chart.placements.every((p:{house:number|null;longitude:number|null})=>p.house===null&&p.longitude===null)).toBe(true);
  await openReading(page);
  await expect(page.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
  await page.reload();
  await page.getByRole("button",{name:"探索我的星盘"}).click();
  await expect(page.getByLabel("公历出生日期")).toHaveValue("");
});

test("signed-in player resumes the saved chart and reading in another browser",async({browser,baseURL})=>{
  const first=await browser.newContext({baseURL}),second=await browser.newContext({baseURL});
  const credentials={username:"stars_"+Date.now(),password:"birth-chart-test"};
  const origin=new URL(baseURL!).origin;
  try{
    const registration=await first.request.post("/api/auth/register",{headers:{origin},data:{...credentials,displayName:"星间玩家"}});
    expect(registration.ok()).toBe(true);
    const page=await first.newPage();
    await page.goto("/astrology");await page.getByRole("button",{name:"探索我的星盘"}).click();
    await page.getByLabel("公历出生日期").fill("2000-05-06");await page.getByRole("button",{name:"继续",exact:true}).click();await city(page);
    await page.getByRole("radio",{name:"不知道",exact:true}).check();await page.getByRole("button",{name:"继续",exact:true}).click();
    await page.getByRole("button",{name:"展开我的星盘"}).click();
    await expect(page.locator("[data-birth-summary]")).toContainText("已保存到账号");
    await openReading(page);
    await expect(page.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
    await page.close();
    const login=await second.request.post("/api/auth/login",{headers:{origin},data:credentials});
    expect(login.ok()).toBe(true);
    const returned=await second.newPage(),unexpected:string[]=[];
    returned.on("request",r=>{
      if(r.url().endsWith("/api/astrology/charts")||r.method()==="PUT"&&r.url().endsWith("/profile")||r.url().endsWith("/readings")&&r.postDataJSON().task==="overview")unexpected.push(r.url());
    });
    await returned.goto("/astrology");
    await expect(returned.locator("[data-birth-summary]")).toContainText("2000-05-06");
    await openReading(returned);
    await expect(returned.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
    expect(unexpected).toEqual([]);
    await returned.getByRole("button",{name:"删除账号星盘"}).click();
    await returned.getByRole("button",{name:"确认删除"}).click();
    await expect(returned.getByRole("button",{name:"探索我的星盘"})).toBeVisible();
    await returned.reload();
    await expect(returned.getByRole("button",{name:"探索我的星盘"})).toBeVisible();
  }finally{await first.close();await second.close();}
});

test("a signed-in player without an account chart sees only the personal entry",async({browser,baseURL})=>{
  const phone=primaryPhoneCases.find(v=>v.width===393&&v.height===659)!;
  const context=await browser.newContext({baseURL,...phone.options});
  try{
    const registered=await context.request.post("/api/auth/register",{headers:{origin:new URL(baseURL!).origin},data:{username:"local_"+Date.now(),displayName:"本机玩家",password:"birth-chart-test"}});
    expect(registered.ok()).toBe(true);
    const page=await context.newPage();
    await page.goto("/astrology");
    await expect(page.locator("[data-astrology-entry]").getByRole("button")).toHaveCount(1);
    await page.getByRole("button",{name:"探索我的星盘"}).click();
    await expect(page.getByLabel("公历出生日期")).toHaveValue("");
    expect(await (await context.request.get("/api/astrology/profile")).json()).toBeNull();
  }finally{await context.close();}
});

test("approximate time and historical clock ambiguity remain explicit",async({page})=>{
  await page.goto("/astrology");await page.getByRole("button",{name:"探索我的星盘"}).click();
  await page.getByLabel("公历出生日期").fill("1988-09-11");await page.getByRole("button",{name:"继续",exact:true}).click();await city(page);
  await page.getByRole("radio",{name:"大概时段",exact:true}).check();
  await page.getByLabel("最早时间").fill("18:00");await page.getByLabel("最晚时间").fill("08:00");
  await page.getByRole("button",{name:"继续",exact:true}).click();await expect(page.getByRole("alert")).toContainText("由早到晚");
  await page.getByRole("radio",{name:"准确时间",exact:true}).check();await page.getByLabel("出生记录上的时间").fill("01:30");
  await page.getByRole("button",{name:"继续",exact:true}).click();await page.getByRole("button",{name:"展开我的星盘"}).click();
  await expect(page.getByRole("heading",{name:"你是几点出生的？"})).toBeVisible();
  await page.getByRole("radio",{name:"时钟拨回后（第二次）",exact:true}).check();
  await page.getByRole("button",{name:"继续",exact:true}).click();await page.getByRole("button",{name:"展开我的星盘"}).click();
  await expect(page.getByRole("heading",{name:"你的本命星盘",exact:true})).toBeVisible();
});

test("provider failure can retry while chart navigation and static fallback remain usable",async({page})=>{
  let fail=true;
  await page.route("**/api/astrology/readings",async route=>{if(fail&&route.request().postDataJSON().task==="overview"){fail=false;await route.fulfill({status:502,contentType:"application/json",body:JSON.stringify({error:{code:"AI_UNAVAILABLE",message:"解读暂未完成，请重试"}})});}else await route.continue();});
  await page.goto("/astrology");await enterPersonalChart(page);
  await openReading(page);
  await expect(page.getByText("解读暂未完成，请重试",{exact:true})).toBeVisible();
  await expect(page.locator("[data-natal-wheel]")).toBeVisible();
  await page.getByRole("button",{name:"重新生成解读"}).click();
  await expect(page.getByRole("heading",{name:"找到属于自己的表达节奏"})).toBeVisible();
  await page.locator("[data-universe-canvas]").evaluate(c=>c.dispatchEvent(new Event("webglcontextlost",{cancelable:true})));
  await expect(page.getByText("已切换为静态星空。")).toBeVisible();
  await closeReading(page);
  await page.getByRole("button",{name:"月亮",exact:true}).click();await openReading(page);
  await expect(page.getByRole("heading",{name:"听见自己更细微的需要"})).toBeVisible();
});

test("space camera accepts drag, reset and keyboard planet exploration",async({page})=>{
  await page.goto("/astrology");
  await expect(page.locator("[data-universe-canvas]")).toHaveAttribute("data-destination","system");
  await page.getByRole("button",{name:"暂停镜头移动",exact:true}).click();
  await expect(page.locator("[data-universe-canvas]")).toBeVisible();
  await page.waitForFunction(()=>document.querySelector("canvas")?.width!==0);
  const target=await page.evaluate(()=>document.elementFromPoint(innerWidth*.8,innerHeight*.4)?.tagName);
  expect(target).toBe("CANVAS");
  const before=await page.locator("[data-universe-canvas]").screenshot();
  await page.screenshot({path:"output/playwright/astrology/desktop-system-entry.png"});
  await page.mouse.move(1000,300);await page.mouse.down();await page.mouse.move(850,350,{steps:8});await page.mouse.up();
  const after=await page.locator("[data-universe-canvas]").screenshot();expect(before.equals(after)).toBe(false);
  await page.getByRole("button",{name:"恢复宇宙视角",exact:true}).click();
  await enterPersonalChart(page);
  await expect(page.getByRole("heading",{name:"你的本命星盘",exact:true})).toBeVisible();
  await page.locator('[data-natal-wheel] [data-fact-anchor="placement:moon"]').focus();await page.keyboard.press("Enter");
  await expect(page.getByRole("button",{name:"月亮",exact:true})).toHaveAttribute("aria-pressed","true");
});

for(const mode of ["desktop","phone"] as const)test(`birth reveal traces scene bodies to chart placements on ${mode}`,async({browser,baseURL})=>{
  const phone=primaryPhoneCases.find(v=>v.width===393&&v.height===659)!;
  const context=await browser.newContext({baseURL,...(mode==="phone"?phone.options:{}),reducedMotion:"no-preference"});
  const page=await context.newPage();
  try {
  await page.goto("/astrology");
  await page.getByRole("button",{name:"探索我的星盘"}).click();
  await page.getByLabel("公历出生日期").fill("20000101");
  await page.getByRole("button",{name:"继续",exact:true}).click();
  await city(page);
  await page.getByLabel("出生记录上的时间").fill("12:00");
  await page.getByRole("button",{name:"继续",exact:true}).click();
  await page.getByRole("button",{name:"展开我的星盘"}).click();
  const traces=page.locator("[data-reveal-traces]");
  await expect(traces.locator("path[d]").first()).toBeAttached();
  await expect(page.locator("[data-natal-wheel] [data-landing]")).toHaveCount(10);
  await expect(page.locator("[data-natal-wheel] [data-zodiac]")).toHaveCount(12);
  await expect(page.locator("[data-natal-wheel] [data-house]")).toHaveCount(12);
  await expect(page.locator("[data-natal-wheel] title, [data-natal-wheel] [title]")).toHaveCount(0);
  await expect(page.locator("[data-house='1']")).toHaveAccessibleName(/第1宫/);
  await page.waitForFunction(()=>document.querySelectorAll("[data-reveal-traces] g:has(path[d])").length>=4);
  await page.screenshot({path:`output/playwright/astrology/reveal-${mode}-flight.png`});
  await expect(traces.locator("path")).toHaveCount(0);
  await expect(page.locator("canvas")).toHaveAttribute("data-camera-phase","settled");
  await page.screenshot({path:`output/playwright/astrology/reveal-${mode}-engraved.png`});
  await page.getByRole("button",{name:mode==="phone"?"读盘":"星盘怎么看",exact:true}).click();
  const guide = page.getByRole("dialog",{name:"星盘读图说明"});
  await expect(guide).toContainText("每宫占 30°");
  await page.keyboard.press("Escape");
  if(mode==="phone")await page.locator("[data-natal-wheel]").screenshot({path:"output/playwright/astrology/engraved-dial-detail.png"});
  await page.locator('[data-fact-anchor="placement:mars"] text').click();
  await expect(page.locator("canvas")).toHaveAttribute("data-destination","mars");
  const caption = page.locator("[data-observation-title]");
  const marsLabel = await page.locator('[data-fact-anchor="placement:mars"]').getAttribute("aria-label");
  const houseNumber = /第 (\d+) 宫/.exec(marsLabel!)![1];
  const houseLabel = await page.locator(`[data-house="${houseNumber}"]`).getAttribute("aria-label");
  await expect(caption).toContainText(houseLabel!.split(" · ")[1]!);
  if(mode==="desktop")await expect(caption.getByText(/你愿意为哪件事主动迈出一步/)).toBeVisible();
  await page.getByRole("button",{name:"月亮",exact:true}).click();
  if(mode==="desktop")await expect(caption.getByText(/哪些小事会让你安心/)).toBeVisible();
  await page.screenshot({path:`output/playwright/astrology/selected-${mode}.png`,animations:"disabled"});
  await page.getByRole("button",{name:mode==="phone"?"读盘":"读懂这个落点",exact:true}).click();
  await expect(guide).toContainText("月亮象征情绪与安全感");
  if(mode==="phone")await expect(guide.getByText(/哪些小事会让你安心/)).toBeVisible();
  await expect(guide).toContainText("月亮的连线");
  const lines = page.locator(".wheel-aspects [data-fact-anchor]");
  await expect(guide.locator("li strong")).toHaveCount(await lines.count());
  await page.screenshot({path:`output/playwright/astrology/guide-${mode}.png`});
  await guide.getByRole("button",{name:"关闭读图说明"}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {await context.close();}
});

test("planet selection travels between distinct orbits and reading closes back onto the same view",async({page})=>{
  await sample(page);
  await closeReading(page);
  const canvas=page.locator("[data-universe-canvas]");
  const dir="output/playwright/astrology";
  await page.getByRole("button",{name:"月亮",exact:true}).click();
  await expect(canvas).toHaveAttribute("data-camera-phase","settled");
  await page.screenshot({path:dir+"/flight-moon.png"});
  const scroll=await page.evaluate(()=>scrollY);
  await page.locator('[data-fact-anchor="placement:saturn"] text').click();
  await expect(canvas).toHaveAttribute("data-destination","saturn");
  await expect(canvas).toHaveAttribute("data-camera-phase","flight");
  await page.waitForTimeout(650);
  await page.screenshot({path:dir+"/flight-transit.png"});
  await expect(canvas).toHaveAttribute("data-camera-phase","settled");
  await page.screenshot({path:dir+"/flight-saturn.png"});
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(()=>scrollY)).toBe(scroll);
  const box=(await canvas.boundingBox())!;
  const x=box.x+box.width*.52,y=box.y+box.height*.53;
  expect(await page.evaluate(([x,y])=>document.elementFromPoint(x!,y!)?.tagName,[x,y])).toBe("CANVAS");
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+150,y+60,{steps:12});await page.mouse.up();
  await page.screenshot({path:dir+"/flight-orbit.png"});
  await openReading(page);await expect(page.getByRole("dialog")).toBeVisible();await closeReading(page);
  await expect(canvas).toHaveAttribute("data-destination","saturn");
  expect(new URL(page.url()).hash).toBe("");
});

test("reveal preloads before opening, promotes the selected planet, and caches every topic",async({page})=>{
  let releaseOverview!:()=>void,releaseSelf!:()=>void;
  const overview=new Promise<void>(resolve=>{releaseOverview=resolve;});
  const self=new Promise<void>(resolve=>{releaseSelf=resolve;});
  const tasks:string[]=[];
  await page.route("**/api/astrology/readings",async route=>{
    const task=route.request().postDataJSON().task as string;
    tasks.push(task);
    if(task==="overview")await overview;
    if(task==="self")await self;
    await route.continue();
  });
  await page.goto("/astrology");
  await enterPersonalChart(page);
  await expect.poll(()=>[...tasks].sort()).toEqual(["overview","self"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button",{name:"金星",exact:true}).click();
  await page.getByRole("button",{name:"火星",exact:true}).click();
  await openReading(page);
  await expect(page.getByLabel("已算出的星盘位置")).toContainText("火星");
  releaseSelf();
  await expect.poll(()=>tasks[2]).toBe("mars");
  await expect(page.getByRole("heading",{name:"听见自己更细微的需要"})).toBeVisible();
  releaseOverview();
  await expect.poll(()=>tasks.length).toBe(14);
  await closeReading(page);
  await page.getByRole("button",{name:"月亮",exact:true}).click();
  await openReading(page);
  await expect(page.getByRole("heading",{name:"听见自己更细微的需要"})).toBeVisible();
  expect(new Set(tasks).size).toBe(14);
  expect(tasks).toHaveLength(14);
});

for(const device of [undefined,primaryPhoneCases.find(v=>v.width===393&&v.height===659)!]){
  test(`long reading scrolls independently with a reachable close button on ${device?.name??"desktop"}`,async({browser,baseURL})=>{
    const context=await browser.newContext({baseURL,...device?.options});
    try {
      const page=await context.newPage();
      const text=Array(60).fill("试着回想一次你需要表达边界的对话。").join("\n\n")+"\n"+"A".repeat(260)+"长文结束";
      await page.route("**/api/astrology/readings",async route=>{
        if(route.request().postDataJSON().task!=="overview")return route.continue();
        const upstream=await route.fetch();
        const data=await upstream.json();
        data.reading.sections[0].text=text;
        await route.fulfill({response:upstream,json:data});
      });
      await sample(page);
      const region=page.getByRole("region",{name:"解读正文"});
      expect((await region.locator("article p").first().textContent())!.length).toBeLessThanOrEqual(141);
      await page.getByRole("button",{name:"阅读全文"}).click();
      expect(await region.locator("article p").first().textContent()).toBe(text);
      const bounds=await region.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight}));
      expect(bounds.scrollHeight).toBeGreaterThan(bounds.height*2);
      expect(bounds.scrollWidth).toBeLessThanOrEqual(bounds.width+1);
      await region.evaluate(el=>{el.scrollTop=el.scrollHeight;});
      await expect(page.getByText("这张星盘能确定什么",{exact:true})).toBeInViewport();
      await expect(page.getByRole("button",{name:"关闭",exact:true})).toBeInViewport();
      await closeReading(page);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    } finally {await context.close();}
  });
}

test("guest exploration works with browser storage blocked",async({browser})=>{
  const context=await browser.newContext();
  await context.addInitScript(()=>{for(const key of ["localStorage","sessionStorage"])Object.defineProperty(window,key,{configurable:true,get(){throw new DOMException("Storage blocked","SecurityError");}});});
  const page=await context.newPage();
  try{
    await sample(page);
    await closeReading(page);
  await page.getByRole("button",{name:"月亮",exact:true}).click();
    await openReading(page);
  await expect(page.getByRole("heading",{name:"听见自己更细微的需要"})).toBeVisible();
  }finally{await context.close();}
});

for(const viewport of primaryPhoneCases)test(`space, birth and reading fit ${viewport.name}`,async({browser})=>{
  const context=await browser.newContext({...viewport.options,reducedMotion:"reduce"});const page=await context.newPage();
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  try{
    await page.goto("/astrology");
    await expect(page.getByRole("button",{name:"探索我的星盘"})).toBeInViewport();
    await expect(page).toHaveTitle("星间");
    await page.screenshot({path:`output/playwright/astrology/${viewport.width}x${viewport.height}-entry.png`,fullPage:true});
    await page.getByRole("button",{name:"探索我的星盘"}).click();
    await page.getByLabel("公历出生日期").fill("2000-01-01");await page.getByRole("button",{name:"继续",exact:true}).click();await city(page);
    await page.getByRole("radio",{name:"大概时段",exact:true}).check();await page.getByRole("button",{name:"继续",exact:true}).click();
    await page.getByRole("button",{name:"展开我的星盘"}).click();
    const wheel=page.locator("[data-natal-wheel]");
    await expect(wheel).toBeInViewport({ratio:1});
    expect((await wheel.boundingBox())!.width).toBeGreaterThanOrEqual(viewport.width*.9);
    const summary=page.locator("[data-birth-summary]");
    expect((await summary.boundingBox())!.height).toBeLessThanOrEqual(32);
    await expect(summary.getByRole("heading")).toHaveCSS("font-family", /^"?Xingjian Serif"?/);
    const titleFaces = await page.evaluate(async()=>await document.fonts.load('600 20px "Xingjian Serif"', "本命星盘").then(faces=>faces.length));
    expect(titleFaces).toBe(1);
    await expect(wheel.locator("[data-house]")).toHaveCount(0);
    await expect(wheel.locator("[data-zodiac]")).toHaveCount(12);
    await expect(page.locator("[data-reveal-traces] path")).toHaveCount(0);
    const scrollBefore=await page.evaluate(()=>scrollY);
    await wheel.locator('[data-fact-anchor="placement:saturn"]').click();
    await expect(page.locator("canvas")).toHaveAttribute("data-destination","saturn");
    await expect(page.locator("[data-observation-title]")).toContainText("出生时间不够精确，暂时无法确定宫位。");
    await page.getByRole("button",{name:"读盘",exact:true}).click();
    await expect(page.getByRole("dialog",{name:"星盘读图说明"})).toContainText("宫位需要更准确的出生时间。");
    await page.getByRole("button",{name:"关闭读图说明"}).click();
    await expect(page.locator("canvas")).toHaveAttribute("data-camera-phase","settled");
    const caption=(await page.locator("[data-observation-title]").boundingBox())!;
    const dial=(await wheel.boundingBox())!;
    expect(caption.y).toBeGreaterThanOrEqual(dial.y+dial.height-.5);
    await expect(page.getByRole("button",{name:"打开解读",exact:true})).toBeInViewport({ratio:1});
    expect(await page.evaluate(()=>scrollY)).toBe(scrollBefore);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.screenshot({path:`output/playwright/astrology/${viewport.width}x${viewport.height}-chart-first.png`});
    await openReading(page);
    await expect(page.getByRole("heading",{name:"听见自己更细微的需要"})).toBeVisible();
    await page.getByText("为什么这样解读",{exact:true}).click();
    await page.getByRole("button",{name:"在星盘上查看依据",exact:true}).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(wheel).toBeInViewport();
    expect(new URL(page.url()).hash).toBe("");
    await openReading(page);
    const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));expect(width.scroll).toBeLessThanOrEqual(width.client+1);
    await page.getByText("这张星盘能确定什么",{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:`output/playwright/astrology/${viewport.width}x${viewport.height}-chart.png`,fullPage:true});
    await page.setViewportSize({width:viewport.width,height:viewport.height-80});
    await expect(page.getByText("这张星盘能确定什么",{exact:true})).toBeVisible();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button",{name:"星盘初见",exact:true}).click();
    await expect(dialog.getByRole("button",{name:"星盘初见",exact:true})).toHaveAttribute("aria-pressed","true");
    await closeReading(page);
    if(browser.browserType().name()==="chromium"){
      await page.locator('meta[name="viewport"]').evaluate(meta=>{
        meta.setAttribute("content", `${meta.getAttribute("content")}, viewport-fit=cover`);
      });
      const session=await context.newCDPSession(page);
      await session.send("Emulation.setSafeAreaInsetsOverride",{insets:{top:16,right:12,bottom:20,left:12}});
      await expect.poll(async()=>(await wheel.boundingBox())!.x).toBeGreaterThanOrEqual(12);
      await expect.poll(async()=>{
        const readingButton=(await page.getByRole("button",{name:"打开解读",exact:true}).boundingBox())!;
        return readingButton.y+readingButton.height;
      }).toBeLessThanOrEqual(viewport.height-100);
      await session.detach();
    }
    await expect(wheel).toBeInViewport({ratio:1});
    await expect(page.getByRole("button",{name:"打开解读",exact:true})).toBeInViewport({ratio:1});
    if(viewport.width===393 && viewport.name.includes("browser-area")){
      const canvas=page.locator("[data-universe-canvas]");
      await canvas.evaluate(el=>el.dispatchEvent(new Event("webglcontextlost",{cancelable:true})));
      await expect(canvas).toBeHidden();
      await expect(wheel).toBeInViewport({ratio:1});
      await page.getByRole("button",{name:"金星",exact:true}).click();
      await expect(page.locator("[data-observation-title]")).toContainText("金星");
      await page.screenshot({path:"output/playwright/astrology/phone-static-sky.png"});
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
    expect(errors).toEqual([]);
  }finally{await context.close();}
});
