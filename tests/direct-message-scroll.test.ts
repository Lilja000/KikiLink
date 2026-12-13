// @vitest-environment happy-dom
import {afterEach, expect, it, vi} from 'vitest';
import type {BCAdapter} from '../src/bc/adapter';
import type {CloudClient} from '../src/cloud/client';
import {CommunityService} from '../src/cloud/community';
import {CloudPanel} from '../src/cloud/panel';
import {CloudDirect} from '../src/cloud/direct';
import {MemoryKeyValueStorage, SettingsStore} from '../src/core/settings';
import {ChatService} from '../src/modules/link-chat/chat-service';
import {LinkChatView} from '../src/modules/link-chat/view';
import {MemoryChatRepository} from '../src/storage/memory-chat-repository';

const mode=vi.hoisted(()=>({platformPreview:true}));
vi.mock('../src/core/distribution',async original=>({
  ...await original<typeof import('../src/core/distribution')>(),
  get KIKILINK_PLATFORM_PREVIEW(){return mode.platformPreview;},
}));
const views:LinkChatView[]=[];
afterEach(()=>{
  views.splice(0).forEach(view=>view.destroy()); document.body.replaceChildren();
  vi.restoreAllMocks(); mode.platformPreview=true;
});

async function setup(platformPreview=true, readingLine=false) {
  mode.platformPreview=platformPreview;
  vi.spyOn(CommunityService.prototype,'start').mockImplementation(function(this:CommunityService){
    this.supported=this.directEnabled=this.directMessageMedia=true; return Promise.resolve();
  });
  vi.spyOn(CloudPanel.prototype,'messageImage').mockImplementation(()=>{
    const wrapper=document.createElement('div'); wrapper.className='kl-cloud-image-wrap'; wrapper.dataset.state='loading';
    return wrapper;
  });
  let owner=101,connected=true;
  const adapter={getOwnMemberNumber:()=>owner,getOwnName:()=> 'Kiki',getMemberName:()=> 'Seraphine',getMemberNickname:()=>undefined,
    getKnownContacts:()=>[],getPlayerRelationships:()=>[],getRoomCharacters:()=>[],getOnlineFriends:()=>[],
    getCurrentRoomName:()=>undefined,isInChatRoom:()=>false,canSendBeep:()=>true,isReady:()=>true,sendBeep:vi.fn(),
  } as unknown as BCAdapter;
  const storage=new MemoryKeyValueStorage(),settings=new SettingsStore(storage);
  const repository=new MemoryChatRepository(), service=new ChatService(repository,settings);
  const client={origin:'https://cloud.example.test',memberNumber:101,get connected(){return connected;},subscribe:()=>()=>{},destroy:vi.fn(),startEvents:vi.fn(),stopEvents:vi.fn(),
    peekProfile:()=>undefined,isProfileBlocked:()=>false,hasCachedAddonProfile:()=>false,profile:async()=>undefined,
    request:vi.fn(async(_method:string,path:string)=>path==='/v1/me'?{memberNumber:101}:{items:[],cursor:0,nextCursor:null}),
  } as unknown as CloudClient;
  await service.captureCloud({direction:'incoming',peerNumber:202,peerName:'Seraphine',content:'A received image',sentAt:Date.now(),includeRoom:false},
    {id:'received-image',cloudId:crypto.randomUUID(),cloudMediaIds:[crypto.randomUUID()]},true);
  if(readingLine)await service.capture({direction:'incoming',peerNumber:202,peerName:'Seraphine',
    content:'The line I am reading below the loading image',sentAt:Date.now()+1,includeRoom:false},true);
  const view=new LinkChatView(adapter,service,settings,'2.0.0'); views.push(view);
  view.attachCloud(client,storage); view.mount(); await view.openChat(202,'Seraphine');
  const root=document.querySelector('#kikilink-root')!.shadowRoot!;
  const history=root.querySelector<HTMLElement>('.kl-messages')!,image=root.querySelector<HTMLElement>('.kl-direct-private-images .kl-cloud-image-wrap')!;
  let top=600,total=1000;
  Object.defineProperties(history,{
    scrollHeight:{configurable:true,get:()=>total},clientHeight:{configurable:true,value:400},
    scrollTop:{configurable:true,get:()=>top,set:(value:number)=>{top=Math.max(0,Math.min(value,total-400));}},
  });
  return {view,root,history,image,client,adapter,service,repository,
    expand:()=>{total=1144;},switchOwner:()=>{owner=303;},disconnect:()=>{connected=false;},
    paint:()=>{image.dispatchEvent(new Event('cloud-image-before-paint'));total=1144;image.dataset.state='ready';image.dispatchEvent(new Event('cloud-image-ready'));},
  };
}

it.each([{backscroll:0,expected:744},{backscroll:50,expected:550}])(
  'loads a received Direct image with $backscroll px deliberate scrollback',async({backscroll,expected})=>{
  const h=await setup(); h.history.scrollTop-=backscroll; h.paint(); expect(h.history.scrollTop).toBe(expected);
  expect(h.adapter.sendBeep).not.toHaveBeenCalled();
  expect((await h.service.getMessages(202))[0]?.cloudMediaIds).toHaveLength(1);
});

it.each(['account','conversation','closed','disconnected','detached'] as const)(
  'ignores a captured Direct image tail after its source becomes %s',async reason=>{
    const h=await setup(); h.image.dispatchEvent(new Event('cloud-image-before-paint'));
    if(reason==='account')h.switchOwner();
    if(reason==='conversation')await h.view.openChat(303,'Another conversation');
    if(reason==='closed')h.view.close();
    if(reason==='disconnected')h.disconnect();
    if(reason==='detached')h.image.remove();
    h.history.scrollTop=150; h.expand(); h.image.dispatchEvent(new Event('cloud-image-ready'));
    expect(h.history.scrollTop).toBe(150); expect(h.adapter.sendBeep).not.toHaveBeenCalled();
  });

it('preserves the existing legacy received-image near-tail behavior',async()=>{
  const h=await setup(false); h.history.scrollTop=550; h.paint(); expect(h.history.scrollTop).toBe(744);
  expect(h.adapter.sendBeep).not.toHaveBeenCalled();
});

it.each([false,true])('preserves a Direct reading line after image growth, including native anchoring=%s',async nativeAnchoring=>{
  const h=await setup(true,true); h.history.scrollTop=550;
  const bodies=h.root.querySelectorAll<HTMLElement>('.kl-messages .kl-message-content');
  const reading=bodies[1]!; let growth=0;
  vi.spyOn(h.history,'getBoundingClientRect').mockReturnValue(new DOMRect(0,100,600,400));
  vi.spyOn(bodies[0]!,'getBoundingClientRect').mockReturnValue(new DOMRect(0,-200,600,100));
  const lineRect=()=>new DOMRect(0,100+700+growth-h.history.scrollTop,500,18);
  vi.spyOn(reading,'getBoundingClientRect').mockImplementation(lineRect);
  const createRange=document.createRange.bind(document);
  vi.spyOn(document,'createRange').mockImplementation(()=>{
    const range=createRange(); Object.defineProperty(range,'getClientRects',{value:()=>[lineRect()]}); return range;
  });
  const before=lineRect().top;
  h.image.dispatchEvent(new Event('cloud-image-before-paint')); h.expand(); growth=144;
  if(nativeAnchoring)h.history.scrollTop+=growth;
  h.image.dispatchEvent(new Event('cloud-image-ready'));
  expect(h.history.scrollTop).toBe(694); expect(lineRect().top).toBe(before);
  expect(h.history.scrollHeight-h.history.scrollTop-h.history.clientHeight).toBe(50);
  expect(h.adapter.sendBeep).not.toHaveBeenCalled();
});

it.each(['scroll','viewport'] as const)('does not override a later Direct %s intent with a captured reading line',async change=>{
  const h=await setup(true,true); h.history.scrollTop=550;
  const bodies=h.root.querySelectorAll<HTMLElement>('.kl-messages .kl-message-content');
  let growth=0;
  vi.spyOn(h.history,'getBoundingClientRect').mockReturnValue(new DOMRect(0,100,600,400));
  vi.spyOn(bodies[0]!,'getBoundingClientRect').mockReturnValue(new DOMRect(0,-200,600,100));
  const lineRect=()=>new DOMRect(0,100+700+growth-h.history.scrollTop,500,18);
  vi.spyOn(bodies[1]!,'getBoundingClientRect').mockImplementation(lineRect);
  const createRange=document.createRange.bind(document);
  vi.spyOn(document,'createRange').mockImplementation(()=>{
    const range=createRange(); Object.defineProperty(range,'getClientRects',{value:()=>[lineRect()]}); return range;
  });
  h.image.dispatchEvent(new Event('cloud-image-before-paint')); h.expand(); growth=144;
  if(change==='scroll')h.history.scrollTop=500;
  else Object.defineProperty(h.history,'clientHeight',{configurable:true,value:350});
  const expected=h.history.scrollTop; h.image.dispatchEvent(new Event('cloud-image-ready'));
  expect(h.history.scrollTop).toBe(expected); expect(h.adapter.sendBeep).not.toHaveBeenCalled();
});

it('returns to the same Direct row and opens it in reading mode on a one-pane layout',async()=>{
  const {root,view}=await setup();
  const panel=root.querySelector<HTMLElement>('.kl-panel')!;
  Object.defineProperty(panel,'clientWidth',{configurable:true,value:377});
  const back=root.querySelector<HTMLButtonElement>('.kl-chat-header .kl-back')!;
  const composer=root.querySelector<HTMLTextAreaElement>('.kl-composer-input')!;
  const opener=root.querySelector<HTMLButtonElement>('[data-conversation-key="direct:202"]')!;
  back.click();
  expect(panel.dataset.mobileView).toBe('list');
  expect(root.activeElement).toBe(opener);
  opener.click();
  await vi.waitFor(()=>expect(panel.dataset.mobileView).toBe('chat'));
  expect(root.activeElement).toBe(back);
  await view.openChat(202,'Seraphine',true);
  expect(root.activeElement).toBe(composer);
  root.querySelector<HTMLInputElement>('.kl-chat-unread-only input')!.click();
  await vi.waitFor(()=>expect(root.contains(opener)).toBe(false));
  back.click();
  expect(root.activeElement).toBe(root.querySelector('.kl-chat-inbox'));
});

it('opens an old preview-only mobile thread and refreshes it when native history returns', async () => {
  const h = await setup();
  const peer = 321, sentAt = Date.now();
  const conversation = { peerNumber: peer, peerName: 'Kaia', lastMessage: 'Whatever..', lastMessageAt: sentAt,
    lastDirection: 'incoming' as const, unread: 0, pinned: false, draft: '' };
  await h.repository.hydratePortableChats({ conversations: [conversation], messages: [] });
  await h.view.refresh();
  Object.defineProperty(h.root.querySelector('.kl-panel'), 'clientWidth', { configurable: true, value: 377 });
  h.root.querySelector<HTMLButtonElement>('.kl-chat-header .kl-back')!.click();
  const opener = h.root.querySelector<HTMLButtonElement>('[data-conversation-key="direct:321"]')!;
  expect(opener.querySelector('.kl-conversation-preview')?.textContent).toBe('Whatever..');
  opener.click();
  await vi.waitFor(() => expect(h.history.querySelector('.kl-empty-copy')?.textContent).toContain('Last saved preview'));
  expect(h.history.textContent).toContain('Whatever..');
  expect(h.history.querySelector('.kl-message-row')).toBeNull();
  const relationships = vi.spyOn(h.adapter, 'getPlayerRelationships').mockReturnValue(['blacklist']);
  await h.view.onMessage(peer, false);
  expect(h.history.textContent).not.toContain('Whatever..');
  relationships.mockRestore();
  await h.service.captureRecent({ peerNumber: peer, peerName: 'Kaia', direction: 'incoming',
    content: 'Whatever..', sentAt, includeRoom: false });
  await h.view.refresh(new Set([peer]));
  expect(h.history.querySelector('.kl-message-row')?.textContent).toContain('Whatever..');
  expect(h.history.querySelector('.kl-empty-copy')).toBeNull();
  expect(h.adapter.sendBeep).not.toHaveBeenCalled();
});

it('clears the previous peer while history loads and ignores an older Direct transcript response', async () => {
  const h = await setup();
  const peer = 321;
  const original = h.service.getThreadPage.bind(h.service);
  let markStarted!: () => void, finish!: () => void, held = false;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const pending = new Promise<void>(resolve => { finish = resolve; });
  vi.spyOn(h.service, 'getThreadPage').mockImplementation(async (member, limit) => {
    const page = await original(member, limit);
    if (member === peer && !held) {
      held = true;
      markStarted();
      await pending;
    }
    return page;
  });
  const opening = h.view.openChat(peer, 'Kaia');
  await started;
  expect(h.history.textContent).not.toContain('A received image');

  const message = await h.service.capture({ direction: 'incoming', peerNumber: peer, peerName: 'Kaia',
    content: 'Arrived while opening', sentAt: Date.now(), includeRoom: false }, false);
  await h.view.onMessage(peer, false, message);
  expect(h.history.textContent).toContain('Arrived while opening');
  finish();
  await opening;
  expect(h.history.querySelectorAll('.kl-message-row')).toHaveLength(1);
  expect(h.history.textContent).toContain('Arrived while opening');
  expect(h.history.textContent).not.toContain('A received image');
});

it('keeps an incoming Direct message appended while an older transcript snapshot was pending', async () => {
  const h = await setup();
  const original = h.service.getThreadPage.bind(h.service);
  let markStarted!: () => void, finish!: () => void;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const pending = new Promise<void>(resolve => { finish = resolve; });
  vi.spyOn(h.service, 'getThreadPage').mockImplementationOnce(async (member, limit) => {
    const page = await original(member, limit);
    markStarted();
    await pending;
    return page;
  });
  const refreshing = h.view.onMessage(202, false);
  await started;
  const message = await h.service.capture({ direction: 'incoming', peerNumber: 202, peerName: 'Seraphine',
    content: 'Arrived while refreshing', sentAt: Date.now(), includeRoom: false }, false);
  await h.view.onMessage(202, false, message);
  expect(h.history.textContent).toContain('Arrived while refreshing');
  finish();
  await refreshing;
  expect(h.history.textContent).toContain('Arrived while refreshing');
  expect(h.history.querySelectorAll('.kl-message-row')).toHaveLength(2);
});

it('shows history loading before receiving an empty Cloud page, then opens the new-chat state', async () => {
  const h = await setup();
  let loading = false, loaded = false, finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  vi.spyOn(CloudDirect.prototype, 'historyState').mockImplementation(peer =>
    ({ available: peer === 321, loaded, loading, hasOlder: !loaded, error: '' }));
  vi.spyOn(CloudDirect.prototype, 'loadHistory').mockImplementation(async () => {
    loading = true;
    await pending;
    loading = false;
    loaded = true;
  });
  await h.view.openChat(321, 'Kaia');
  expect(h.history.textContent).toContain('Loading history');
  expect(h.history.textContent).not.toContain('Start with a hello');
  finish();
  await vi.waitFor(() => expect(h.history.textContent).toContain('Start with a hello'));
  expect(h.adapter.sendBeep).not.toHaveBeenCalled();
});

it('retains the saved preview when a manual Cloud history retry returns no records', async () => {
  const h = await setup();
  await h.repository.hydratePortableChats({ conversations: [{ peerNumber: 321, peerName: 'Kaia',
    lastMessage: 'Saved on another device', lastMessageAt: Date.now(), lastDirection: 'incoming',
    unread: 0, pinned: false, draft: '' }], messages: [] });
  let loaded = false;
  vi.spyOn(CloudDirect.prototype, 'historyState').mockImplementation(peer =>
    ({ available: peer === 321, loaded, loading: false, hasOlder: !loaded, error: loaded ? '' : 'Try again' }));
  vi.spyOn(CloudDirect.prototype, 'loadHistory').mockImplementation(async () => { loaded = true; });
  await h.view.openChat(321, 'Kaia');
  h.history.querySelector<HTMLButtonElement>('.kl-load-older button')!.click();
  await vi.waitFor(() => expect(h.history.querySelector('.kl-load-older')).toBeNull());
  expect(h.history.querySelector('.kl-empty-copy')?.textContent).toContain('Saved on another device');
  expect(h.history.querySelector('.kl-message-row')).toBeNull();
});

it.each([false, true])('keeps all 120 displayed Direct rows mounted and the latest scroll position when history arrives (native anchoring=%s)', async nativeAnchoring => {
  const h = await setup();
  for (let index = 0; index < 145; index++) {
    await h.service.capture({ direction: 'incoming', peerNumber: 202, peerName: 'Seraphine',
      content: 'History ' + index, sentAt: Date.now() + index + 2, includeRoom: false }, true);
  }
  await h.view.openChat(202, 'Seraphine');
  const rows = () => [...h.history.querySelectorAll<HTMLElement>('.kl-message-row')];
  const original = new Set(rows());
  expect(original.size).toBe(120);
  let top = 400, appliedNative = false;
  const rowHeight = 20;
  const currentTop = () => {
    if (nativeAnchoring && !appliedNative && rows().length > original.size) {
      top += (rows().length - original.size) * rowHeight;
      appliedNative = true;
    }
    return top;
  };
  Object.defineProperties(h.history, {
    scrollTop: { configurable: true, get: currentTop, set: (n: number) => { top = n; } },
    scrollHeight: { configurable: true, get: () => rows().length * rowHeight },
  });
  vi.spyOn(h.history, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400));
  for (const row of original) vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() =>
    new DOMRect(0, rows().indexOf(row) * rowHeight - currentTop(), 400, rowHeight));
  const read = h.service.getMessages.bind(h.service);
  let release!: () => void;
  const pause = new Promise<void>(resolve => { release = resolve; });
  const pending = vi.spyOn(h.service, 'getMessages').mockImplementationOnce(async (peer, limit) => {
    await pause;
    return read(peer, limit);
  });
  const detached: Node[] = [];
  const observer = new MutationObserver(records => {
    for (const record of records) detached.push(...[...record.removedNodes].filter(node => original.has(node as HTMLElement)));
  });
  observer.observe(h.history, { childList: true });
  try {
    h.history.querySelector<HTMLButtonElement>('.kl-load-older button')!.click();
    await vi.waitFor(() => expect(pending).toHaveBeenCalled());
    h.history.scrollTop = 140;
    const bubble = rows()[7]!.querySelector<HTMLElement>('.kl-message-bubble')!;
    bubble.focus();
    release();
    await vi.waitFor(() => expect(h.history.getAttribute('aria-busy')).toBe('false'));
    expect(h.history.scrollTop).toBe(140 + (rows().length - original.size) * rowHeight);
    expect(detached).toHaveLength(0);
    expect(h.root.activeElement).toBe(bubble);
  } finally { observer.disconnect(); }
});

it('respects a later scroll gesture when a Direct refresh finishes reading local history', async () => {
  const h = await setup();
  const read = h.service.getThreadPage.bind(h.service);
  let release!: () => void;
  const pause = new Promise<void>(resolve => { release = resolve; });
  vi.spyOn(h.service, 'getThreadPage').mockImplementationOnce(async (peer, limit) => {
    await pause;
    return read(peer, limit);
  });
  h.history.scrollTop = 400;
  const refresh = h.view.onMessage(202, false);
  h.history.scrollTop = 300;
  release();
  await refresh;
  expect(h.history.scrollTop).toBe(300);
});

it("keeps a Direct pin visible after reopening and removes the banner when unpinned", async () => {
  const { root, view, history, service } = await setup();
  const pin = root.querySelector<HTMLButtonElement>(".kl-direct-pin")!;
  const toggle = (label: string) => {
    history.querySelector<HTMLButtonElement>(".kl-message-options")!.click();
    const action = [...root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(item => item.textContent === label);
    expect(action).toBeDefined();
    action!.click();
  };
  toggle("Pin message");
  await vi.waitFor(() => expect(pin.hidden).toBe(false));
  expect(pin.textContent).toContain("A received image");
  await view.openChat(202, "Seraphine");
  expect(pin.hidden).toBe(false);
  toggle("Unpin message");
  await vi.waitFor(() => expect(pin.hidden).toBe(true));
  expect((await service.getMessages(202))[0]?.localPin).toBeUndefined();
});
